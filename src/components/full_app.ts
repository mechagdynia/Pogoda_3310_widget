import { LcdRenderer } from '../graphics/lcd_renderer';
import type { AppLanguage } from '../i18n';
import { formatHour, formatShortDate, localeFor } from '../i18n';
import { str } from '../strings';
import { FREE_GAME_PLATFORMS, gameDescription, platformLabel } from '../services/free_games';
import {
  auroraKpThreshold,
  fetchAuroraForecast,
  isNightTime,
  moonInfo,
  moonPhaseLabel,
  moonWeek,
  nextFullMoon,
  type AuroraForecast,
} from '../services/astronomy_service';
import {
  getHoroscope,
  ZODIAC,
  zodiacDateRange,
  zodiacForDate,
  zodiacLabel,
  type ZodiacSign,
} from '../services/horoscope_service';
import { speechService, extractPlace } from '../services/speech_service';
import {
  astronomyEvents,
  formatPlanetBestTime,
  twilightHighlights,
  visiblePlanetFacts,
} from '../services/sky_events_service';
import { DEFAULT_CITY } from '../services/weather_service';
import { readLastSnapshot, writeLastSnapshot } from '../services/weather_storage';
import type { City, DayPoint, HourPoint, WeatherCondition, WeatherService, WeatherSnapshot } from '../types/weather';
import { conditionLabel } from '../types/weather';
import { WidgetUI } from './widget_ui';

const CITY_KEY = 'pogoda3310:selected-city';
const THEME_KEY = 'pogoda3310:skin';
const ZODIAC_KEY = 'pogoda3310:zodiac';
type Section = 'today' | 'hours' | 'week' | 'meteopath' | 'sky' | 'horoscope' | 'games';
type Skin = 'retro' | 'aurora' | 'radar';

function readCity(): City {
  try {
    const raw = localStorage.getItem(CITY_KEY);
    if (raw) return JSON.parse(raw) as City;
  } catch { /* ignore unavailable storage */ }
  return DEFAULT_CITY;
}

function saveCity(city: City): void {
  try { localStorage.setItem(CITY_KEY, JSON.stringify(city)); } catch { /* no-op */ }
}

function readSkin(): Skin {
  try {
    const value = localStorage.getItem(THEME_KEY);
    if (value === 'retro' || value === 'aurora' || value === 'radar') return value;
  } catch { /* no-op */ }
  return 'retro';
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;',
  })[ch] ?? ch);
}

function dayName(day: DayPoint, index: number, language: AppLanguage): string {
  if (index === 0) return str('today', language);
  if (index === 1) return str('tomorrow', language);
  const date = new Date(`${day.date}T12:00:00`);
  return date.toLocaleDateString(localeFor(language), { weekday: 'long' });
}

function compass(deg: number): string {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
}

export class FullWeatherApp {
  private city = readCity();
  private skin: Skin = readSkin();
  private generation = 0;
  private searchGeneration = 0;
  private widget: WidgetUI | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private listeners = new AbortController();
  private toastTimer = 0;
  private astroGeneration = 0;
  private horoscopeGeneration = 0;
  private aurora: AuroraForecast | null = null;
  private auroraStatus: 'idle' | 'loading' | 'ready' | 'error' = 'idle';
  private lastSnapshot: WeatherSnapshot | null = null;
  private selectedSign: ZodiacSign = this.readZodiac();
  private horoscopeText = '';
  private horoscopeDate = '';
  private horoscopeStale = false;
  private horoscopeLoading = false;
  private horoscopeError = '';

  constructor(
    private readonly root: HTMLElement,
    private readonly weather: WeatherService,
    private readonly language: AppLanguage,
  ) {}

  start(): void {
    this.renderShell();
    this.bindEvents();
    this.applySkin(this.skin);
    this.setupHero();
    this.renderHoroscope();
    void this.loadHoroscope();
    const remembered = readLastSnapshot();
    if (remembered) {
      this.city = remembered.city;
      this.widget?.setWeather(remembered);
      this.renderData(remembered);
    }
    this.updateConnectionState();
    void this.loadCity(this.city);
  }

  dispose(): void {
    this.generation++;
    this.searchGeneration++;
    this.astroGeneration++;
    this.horoscopeGeneration++;
    this.listeners.abort();
    this.resizeObserver?.disconnect();
    this.widget?.dispose();
    speechService.dispose();
    window.clearTimeout(this.toastTimer);
  }

  /** Look up a catalogue string for the app language. */
  private s(key: string): string {
    return str(key, this.language);
  }

  private readZodiac(): ZodiacSign {
    try {
      const saved = localStorage.getItem(ZODIAC_KEY) as ZodiacSign | null;
      if (saved && ZODIAC.some((item) => item.id === saved)) return saved;
    } catch { /* no-op */ }
    return zodiacForDate().id;
  }

