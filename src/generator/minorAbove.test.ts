import { describe, expect, it } from 'vitest';
import { cantusFirmus, exercise, modal, note, parsePitch, parsePitchClass, duration } from '../core';
import { completable } from './jobs';

const cantus = (names: string) =>
  exercise({ tonality: modal('aeolian', parsePitchClass('A')), voices: [cantusFirmus(names.split(' ').map((n) => note(parsePitch(n), duration(1, 1))))], source: { kind: 'generated', seed: 0 } });
const layout = (species: 1 | 2 | 3 | 4 | 5, cantusVoice: 0 | 1) => ({ voices: 2 as const, cantusVoice, species, active: 1, style: 'tonal' as const });

describe('tonal minor, counterpoint above, cantus firmus ending 2-1', () => {
  const second = cantus('A3 B3 D4 A3 B3 C4 E4 C4 D4 C4 B3 A3');
  const seventh = cantus('A3 F3 E3 D3 E3 F3 G3 B3 G#3 A3');
  it('is refused at once in species 2 and 3', () => {
    const t = Date.now();
    expect(completable(second, layout(2, 1))).toBe(false);
    expect(completable(second, layout(3, 1))).toBe(false);
    expect(Date.now() - t).toBeLessThan(500);
  });
  it('is not refused by that rule below, in species 4, or when it ends 7-1', () => {
    expect(completable(second, layout(2, 0))).toBe(true);
    expect(completable(second, layout(4, 1))).toBe(true);
    expect(completable(seventh, layout(2, 1))).toBe(true);
  });
});
