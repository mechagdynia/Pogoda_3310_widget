import type { AppLanguage } from '../i18n';

export type ZodiacSign =
  | 'aries' | 'taurus' | 'gemini' | 'cancer' | 'leo' | 'virgo'
  | 'libra' | 'scorpio' | 'sagittarius' | 'capricorn' | 'aquarius' | 'pisces';

export interface ZodiacDefinition {
  id: ZodiacSign;
  icon: string;
  pl: string;
  en: string;
  from: string;
  to: string;
}

export const ZODIAC: ZodiacDefinition[] = [
  { id: 'aries', icon: '♈', pl: 'Baran', en: 'Aries', from: '21.03', to: '19.04' },
  { id: 'taurus', icon: '♉', pl: 'Byk', en: 'Taurus', from: '20.04', to: '20.05' },
  { id: 'gemini', icon: '♊', pl: 'Bliźnięta', en: 'Gemini', from: '21.05', to: '20.06' },
  { id: 'cancer', icon: '♋', pl: 'Rak', en: 'Cancer', from: '21.06', to: '22.07' },
  { id: 'leo', icon: '♌', pl: 'Lew', en: 'Leo', from: '23.07', to: '22.08' },
  { id: 'virgo', icon: '♍', pl: 'Panna', en: 'Virgo', from: '23.08', to: '22.09' },
  { id: 'libra', icon: '♎', pl: 'Waga', en: 'Libra', from: '23.09', to: '22.10' },
  { id: 'scorpio', icon: '♏', pl: 'Skorpion', en: 'Scorpio', from: '23.10', to: '21.11' },
  { id: 'sagittarius', icon: '♐', pl: 'Strzelec', en: 'Sagittarius', from: '22.11', to: '21.12' },
  { id: 'capricorn', icon: '♑', pl: 'Koziorożec', en: 'Capricorn', from: '22.12', to: '19.01' },
  { id: 'aquarius', icon: '♒', pl: 'Wodnik', en: 'Aquarius', from: '20.01', to: '18.02' },
  { id: 'pisces', icon: '♓', pl: 'Ryby', en: 'Pisces', from: '19.02', to: '20.03' },
];

interface HoroscopeEntry { en: string; pl: string }
interface HoroscopeDataset {
  date: string;
  generatedAt: string;
  source: string;
  signs: Record<ZodiacSign, HoroscopeEntry>;
}

export interface HoroscopeResult {
  date: string;
  text: string;
  sign: ZodiacDefinition;
  source: string;
  stale: boolean;
}

const CACHE_KEY = 'pogoda3310:horoscopes:v1';

export function zodiacForDate(date = new Date()): ZodiacDefinition {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const edge = month * 100 + day;
  let sign: ZodiacSign = 'capricorn';
  if (edge >= 120 && edge <= 218) sign = 'aquarius';
  else if (edge >= 219 && edge <= 320) sign = 'pisces';
  else if (edge >= 321 && edge <= 419) sign = 'aries';
  else if (edge >= 420 && edge <= 520) sign = 'taurus';
  else if (edge >= 521 && edge <= 620) sign = 'gemini';
  else if (edge >= 621 && edge <= 722) sign = 'cancer';
  else if (edge >= 723 && edge <= 822) sign = 'leo';
  else if (edge >= 823 && edge <= 922) sign = 'virgo';
  else if (edge >= 923 && edge <= 1022) sign = 'libra';
  else if (edge >= 1023 && edge <= 1121) sign = 'scorpio';
  else if (edge >= 1122 && edge <= 1221) sign = 'sagittarius';
  return ZODIAC.find((item) => item.id === sign) ?? ZODIAC[0];
}