  private renderShell(): void {
    this.root.className = 'weather-app';
    this.root.innerHTML = `
      <div class="ambient ambient-a"></div><div class="ambient ambient-b"></div>
      <div class="app-frame">
        <header class="app-header">
          <div class="brand-lockup" aria-label="Weather 33IO">
            <span><small>WEATHER</small><strong>33IO</strong></span>
          </div>
          <div class="header-actions">
            <button class="icon-button" data-action="voice" type="button" aria-label="${this.s('voiceSearch')}">◉</button>
            <button class="icon-button" data-action="menu" type="button" aria-label="${this.s('openMenu')}">☰</button>
          </div>
        </header>

        <section class="location-bar" aria-label="${this.s('selectedLocation')}">
          <button class="location-button" data-action="search" type="button">
            <span class="pin">◆</span><span><small>${this.s('now')}</small><strong id="location-name">${escapeHtml(this.city.name)}</strong></span><span class="chevron">⌄</span>
          </button>
          <button class="gps-button" data-action="gps" type="button"><span>◎</span> ${this.s('myLocation')}</button>
        </section>

        <section class="hero-card" aria-label="${this.s('currentWeather')}">
          <div class="hero-glow"></div>
          <div class="hero-lcd" id="lcd-wrap"><canvas id="lcd" width="416" height="256"></canvas></div>
          <div class="hero-meta">
            <span id="updated-label">${this.s('connecting')}</span>
            <button data-action="refresh" type="button">↻ ${this.s('refresh')}</button>
          </div>
        </section>

        <nav class="section-tabs" aria-label="${this.s('appViews')}">
          <button class="active" data-section="today" type="button"><span>⌂</span>${this.s('today')}</button>
          <button data-section="hours" type="button"><span>◷</span>${this.s('hourly')}</button>
          <button data-section="week" type="button"><span>▤</span>${this.s('forecast')}</button>
          <button data-section="meteopath" type="button"><span>♥</span>${this.s('sensitivity')}</button>
          <button data-section="sky" type="button"><span class="moon-glyph tab-moon phase-${moonInfo().phase}" aria-hidden="true"><i></i></span>${this.s('sky')}</button>
          <button data-section="horoscope" type="button"><span id="zodiac-tab-icon">${ZODIAC.find((item) => item.id === this.selectedSign)?.icon ?? '♌'}</span>${this.s('horoscope')}</button>
          <button data-section="games" type="button"><span>▣</span>${this.s('freeGames')}</button>
        </nav>

        <div class="content-stack">
          <section class="app-section active" data-panel="today"><div class="skeleton-card"></div></section>
          <section class="app-section" data-panel="hours"></section>
          <section class="app-section" data-panel="week"></section>
          <section class="app-section" data-panel="meteopath"></section>
          <section class="app-section" data-panel="sky"></section>
          <section class="app-section" data-panel="horoscope"></section>
          <section class="app-section" data-panel="games"></section>
        </div>
        <footer class="app-footer">${this.s('appFooter')}</footer>
      </div>

      <div class="sheet-backdrop" data-dismiss="sheet" hidden></div>
      <aside class="sheet" id="search-sheet" aria-hidden="true">
        <div class="sheet-handle"></div>
        <div class="sheet-title"><div><small>${this.s('location')}</small><h2>${this.s('findPlace')}</h2></div><button data-action="close-sheet" type="button">×</button></div>
        <label class="search-box"><span>⌕</span><input id="city-search" type="search" autocomplete="off" placeholder="${this.s('searchPlaceholder')}" /><button data-action="voice" type="button" aria-label="${this.s('voiceInputAria')}">◉</button></label>
        <p class="search-hint" id="search-hint">${this.s('searchHint')}</p>
        <div class="search-results" id="search-results"></div>
      </aside>

      <aside class="sheet menu-sheet" id="menu-sheet" aria-hidden="true">
        <div class="sheet-handle"></div>
        <div class="sheet-title"><div><small>${this.s('weather33io')}</small><h2>${this.s('menu')}</h2></div><button data-action="close-sheet" type="button">×</button></div>
        <div class="menu-group">
          <h3>${this.s('appTheme')}</h3>
          <div class="skin-picker">
            <button data-skin="retro" type="button"><i class="swatch retro"></i>33IO</button>
            <button data-skin="aurora" type="button"><i class="swatch aurora"></i>Aurora</button>
            <button data-skin="radar" type="button"><i class="swatch radar"></i>Radar</button>
          </div>
        </div>
        <div class="menu-list">
          <button data-action="gps" type="button"><span>◎</span><div><strong>${this.s('useGps')}</strong><small>${this.s('setGpsDesc')}</small></div><b>›</b></button>
          <button data-action="voice" type="button"><span>◉</span><div><strong>${this.s('sayPlace')}</strong><small>${this.s('voiceDesc')}</small></div><b>›</b></button>
          <button data-action="widget-preview" type="button"><span>▣</span><div><strong>${this.s('widgetPreview')}</strong><small>${this.s('widgetDesc')}</small></div><b>›</b></button>
          <button data-action="clear-cache" type="button"><span>↻</span><div><strong>${this.s('clearCache')}</strong><small>${this.s('freshForecast')}</small></div><b>›</b></button>
        </div>
      </aside>
      <div class="toast" id="toast" role="status"></div>`;
  }

  private setupHero(): void {
    const canvas = this.root.querySelector<HTMLCanvasElement>('#lcd');
    const host = this.root.querySelector<HTMLElement>('#lcd-wrap');
    if (!canvas || !host) return;
    const lcd = new LcdRenderer(canvas, host);
    this.widget = new WidgetUI(lcd, this.weather, { language: this.language });
    this.resizeObserver = new ResizeObserver(() => lcd.resize());
    this.resizeObserver.observe(host);
    this.widget.start();
  }

