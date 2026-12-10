/** The saved options of the on-screen keyboard (owner's request, "Tastiera"). Pure; reading is forgiving, field by field. */

export type KeyColors = 'classic' | 'inverted' | 'theme';
export const KEY_COLORS: readonly KeyColors[] = ['classic', 'inverted', 'theme'];

/** Full-screen key width (px). With the real 6.4 ratio a width of 40 gives keys 256 px tall, which fits a landscape phone (about 360 px); 120 gives 768, for tablets. */
export const MIN_KEY_WIDTH = 30;
export const MAX_KEY_WIDTH = 120;
export const DEFAULT_KEY_WIDTH = 40;
/** Step of the full-screen "-" and "+" buttons. */
export const KEY_WIDTH_STEP = 5;
/** The default of an older version (a real-size key): it made keys taller than any phone screen, so it loads as the new default. */
const OLD_DEFAULT_KEY_WIDTH = 148;
/** The keyboard: A0 to C8 (MIDI numbers). */
export const LOWEST_KEY = 21;
export const HIGHEST_KEY = 108;
/** The first white key shown by default: C3. */
export const DEFAULT_FIRST_KEY = 48;

export interface KeyboardSettings {
  readonly colors: KeyColors;
  /** Note names on the keys. */
  readonly names: boolean;
  /** Width in px of a white key in full screen (the normal view has a fixed height, `NORMAL_KEY_HEIGHT`). */
  readonly fullKeyWidth: number;
  /** MIDI number of the leftmost white key shown. */
  readonly first: number;
  /** "Fast response": a smaller audio buffer for the keyboard (off by default; it may crackle and sound quieter on some phones). */
  readonly fast: boolean;
}

export const DEFAULT_KEYBOARD_SETTINGS: KeyboardSettings = { colors: 'classic', names: false, fullKeyWidth: DEFAULT_KEY_WIDTH, first: DEFAULT_FIRST_KEY, fast: false };

const WHITE_PITCH_CLASSES = new Set([0, 2, 4, 5, 7, 9, 11]);
export const isBlackKey = (midi: number): boolean => !WHITE_PITCH_CLASSES.has(((midi % 12) + 12) % 12);

export function parseKeyboardSettings(data: unknown): KeyboardSettings {
  const source = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  const width = source.fullKeyWidth;
  const first = source.first;
  let start = typeof first === 'number' && Number.isFinite(first) ? Math.round(first) : DEFAULT_FIRST_KEY;
  start = Math.min(HIGHEST_KEY, Math.max(LOWEST_KEY, start));
  if (isBlackKey(start)) start -= 1;
  return {
    colors: KEY_COLORS.find((value) => value === source.colors) ?? 'classic',
    names: source.names === true,
    fullKeyWidth: typeof width === 'number' && Number.isFinite(width) && width !== OLD_DEFAULT_KEY_WIDTH ? Math.min(MAX_KEY_WIDTH, Math.max(MIN_KEY_WIDTH, Math.round(width))) : DEFAULT_KEY_WIDTH,
    first: start,
    fast: source.fast === true,
  };
}
