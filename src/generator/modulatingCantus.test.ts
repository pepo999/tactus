import { describe, expect, it } from 'vitest';
import { cantusFirmusOf, key, parsePitchClass, sameKey, tonalityAt, type Tonality } from '../core';
import { checkCantusFirmusIn } from '../rules/ruleBook';
import { generateCantusFirmus, GenerationError, MIN_MODULATING_LENGTH } from './cantusFirmus';

const KEYS: [string, 'major' | 'minor'][] = [['C', 'major'], ['G', 'major'], ['Bb', 'major'], ['A', 'minor'], ['D', 'minor'], ['E', 'minor']];

describe('a modulating cantus firmus', () => {
  it.each(KEYS)('in %s %s: one excursion, errors none, the new key is heard', (tonic, scale) => {
    const tonality = key(parsePitchClass(tonic), scale);
    let made = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const length = 10 + (seed % 5);
      let ex;
      try {
        ex = generateCantusFirmus({ tonality, length, seed, style: 'tonal', modulate: true });
      } catch (error) {
        if (error instanceof GenerationError) continue;
        throw error;
      }
      made++;
      expect(checkCantusFirmusIn('tonal', ex)).toEqual([]);
      const sections = ex.sections ?? [];
      expect(sections).toHaveLength(3);
      const [, away, back] = sections as [unknown, { bar: number; tonality: Tonality }, { bar: number; tonality: Tonality }];
      expect(away.bar).toBeGreaterThanOrEqual(2);
      expect(back.bar - away.bar).toBeGreaterThanOrEqual(3);
      expect(back.bar - away.bar).toBeLessThanOrEqual(5);
      expect(back.bar).toBeLessThanOrEqual(length - 3);
      expect(sameKey(tonalityAt(ex, length - 1), tonality)).toBe(true);
      expect(cantusFirmusOf(ex).events).toHaveLength(length);
    }
    expect(made).toBeGreaterThanOrEqual(3);
  });

  it('is reproducible from the seed, and refused for modal, modes or short lines', () => {
    const c = key(parsePitchClass('C'), 'major');
    const a = generateCantusFirmus({ tonality: c, length: 12, seed: 5, style: 'tonal', modulate: true });
    const b = generateCantusFirmus({ tonality: c, length: 12, seed: 5, style: 'tonal', modulate: true });
    expect(a).toEqual(b);
    expect(() => generateCantusFirmus({ tonality: c, length: MIN_MODULATING_LENGTH - 1, seed: 1, style: 'tonal', modulate: true })).toThrow(RangeError);
    expect(() => generateCantusFirmus({ tonality: c, length: 12, seed: 1, modulate: true })).toThrow(RangeError);
  });
});
