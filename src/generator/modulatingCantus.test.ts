import { describe, expect, it } from 'vitest';
import { cantusFirmusOf, diatonicIndex, key, parsePitchClass, sameKey, scalePitchClasses, tonalityAt, tonicOf, type Tonality } from '../core';
import { raisedLeadingTone } from '../rules';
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
      // the new key is affirmed: its leading tone rises to its tonic inside the excursion
      const line = cantusFirmusOf(ex).events.flatMap((event) => (event.kind === 'note' ? [event.pitch] : []));
      const leading = raisedLeadingTone(away.tonality) ?? scalePitchClasses(away.tonality)[6];
      const rises = line.slice(away.bar, back.bar - 1).some((p, i) => {
        const next = line[away.bar + i + 1];
        return p.step === leading?.step && p.alter === leading.alter && next?.step === tonicOf(away.tonality).step && diatonicIndex(next) === diatonicIndex(p) + 1;
      });
      expect(rises, line.map((p) => `${p.step}/${p.alter}`).join(' ')).toBe(true);
    }
    expect(made).toBeGreaterThanOrEqual(3);
  });

  it('goes to every key it may go to, not only to the easiest one', () => {
    for (const [scale, count] of [['major', 3], ['minor', 2]] as const) {
      const seen = new Set<string>();
      for (let seed = 1; seed <= 16; seed++) {
        const away = generateCantusFirmus({ tonality: key(parsePitchClass('A'), scale), length: 12, seed, style: 'tonal', modulate: true }).sections?.[1]?.tonality;
        if (away) seen.add(JSON.stringify(tonicOf(away)));
      }
      expect(seen.size).toBe(count);
    }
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
