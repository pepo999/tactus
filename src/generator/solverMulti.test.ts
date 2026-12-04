import { describe, expect, it } from 'vitest';
import { cantusFirmus, exercise, modal, parseEvents } from '../core';
import { checkExercise, hasErrors } from '../rules';
import { CANTUS, semibreves } from '../rules/fixtures/fux';
import { solveMulti } from './solverMulti';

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
});
