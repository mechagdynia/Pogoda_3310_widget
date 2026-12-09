import {
  AngleBetween,
  Body,
  Equator,
  GeoVector,
  Horizon,
  Illumination,
  NextLunarEclipse,
  Observer,
  SearchLocalSolarEclipse,
  SearchLunarEclipse,
} from 'astronomy-engine';
import type { AppLanguage } from '../i18n';
import { localeFor } from '../i18n';
import { str } from '../strings';
import type { HourPoint, WeatherSnapshot } from '../types/weather';

const AU_KM = 149_597_870.7;
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

interface PlanetDefinition {
  body: Body;
  nameKey: string;
  icon: string;
}

const PLANETS: PlanetDefinition[] = [
  { body: Body.Mercury, nameKey: 'planetMercury', icon: '☿' },
  { body: Body.Venus, nameKey: 'planetVenus', icon: '♀' },
  { body: Body.Mars, nameKey: 'planetMars', icon: '♂' },
  { body: Body.Jupiter, nameKey: 'planetJupiter', icon: '♃' },
  { body: Body.Saturn, nameKey: 'planetSaturn', icon: '♄' },
];

const BODY_NAME_KEYS: Record<string, string> = {
  [Body.Moon]: 'bodyMoon',
  ...Object.fromEntries(PLANETS.map((planet) => [planet.body, planet.nameKey])),
};

export interface TwilightHighlight {
  kind: 'sunrise' | 'sunset';
  icon: string;
  dayLabel: string;
  timeLabel: string;
  title: string;
  reason: string;
  score: number;
}

export interface PlanetVisibilityFact {
  icon: string;
  name: string;
  bestTime: Date;
  altitudeDeg: number;
  azimuthDeg: number;
  distanceAu: number;
  distanceMillionKm: number;
  magnitude: number;
}

export interface SkyEventFact {
  icon: string;
  title: string;
  detail: string;
  time?: Date;
}

