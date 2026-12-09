export type AppLanguage =
  | 'pl' | 'en' | 'de' | 'es' | 'fr' | 'it' | 'pt' | 'nl' | 'sv' | 'nb' | 'da' | 'fi' | 'cs' | 'uk' | 'ru';

export const SUPPORTED_LANGUAGES: readonly AppLanguage[] = [
  'pl', 'en', 'de', 'es', 'fr', 'it', 'pt', 'nl', 'sv', 'nb', 'da', 'fi', 'cs', 'uk', 'ru',
] as const;

/** BCP-47 locale used for dates and numbers in each app language. */
const LOCALES: Record<AppLanguage, string> = {
  pl: 'pl-PL',
  en: 'en-GB',
  de: 'de-DE',
  es: 'es-ES',
  fr: 'fr-FR',
  it: 'it-IT',
  pt: 'pt-PT',
  nl: 'nl-NL',
  sv: 'sv-SE',
  nb: 'nb-NO',
  da: 'da-DK',
  fi: 'fi-FI',
  cs: 'cs-CZ',
  uk: 'uk-UA',
  ru: 'ru-RU',
};

/** IETF language tags accepted by the Web Speech API, per app language. */
export const SPEECH_LOCALES: Record<AppLanguage, string> = {
  pl: 'pl-PL',
  en: 'en-US',
  de: 'de-DE',
  es: 'es-ES',
  fr: 'fr-FR',
  it: 'it-IT',
  pt: 'pt-PT',
  nl: 'nl-NL',
  sv: 'sv-SE',
  nb: 'nb-NO',
  da: 'da-DK',
  fi: 'fi-FI',
  cs: 'cs-CZ',
  uk: 'uk-UA',
  ru: 'ru-RU',
};

export function detectLanguage(): AppLanguage {
  const override = new URLSearchParams(location.search).get('lang')?.toLowerCase();
  if (override && (SUPPORTED_LANGUAGES as readonly string[]).includes(override)) return override as AppLanguage;
  // Match the device/browser language list, then fall back to English.
  const preferred = navigator.languages?.length ? navigator.languages : [navigator.language ?? 'en'];
  for (const raw of preferred) {
    const tag = (raw ?? '').toLowerCase();
    const base = tag.split('-')[0];
    // Norwegian: browsers may report nb-NO or nn-NO; both map to Norwegian.
    if (base === 'no' || base === 'nn') return 'nb';
    const match = (SUPPORTED_LANGUAGES as readonly string[]).find((code) => code === base);
    if (match) return match as AppLanguage;
  }
  return 'en';
}

export function localeFor(language: AppLanguage): string {
  return LOCALES[language];
}

/** Translate a UI string for the given language. */
export function tr(language: AppLanguage, translations: Partial<Record<AppLanguage, string>>): string {
  return translations[language] ?? translations.en ?? '';
}

export function formatHour(iso: string, language: AppLanguage): string {
  const parsed = new Date(iso);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleTimeString(localeFor(language), { hour: '2-digit', minute: '2-digit' });
  }
  return iso.match(/T(\d{2}):?(\d{2})?/)?.slice(1).filter(Boolean).join(':') ?? '--';
}

export function formatShortDate(date: Date | string, language: AppLanguage): string {
  const parsed = typeof date === 'string' ? new Date(date) : date;
  return parsed.toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' });
}
