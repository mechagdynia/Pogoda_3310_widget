/**
 * Weather 33IO — domain types & API contracts.
 *
 * This is the single source of truth for data shapes shared across:
 *  - weather_service (HTTP + caching)
 *  - speech_service (voice -> place)
 *  - terminal_ui (presentation state machine)
 *  - lcd_renderer / pixel_bitmaps (icon selection)
 */

/* ------------------------------------------------------------------ *
 *  Conditions & icons
 * ------------------------------------------------------------------ */

/**
 * Normalised weather condition. Every provider (Weatherstack / Open-Meteo)
 * is mapped onto this closed set, so the UI never sees provider-specific codes.
 */
export type WeatherCondition =
  | 'clear'        // sunny / clear sky
  | 'partly-cloudy'
  | 'cloudy'
  | 'overcast'
  | 'fog'          // mist / fog
  | 'drizzle'
  | 'rain'
  | 'heavy-rain'
  | 'thunderstorm'
  | 'snow'
  | 'heavy-snow'
  | 'sleet';       // freezing rain / sleet / snow grains

/**
 * Icon id consumed by the pixel-art engine (see graphics/pixel_bitmaps.ts).
 * One-to-many from condition -> icon is resolved in `conditionToIcon`.
 */
export type IconId =
  | 'sun'
  | 'suncloud'
  | 'moon'
  | 'mooncloud'
  | 'partcloud'
  | 'cloud'
  | 'fog'
  | 'rain'
  | 'thunder'
  | 'snow'
  | 'wind';

/** Map a normalised condition to the animated icon that should be drawn. */
export function conditionToIcon(c: WeatherCondition): IconId {
  switch (c) {
    case 'clear':
      return 'sun';
    case 'partly-cloudy':
      return 'partcloud';
    case 'cloudy':
    case 'overcast':
      return 'cloud';
    case 'fog':
      return 'fog';
    case 'drizzle':
    case 'rain':
    case 'heavy-rain':
      return 'rain';
    case 'thunderstorm':
      return 'thunder';
    case 'snow':
    case 'heavy-snow':
    case 'sleet':
      return 'snow';
  }
}

import type { AppLanguage } from '../i18n';