function parseLocalMinutes(value: string): number {
  const match = value.match(/T(\d{2}):(\d{2})/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
}

function closestHour(hours: HourPoint[], eventTime: string): HourPoint | undefined {
  const day = eventTime.slice(0, 10);
  const target = parseLocalMinutes(eventTime);
  return hours
    .filter((hour) => hour.time.slice(0, 10) === day)
    .reduce<HourPoint | undefined>((best, hour) => {
      if (!best) return hour;
      return Math.abs(parseLocalMinutes(hour.time) - target) < Math.abs(parseLocalMinutes(best.time) - target) ? hour : best;
    }, undefined);
}

function twilightReason(hour: HourPoint | undefined, language: AppLanguage): { score: number; reason: string } {
  if (!hour) return { score: 4, reason: str('twilightMissingData', language) };
  const low = hour.cloudLowPct ?? hour.cloudCoverPct ?? 50;
  const mid = hour.cloudMidPct ?? hour.cloudCoverPct ?? 50;
  const high = hour.cloudHighPct ?? hour.cloudCoverPct ?? 50;
  const visibility = hour.visibilityKm;
  let score = 0;
  const reasons: string[] = [];
  if (low <= 35) {
    score += 3;
    reasons.push(str('twilightFewLowClouds', language));
  }
  if ((mid >= 15 && mid <= 75) || (high >= 15 && high <= 80)) {
    score += 3;
    reasons.push(str('twilightMidHighClouds', language));
  }
  if (hour.precipProbPct < 25) {
    score += 2;
    reasons.push(str('twilightLowRainRisk', language));
  }
  if (visibility != null && visibility >= 10) {
    score += 1;
    reasons.push(str('twilightGoodVisibility', language));
  }
  if (reasons.length === 0) reasons.push(str('twilightCloudsMayChange', language));
  return { score, reason: reasons.join(', ') };
}

export function twilightHighlights(snapshot: WeatherSnapshot, language: AppLanguage): TwilightHighlight[] {
  return snapshot.daily.slice(0, 2).flatMap((day, dayIndex) => {
    const dayLabel = dayIndex === 0 ? str('todayLabel', language) : str('tomorrowLabel', language);
    return ([['sunrise', day.sunrise], ['sunset', day.sunset]] as const).flatMap(([kind, time]) => {
      if (!time) return [];
      const quality = twilightReason(closestHour(snapshot.hourly, time), language);
      const eventName = kind === 'sunrise' ? str('sunriseLabel', language) : str('sunsetLabel', language);
      const title = quality.score >= 7
        ? str('twilightTitleBeautiful', language).replace('{event}', eventName)
        : quality.score >= 5
          ? str('twilightTitlePromising', language).replace('{event}', eventName)
          : str('twilightTitleWorthChecking', language).replace('{event}', eventName);
      return [{
        kind,
        icon: kind === 'sunrise' ? '◒↑' : '◒↓',
        dayLabel,
        timeLabel: time.slice(11, 16),
        title,
        reason: `${quality.reason}.`,
        score: quality.score,
      } satisfies TwilightHighlight];
    });
  });
}

function altitude(body: Body, date: Date, observer: Observer): { altitude: number; azimuth: number } {
  const equatorial = Equator(body, date, observer, true, true);
  const horizontal = Horizon(date, observer, equatorial.ra, equatorial.dec, 'normal');
  return { altitude: horizontal.altitude, azimuth: horizontal.azimuth };
}

export function visiblePlanetFacts(snapshot: WeatherSnapshot, language: AppLanguage, from = new Date()): PlanetVisibilityFact[] {
  const observer = new Observer(snapshot.city.lat, snapshot.city.lon, 0);
  const facts: PlanetVisibilityFact[] = [];
  for (const planet of PLANETS) {
    let bestTime: Date | null = null;
    let bestAltitude = -90;
    let bestAzimuth = 0;
    for (let step = 0; step <= 96; step++) {
      const date = new Date(from.getTime() + step * 15 * 60_000);
      const sunAltitude = altitude(Body.Sun, date, observer).altitude;
      const position = altitude(planet.body, date, observer);
      if (sunAltitude <= -6 && position.altitude > bestAltitude) {
        bestTime = date;
        bestAltitude = position.altitude;
        bestAzimuth = position.azimuth;
      }
    }
    if (!bestTime || bestAltitude < 8) continue;
    const illumination = Illumination(planet.body, bestTime);
    facts.push({
      icon: planet.icon,
      name: str(planet.nameKey, language),
      bestTime,
      altitudeDeg: bestAltitude,
      azimuthDeg: bestAzimuth,
      distanceAu: illumination.geo_dist,
      distanceMillionKm: illumination.geo_dist * AU_KM / 1_000_000,
      magnitude: illumination.mag,
    });
  }
  return facts.sort((a, b) => a.distanceAu - b.distanceAu);
}

function bodyLabel(body: Body, language: AppLanguage): string {
  const nameKey = BODY_NAME_KEYS[body];
  return nameKey ? str(nameKey, language) : String(body);
}

function formatEventTime(date: Date, snapshot: WeatherSnapshot, language: AppLanguage): string {
  return date.toLocaleString(localeFor(language), {
    timeZone: snapshot.timezone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function conjunctionEvent(snapshot: WeatherSnapshot, language: AppLanguage, from: Date): SkyEventFact | null {
  const observer = new Observer(snapshot.city.lat, snapshot.city.lon, 0);
  const bodies = [Body.Moon, ...PLANETS.map((planet) => planet.body)];
  let best: { first: Body; second: Body; angle: number; date: Date } | null = null;
  for (let firstIndex = 0; firstIndex < bodies.length; firstIndex++) {
    for (let secondIndex = firstIndex + 1; secondIndex < bodies.length; secondIndex++) {
      for (let step = 0; step <= 84; step++) {
        const date = new Date(from.getTime() + step * 2 * HOUR_MS);
        if (altitude(Body.Sun, date, observer).altitude > -4) continue;
        const firstAltitude = altitude(bodies[firstIndex], date, observer).altitude;
        const secondAltitude = altitude(bodies[secondIndex], date, observer).altitude;
        if (firstAltitude < 8 || secondAltitude < 8) continue;
        const angle = AngleBetween(GeoVector(bodies[firstIndex], date, true), GeoVector(bodies[secondIndex], date, true));
        if (!best || angle < best.angle) best = { first: bodies[firstIndex], second: bodies[secondIndex], angle, date };
      }
    }
  }
  if (!best || best.angle > 5) return null;
  const names = `${bodyLabel(best.first, language)} + ${bodyLabel(best.second, language)}`;
  return {
    icon: '⋆',
    title: str('closePairingTitle', language).replace('{names}', names),
    detail: str('closePairingDetail', language).replace('{angle}', best.angle.toFixed(1)).replace('{time}', formatEventTime(best.date, snapshot, language)),
    time: best.date,
  };
}

interface ShowerDefinition {
  nameKey: string;
  start: [number, number];
  peak: [number, number];
  end: [number, number];
}

const METEOR_SHOWERS: ShowerDefinition[] = [
  { nameKey: 'showerQuadrantids', start: [12, 28], peak: [1, 3], end: [1, 12] },
  { nameKey: 'showerLyrids', start: [4, 14], peak: [4, 22], end: [4, 30] },
  { nameKey: 'showerEtaAquariids', start: [4, 19], peak: [5, 6], end: [5, 28] },
  { nameKey: 'showerSouthernDeltaAquariids', start: [7, 12], peak: [7, 30], end: [8, 23] },
  { nameKey: 'showerPerseids', start: [7, 17], peak: [8, 12], end: [8, 24] },
  { nameKey: 'showerOrionids', start: [10, 2], peak: [10, 21], end: [11, 7] },
  { nameKey: 'showerLeonids', start: [11, 6], peak: [11, 17], end: [11, 30] },
  { nameKey: 'showerGeminids', start: [12, 4], peak: [12, 14], end: [12, 20] },
  { nameKey: 'showerUrsids', start: [12, 17], peak: [12, 22], end: [12, 26] },
];

function showerDates(shower: ShowerDefinition, peakYear: number): { start: Date; peak: Date; end: Date } {
  const startYear = shower.start[0] > shower.peak[0] ? peakYear - 1 : peakYear;
  const endYear = shower.end[0] < shower.peak[0] ? peakYear + 1 : peakYear;
  return {
    start: new Date(Date.UTC(startYear, shower.start[0] - 1, shower.start[1])),
    peak: new Date(Date.UTC(peakYear, shower.peak[0] - 1, shower.peak[1], 1)),
    end: new Date(Date.UTC(endYear, shower.end[0] - 1, shower.end[1], 23, 59)),
  };
}

function meteorEvents(snapshot: WeatherSnapshot, language: AppLanguage, from: Date): SkyEventFact[] {
  const events: SkyEventFact[] = [];
  for (const shower of METEOR_SHOWERS) {
    for (const year of [from.getUTCFullYear() - 1, from.getUTCFullYear(), from.getUTCFullYear() + 1]) {
      const dates = showerDates(shower, year);
      const name = str(shower.nameKey, language);
      if (from >= dates.start && from <= dates.end) {
        const peakPassed = from > dates.peak;
        events.push({
          icon: '☄',
          title: str('activeShowerTitle', language).replace('{name}', name),
          detail: peakPassed
            ? str('showerPeakPassed', language).replace('{time}', formatEventTime(dates.end, snapshot, language))
            : str('showerPeakAhead', language).replace('{time}', formatEventTime(dates.peak, snapshot, language)),
          time: dates.peak,
        });
        break;
      }
    }
  }
  return events.slice(0, 2);
}

function eclipseEvents(snapshot: WeatherSnapshot, language: AppLanguage, from: Date): SkyEventFact[] {
  const observer = new Observer(snapshot.city.lat, snapshot.city.lon, 0);
  const events: SkyEventFact[] = [];
  const solar = SearchLocalSolarEclipse(from, observer);
  const solarDate = solar.peak.time.date;
  if (solar.peak.altitude > 0 && solarDate.getTime() - from.getTime() <= 730 * DAY_MS) {
    events.push({
      icon: '◉',
      title: str('solarEclipseTitle', language),
      detail: str('solarEclipseDetail', language).replace('{time}', formatEventTime(solarDate, snapshot, language)).replace('{pct}', String(Math.round(solar.obscuration * 100))),
      time: solarDate,
    });
  }

  let lunar = SearchLunarEclipse(from);
  for (let attempt = 0; attempt < 4; attempt++) {
    const date = lunar.peak.date;
    if (date.getTime() - from.getTime() > 730 * DAY_MS) break;
    if (altitude(Body.Moon, date, observer).altitude > 3) {
      events.push({
        icon: '◐',
        title: str('lunarEclipseTitle', language),
        detail: str('lunarEclipseDetail', language).replace('{time}', formatEventTime(date, snapshot, language)).replace('{pct}', String(Math.round(lunar.obscuration * 100))),
        time: date,
      });
      break;
    }
    lunar = NextLunarEclipse(lunar.peak);
  }
  return events;
}

let eventCacheKey = '';
let eventCache: SkyEventFact[] = [];

export function astronomyEvents(snapshot: WeatherSnapshot, language: AppLanguage, from = new Date()): SkyEventFact[] {
  const key = `${snapshot.city.lat.toFixed(3)}:${snapshot.city.lon.toFixed(3)}:${from.toISOString().slice(0, 10)}:${language}`;
  if (key === eventCacheKey) return eventCache;
  const conjunction = conjunctionEvent(snapshot, language, from);
  eventCache = [
    ...meteorEvents(snapshot, language, from),
    ...(conjunction ? [conjunction] : []),
    ...eclipseEvents(snapshot, language, from),
  ];
  eventCacheKey = key;
  return eventCache;
}

export function formatPlanetBestTime(fact: PlanetVisibilityFact, snapshot: WeatherSnapshot, language: AppLanguage): string {
  return fact.bestTime.toLocaleTimeString(localeFor(language), {
    timeZone: snapshot.timezone,
    hour: '2-digit',
    minute: '2-digit',
  });
}
