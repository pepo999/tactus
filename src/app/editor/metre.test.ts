import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../core';
import { fillGap, fitsSomePattern, normalize, offsetsOf, overwrite, type Piece } from './metre';

const empty = (units: number): Piece<string> => ({ units, value: undefined });
const full = (units: number, value = 'x'): Piece<string> => ({ units, value });
const shape = (pieces: readonly Piece<string>[]) => pieces.map((p) => `${p.units}${p.value === undefined ? '.' : p.value}`).join(' ');
const total = (pieces: readonly Piece<string>[]) => pieces.reduce((sum, p) => sum + p.units, 0);

describe('fillGap', () => {
  it('uses the longest value that sits on its own beat', () => {
    expect(fillGap(0, 8)).toEqual([8]);
    expect(fillGap(0, 4)).toEqual([4]);
    expect(fillGap(2, 8)).toEqual([2, 4]);
    expect(fillGap(3, 4)).toEqual([1]);
    expect(fillGap(1, 8)).toEqual([1, 2, 4]);
  });

  it('adds up to the gap', () => {
    for (let start = 0; start < 8; start++) for (let end = start; end <= 8; end++) expect(fillGap(start, end).reduce((a, b) => a + b, 0)).toBe(end - start);
  });
});

describe('normalize', () => {
  it('merges neighbouring empty pieces and keeps the others', () => {
    expect(shape(normalize([empty(2), empty(2), full(4)]))).toBe('4. 4x');
    expect(shape(normalize([full(4), empty(2), empty(2)]))).toBe('4x 4.');
    expect(shape(normalize([empty(4), empty(4)]))).toBe('8.');
  });
});

describe('overwrite', () => {
  it('shortens a note and frees the time as empty pieces', () => {
    const result = overwrite([full(8, 'a')], 0, 4, 'b', 8);
    expect(shape(result ?? [])).toBe('4b 4.');
  });

  it('puts a note in the middle of an empty stretch', () => {
    const result = overwrite([full(4, 'a'), empty(4)], 1, 2, 'b', 8);
    expect(shape(result ?? [])).toBe('4a 2b 2.');
  });

  it('lengthens a note over the next ones, which are lost', () => {
    const result = overwrite([full(2, 'a'), full(2, 'b'), full(4, 'c')], 0, 4, 'd', 8);
    expect(shape(result ?? [])).toBe('4d 4c');
  });

  it('empties the part of a note that is only partly covered', () => {
    const result = overwrite([full(2, 'a'), full(4, 'b'), empty(2)], 0, 2, 'd', 8);
    expect(shape(result ?? [])).toBe('2d 4b 2.');
    const partly = overwrite([full(2, 'a'), full(4, 'b'), empty(2)], 0, 4, 'd', 8);
    expect(shape(partly ?? [])).toBe('4d 4.');
  });

  it('does not pass the end of the bar, nor use values that cannot be written', () => {
    expect(overwrite([full(4, 'a'), empty(4)], 1, 8, 'b', 8)).toBeUndefined();
    expect(overwrite([empty(8)], 0, 3, 'b', 8)).toBeUndefined();
  });

  it('always keeps the bar the same length, whatever the edits (property)', () => {
    const random = seededRandom(9);
    let pieces: Piece<string>[] = [empty(8)];
    for (let step = 0; step < 300; step++) {
      const index = Math.floor(random.next() * pieces.length);
      const units = [8, 4, 2, 1][Math.floor(random.next() * 4)] as number;
      pieces = overwrite(pieces, index, units, 'n', 8) ?? pieces;
      expect(total(pieces)).toBe(8);
      const starts = offsetsOf(pieces);
      pieces.forEach((p, i) => expect(starts[i]! % p.units === 0 || p.value !== undefined).toBe(true));
    }
  });
});

describe('fitsSomePattern', () => {
  const patterns = [[8], [4, 4], [4, 2, 2], [2, 2, 4]];
  it('accepts a bar that can still be completed', () => {
    expect(fitsSomePattern([empty(8)], patterns)).toBe(true);
    expect(fitsSomePattern([full(2), empty(2), full(4)], patterns)).toBe(true);
    expect(fitsSomePattern([full(4), empty(4)], patterns)).toBe(true);
  });
  it('refuses a note that no pattern has at that place', () => {
    expect(fitsSomePattern([full(2), full(4), empty(2)], patterns)).toBe(false);
    expect(fitsSomePattern([empty(2), full(2), empty(4)], [[4, 4]])).toBe(false);
    expect(fitsSomePattern([full(1), empty(7)], patterns)).toBe(false);
  });
});