/** Human-readable LCD label in the selected app language. */
export function conditionLabel(c: WeatherCondition, language: AppLanguage = 'en'): string {
  const labels: Record<WeatherCondition, Partial<Record<AppLanguage, string>>> = {
    clear: { en: 'CLEAR', pl: 'CZYSTO', de: 'KLAR', es: 'DESPACH', fr: 'DÉGAGÉ', it: 'SERENO', pt: 'LIMPO', nl: 'HELLER', sv: 'KLART', nb: 'KYKLART', da: 'KYKLART', fi: 'PILVETÖN', cs: 'JASNO', uk: 'ЯСНО', ru: 'ЯСНО' },
    'partly-cloudy': { en: 'PART CLOUD', pl: 'CZ. CHMURY', de: 'TEILW. BEWÖLKT', es: 'PARC. NUBL.', fr: 'PEU NUAGEUX', it: 'POCO NUVOLOSO', pt: 'POUCO NUBLADO', nl: 'GEDEELTJKS BEWOLKT', sv: 'DELVIS MOLTEN', nb: 'DELVIS SKYET', da: 'DELVIS SKYET', fi: 'OSITTAIN PILV.', cs: 'ČÁSTEČNĚ OBLAČNO', uk: 'МІСЦ. ХМАРНО', ru: 'МЕСТАМИ ОБЛАЧНО' },
    cloudy: { en: 'CLOUDY', pl: 'POCHMURNIE', de: 'BEWÖLKT', es: 'NUBLADO', fr: 'NUAGEUX', it: 'NUVOLOSO', pt: 'NUBLADO', nl: 'BEWOLKT', sv: 'MOLTEN', nb: 'SKYET', da: 'SKYET', fi: 'PILVISTÄ', cs: 'OBLAČNO', uk: 'ХМАРНО', ru: 'ОБЛАЧНО' },
    overcast: { en: 'OVERCAST', pl: 'ZACHMURZONE', de: 'BEDIENKT', es: 'CUBIERTO', fr: 'COUVERT', it: 'COPERTO', pt: 'ENCORREGADO', nl: 'ZWAAR BEWOLKT', sv: 'MOLNIGT', nb: 'OVERCAST', da: 'OVERSKYET', fi: 'PILVIÄS', cs: 'ZAKRYTO', uk: 'ПОХМУРО', ru: 'ПАСМУРНО' },
    fog: { en: 'FOG', pl: 'MGŁA', de: 'NEBEL', es: 'NIEBLA', fr: 'BROUILLARD', it: 'NEBBIA', pt: 'NEVOEIRO', nl: 'MIST', sv: 'DIMMA', nb: 'TÅKE', da: 'TÅGE', fi: 'SUMU', cs: 'MLHA', uk: 'ТУМАН', ru: 'ТУМАН' },
    drizzle: { en: 'DRIZZLE', pl: 'MŻAWKA', de: 'NIESSELREGEN', es: 'LLOVIZNAR', fr: 'CRACHIN', it: 'PIOGGIAIO', pt: 'CHUVA FINA', nl: 'MOTREGEN', sv: 'DUNSREGN', nb: 'DYSREVNVÆR', da: 'STØVREGN', fi: 'TIHUSADE', cs: 'MRHOLENÍ', uk: 'МРІСЬ', ru: 'МОРОСЬ/ИЗМОРОСТЬ' },
    rain: { en: 'RAIN', pl: 'DESZCZ', de: 'REGEN', es: 'LLUVIA', fr: 'PLUIE', it: 'PIOGGIA', pt: 'CHUVA', nl: 'REGEN', sv: 'REGN', nb: 'REGN', da: 'REGN', fi: 'SADETTA', cs: 'DEŠTÍ', uk: 'ДОЩ', ru: 'ДОЖДЬ' },
    'heavy-rain': { en: 'HEAVY RAIN', pl: 'SILNY DESZCZ', de: 'STARKER REGEN', es: 'LLUVIA FUERTE', fr: 'PLUIE FORTE', it: 'PIOGGIA FORTE', pt: 'CHUVA FORTE', nl: 'ZWARE REGEN', sv: 'KRAFTIGT REGN', nb: 'KRAFTIG REGN', da: 'KRAFTIG REGN', fi: 'RAJUSADE', cs: 'SILNÝ DÉŠŤ', uk: 'ЗЛИВА', ru: 'СИЛЬНЫЙ ДОЖДЬ' },
    thunderstorm: { en: 'STORM', pl: 'BURZA', de: 'GEWITTER', es: 'TORMENTA', fr: 'ORAGE', it: 'TEMPORALE', pt: 'TEMPESTADE', nl: 'ONWEER', sv: 'ÅSKA', nb: 'TORDENVÆR', da: 'TORDENVEJR', fi: 'UKKONEN', cs: 'BOUŘKA', uk: 'ГРОЗА', ru: 'ГРОЗА' },
    snow: { en: 'SNOW', pl: 'ŚNIEG', de: 'SCHNEE', es: 'NIEVE', fr: 'NEIGE', it: 'NEVE', pt: 'NEVE', nl: 'SNEEUW', sv: 'SNÖ', nb: 'SNØ', da: 'SNE', fi: 'LUMI', cs: 'SNÍH', uk: 'СНІГ', ru: 'СНЕГ' },
    'heavy-snow': { en: 'HEAVY SNOW', pl: 'SILNY ŚNIEG', de: 'STARKER SCHNEE', es: 'NIEVE FUERTE', fr: 'NEIGE FORTE', it: 'NEVE FORTE', pt: 'NEVE FORTE', nl: 'ZWARE SNEEUW', sv: 'KRAFTIGT SNÖ', nb: 'KRAFTIG SNØ', da: 'KRAFTIG SNE', fi: 'RUNKOLUMI', cs: 'SILNÉ SNĚŽENÍ', uk: 'СИЛЬНИЙ СНІГ', ru: 'СИЛЬНЫЙ СНЕГ' },
    sleet: { en: 'SLEET', pl: 'DESZCZ ZE ŚN.', de: 'SCHNEEREGEN', es: 'AGUANIEVE', fr: 'NEIGE FONDUE', it: 'NEVE SCIOLTA', pt: 'AGUANIEVE', nl: 'IJSHAGEL/REGEN', sv: 'SLASH', nb: 'SLASH', da: 'SLASH', fi: 'RÄNTÄ', cs: 'PŘEHÁNKY', uk: 'Мокрий сніг', ru: 'Мокрый снег' },
  };
  return labels[c][language] ?? labels[c].en ?? '';
}

/* ------------------------------------------------------------------ *
 *  Location
 * ------------------------------------------------------------------ */

