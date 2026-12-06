/**
 * The UI texts in the language chosen in the settings (`it` is the name it always had; it holds the English texts when English is
 * chosen). The language is read once when the app starts: changing it in the settings reloads the page.
 */
import type { Language } from './language';
import { loadSettings } from './settings';
import { english } from './strings.en';
import { italian, type Strings } from './strings.italian';

export type { Strings };

/** The language in use: the one saved in the settings, or the device's. */
export const language: Language = typeof localStorage === 'undefined' ? 'it' : loadSettings(localStorage).language;
export const it: Strings = language === 'en' ? english : italian;

/** A place in a score as it was written into the melody data ("batt. 1-8") in the language in use ("bb. 1-8"). */
export function localLocation(location: string): string {
  return language === 'en' ? location.replace(/^batt\./, 'bb.').replace('semplificata', 'simplified') : location;
}

/** The few authors of the melody data that are written in Italian ("Canto popolare tedesco"), in the language in use. */
const AUTHORS_EN: Readonly<Record<string, string>> = { 'Canto popolare tedesco': 'German folk song', 'Inno nazionale danese': 'Danish national anthem' };
export function localAuthor(author: string): string {
  return language === 'en' ? (AUTHORS_EN[author] ?? author) : author;
}
