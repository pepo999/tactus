/** The saved options of the on-screen keyboard (owner's request, "Tastiera"). Pure; reading is forgiving, field by field. */

export type KeyColors = 'classic' | 'inverted' | 'theme';
export const KEY_COLORS: readonly KeyColors[] = ['classic', 'inverted', 'theme'];

export const MIN_KEY_WIDTH = 60;
export const MAX_KEY_WIDTH = 200;
/** An estimate of a real key (23.5 mm, about 148 CSS px at about 160 px per inch on phones): CSS cannot know the physical size. The old default was 46. */
export const DEFAULT_KEY_WIDTH = 148;
/** Step of the full-screen "-" and "+" buttons. */
export const KEY_WIDTH_STEP = 10;
/** The keyboard: A0 to C8 (MIDI numbers). */
export const LOWEST_KEY = 21;
export const HIGHEST_KEY = 108;
/** The first white key shown by default: C3. */
export const DEFAULT_FIRST_KEY = 48;

export interface KeyboardSettings {
  readonly colors: KeyColors;
  /** Note names on the keys. */
  readonly names: boolean;
  /** Width in px of a white key in full screen (the normal view always uses `DEFAULT_KEY_WIDTH`). */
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
    fullKeyWidth: typeof width === 'number' && Number.isFinite(width) ? Math.min(MAX_KEY_WIDTH, Math.max(MIN_KEY_WIDTH, Math.round(width))) : DEFAULT_KEY_WIDTH,
    first: start,
    fast: source.fast === true,
  };
}