export interface GeoPoint {
  lat: number;
  lon: number;
}

/** A searchable / selectable place. */
export interface City {
  id: string;
  name: string;
  country: string;
  /** Optional admin subdivision (voivodeship / region). */
  admin?: string;
  lat: number;
  lon: number;
  population?: number;
}

/* ------------------------------------------------------------------ *
 *  Forecast fragments
 * ------------------------------------------------------------------ */

export interface CurrentWeather {
  time: string;            // ISO local
  tempC: number;
  feelsLikeC: number;
  condition: WeatherCondition;
  icon: IconId;
  humidityPct: number;
  windKmh: number;
  windDirDeg: number;
  pressureHpa: number;
  precipMm: number;
  cloudCoverPct: number;
  uvIndex?: number;
  visibilityKm?: number;
}

export interface HourPoint {
  time: string;            // ISO local
  tempC: number;
  condition: WeatherCondition;
  icon: IconId;
  precipProbPct: number;
  windKmh: number;
  /** Cloud cover for choosing the sunny/cloudy animation variant. */
  cloudCoverPct?: number;
  /** Cloud layers and visibility used for sunrise/sunset quality hints. */
  cloudLowPct?: number;
  cloudMidPct?: number;
  cloudHighPct?: number;
  visibilityKm?: number;
}

export interface DayPoint {
  date: string;            // YYYY-MM-DD
  /** Weekday index 0=Sun..6=Sat (local). */
  weekday: number;
  tempMaxC: number;
  tempMinC: number;
  condition: WeatherCondition;
  icon: IconId;
  precipProbPct: number;
  windKmh: number;
  /** Daily total precipitation in mm (when available). */
  precipMm: number;
  /** Local ISO sunrise/sunset used for correct day/night weather icons. */
  sunrise?: string;
  sunset?: string;
}

/* ------------------------------------------------------------------ *
 *  Aggregated snapshot (what the UI renders)
 * ------------------------------------------------------------------ */

export interface WeatherSnapshot {
  city: City;
  fetchedAt: string;       // ISO
  source: Provider;
  /** IANA timezone supplied by the weather provider, when available. */
  timezone?: string;
  current: CurrentWeather;
  /** Hourly for the current day, stepped every ~3h. */
  hourly: HourPoint[];
  /** Daily, up to 30 days (drives week / 2-week / month views). */
  daily: DayPoint[];
}

/* ------------------------------------------------------------------ *
 *  Raw provider payloads (kept narrow — only fields we consume)
 * ------------------------------------------------------------------ */

export interface OpenMeteoGeocodeResponse {
  results?: Array<{
    id?: number;
    name: string;
    country?: string;
    admin1?: string;
    latitude: number;
    longitude: number;
    population?: number;
  }>;
}

