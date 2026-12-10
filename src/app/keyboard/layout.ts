/** Geometry of the on-screen piano keyboard (A0 to C8): pure, so the placement and the hit test can be tested. */
import { HIGHEST_KEY, LOWEST_KEY, isBlackKey } from '../../core';

export const WHITE_KEY_COUNT = 52;
export const BLACK_WIDTH_SHARE = 0.58;
export const BLACK_HEIGHT_SHARE = 0.63;
/** A real white key is about 150 mm long and 23.5 mm wide. */
export const WHITE_ASPECT = 6.4;

/** In the normal (not full screen) view the keys are as wide as it takes to show this many white keys (a fifth, C to G): the width follows the screen and the height follows the width. */
export const NORMAL_VISIBLE_WHITE_KEYS = 5;

/** The height of the keys: always derived from the key width, never from the screen. */
export function keyHeight(keyWidth: number): number {
  return Math.round(keyWidth * WHITE_ASPECT);
}
/** Where a black key sits against the line between its two white keys, in white-key widths, by pitch class (the usual piano look). */
const BLACK_SHIFT: Readonly<Record<number, number>> = { 1: -0.1, 3: 0.1, 6: -0.12, 8: 0, 10: 0.12 };

/** Index of a white key counting from A0 = 0 (a black key gives the white key below it). */
export function whiteIndex(midi: number): number {
  let count = 0;
  for (let m = LOWEST_KEY; m < midi; m++) if (!isBlackKey(m)) count++;
  return count;
}

/** The MIDI number of the white key with this index. */
export function whiteMidi(index: number): number {
  let remaining = Math.max(0, Math.min(WHITE_KEY_COUNT - 1, Math.round(index)));
  for (let m = LOWEST_KEY; m <= HIGHEST_KEY; m++) {
    if (isBlackKey(m)) continue;
    if (remaining === 0) return m;
    remaining--;
  }
  return HIGHEST_KEY;
}

export interface KeyBox {
  readonly midi: number;
  readonly black: boolean;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** The index of the leftmost white key such that the keyboard still fills `viewWidth`. */
export function maxFirstIndex(keyWidth: number, viewWidth: number): number {
  return Math.max(0, Math.floor(WHITE_KEY_COUNT - viewWidth / keyWidth));
}

/** The first white key (MIDI number), kept inside what the view allows. */
export function clampFirst(first: number, keyWidth: number, viewWidth: number): number {
  return whiteMidi(Math.min(whiteIndex(first), maxFirstIndex(keyWidth, viewWidth)));
}

/** Roughly how many white keys fit in the view. */
export function keysInView(keyWidth: number, viewWidth: number): number {
  return Math.max(1, Math.round(viewWidth / keyWidth));
}

/**
 * The keys that touch the view, from the white key `first` (shifted left by `shift` px while a finger drags), white keys first.
 * x = 0 is the left edge of the view.
 */
export function layoutKeys(first: number, keyWidth: number, viewWidth: number, height: number, shift = 0): KeyBox[] {
  const origin = whiteIndex(first);
  const blackWidth = keyWidth * BLACK_WIDTH_SHARE;
  const blackHeight = height * BLACK_HEIGHT_SHARE;
  const whites: KeyBox[] = [];
  const blacks: KeyBox[] = [];
  for (let midi = LOWEST_KEY; midi <= HIGHEST_KEY; midi++) {
    const index = whiteIndex(midi);
    if (isBlackKey(midi)) {
      // whiteIndex of a black key counts the white key just below it, so it is the index of the white key ABOVE: the gap between them is at `index`
      const centre = (index - origin + (BLACK_SHIFT[midi % 12] ?? 0)) * keyWidth - shift;
      const x = centre - blackWidth / 2;
      if (x + blackWidth >= 0 && x <= viewWidth) blacks.push({ midi, black: true, x, y: 0, w: blackWidth, h: blackHeight });
    } else {
      const x = (index - origin) * keyWidth - shift;
      if (x + keyWidth > 0 && x < viewWidth) whites.push({ midi, black: false, x, y: 0, w: keyWidth, h: height });
    }
  }
  return [...whites, ...blacks];
}

/** The key under a point: the black keys lie on top of the white ones. */
export function keyAt(x: number, y: number, keys: readonly KeyBox[]): number | undefined {
  const inside = (key: KeyBox): boolean => x >= key.x && x < key.x + key.w && y >= key.y && y < key.y + key.h;
  return keys.find((key) => key.black && inside(key))?.midi ?? keys.find((key) => !key.black && inside(key))?.midi;
}

/** The white key index nearest to `index + shift / keyWidth`: where a drag stops (snapped to a key). */
export function snapIndex(index: number, shift: number, keyWidth: number): number {
  return Math.round(index + shift / keyWidth);
}

/** The frame of the range bar: where the visible part starts and how wide it is, as shares (0..1) of the whole keyboard. */
export function barWindow(first: number, keyWidth: number, viewWidth: number): { start: number; width: number } {
  const width = Math.min(1, viewWidth / keyWidth / WHITE_KEY_COUNT);
  return { start: Math.min(whiteIndex(first) / WHITE_KEY_COUNT, 1 - width), width };
}

/** The first white key for a point on the range bar (the share of the bar is the centre of the frame). */
export function firstFromBar(share: number, keyWidth: number, viewWidth: number): number {
  const { width } = barWindow(whiteMidi(0), keyWidth, viewWidth);
  const index = Math.round((share - width / 2) * WHITE_KEY_COUNT);
  return clampFirst(whiteMidi(Math.max(0, index)), keyWidth, viewWidth);
}
