import { describe, expect, it } from 'vitest';
import { isDuboisMixture, normaliseMixed } from './mixedChoice';

describe('mixtures of species', () => {
  it('accepts two moving voices in different species, or both florid', () => {
    expect(isDuboisMixture([5, 2])).toBe(true);
    expect(isDuboisMixture([1, 3, 5])).toBe(true);
    expect(isDuboisMixture([3, 2])).toBe(true);
    expect(isDuboisMixture([1, 2, 4])).toBe(true);
    expect(isDuboisMixture([5, 5])).toBe(true);
    expect(isDuboisMixture([3, 3])).toBe(false);
    expect(isDuboisMixture([2, 3, 5])).toBe(false);
    expect(isDuboisMixture([1, 1, 5])).toBe(false);
  });
  it('turns any choice into one of them', () => {
    expect(normaliseMixed([3, 2], 0)).toEqual([3, 2]);
    expect(normaliseMixed([3, 3], 0)).toEqual([3, 5]);
    expect(normaliseMixed([5, 2, 1], 2)).toEqual([5, 2, 1]);
    for (const places of [[2, 3, 1], [4, 4, 4], [1, 1, 2], [5, 5, 5], [3, 1, 1]] as const) {
      for (let changed = 0; changed < places.length; changed++) expect(isDuboisMixture(normaliseMixed(places, changed))).toBe(true);
    }
  });
});
