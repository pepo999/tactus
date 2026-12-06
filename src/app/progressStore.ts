/**
 * Where the progress log is kept (local storage) and the two ways to add to it: the first check of an exercise, and a plain
 * answer. The rules of what counts live in `core/progress.ts`; this only reads and writes. A storage failure never stops the app.
 */
import { alreadyRecorded, appendEntry, hashText, parseLog, type ProgressEntry } from '../core';
import type { Violation } from '../rules';
import type { EditorState } from './editor/model';
import type { KeyValueStorage } from './settings';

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
  readonly errorMs?: number;
  readonly shortest?: number;
}

/** Records a check of an exercise, but only the first one of that exercise (`exercise` is its fingerprint). */
export function recordFirstCheck(fields: ProgressFields, exercise: string, storage: KeyValueStorage = localStorage): boolean {
  const log = loadProgress(storage);
  if (alreadyRecorded(log, fields.skill, exercise)) return false;
  save(appendEntry(log, { t: Date.now(), items: [], errors: [], ...fields, exercise }), storage);
  return true;
}

/** Records something with no exercise to remember: an answer to an interval question. */
export function recordAnswer(fields: ProgressFields, storage: KeyValueStorage = localStorage): void {
  save(appendEntry(loadProgress(storage), { t: Date.now(), items: [], errors: [], ...fields, exercise: '' }), storage);
}

export function clearProgress(storage: KeyValueStorage = localStorage): void {
  save([], storage);
}

/** The exercise as a fingerprint: its cantus firmus (or melody) and arrangement, not what the user wrote. */
export function fingerprintOf(state: EditorState): string {
  return hashText(JSON.stringify([state.cantus, state.species, state.voices, state.cantusVoice, state.active]));
}

/** The rules that were broken (errors only, once each), for the weak spots. */
export function errorRules(violations: readonly Violation[]): string[] {
  return [...new Set(violations.filter((violation) => violation.severity === 'error').map((violation) => violation.ruleId))];
}
