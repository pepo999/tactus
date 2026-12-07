/** Where the badges earned are kept (local storage). The rules are in `core/badges.ts`; a storage failure never stops the app. */
import { addThemeTime, awardBadges, EMPTY_BADGES, parseBadgeState, type BadgeState, type Earned, type ProgressEntry } from '../core';
import type { KeyValueStorage } from './settings';

export const BADGES_STORAGE_KEY = 'counterpoint-trainer.badges';

export function loadBadges(storage: KeyValueStorage = localStorage): BadgeState {
  try {
    const text = storage.getItem(BADGES_STORAGE_KEY);
    return text ? parseBadgeState(JSON.parse(text)) : EMPTY_BADGES;
  } catch {
    return EMPTY_BADGES;
  }
}

/** Gives the badges a new entry earns (the log already holds it) and saves them. Returns what was earned now. */
export function awardFor(log: readonly ProgressEntry[], entry: ProgressEntry, storage: KeyValueStorage = localStorage): Earned[] {
  const { state, awarded } = awardBadges(log, entry, loadBadges(storage), Date.now());
  saveBadges(state, storage);
  return awarded;
}

function saveBadges(state: BadgeState, storage: KeyValueStorage): void {
  try {
    storage.setItem(BADGES_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // not saved: the time is lost, the app goes on
  }
}

/** Adds seconds with a theme (for the Hippie badge). Returns what was earned now. */
export function addThemeSeconds(theme: string, seconds: number, storage: KeyValueStorage = localStorage): Earned[] {
  const { state, awarded } = addThemeTime(loadBadges(storage), theme, seconds, Date.now());
  saveBadges(state, storage);
  return awarded;
}

const CLOCK_SECONDS = 30;

/** Every half minute that the app is in view, the time goes to the theme in use (and the message shows when a badge comes of it). */
export function startThemeClock(currentTheme: () => string, onEarned: (earned: Earned[]) => void): void {
  setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    const earned = addThemeSeconds(currentTheme(), CLOCK_SECONDS);
    if (earned.length > 0) onEarned(earned);
  }, CLOCK_SECONDS * 1000);
}
