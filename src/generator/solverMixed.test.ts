import { describe, expect, it } from 'vitest';
import { generateCantusFirmus } from './cantusFirmus';
import { fastMixed } from './solverMixed';
import { checkExercise } from '../rules';
import { modal, parsePitchClass } from '../core';

describe('mixed species solver (tonal)', () => {
  const cases = [
    { voices: 3 as const, cantusVoice: 2, moving: [{ voice: 0, species: 5 as const }, { voice: 1, species: 2 as const }] },
    { voices: 4 as const, cantusVoice: 3, moving: [{ voice: 0, species: 5 as const }, { voice: 1, species: 3 as const }] },
  ];
  for (const [index, c] of cases.entries()) {
    it(`writes ${c.voices} voices without errors (case ${index})`, () => {
      // not every cantus firmus can be completed (the app tries several): one of the first few must be, and what is found has no errors
      let found;
      for (let seed = 3 + index; seed < 9 + index && !found; seed++) {
        const cantus = generateCantusFirmus({ tonality: modal('ionian', parsePitchClass('C')), length: 9, seed, style: 'tonal' });
        // the full suite runs many files at once: a generous limit per cantus firmus (alone a solution takes about 8-13 s)
        found = fastMixed({ ...c, cantus, deadline: Date.now() + 25_000 });
      }
      expect(found).toBeDefined();
      expect(checkExercise(found!.exercise, 'tonal').filter((v) => v.severity === 'error')).toEqual([]);
    });
  }
  it('refuses a single moving voice', () => {
    const cantus = generateCantusFirmus({ tonality: modal('ionian', parsePitchClass('C')), length: 9, seed: 1, style: 'tonal' });
    expect(() => fastMixed({ cantus, voices: 3, cantusVoice: 2, moving: [{ voice: 0, species: 2 }] })).toThrow(RangeError);
  });
}, 200_000);
