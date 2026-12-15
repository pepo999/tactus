/**
 * The exercises being written, saved between sessions: one slot for each
 * combination of species and number of voices, so going back to a menu entry brings
 * back what was there. Reading is forgiving (a damaged slot is dropped, the others
 * stay); the storage is injectable so tests can use a fake.
 */
import type { Species } from '../core';
import { DEFAULT_STYLE, type CounterpointStyle } from '../rules/style';
import type { EditorState } from './editor/model';
import type { CanonEditorState } from './editor/canon';
import { parseEditorState, serializeEditor } from './editor/serialize';
import { parseCanon, serializeCanon } from './editor/serializeCanon';
import type { KeyValueStorage } from './settings';

export const WORK_STORAGE_KEY = 'counterpoint-trainer.work';

/** What the screen needs to come back to: the exercise (its cantus firmus holds the mode and tonic). */
export interface SavedWork {
  readonly editor: EditorState;
}

export type WorkSlots = Readonly<Record<string, SavedWork>>;

/** One slot for each style, species and number of voices; the modal keys are the old ones (`2:3`), the tonal ones start with `tonal:`. */
export function slotKey(species: Species, voices: 2 | 3 | 4, style: CounterpointStyle = DEFAULT_STYLE, mixed = false): string {
  if (mixed) return `${style === 'tonal' ? 'tonal:' : ''}mixed:${voices}`;
  return style === 'tonal' ? `tonal:${species}:${voices}` : `${species}:${voices}`;
}

export function parseWork(data: unknown): WorkSlots {
  const slots: Record<string, SavedWork> = {};
  if (typeof data !== 'object' || data === null) return slots;
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    if (typeof value !== 'object' || value === null) continue;
    const { editor } = value as { editor?: unknown }; // older saves also had a tonality index: ignored
    const state = parseEditorState(editor);
    if (!state) continue;
    // a tonal slot always holds a tonal editor (saves from before the style was stored in the editor get it here)
    const mixed = state.mixed !== undefined;
    if (key === slotKey(state.species, state.voices, 'tonal', mixed)) slots[key] = { editor: { ...state, style: 'tonal' } };
    else if (!mixed && key === slotKey(state.species, state.voices, 'modal') && state.style === undefined) slots[key] = { editor: state };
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
export function saveWorkSlot(storage: KeyValueStorage, slots: WorkSlots, work: SavedWork, style: CounterpointStyle = DEFAULT_STYLE): { slots: WorkSlots; saved: boolean } {
  const next = { ...slots, [slotKey(work.editor.species, work.editor.voices, style, work.editor.mixed !== undefined)]: work };
  try {
    const plain = Object.fromEntries(Object.entries(next).map(([key, value]) => [key, { editor: serializeEditor(value.editor) }]));
    storage.setItem(WORK_STORAGE_KEY, JSON.stringify(plain));
    return { slots: next, saved: true };
  } catch {
    return { slots: next, saved: false };
  }
}

// ---------------------------------------------------------------- harmony (one slot: the exercise being written)

export const HARMONY_STORAGE_KEY = 'counterpoint-trainer.harmony';

/** The harmony exercise saved last, or undefined (nothing saved, or damaged: dropped, never a crash). */
export function loadHarmonyWork(storage: KeyValueStorage): EditorState | undefined {
  try {
    const raw = storage.getItem(HARMONY_STORAGE_KEY);
    const state = raw === null ? undefined : parseEditorState(JSON.parse(raw));
    return state && state.voices === 4 && state.species === 1 && state.keepRegister ? state : undefined;
  } catch {
    return undefined;
  }
}

export function saveHarmonyWork(storage: KeyValueStorage, state: EditorState): boolean {
  try {
    storage.setItem(HARMONY_STORAGE_KEY, JSON.stringify(serializeEditor(state)));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- canon (one slot: the exercise being written)

export const CANON_STORAGE_KEY = 'counterpoint-trainer.canon';
/** Two voices keep the old key; three and four voices have a slot each (with or without a given cantus firmus: it is a setting of the canon). */
const canonKey = (voices: number): string => (voices === 2 ? CANON_STORAGE_KEY : `${CANON_STORAGE_KEY}.${voices}`);
/** The slots of the canon over a cantus firmus before it became a setting (by the number of imitating voices). */
const legacyCantusKey = (voices: number): string => (voices === 3 ? `${CANON_STORAGE_KEY}.cf` : `${CANON_STORAGE_KEY}.cf3`);

/** The number of voices of a saved canon, the given cantus firmus included. */
export const canonVoiceCount = (state: CanonEditorState): number => state.more.length + (state.spec.cantus !== undefined ? 3 : 2);

/** The canon saved last for this number of voices, or undefined (nothing saved, or damaged: dropped, never a crash). */
export function loadCanonWork(storage: KeyValueStorage, voices = 2): CanonEditorState | undefined {
  const read = (key: string): CanonEditorState | undefined => {
    try {
      const raw = storage.getItem(key);
      const state = raw === null ? undefined : parseCanon(JSON.parse(raw));
      return state && canonVoiceCount(state) === voices ? state : undefined;
    } catch {
      return undefined;
    }
  };
  return read(canonKey(voices)) ?? (voices > 2 ? read(legacyCantusKey(voices)) : undefined);
}

export function saveCanonWork(storage: KeyValueStorage, state: CanonEditorState): boolean {
  try {
    storage.setItem(canonKey(canonVoiceCount(state)), JSON.stringify(serializeCanon(state)));
    return true;
  } catch {
    return false;
  }
}