  private bindEvents(): void {
    const signal = this.listeners.signal;
    this.root.addEventListener('click', (event) => {
      const target = (event.target as HTMLElement).closest<HTMLElement>('[data-action], [data-section], [data-skin], [data-zodiac], [data-city-index], [data-dismiss]');
      if (!target) return;
      const action = target.dataset.action;
      if (target.dataset.section) this.showSection(target.dataset.section as Section);
      else if (target.dataset.skin) this.applySkin(target.dataset.skin as Skin);
      else if (target.dataset.zodiac) this.selectZodiac(target.dataset.zodiac as ZodiacSign);
      else if (target.dataset.cityIndex) this.chooseSearchResult(Number(target.dataset.cityIndex));
      else if (target.dataset.dismiss) this.closeSheets();
      else if (action) void this.handleAction(action);
    }, { signal });

    const input = this.root.querySelector<HTMLInputElement>('#city-search');
    let timer = 0;
    input?.addEventListener('input', () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void this.search(input.value), 380);
    }, { signal });
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') this.closeSheets();
    }, { signal });
    window.addEventListener('offline', () => {
      this.updateConnectionState();
      this.showToast(this.s('offlineToast'));
    }, { signal });
    window.addEventListener('online', () => {
      this.updateConnectionState();
      void this.loadCity(this.city, true);
    }, { signal });
  }

  private async handleAction(action: string): Promise<void> {
    if (action === 'search') this.openSheet('search-sheet');
    if (action === 'menu') this.openSheet('menu-sheet');
    if (action === 'close-sheet') this.closeSheets();
    if (action === 'refresh') await this.loadCity(this.city, true);
    if (action === 'gps') await this.useGps();
    if (action === 'voice') this.useVoice();
    if (action === 'retry-horoscope') this.retryHoroscope();
    if (action === 'widget-preview') {
      const url = new URL(location.href);
      url.searchParams.set('view', 'widget');
      location.href = url.toString();
    }
    if (action === 'clear-cache') {
      this.weather.clearCache();
      this.showToast(this.s('cacheCleared'));
      await this.loadCity(this.city, true);
    }
  }

  private async loadCity(city: City, refreshed = false): Promise<void> {
    const generation = ++this.generation;
    this.city = city;
    this.widget?.setLoading(city);
    this.setBusy(true);
    try {
      const snapshot = await this.weather.getSnapshot(city, undefined, refreshed);
      if (generation !== this.generation) return;
      this.city = snapshot.city;
      saveCity(this.city);
      writeLastSnapshot(snapshot);
      this.widget?.setWeather(snapshot);
      this.renderData(snapshot);
      this.closeSheets();
      if (refreshed) this.showToast(this.s('forecastRefreshed'));
    } catch {
      if (generation !== this.generation) return;
      const remembered = readLastSnapshot();
      if (remembered) {
        this.city = remembered.city;
        this.widget?.setWeather(remembered);
        this.renderData(remembered);
        this.showToast(this.s('offlineSaved'));
      } else {
        this.showToast(this.s('weatherLoadFailed'));
      }
    } finally {
      if (generation === this.generation) this.setBusy(false);
    }
  }

  private renderData(snapshot: WeatherSnapshot): void {
    this.lastSnapshot = snapshot;
    const c = snapshot.current;
    const precipNow = snapshot.hourly[0]?.precipProbPct ?? (c.precipMm > 0 ? 100 : 0);
    const location = this.root.querySelector<HTMLElement>('#location-name');
    const updated = this.root.querySelector<HTMLElement>('#updated-label');
    if (location) location.textContent = snapshot.city.name;
    if (updated) updated.textContent = navigator.onLine
      ? `${this.s('updatedLabel')} ${formatHour(snapshot.fetchedAt, this.language)} · ${snapshot.source.toUpperCase()}`
      : `OFFLINE · ${this.s('savedLabel')} ${formatHour(snapshot.fetchedAt, this.language)}`;

    this.setPanel('today', `
      <div class="section-heading"><div><small>${this.s('conditionsNow')}</small><h2>${this.s('atGlance')}</h2></div><span class="quality-pill">${this.s('liveData')}</span></div>
      <div class="metric-grid">
        ${this.metric('◒', this.s('feelsLike'), `${Math.round(c.feelsLikeC)}°C`, this.s('apparentTemperature'))}
        ${this.metric('●', this.s('humidity'), `${Math.round(c.humidityPct)}%`, c.humidityPct > 75 ? this.s('humidityHigh') : this.s('humidityComfortable'))}
        ${this.metric('➤', this.s('wind'), `${Math.round(c.windKmh)} km/h`, compass(c.windDirDeg))}
        ${this.metric('▱', this.s('pressure'), `${Math.round(c.pressureHpa)} hPa`, this.pressureLabel(c.pressureHpa))}
        ${this.metric('◌', this.s('visibility'), c.visibilityKm == null ? '—' : `${Math.round(c.visibilityKm)} km`, this.s('atGroundLevel'))}
        ${this.metric('☼', this.s('uvIndex'), c.uvIndex == null ? '—' : c.uvIndex.toFixed(1), this.uvLabel(c.uvIndex))}
        ${this.metric('☂', this.s('rainChance'), `${Math.round(precipNow)}%`, `${c.precipMm.toFixed(1)} mm ${this.s('nowShort')}`)}
        ${this.metric('☁', this.s('cloudCover'), `${Math.round(c.cloudCoverPct)}%`, this.cloudLabel(c.cloudCoverPct))}
      </div>
      <div class="insight-card"><div class="insight-weather">${this.animatedWeather(c.condition, c.cloudCoverPct, c.time, snapshot.daily)}</div><div><small>${this.s('tipForNow')}</small><strong>${this.advice(snapshot)}</strong><p>${conditionLabel(c.condition, this.language)} · ${this.s('rainWord')} ${Math.round(precipNow)}% · ${this.s('cloudsWord')} ${Math.round(c.cloudCoverPct)}%</p></div></div>`);

    const hours = snapshot.hourly.slice(0, 24);
    this.setPanel('hours', `
      <div class="section-heading hours-heading"><div><h2>${this.s('nextHours')}</h2></div><span>${hours.length} ${this.s('readings')}</span></div>
      <div class="hourly-strip">${hours.map((h, i) => `
        <article class="hour-card ${i === 0 ? 'now' : ''}"><time datetime="${escapeHtml(h.time)}">${formatHour(h.time, this.language)}</time>${this.animatedWeather(h.condition, h.cloudCoverPct, h.time, snapshot.daily)}<small class="rain-prob"><b>${Math.round(h.precipProbPct)}%</b> ${this.s('rainWordShort')}</small><small>➤ ${Math.round(h.windKmh)} km/h</small></article>`).join('')}</div>
      <div class="chart-card"><div class="chart-title"><strong>${this.s('temperatureAndTime')}</strong><span>${this.s('thinGuides')}</span></div>${this.temperatureChart(hours)}</div>`);

    const days = snapshot.daily.slice(0, 14);
    this.setPanel('week', `
      <div class="section-heading"><div><small>${this.s('longRangeForecast')}</small><h2>${this.s('upTo14Days')}</h2></div><span>${days.length} ${this.s('days')}</span></div>
      <div class="forecast-list">${days.map((d, i) => `
        <article class="forecast-row"><div><strong>${escapeHtml(dayName(d, i, this.language))}</strong><small>${escapeHtml(formatShortDate(`${d.date}T12:00:00`, this.language))}</small></div>${this.animatedWeather(d.condition)}<span class="condition-copy">${escapeHtml(conditionLabel(d.condition, this.language))}<small>☂ ${Math.round(d.precipProbPct)}% · ${d.precipMm.toFixed(1)} mm</small></span><span class="range"><b>${Math.round(d.tempMaxC)}°</b><em>${Math.round(d.tempMinC)}°</em></span></article>`).join('')}</div>`);

    const score = this.meteopathScore(snapshot);
    this.setPanel('meteopath', `
      <div class="section-heading"><div><small>${this.s('weatherSensitivity')}</small><h2>${this.s('weatherImpact')}</h2></div><span class="quality-pill neutral">${this.s('indicative')}</span></div>
      <div class="meteo-score"><div class="score-ring" style="--score:${score.value}"><span><strong>${score.value}</strong><small>/ 10</small></span></div><div><small>${this.s('weatherLoad')}</small><h3>${score.label}</h3><p>${score.description}</p></div></div>
      <div class="sensitivity-grid">
        ${this.sensitivity('pressure', '▱', this.s('pressure'), this.pressureLabel(c.pressureHpa), Math.min(100, Math.abs(c.pressureHpa - 1013) * 5), `${Math.round(c.pressureHpa)} hPa`)}
        ${this.sensitivity('humidity', '●', this.s('humidity'), c.humidityPct > 75 ? this.s('humidityHighLower') : this.s('humidityModerate'), c.humidityPct, `${Math.round(c.humidityPct)}%`)}
        ${this.sensitivity('wind', '➤', this.s('wind'), c.windKmh > 35 ? this.s('windStrong') : this.s('windCalm'), Math.min(100, c.windKmh * 2), `${Math.round(c.windKmh)} km/h`)}
        ${this.sensitivity('uv', '☼', this.s('uvRadiation'), this.uvLabel(c.uvIndex), Math.min(100, (c.uvIndex ?? 0) * 10), c.uvIndex?.toFixed(1) ?? '—')}
      </div>
      <div class="medical-note">${this.s('medicalNote')}</div>`);

    this.renderSky(snapshot);
    void this.loadAurora(snapshot);
  }

  private renderSky(snapshot: WeatherSnapshot): void {
    const currentMoon = moonInfo();
    const fullMoon = nextFullMoon();
    const daysToFull = Math.max(1, Math.ceil((fullMoon.getTime() - Date.now()) / 86_400_000));
    const week = moonWeek();
    const threshold = auroraKpThreshold(snapshot.city.lat);
    const aurora = this.aurora;
    const auroraPossible = aurora != null && aurora.maxKp >= threshold;
    const peak = aurora?.peakTime ? new Date(`${aurora.peakTime}Z`) : null;
    const phenomena = this.atmosphericPhenomena(snapshot);
    const twilight = twilightHighlights(snapshot, this.language);
    const skyReference = Number.isFinite(Date.parse(snapshot.current.time)) ? new Date(snapshot.current.time) : new Date();
    const planets = visiblePlanetFacts(snapshot, this.language, skyReference);
    const nearestPlanet = planets[0];
    const skyEvents = astronomyEvents(snapshot, this.language, skyReference);

    this.setPanel('sky', `
      <div class="section-heading"><div><small>${this.s('moonAndAtmosphere')}</small><h2>${this.s('skyAbove')} ${escapeHtml(snapshot.city.name)}</h2></div><span class="quality-pill neutral">7 ${this.s('sevenDays')}</span></div>
      <div class="moon-hero">
        <span class="moon-glyph moon-glyph-large phase-${currentMoon.phase}" aria-hidden="true"><i></i></span>
        <div><small>${this.s('todayPhase')}</small><h3>${moonPhaseLabel(currentMoon.phase, this.language)}</h3><p>${this.s('illumination')} ${currentMoon.illuminationPct}% · ${this.s('ageLabel')} ${currentMoon.ageDays.toFixed(1)} ${this.s('daysShort')}</p></div>
      </div>
      <div class="full-moon-card"><span class="moon-glyph phase-full"><i></i></span><div><small>${this.s('nextFullMoon')}</small><strong>${escapeHtml(fullMoon.toLocaleDateString(localeFor(this.language), { weekday: 'long', day: 'numeric', month: 'long' }))}</strong><p>${str('daysUntilFull', this.language).replace('{n}', String(daysToFull))}</p></div></div>
      <div class="moon-week" aria-label="${this.s('moonWeekLabel')}">${week.map((moon, index) => `
        <article><small>${index === 0 ? this.s('todayAria') : moon.date.toLocaleDateString(localeFor(this.language), { weekday: 'short' }).replace('.', '')}</small><span class="moon-glyph phase-${moon.phase}"><i></i></span><strong>${moon.illuminationPct}%</strong><em>${escapeHtml(moonPhaseLabel(moon.phase, this.language))}</em></article>`).join('')}</div>
      <div class="sky-subheading"><div><small>${this.s('goldenHour')}</small><h3>${this.s('sunrisesAndSunsets')}</h3></div><span>${this.s('todayTomorrow')}</span></div>
      <div class="twilight-grid">${twilight.map((item) => `
        <article class="twilight-card ${item.kind} quality-${Math.min(9, item.score)}"><span>${item.icon}</span><div><small>${escapeHtml(item.dayLabel)} · ${escapeHtml(item.timeLabel)}</small><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.reason)}</p></div></article>`).join('')}</div>
      <p class="source-note">${this.s('twilightSourceNote')}</p>
      <div class="sky-subheading"><div><small>${this.s('auroraActivity')}</small><h3>${this.s('noaaSwpcForecast')}</h3></div><span>${aurora ? `Kp ${aurora.maxKp.toFixed(1)}` : 'Kp —'}</span></div>
      <div class="aurora-card ${auroraPossible ? 'possible' : ''}">
        <span class="aurora-animation"><i></i><b></b></span>
        <div>${aurora ? `
          <strong>${auroraPossible ? this.s('auroraPossible') : this.s('auroraLowChance')}</strong>
          <p>${this.s('forecastMaximum')}: Kp ${aurora.maxKp.toFixed(1)}, ${this.s('latitudeThreshold')} ${Math.abs(snapshot.city.lat).toFixed(1)}°: Kp ${threshold}. ${peak ? `${this.s('peakWord')}: ${peak.toLocaleString(localeFor(this.language), { weekday: 'short', hour: '2-digit', minute: '2-digit' })}.` : ''}</p>
        ` : this.auroraStatus === 'error'
          ? `<strong>${this.s('noaaUnavailable')}</strong><p>${this.s('noaaRetryHint')}</p>`
          : `<strong>${this.s('auroraLoading')}</strong><p>${this.s('auroraLoadingNote')}</p>`}</div>
      </div>
      <div class="sky-subheading"><div><small>${this.s('possiblePhenomena')}</small><h3>${this.s('nextSevenDays')}</h3></div></div>
      <div class="phenomena-list">${phenomena.map((item) => `<article><span>${item.icon}</span><div><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.detail)}</p></div><time>${escapeHtml(item.date)}</time></article>`).join('')}</div>
      <div class="sky-subheading"><div><small>${this.s('astronomyHighlights')}</small><h3>${this.s('whatToLookFor')}</h3></div><span>${this.s('forThisLocation')}</span></div>
      ${nearestPlanet ? `<article class="nearest-planet-card"><span>${nearestPlanet.icon}</span><div><small>${this.s('nearestVisible24h')}</small><strong>${escapeHtml(nearestPlanet.name)}</strong><p>${str('planetDistanceDetail', this.language)
        .replace('{km}', nearestPlanet.distanceMillionKm.toFixed(1))
        .replace('{au}', nearestPlanet.distanceAu.toFixed(2))
        .replace('{time}', formatPlanetBestTime(nearestPlanet, snapshot, this.language))
        .replace('{alt}', String(Math.round(nearestPlanet.altitudeDeg)))}</p></div></article>` : `<div class="medical-note">${this.s('noVisiblePlanets')}</div>`}
      <div class="space-events">${skyEvents.map((event) => `<article><span>${event.icon}</span><div><strong>${escapeHtml(event.title)}</strong><p>${escapeHtml(event.detail)}</p></div></article>`).join('')}</div>
      <p class="source-note">${this.s('skySourceNote')}</p>
      <p class="source-note">${this.s('auroraSourceNote')}</p>`);
  }

  private atmosphericPhenomena(snapshot: WeatherSnapshot): Array<{ icon: string; title: string; detail: string; date: string }> {
    const results: Array<{ icon: string; title: string; detail: string; date: string }> = [];
    const days = snapshot.daily.slice(0, 7);
    const add = (day: DayPoint, icon: string, titleKey: string, detailKey: string): void => {
      const title = str(titleKey, this.language);
      if (results.some((item) => item.title === title)) return;
      results.push({
        icon,
        title,
        detail: str(detailKey, this.language),
        date: formatShortDate(`${day.date}T12:00:00`, this.language),
      });
    };
    for (const day of days) {
      if ((day.condition === 'rain' || day.condition === 'drizzle') && day.precipProbPct >= 25 && day.precipProbPct <= 85) {
        add(day, '◒', 'phenRainbow', 'phenRainbowDetail');
      }
      if (day.condition === 'thunderstorm') add(day, 'ϟ', 'phenThunder', 'phenThunderDetail');
      if (day.condition === 'fog') add(day, '≋', 'phenFog', 'phenFogDetail');
      if (day.condition === 'snow' || day.condition === 'heavy-snow' || day.condition === 'sleet') add(day, '✣', 'phenWintry', 'phenWintryDetail');
      if ((day.condition === 'clear' || day.condition === 'partly-cloudy') && day.precipProbPct < 20) {
        add(day, '✦', 'phenWindow', 'phenWindowDetail');
      }
    }
    if (results.length === 0 && days[0]) {
      add(days[0], '◎', 'phenQuiet', 'phenQuietDetail');
    }
    return results.slice(0, 4);
  }

  private async loadAurora(snapshot: WeatherSnapshot): Promise<void> {
    const generation = ++this.astroGeneration;
    this.auroraStatus = 'loading';
    try {
      const aurora = await fetchAuroraForecast();
      if (generation !== this.astroGeneration || this.lastSnapshot !== snapshot) return;
      this.aurora = aurora;
      this.auroraStatus = 'ready';
      this.renderSky(snapshot);
    } catch {
      if (generation !== this.astroGeneration || this.lastSnapshot !== snapshot) return;
      this.aurora = null;
      this.auroraStatus = 'error';
      this.renderSky(snapshot);
    }
  }

  private renderHoroscope(): void {
    const sign = ZODIAC.find((item) => item.id === this.selectedSign) ?? zodiacForDate();
    const dateLabel = this.horoscopeDate
      ? new Date(`${this.horoscopeDate}T12:00:00`).toLocaleDateString(localeFor(this.language), { weekday: 'long', day: 'numeric', month: 'long' })
      : new Date().toLocaleDateString(localeFor(this.language), { weekday: 'long', day: 'numeric', month: 'long' });
    this.setPanel('horoscope', `
      <div class="section-heading"><div><small>${this.s('dailyHoroscope')}</small><h2>${this.s('cosmicForecast')}</h2></div><span class="quality-pill neutral">${escapeHtml(dateLabel)}</span></div>
      <div class="zodiac-picker" aria-label="${this.s('chooseZodiac')}">${ZODIAC.map((item) => `
        <button class="${item.id === sign.id ? 'active' : ''}" data-zodiac="${item.id}" type="button"><span>${item.icon}</span><small>${escapeHtml(zodiacLabel(item, this.language))}</small></button>`).join('')}</div>
      <div class="horoscope-card">
        <div class="zodiac-orbit"><span>${sign.icon}</span><i></i></div>
        <div><small class="selected-zodiac-name">${escapeHtml(zodiacLabel(sign, this.language))} <span>(${escapeHtml(zodiacDateRange(sign, this.language))})</span></small><h3>${this.s('horoscopeForToday')}</h3>
          ${this.horoscopeLoading ? `<p class="horoscope-loading">${this.s('readingStars')}</p>` : ''}
          ${this.horoscopeError ? `<p>${escapeHtml(this.horoscopeError)}</p>` : ''}
          ${this.horoscopeText ? `<p>${escapeHtml(this.horoscopeText)}</p>` : ''}
        </div>
      </div>
      ${this.horoscopeError ? `<button class="retry-button" data-action="retry-horoscope" type="button">↻ ${this.s('retry')}</button>` : ''}
      ${this.horoscopeStale ? `<div class="medical-note">${this.s('horoscopeStaleNote')}</div>` : ''}
      <p class="source-note">${this.s('horoscopeSourceNote')}</p>`);
  }

  private selectZodiac(sign: ZodiacSign): void {
    if (!ZODIAC.some((item) => item.id === sign)) return;
    this.selectedSign = sign;
    try { localStorage.setItem(ZODIAC_KEY, sign); } catch { /* no-op */ }
    const icon = this.root.querySelector<HTMLElement>('#zodiac-tab-icon');
    const definition = ZODIAC.find((item) => item.id === sign);
    if (icon && definition) icon.textContent = definition.icon;
    this.horoscopeText = '';
    this.horoscopeError = '';
    this.renderHoroscope();
    void this.loadHoroscope();
  }

  private async loadHoroscope(): Promise<void> {
    const generation = ++this.horoscopeGeneration;
    this.horoscopeLoading = true;
    this.horoscopeError = '';
    this.renderHoroscope();
    try {
      const result = await getHoroscope(this.selectedSign, this.language);
      if (generation !== this.horoscopeGeneration) return;
      this.horoscopeText = result.text;
      this.horoscopeDate = result.date;
      this.horoscopeStale = result.stale;
    } catch {
      if (generation !== this.horoscopeGeneration) return;
      this.horoscopeError = this.s('horoscopeLoadFailed');
    } finally {
      if (generation === this.horoscopeGeneration) {
        this.horoscopeLoading = false;
        this.renderHoroscope();
      }
    }
  }

  private retryHoroscope(): void {
    void this.loadHoroscope();
  }

  private metric(icon: string, label: string, value: string, detail: string): string {
    return `<article class="metric-card"><span>${icon}</span><div><small>${label}</small><strong>${value}</strong><em>${detail}</em></div></article>`;
  }

  private sensitivity(kind: string, icon: string, name: string, label: string, value: number, reading: string): string {
    return `<article class="sensitivity"><span class="sensitivity-icon ${kind}"><i></i><b>${icon}</b></span><div class="sensitivity-copy"><div><strong>${name}</strong><span>${reading}</span></div><div class="meter"><i style="width:${Math.max(5, value)}%"></i></div><small>${label}</small></div></article>`;
  }

  private temperatureChart(hours: HourPoint[]): string {
    if (hours.length < 2) return `<p>${this.s('notEnoughChartData')}</p>`;
    const values = hours.map((item) => item.tempC);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = Math.max(1, max - min);
    const step = 64;
    const width = Math.max(560, (values.length - 1) * step + 48);
    const baseline = 125;
    const height = 158;
    const coords = values.map((value, i) => ({ x: 24 + i * step, y: 104 - ((value - min) / range) * 70, value }));
    const points = coords.map((point) => `${point.x},${point.y}`).join(' ');
    const guides = coords.map((point, i) => `<line x1="${point.x}" y1="${point.y + 5}" x2="${point.x}" y2="${baseline}" class="chart-guide"/><circle cx="${point.x}" cy="${point.y}" r="4" class="chart-point"/><text x="${point.x}" y="${point.y - 10}" class="chart-temp">${Math.round(point.value)}°</text><text x="${point.x}" y="${baseline + 22}" class="chart-hour">${i === 0 ? this.s('now') : formatHour(hours[i].time, this.language)}</text>`).join('');
    return `<div class="chart-scroll"><svg class="temp-chart" style="width:${width}px" viewBox="0 0 ${width} ${height}" role="img" aria-label="${this.s('chartAria')}"><polyline points="${points}" class="chart-line"/>${guides}</svg></div>`;
  }

  private advice(snapshot: WeatherSnapshot): string {
    const c = snapshot.current;
    if (c.condition === 'thunderstorm') return this.s('adviceThunderstorm');
    if (c.condition === 'heavy-rain') return this.s('adviceHeavyRain');
    if (c.condition === 'heavy-snow') return this.s('adviceHeavySnow');
    if (c.condition === 'rain' || c.condition === 'drizzle' || c.precipMm > 0) return this.s('adviceRain');
    if (c.condition === 'snow' || c.condition === 'sleet') return this.s('adviceSnow');
    if (c.condition === 'fog') return this.s('adviceFog');
    if ((c.uvIndex ?? 0) >= 6) return this.s('adviceUv');
    if (c.windKmh > 40) return this.s('adviceWind');
    if (c.tempC < 3) return this.s('adviceCold');
    return this.s('adviceDefault');
  }

  private cloudLabel(value: number): string {
    if (value <= 12) return this.s('cloudFullSun');
    if (value <= 45) return this.s('cloudMostlySunny');
    if (value <= 88) return this.s('cloudBehind');
    return this.s('cloudOvercast');
  }

  private animatedWeather(condition: WeatherCondition, cloudCover?: number, time?: string, daily: DayPoint[] = []): string {
    let kind = 'cloud-high';
    if (condition === 'thunderstorm') kind = 'thunder';
    else if (condition === 'rain' || condition === 'heavy-rain' || condition === 'drizzle') kind = 'rain';
    else if (condition === 'snow' || condition === 'heavy-snow' || condition === 'sleet') kind = 'snow';
    else if (condition === 'fog') kind = 'fog';
    else {
      const cover = cloudCover ?? (condition === 'clear' ? 5 : condition === 'partly-cloudy' ? 45 : condition === 'cloudy' ? 78 : 100);
      const night = time ? isNightTime(time, daily) : false;
      if (night && cover <= 18) kind = 'moon-clear';
      else if (night && cover <= 55) kind = 'moon-low';
      else if (night && cover <= 88) kind = 'moon-mid';
      else if (cover <= 12) kind = 'sunny';
      else if (cover <= 45) kind = 'cloud-low';
      else if (cover <= 88) kind = 'cloud-mid';
    }
    return `<span class="weather-anim ${kind}" aria-label="${escapeHtml(conditionLabel(condition, this.language))}"><i class="sun-rays"></i><i class="sun-disc"></i><i class="moon-weather"></i><i class="night-star"></i><i class="cloud-shape"></i><i class="rain-lines"><b></b><b></b><b></b></i><i class="lightning">ϟ</i><i class="snowflakes">✣ · ✣</i><i class="fog-lines">≋</i></span>`;
  }

  private pressureLabel(value: number): string {
    if (value < 995) return this.s('pressureVeryLow');
    if (value < 1008) return this.s('pressureLow');
    if (value > 1028) return this.s('pressureHigh');
    return this.s('pressureStable');
  }

  private uvLabel(value?: number): string {
    if (value == null) return this.s('uvNoData');
    if (value < 3) return this.s('uvLow');
    if (value < 6) return this.s('uvModerate');
    if (value < 8) return this.s('uvHigh');
    return this.s('uvVeryHigh');
  }

  private meteopathScore(snapshot: WeatherSnapshot): { value: number; label: string; description: string } {
    const c = snapshot.current;
    let value = 1;
    value += Math.min(3, Math.round(Math.abs(c.pressureHpa - 1013) / 8));
    if (c.humidityPct > 75) value += 2;
    if (c.windKmh > 30) value += 2;
    if (c.precipMm > 0 || c.condition === 'thunderstorm') value += 2;
    value = Math.min(10, value);
    if (value <= 3) return { value, label: this.s('meteopathLow'), description: this.s('meteopathLowDesc') };
    if (value <= 6) return { value, label: this.s('meteopathModerate'), description: this.s('meteopathModerateDesc') };
    return { value, label: this.s('meteopathElevated'), description: this.s('meteopathElevatedDesc') };
  }

  private setPanel(id: Section, html: string): void {
    const panel = this.root.querySelector<HTMLElement>(`[data-panel="${id}"]`);
    if (panel) panel.innerHTML = html;
  }

  /** Renders the free retro game shelf: TOP 10 legal/free picks per platform. */
  private renderGames(): void {
    this.setPanel('games', `
      <div class="section-heading"><div><small>${this.s('freeGames')}</small><h2>${this.s('freeGamesHeading')}</h2></div></div>
      <p class="games-intro">${this.s('freeGamesIntro')}</p>
      <div class="games-platforms">${FREE_GAME_PLATFORMS.map((platform) => `
        <article class="games-platform">
          <header><span class="platform-icon" aria-hidden="true">${platform.icon}</span><h3>${escapeHtml(platformLabel(platform, this.language))}</h3></header>
          <ul class="games-list">${platform.games.map((game, index) => `
            <li>
              <div class="game-rank">${index + 1}</div>
              <div class="game-info">
                <strong>${escapeHtml(game.title)}</strong>
                <small>${escapeHtml(game.author)} · ${escapeHtml(gameDescription(game, this.language))}</small>
              </div>
              <a class="game-download" href="${escapeHtml(game.url)}" target="_blank" rel="noopener noreferrer">${this.s('downloadGame')} ↗</a>
            </li>`).join('')}</ul>
        </article>`).join('')}</div>
      <p class="source-note">${this.s('openSourceNote')}</p>`);
  }

  private showSection(section: Section): void {
    this.root.querySelectorAll<HTMLElement>('[data-section]').forEach((el) => el.classList.toggle('active', el.dataset.section === section));
    this.root.querySelectorAll<HTMLElement>('[data-panel]').forEach((el) => el.classList.toggle('active', el.dataset.panel === section));
    if (section === 'horoscope' && !this.horoscopeText && !this.horoscopeLoading) void this.loadHoroscope();
    if (section === 'games') this.renderGames();
  }

  private setBusy(busy: boolean): void {
    this.root.classList.toggle('is-loading', busy);
    this.root.querySelectorAll<HTMLButtonElement>('[data-action="refresh"]').forEach((button) => { button.disabled = busy; });
  }

  private updateConnectionState(): void {
    const offline = !navigator.onLine;
    this.root.classList.toggle('is-offline', offline);
    if (!offline) return;
    const updated = this.root.querySelector<HTMLElement>('#updated-label');
    const remembered = readLastSnapshot();
    if (updated && remembered) updated.textContent = `OFFLINE · ${this.s('savedLabel')} ${formatHour(remembered.fetchedAt, this.language)}`;
  }

  private openSheet(id: string): void {
    this.closeSheets();
    const sheet = this.root.querySelector<HTMLElement>(`#${id}`);
    const backdrop = this.root.querySelector<HTMLElement>('.sheet-backdrop');
    if (!sheet || !backdrop) return;
    backdrop.hidden = false;
    requestAnimationFrame(() => { sheet.classList.add('open'); backdrop.classList.add('open'); });
    sheet.setAttribute('aria-hidden', 'false');
    if (id === 'search-sheet') window.setTimeout(() => this.root.querySelector<HTMLInputElement>('#city-search')?.focus(), 250);
  }

  private closeSheets(): void {
    this.root.querySelectorAll<HTMLElement>('.sheet').forEach((sheet) => { sheet.classList.remove('open'); sheet.setAttribute('aria-hidden', 'true'); });
    const backdrop = this.root.querySelector<HTMLElement>('.sheet-backdrop');
    if (backdrop) {
      backdrop.classList.remove('open');
      window.setTimeout(() => { if (!backdrop.classList.contains('open')) backdrop.hidden = true; }, 250);
    }
  }

  private searchResults: City[] = [];

  private async search(query: string): Promise<void> {
    const hint = this.root.querySelector<HTMLElement>('#search-hint');
    const list = this.root.querySelector<HTMLElement>('#search-results');
    const q = query.trim();
    const generation = ++this.searchGeneration;
    if (!list || !hint) return;
    if (q.length < 2) { hint.textContent = this.s('searchHint'); list.innerHTML = ''; return; }
    hint.textContent = this.s('searching');
    try {
      const cities = await this.weather.searchCities(q, this.city.country);
      if (generation !== this.searchGeneration) return;
      this.searchResults = cities.slice(0, 8);
      hint.textContent = cities.length ? `${cities.length} ${this.s('placesFound')}` : this.s('noResults');
      list.innerHTML = this.searchResults.map((city, i) => `<button data-city-index="${i}" type="button"><span class="result-pin">◆</span><div><strong>${escapeHtml(city.name)}</strong><small>${escapeHtml([city.admin, city.country].filter(Boolean).join(', '))}</small></div><b>›</b></button>`).join('');
    } catch {
      if (generation === this.searchGeneration) hint.textContent = this.s('searchFailed');
    }
  }

  private chooseSearchResult(index: number): void {
    const city = this.searchResults[index];
    if (city) void this.loadCity(city);
  }

  private async useGps(): Promise<void> {
    if (!navigator.geolocation) { this.showToast(this.s('gpsUnsupported')); return; }
    this.showToast(this.s('findingLocation'));
    try {
      const point = await new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 }));
      const city = await this.weather.reverseGeocode({ lat: point.coords.latitude, lon: point.coords.longitude });
      await this.loadCity(city);
      this.showToast(`${this.s('setTo')}: ${city.name}`);
    } catch {
      this.showToast(this.s('locationDenied'));
    }
  }

  private useVoice(): void {
    if (!speechService.supported) { this.showToast(this.s('voiceUnavailable')); return; }
    this.openSheet('search-sheet');
    this.showToast(this.s('sayPlacePrompt'));
    speechService.listen({
      onState: () => undefined,
      onTranscript: (transcript) => {
        const place = extractPlace(transcript) || transcript;
        const input = this.root.querySelector<HTMLInputElement>('#city-search');
        if (input) input.value = place;
        void this.search(place);
      },
      onError: (message) => this.showToast(message),
    }, this.language);
  }

  private applySkin(skin: Skin): void {
    this.skin = skin;
    this.root.dataset.skin = skin;
    try { localStorage.setItem(THEME_KEY, skin); } catch { /* no-op */ }
    this.root.querySelectorAll<HTMLElement>('[data-skin]').forEach((button) => button.classList.toggle('active', button.dataset.skin === skin));
  }

  private showToast(message: string): void {
    const toast = this.root.querySelector<HTMLElement>('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2800);
  }
}
