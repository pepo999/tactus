/** The language of the texts of the app. Italian is the first one; English is the second. */
export type Language = 'it' | 'en';
export const LANGUAGES: readonly Language[] = ['it', 'en'];
export const DEFAULT_LANGUAGE: Language = 'it';

/** The language of the phone or browser, when the user has not chosen one: Italian for Italian devices, English for the others. */
export function detectLanguage(): Language {
  const name = typeof window !== 'undefined' ? window.navigator?.language : undefined;
  return name === undefined || name.toLowerCase().startsWith('it') ? 'it' : 'en';
}

export const isLanguage = (value: unknown): value is Language => LANGUAGES.includes(value as Language);
