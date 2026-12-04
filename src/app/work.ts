/**
 * The exercises being written, saved between sessions: one slot for each
 * combination of species and number of voices, so going back to a menu entry brings
 * back what was there. Reading is forgiving (a damaged slot is dropped, the others
 * stay); the storage is injectable so tests can use a fake.
 */
import type { Species } from '../core';
import type { EditorState } from './editor/model';
import { parseEditorState, serializeEditor } from './editor/serialize';
import type { KeyValueStorage } from './settings';

export const WORK_STORAGE_KEY = 'counterpoint-trainer.work';

/** What the screen needs to come back to: the exercise (its cantus firmus holds the mode and tonic). */
export interface SavedWork {
  readonly editor: EditorState;
}

export type WorkSlots = Readonly<Record<string, SavedWork>>;

export function slotKey(species: Species, voices: 2 | 3 | 4): string {
  return `${species}:${voices}`;
}

export function parseWork(data: unknown): WorkSlots {
  const slots: Record<string, SavedWork> = {};
  if (typeof data !== 'object' || data === null) return slots;
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    if (typeof value !== 'object' || value === null) continue;
    const { editor } = value as { editor?: unknown }; // older saves also had a tonality index: ignored
    const state = parseEditorState(editor);
    if (state && key === slotKey(state.species, state.voices)) {
      slots[key] = { editor: state };
    }
  }
  return slots;
}

export function loadWork(storage: KeyValueStorage): WorkSlots {
  try {
    const raw = storage.getItem(WORK_STORAGE_KEY);
    return raw === null ? {} : parseWork(JSON.parse(raw));
  } catch {
    return {};
  }
}

/** Puts one slot in the saved work. Returns the new slots, and whether the storage accepted them. */
export function saveWorkSlot(storage: KeyValueStorage, slots: WorkSlots, work: SavedWork): { slots: WorkSlots; saved: boolean } {
  const next = { ...slots, [slotKey(work.editor.species, work.editor.voices)]: work };
  try {
    const plain = Object.fromEntries(Object.entries(next).map(([key, value]) => [key, { editor: serializeEditor(value.editor) }]));
    storage.setItem(WORK_STORAGE_KEY, JSON.stringify(plain));
    return { slots: next, saved: true };
  } catch {
    return { slots: next, saved: false };
  }
}
