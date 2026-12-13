/** Saving the transcription: the work in progress (one slot) and the notepad, a list of named melodies. Strict reading, never a crash. */
import { parseMelody, type Melody } from '../core/transcribe';
import type { KeyValueStorage } from './settings';

export const TRANSCRIBE_WORK_KEY = 'counterpoint-trainer.transcribe';
export const NOTEPAD_KEY = 'counterpoint-trainer.melodies';
export const MAX_NOTES = 100;
export const MAX_NAME = 40;

export interface NoteEntry {
  readonly id: string;
  readonly name: string;
  /** ISO date. */
  readonly date: string;
  readonly melody: Melody;
}

function read(storage: KeyValueStorage, key: string): unknown {
  try {
    const raw = storage.getItem(key);
    return raw === null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function write(storage: KeyValueStorage, key: string, value: unknown): boolean {
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const loadTranscribeWork = (storage: KeyValueStorage): Melody | undefined => parseMelody(read(storage, TRANSCRIBE_WORK_KEY));
export const saveTranscribeWork = (storage: KeyValueStorage, melody: Melody): boolean => write(storage, TRANSCRIBE_WORK_KEY, melody);

/** Forgets the melody being worked on. */
export const clearTranscribeWork = (storage: KeyValueStorage): boolean => write(storage, TRANSCRIBE_WORK_KEY, null);

export function loadNotepad(storage: KeyValueStorage): NoteEntry[] {
  const data = read(storage, NOTEPAD_KEY);
  if (!Array.isArray(data)) return [];
  const list: NoteEntry[] = [];
  for (const entry of data) {
    if (typeof entry !== 'object' || entry === null) continue;
    const { id, name, date, melody } = entry as Record<string, unknown>;
    const parsed = parseMelody(melody);
    if (typeof id !== 'string' || typeof name !== 'string' || typeof date !== 'string' || !parsed) continue;
    list.push({ id, name: name.slice(0, MAX_NAME), date, melody: parsed });
  }
  return list.slice(0, MAX_NOTES);
}

export const saveNotepad = (storage: KeyValueStorage, list: readonly NoteEntry[]): boolean => write(storage, NOTEPAD_KEY, list.slice(0, MAX_NOTES));

/** A name nobody else in the list has: "Melody", "Melody 2"... when the wanted one is taken or empty. */
export function freeName(list: readonly NoteEntry[], wanted: string, fallback: string): string {
  const base = (wanted.trim() || fallback).slice(0, MAX_NAME);
  const taken = new Set(list.map((entry) => entry.name.toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let n = 2; ; n++) {
    const candidate = `${base.slice(0, MAX_NAME - 4)} ${n}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}
