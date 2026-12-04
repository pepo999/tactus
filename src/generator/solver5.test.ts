import { describe, expect, it } from 'vitest';
import { cantusFirmus, exercise, formatEvent, modal, parseEvents, type Exercise, type Mode } from '../core';
import { checkExercise, counterpointIndices, hasErrors } from '../rules';
import { CANTUS, semibreves } from '../rules/fixtures/fux';
import { generateCantusFirmus } from './cantusFirmus';
import { hasSpecies5Solution, solveSpecies5 } from './solver5';

function cantusOnly(pitches: string, mode: Mode): Exercise {
  return exercise({
    tonality: modal(mode),
    voices: [cantusFirmus(parseEvents(semibreves(pitches)))],
    source: { kind: 'generated', seed: 0 },
  });
}

function counterpointText(ex: Exercise): string {
  const [index] = counterpointIndices(ex);
  return (ex.voices[index ?? 0]?.events ?? []).map(formatEvent).join(' ');
}

describe('solveSpecies5', () => {
  for (const [mode, pitches] of Object.entries(CANTUS)) {
    for (const position of ['above', 'below'] as const) {
      it(`${mode}, counterpoint ${position}: finds a solution without errors`, () => {
        const solution = solveSpecies5({ cantus: cantusOnly(pitches, mode as Mode), position });
        expect(solution).toBeDefined();
        expect(hasErrors(checkExercise(solution!.exercise))).toBe(false);
        expect(solution!.exercise.voices.find((v) => v.role === 'counterpoint')).toMatchObject({ species: 5 });
      });
    }
  }

  it('is reproducible and mixes several note lengths', () => {
    const cantus = generateCantusFirmus({ tonality: modal('dorian'), length: 10, seed: 5 });
    const a = solveSpecies5({ cantus, position: 'above', seed: 2 })!;
    expect(counterpointText(solveSpecies5({ cantus, position: 'above', seed: 2 })!.exercise)).toBe(counterpointText(a.exercise));
    const lengths = new Set(counterpointText(a.exercise).match(/:\d\/\d/g));
    expect(lengths.size).toBeGreaterThanOrEqual(3);
  });

  it('says whether a cantus firmus has a solution', () => {
    const cantus = generateCantusFirmus({ tonality: modal('aeolian'), length: 9, seed: 3 });
    expect(hasSpecies5Solution(cantus, 'below')).toBe(true);
  });
});
