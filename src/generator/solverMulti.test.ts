import { describe, expect, it } from 'vitest';
import { cantusFirmus, exercise, modal, parseEvents } from '../core';
import { checkExercise, hasErrors } from '../rules';
import { CANTUS, semibreves } from '../rules/fixtures/fux';
import { generateCantusFirmus } from './cantusFirmus';
import { hasMultiSolution, solveMulti } from './solverMulti';

const dorian = exercise({
  tonality: modal('dorian'),
  voices: [cantusFirmus(parseEvents(semibreves(CANTUS.dorian)))],
  source: { kind: 'published', author: 'J. J. Fux', work: 'Gradus ad Parnassum (1725)' },
});

describe('solveMulti', () => {
  for (const cantusVoice of [0, 1, 2]) {
    it(`three voices, Fux's Dorian cantus firmus in voice ${cantusVoice}: no errors`, () => {
      const solution = solveMulti({ cantus: dorian, voices: 3, cantusVoice });
      expect(solution).toBeDefined();
      const found = checkExercise(solution!.exercise);
      expect(hasErrors(found)).toBe(false);
      expect(solution!.exercise.voices).toHaveLength(3);
      expect(solution!.exercise.voices[cantusVoice]?.role).toBe('cantusFirmus');
    }, 60_000);
  }

  it('four voices, cantus firmus in the second voice', () => {
    const solution = solveMulti({ cantus: dorian, voices: 4, cantusVoice: 1 });
    expect(solution).toBeDefined();
    expect(hasErrors(checkExercise(solution!.exercise))).toBe(false);
    expect(solution!.exercise.voices).toHaveLength(4);
  }, 120_000);

  it('is reproducible', () => {
    const a = solveMulti({ cantus: dorian, voices: 3, cantusVoice: 1, seed: 4 })!;
    const b = solveMulti({ cantus: dorian, voices: 3, cantusVoice: 1, seed: 4 })!;
    expect(JSON.stringify(b.exercise.voices)).toBe(JSON.stringify(a.exercise.voices));
  }, 60_000);

  it('errorsOnly finds a counterpoint without errors', () => {
    const solution = solveMulti({ cantus: dorian, voices: 3, cantusVoice: 2, errorsOnly: true });
    expect(solution).toBeDefined();
    expect(hasErrors(checkExercise(solution!.exercise))).toBe(false);
  }, 60_000);
});

describe('hasMultiSolution', () => {
  it('knows at once that a cadence is impossible (four voices, cantus firmus in the bass, Aeolian on E, seed 93)', () => {
    // found by looking for a case that used to take 15-20 s to fail: no chord pair of the last two bars makes the cadence
    const cantus = generateCantusFirmus({ tonality: modal('aeolian', { step: 2, alter: 0 }), length: 9, seed: 93 });
    const start = performance.now();
    expect(hasMultiSolution({ cantus, voices: 4, cantusVoice: 3 })).toBe(false);
    expect(performance.now() - start).toBeLessThan(2000);
  });

  it('is true for a cantus firmus that can be completed', () => {
    expect(hasMultiSolution({ cantus: dorian, voices: 3, cantusVoice: 1 })).toBe(true);
  }, 60_000);
});