export interface OpenMeteoForecastResponse {
  latitude: number;
  longitude: number;
  timezone: string;
  timezone_abbreviation?: string;
  current?: {
    time?: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    precipitation: number;
    weather_code: number;
    cloud_cover: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
    pressure_msl: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    weather_code: number[];
    precipitation_probability?: (number | null)[];
    wind_speed_10m: number[];
    cloud_cover?: (number | null)[];
    cloud_cover_low?: (number | null)[];
    cloud_cover_mid?: (number | null)[];
    cloud_cover_high?: (number | null)[];
    visibility?: (number | null)[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: (number | null)[];
    wind_speed_10m_max: number[];
    precipitation_sum: (number | null)[];
    sunrise?: string[];
    sunset?: string[];
  };
}

/** api.met.no (Yr.no) — instant detail fields for one timeseries entry. */
export interface MetNoDetails {
  air_temperature?: number;
  air_pressure_at_sea_level?: number;
  relative_humidity?: number;
  wind_speed?: number;            // m/s
  wind_from_direction?: number;   // deg
  wind_gusts_speed?: number;
  cloud_area_fraction?: number;   // %
  precipitation_amount?: number;  // mm
}

/** api.met.no — symbol summary inside a next_X_hours block. */
export interface MetNoSummary {
  symbol_code: string;
}

/** api.met.no — one next_X_hours block (symbol + numeric details). */
export interface MetNoNextHours {
  summary?: MetNoSummary;
  details?: {
    precipitation_amount?: number; // mm
    probability_of_precipitation?: number; // %
  };
}

/** api.met.no — one timeseries entry (hourly, single grid point). */
export interface MetNoTimeseriesEntry {
  time: string; // ISO UTC, e.g. "2026-08-21T15:00:00Z"
  data: {
    instant: { details: MetNoDetails };
    next_1_hours?: MetNoNextHours;
    next_6_hours?: MetNoNextHours;
    next_12_hours?: MetNoNextHours;
  };
}

/** api.met.no — compact locationforecast/2.0 response (GeoJSON Feature). */
export interface MetNoForecastResponse {
  type?: string;
  geometry?: { type: string; coordinates: [number, number] }; // [lon, lat]
  properties: {
    meta?: { updated_at?: string; units?: Record<string, string> };
    timeseries: MetNoTimeseriesEntry[];
  };
}

/** WeatherAPI.com — condition block shared by current / day / hourly. */
export interface WeatherApiCondition {
  icon?: string;
  text: string;
  code: number;
}

/** WeatherAPI.com — one hourly slot inside forecastday[].hour. */
export interface WeatherApiHourly {
  time: string;
  temp_c: number;
  is_day?: number;
  condition?: WeatherApiCondition;
  precip_mm?: number;
  chance_of_rain?: number;
  chance_of_snow?: number;
  wind_kph?: number;
  cloud?: number;
}

/** WeatherAPI.com — one forecast day. */
export interface WeatherApiDay {
  date: string;
  day?: {
    condition?: WeatherApiCondition;
    maxtemp_c?: number;
    mintemp_c?: number;
    maxwind_kph?: number;
    totalprecip_mm?: number;
    daily_chance_of_rain?: number;
    daily_chance_of_snow?: number;
  };
  hour?: WeatherApiHourly[];
}

/** WeatherAPI.com — full forecast.json response (only fields we consume). */
export interface WeatherApiResponse {
  location: {
    name: string;
    region?: string;
    country: string;
    lat: number;
    lon: number;
    tz_id?: string;
  };
  current: {
    temp_c: number;
    feelslike_c: number;
    humidity: number;
    wind_kph: number;
    wind_dir?: string;   // e.g. "NNE"
    pressure_mb: number;
    cloud?: number;
    precip_mm: number;
    uv?: number;
    vis_km?: number;
    condition: WeatherApiCondition;
    last_updated?: string;
  };
  forecast: { forecastday: WeatherApiDay[] };
}

/* ------------------------------------------------------------------ *
 *  Service contracts
 * ------------------------------------------------------------------ */

/**
 * Weather provider ids, in cascade order:
 *  1. open-meteo  — primary, keyless, up to 16 days
 *  2. met-no      — Yr.no grid, keyless, ~10 days
 *  3. weatherapi  — WeatherAPI.com, key required, up to 14 days
 */
export type Provider = 'open-meteo' | 'met-no' | 'weatherapi';

export interface WeatherService {
  /** Search places by name (geocoding); biasCountry re-ranks same-country results higher. */
  searchCities(query: string, biasCountry?: string, signal?: AbortSignal): Promise<City[]>;
  /** Full snapshot for a place (with caching + fallback). */
  getSnapshot(city: City, signal?: AbortSignal, forceRefresh?: boolean): Promise<WeatherSnapshot>;
  /** Reverse-geocode GPS coordinates into a City. */
  reverseGeocode(p: GeoPoint, signal?: AbortSignal): Promise<City>;
  /** Clear all cached weather. */
  clearCache(): void;
}

/* ------------------------------------------------------------------ *
 *  UI / navigation contracts
 * ------------------------------------------------------------------ */

export type TabId = 'today' | 'week' | 'twoweeks' | 'month';

export interface TabDef {
  id: TabId;
  /** Short label drawn on the tab bar / softkeys. */
  label: string;
}

export const TABS: TabDef[] = [
  { id: 'today', label: 'DZIŚ' },
  { id: 'week', label: 'TYDZIEŃ' },
  { id: 'twoweeks', label: '2 TYG.' },
  { id: 'month', label: 'MIESIĄC' }
];

/** Logical key events the UI understands (softkeys, keyboard, tap, swipe). */
export type Key =
  | 'UP'
  | 'DOWN'
  | 'LEFT'
  | 'RIGHT'
  | 'OK'
  | 'BACK'
  | 'MENU'
  | 'DEL'
  | 'SOFTL'
  | 'SOFT';

/** Character entered (from multi-tap keypad or physical keyboard). */
export interface CharInput {
  ch: string;
}

export type UiEvent = Key | CharInput;
