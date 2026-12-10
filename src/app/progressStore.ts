/**
 * Where the progress log is kept (local storage) and the two ways to add to it: the first check of an exercise, and a plain
 * answer. The rules of what counts live in `core/progress.ts`; this only reads and writes. A storage failure never stops the app.
 */
import { alreadyRecorded, appendEntry, hashText, parseLog, type ProgressEntry } from '../core';
import type { Violation } from '../rules';
import { awardFor } from './badgeStore';
import { toastBadges } from './toast';
import type { EditorState } from './editor/model';
import type { KeyValueStorage } from './settings';

/** Sent on the document when an entry was recorded, so the menus can refresh their dots. */
export const PROGRESS_CHANGED = 'progress-changed';

export const PROGRESS_STORAGE_KEY = 'counterpoint-trainer.progress';

export function loadProgress(storage: KeyValueStorage = localStorage): ProgressEntry[] {
  try {
    const text = storage.getItem(PROGRESS_STORAGE_KEY);
    return text ? parseLog(JSON.parse(text)) : [];
  } catch {
    return [];
  }
}

function save(log: readonly ProgressEntry[], storage: KeyValueStorage): void {
  try {
    storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(log));
  } catch {
    // storage full or not allowed: the progress is lost, the exercise goes on
  }
}

export interface ProgressFields {
  readonly skill: string;
  readonly score: number;
  readonly passed: boolean;
  readonly items?: readonly string[];
  readonly errors?: readonly string[];
  readonly suggestions?: number;
  readonly errorMs?: number;
  readonly shortest?: number;
}

/** Records a check of an exercise, but only the first one of that exercise (`exercise` is its fingerprint). */
export function recordFirstCheck(fields: ProgressFields, exercise: string, storage: KeyValueStorage = localStorage): boolean {
  const log = loadProgress(storage);
  if (alreadyRecorded(log, fields.skill, exercise)) return false;
  recordEntry(log, { t: Date.now(), items: [], errors: [], ...fields, exercise }, storage);
  return true;
}

/** Records something with no exercise to remember: an answer to an interval question. */
export function recordAnswer(fields: ProgressFields, storage: KeyValueStorage = localStorage): void {
  recordEntry(loadProgress(storage), { t: Date.now(), items: [], errors: [], ...fields, exercise: '' }, storage);
}

/** Saves the new entry, gives the badges it earns (with a small message) and tells the menus the progress changed. */
function recordEntry(log: readonly ProgressEntry[], entry: ProgressEntry, storage: KeyValueStorage): void {
  const next = appendEntry(log, entry);
  save(next, storage);
  toastBadges(awardFor(next, entry, storage));
  if (typeof document !== 'undefined') document.dispatchEvent(new Event(PROGRESS_CHANGED));
}

export function clearProgress(storage: KeyValueStorage = localStorage): void {
  save([], storage);
  if (typeof document !== 'undefined') document.dispatchEvent(new Event(PROGRESS_CHANGED));
}

/** The exercise as a fingerprint: its cantus firmus (or melody) and arrangement, not what the user wrote. */
export function fingerprintOf(state: EditorState): string {
  // the same melody with and without decorations is two exercises (the flag is added only when on, so the old fingerprints stay)
  return hashText(JSON.stringify([state.cantus, state.species, state.voices, state.cantusVoice, state.active, ...(state.ornaments ? ['ornaments'] : [])]));
}

/** The rules that were broken (errors only, once each), for the weak spots. */
/** How many suggestions a check had. */
export const suggestionCount = (violations: readonly Violation[]): number => violations.filter((violation) => violation.severity === 'suggestion').length;

export function errorRules(violations: readonly Violation[]): string[] {
  return [...new Set(violations.filter((violation) => violation.severity === 'error').map((violation) => violation.ruleId))];
}
