import { describe, expect, it } from 'vitest';
import { fittingValue, plainOf, toggledDot } from './valuePalette';

describe('the dot of the value palette', () => {
  it('goes on and off', () => {
    expect([4, 2, 6, 3].map(toggledDot)).toEqual([6, 3, 4, 2]);
    expect([8, 6, 4, 3, 2, 1].map(plainOf)).toEqual([8, 4, 4, 2, 2, 1]);
  });
  it('gives the plain value, or the dotted one where only that fits', () => {
    const offered = [6, 4, 3, 2, 1];
    expect(fittingValue(4, offered, () => true)).toBe(4);
    expect(fittingValue(4, offered, (units) => units === 6)).toBe(6); // the last bar of a canon in 3/4
    expect(fittingValue(2, offered, (units) => units === 6)).toBeUndefined();
    expect(fittingValue(4, [8, 4, 2, 1], (units) => units === 6)).toBeUndefined(); // a style without dots
  });
});