export function zodiacLabel(sign: ZodiacDefinition, language: AppLanguage): string {
  const labels: Record<ZodiacSign, Partial<Record<AppLanguage, string>>> = {
    aries: { pl: 'Baran', en: 'Aries', de: 'Widder', es: 'Aries', fr: 'Bélier', it: 'Ariete', pt: 'Áries', nl: 'Ram', sv: 'Väduren', nb: 'Væren', da: 'Væren', fi: 'Oinas', cs: 'Beran', uk: 'Овен', ru: 'Овен' },
    taurus: { pl: 'Byk', en: 'Taurus', de: 'Stier', es: 'Tauro', fr: 'Taureau', it: 'Toro', pt: 'Touro', nl: 'Stier', sv: 'Oxen', nb: 'Tyren', da: 'Tyren', fi: 'Härkä', cs: 'Býk', uk: 'Телець', ru: 'Телец' },
    gemini: { pl: 'Bliźnięta', en: 'Gemini', de: 'Zwillinge', es: 'Géminis', fr: 'Gémeaux', it: 'Gemelli', pt: 'Gémeos', nl: 'Tweeling', sv: 'Tvillingarna', nb: 'Tvillingene', da: 'Tvillingerne', fi: 'Kaksoset', cs: 'Blíženci', uk: 'Близнюки', ru: 'Близнецы' },
    cancer: { pl: 'Rak', en: 'Cancer', de: 'Krebs', es: 'Cáncer', fr: 'Cancer', it: 'Cancro', pt: 'Câncer', nl: 'Kreeft', sv: 'Kräftan', nb: 'Krepsen', da: 'Krabbens', fi: 'Rapu', cs: 'Rak', uk: 'Рак', ru: 'Рак' },
    leo: { pl: 'Lew', en: 'Leo', de: 'Löwe', es: 'Leo', fr: 'Lion', it: 'Leone', pt: 'Leão', nl: 'Leeuw', sv: 'Lejonet', nb: 'Løven', da: 'Løven', fi: 'Leijona', cs: 'Lev', uk: 'Лев', ru: 'Лев' },
    virgo: { pl: 'Panna', en: 'Virgo', de: 'Jungfrau', es: 'Virgo', fr: 'Vierge', it: 'Vergine', pt: 'Virgem', nl: 'Maagd', sv: 'Tjuven', nb: 'Jomfruen', da: 'Jomfruen', fi: 'Neitsyt', cs: 'Panna', uk: 'Діва', ru: 'Дева' },
    libra: { pl: 'Waga', en: 'Libra', de: 'Waage', es: 'Libra', fr: 'Balance', it: 'Bilancia', pt: 'Balança', nl: 'Weegschaal', sv: 'Vågen', nb: 'Vågen', da: 'Vågen', fi: 'Vaaka', cs: 'Váhy', uk: 'Terazy', ru: 'Весы' },
    scorpio: { pl: 'Skorpion', en: 'Scorpio', de: 'Skorpion', es: 'Escorpio', fr: 'Scorpion', it: 'Scorpione', pt: 'Escorpião', nl: 'Schorpioen', sv: 'Skorpionen', nb: 'Skorpionen', da: 'Skorpionen', fi: 'Skorppion', cs: 'Štír', uk: 'Скорпіон', ru: 'Скорпион' },
    sagittarius: { pl: 'Strzelec', en: 'Sagittarius', de: 'Schütze', es: 'Sagitario', fr: 'Sagittaire', it: 'Sagittario', pt: 'Sagitário', nl: 'Boogschutter', sv: 'Skytten', nb: 'Skytten', da: 'Skytten', fi: 'Jousimies', cs: 'Strelec', uk: 'Стрілець', ru: 'Стрелец' },
    capricorn: { pl: 'Koziorożec', en: 'Capricorn', de: 'Steinbock', es: 'Capricornio', fr: 'Capricorne', it: 'Capricorno', pt: 'Capricórnio', nl: 'Stenbuk', sv: 'Stenbocken', nb: 'Steinbukken', da: 'Stenbukken', fi: 'Kauris', cs: 'Kozoroh', uk: 'Kozirih', ru: 'Kozierog' },
    aquarius: { pl: 'Wodnik', en: 'Aquarius', de: 'Wassermann', es: 'Acuario', fr: 'Verseau', it: 'Acquario', pt: 'Aquário', nl: 'Waterman', sv: 'Vattumannen', nb: 'Vannmannen', da: 'Vandmanden', fi: 'Vesimies', cs: 'Vodnář', uk: 'Vodolij', ru: 'Vodoley' },
    pisces: { pl: 'Ryby', en: 'Pisces', de: 'Fische', es: 'Piscis', fr: 'Poissons', it: 'Pesci', pt: 'Peixes', nl: 'Vissen', sv: 'Fiskarna', nb: 'Fiskene', da: 'Fiskene', fi: 'Kalat', cs: 'Ryby', uk: 'Ryby', ru: 'Ryby' },
  };
  return labels[sign.id][language] ?? labels[sign.id].en ?? sign.en;
}

