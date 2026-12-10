import { describe, expect, it } from 'vitest';
import { barWindow, clampFirst, firstFromBar, keyAt, keyHeight, BLACK_HEIGHT_SHARE, BLACK_WIDTH_SHARE, layoutKeys, maxFirstIndex, whiteIndex, whiteMidi, WHITE_KEY_COUNT, NORMAL_VISIBLE_WHITE_KEYS } from './layout';

describe('keyboard layout', () => {
  it('has 88 keys, 52 of them white', () => {
    const all = layoutKeys(21, 20, 20 * 60, 100);
    expect(whiteIndex(108)).toBe(51);
    expect(WHITE_KEY_COUNT).toBe(52);
    expect(all.filter((k) => !k.black)).toHaveLength(52);
    expect(all.filter((k) => k.black)).toHaveLength(36);
  });
  it('keeps piano proportions: the height follows the width', () => {
    expect(keyHeight(72)).toBe(461);
    const keys = layoutKeys(60, 72, 720, keyHeight(72));
    const white = keys.find((k) => !k.black)!;
    const black = keys.find((k) => k.black)!;
    expect(white.h / white.w).toBeCloseTo(6.4, 1);
    expect(black.w / white.w).toBeCloseTo(BLACK_WIDTH_SHARE, 5);
    expect(black.h / white.h).toBeCloseTo(BLACK_HEIGHT_SHARE, 5);
  });
  it('the normal view shows a fifth: five white keys fill the width, the height keeps the piano ratio', () => {
    const view = 360;
    const width = view / NORMAL_VISIBLE_WHITE_KEYS;
    const keys = layoutKeys(60, width, view, keyHeight(width));
    expect(keys.filter((k) => !k.black && k.x >= 0 && k.x + k.w <= view + 0.001)).toHaveLength(5);
    expect(keyHeight(width) / width).toBeCloseTo(6.4, 1);
  });
  it('whiteMidi inverts whiteIndex', () => {
    for (let i = 0; i < 52; i++) expect(whiteIndex(whiteMidi(i))).toBe(i);
    expect(whiteMidi(0)).toBe(21);
    expect(whiteMidi(51)).toBe(108);
  });
  it('a black key wins over the white key under it; the lower part of a white key under a black key is white', () => {
    const keys = layoutKeys(60, 50, 350, 200);
    const blackKey = keys.find((k) => k.midi === 61 && k.black)!;
    const middle = blackKey.x + blackKey.w / 2;
    expect(keyAt(middle, 10, keys)).toBe(61);
    expect([60, 62]).toContain(keyAt(middle, 150, keys));
    expect(keyAt(10, 150, keys)).toBe(60);
    expect(keyAt(10, 300, keys)).toBeUndefined();
    expect(keyAt(-60, 10, keys)).toBeUndefined();
  });
  it('boundaries: the left edge of a white key belongs to it, the right edge to the next', () => {
    const keys = layoutKeys(60, 50, 350, 200);
    expect(keyAt(0, 150, keys)).toBe(60);
    expect(keyAt(49.9, 150, keys)).toBe(60);
    expect(keyAt(50, 150, keys)).toBe(62);
  });
  it('maxFirst keeps the keyboard filling the view', () => {
    expect(maxFirstIndex(50, 400)).toBe(52 - 8);
    expect(maxFirstIndex(50, 100000)).toBe(0);
    expect(clampFirst(108, 50, 400)).toBe(whiteMidi(44));
    expect(clampFirst(48, 50, 400)).toBe(48);
  });
  it('a shift moves every key', () => {
    const a = layoutKeys(60, 50, 350, 200).find((k) => k.midi === 62)!;
    const b = layoutKeys(60, 50, 350, 200, 20).find((k) => k.midi === 62)!;
    expect(a.x - b.x).toBe(20);
  });
  it('the range bar maps back to a first key', () => {
    const { start, width } = barWindow(48, 50, 400);
    expect(start).toBeCloseTo(whiteIndex(48) / 52, 9);
    expect(width).toBeCloseTo(8 / 52, 9);
    expect(firstFromBar(start + width / 2, 50, 400)).toBe(48);
    expect(firstFromBar(1, 50, 400)).toBe(whiteMidi(44));
  });

  it('every black key sits in the gap between the two white keys it is named after (C# between C and D, none between E and F or B and C)', () => {
    const keys = layoutKeys(48, 40, 1200, 256);
    const box = (midi: number) => keys.find((k) => k.midi === midi)!;
    for (let midi = 48; midi < 48 + 24; midi++) {
      const key = box(midi);
      if (!key.black) continue;
      const centre = key.x + key.w / 2;
      const below = box(midi - 1);
      const above = box(midi + 1);
      expect(centre).toBeGreaterThan(below.x);
      expect(centre).toBeLessThan(above.x + above.w);
      // the centre is within a third of a white key of the line between the two neighbours
      expect(Math.abs(centre - above.x)).toBeLessThan(40 / 3);
    }
    // the groups: two black keys (C#, D#) then three (F#, G#, A#)
    const centres = [49, 51, 54, 56, 58].map((m) => box(m).x + box(m).w / 2);
    expect(centres[1]! - centres[0]!).toBeLessThan(60);
    expect(centres[2]! - centres[1]!).toBeGreaterThan(60);
  });
});