export function zodiacDateRange(sign: ZodiacDefinition, language: AppLanguage): string {
  if (language === 'pl') return `od ${sign.from} do ${sign.to}`;
  const localizedDate = (value: string): string => {
    const [day, month] = value.split('.').map(Number);
    const localeMap: Record<AppLanguage, string> = {
      pl: 'pl-PL', en: 'en-GB', de: 'de-DE', es: 'es-ES', fr: 'fr-FR', it: 'it-IT', pt: 'pt-PT',
      nl: 'nl-NL', sv: 'sv-SE', nb: 'nb-NO', da: 'da-DK', fi: 'fi-FI', cs: 'cs-CZ', uk: 'uk-UA', ru: 'ru-RU',
    };
    return new Date(Date.UTC(2024, month - 1, day)).toLocaleDateString(localeMap[language] ?? 'en-GB', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
  };
  return `${localizedDate(sign.from)} – ${localizedDate(sign.to)}`;
}

function isDataset(value: unknown): value is HoroscopeDataset {
  if (!value || typeof value !== 'object') return false;
  const data = value as Partial<HoroscopeDataset>;
  return typeof data.date === 'string' && typeof data.generatedAt === 'string' && !!data.signs;
}

/** Only cache datasets fresh enough to still be meaningful (<= 3 days old). */
function isCacheable(dataset: HoroscopeDataset): boolean {
  const ageMs = Date.now() - Date.parse(dataset.date);
  return Number.isFinite(ageMs) && ageMs <= 3 * 86_400_000;
}

async function loadDataset(signal?: AbortSignal): Promise<HoroscopeDataset> {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const url = new URL(`data/horoscopes.json?day=${today}`, document.baseURI);
    // Hard timeout: never hang forever on a stalled request.
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    if (signal) {
      if (signal.aborted) ctrl.abort();
      else signal.addEventListener('abort', () => ctrl.abort(), { once: true });
    }
    let response: Response;
    try {
      response = await fetch(url, { signal: ctrl.signal, cache: 'no-cache' });
    } finally {
      clearTimeout(timer);
    }
    if (!response.ok) throw new Error(`HOROSCOPE_DATA_${response.status}`);
    const dataset = await response.json() as unknown;
    if (!isDataset(dataset)) throw new Error('HOROSCOPE_DATA_INVALID');
    try {
      if (isCacheable(dataset)) localStorage.setItem(CACHE_KEY, JSON.stringify(dataset));
      else localStorage.removeItem(CACHE_KEY);
    } catch { /* no-op */ }
    return dataset;
  } catch (error) {
    // Offline / API down: fall back to the last fresh dataset we cached.
    // Stale caches are never served silently — the user sees a clear error.
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '') as unknown;
      if (isDataset(cached) && isCacheable(cached)) return cached;
    } catch { /* no cached dataset */ }
    throw error;
  }
}

export async function getHoroscope(signId: ZodiacSign, language: AppLanguage, signal?: AbortSignal): Promise<HoroscopeResult> {
  const dataset = await loadDataset(signal);
  const sign = ZODIAC.find((item) => item.id === signId) ?? zodiacForDate();
  const entry = dataset.signs[sign.id];
  if (!entry) throw new Error('HOROSCOPE_SIGN_MISSING');
  const today = new Date().toISOString().slice(0, 10);
  return {
    date: dataset.date,
    text: language === 'pl' ? (entry.pl || entry.en) : entry.en,
    sign,
    source: dataset.source,
    // Only treat as stale when data is older than yesterday — a one-day
    // gap (e.g. daily generator not yet run) is not a failure.
    stale: dataset.date < today && (new Date(today).getTime() - new Date(dataset.date).getTime()) > 2 * 86_400_000,
  };
}
