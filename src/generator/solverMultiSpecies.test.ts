import { describe, expect, it } from 'vitest';
import { cantusFirmusOf, exercise, type Exercise } from '../core';
import { checkExercise } from '../rules';
import { generateCantusFirmus } from './cantusFirmus';
import { newCantus } from './jobs';
import { fastSolution, hasMultiSpeciesSolution, solveMultiSpecies } from './solverMultiSpecies';
import { modal } from '../core';

function cantusFor(seed: number): Exercise {
  return generateCantusFirmus({ tonality: modal('dorian'), length: 9, seed });
}

describe('solveMultiSpecies, second to fifth species in three and four voices', () => {
  const cases = [
    { species: 2, voices: 3, cantusVoice: 1, active: 0 },
    { species: 2, voices: 3, cantusVoice: 0, active: 2 },
    { species: 2, voices: 4, cantusVoice: 1, active: 0 },
    { species: 3, voices: 3, cantusVoice: 1, active: 0 },
    { species: 3, voices: 3, cantusVoice: 0, active: 2 },
    { species: 3, voices: 4, cantusVoice: 1, active: 0 },
    { species: 4, voices: 3, cantusVoice: 1, active: 0 },
    { species: 5, voices: 3, cantusVoice: 1, active: 0 },
    { species: 5, voices: 4, cantusVoice: 1, active: 0 },
  ] as const;

  it.each(cases)('finds exercises with no errors (%o)', ({ species, voices, cantusVoice, active }) => {
    let solved = 0;
    let tried = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const cantus = cantusFor(seed);
      tried++;
      const solution = solveMultiSpecies({ cantus, voices, cantusVoice, active, species, seed });
      if (!solution) continue;
      solved++;
      expect(solution.exercise.voices).toHaveLength(voices);
      expect(solution.exercise.voices[active]?.role === 'counterpoint' && solution.exercise.voices[active]?.species).toBe(species);
      expect(checkExercise(solution.exercise).filter((v) => v.severity === 'error')).toEqual([]);
      expect(cantusFirmusOf(solution.exercise).events).toHaveLength(9);
    }
    expect(solved, `solved ${solved} of ${tried}`).toBeGreaterThanOrEqual(2);
  }, 120_000);

  it('refuses an active voice that is the cantus firmus', () => {
    expect(() => solveMultiSpecies({ cantus: cantusFor(1), voices: 3, cantusVoice: 1, active: 1, species: 2 })).toThrow(RangeError);
  });
});

describe('every cantus firmus the app offers has a solution', () => {
  // Dorian with four voices and the cantus firmus in the bass: only about one cantus firmus in six can be completed, so the
  // search has to go on until it finds one (it used to stop after eight tries and offer one with no solution)
  it.each([
    { species: 2, active: 2 },
    { species: 3, active: 0 },
    { species: 5, active: 2 },
  ] as const)('four voices, cantus firmus in the bass, species $species', ({ species, active }) => {
    const cantus = newCantus({ kind: 'cantus', tonality: modal('dorian'), length: 9, seed: 5, voices: 4, cantusVoice: 3, species, active });
    const options = { cantus, voices: 4, cantusVoice: 3, active, species, seed: 1 } as const;
    expect(hasMultiSpeciesSolution(options)).toBe(true);
    const solution = solveMultiSpecies(options);
    expect(solution).toBeDefined();
    expect(checkExercise(solution!.exercise).filter((v) => v.severity === 'error')).toEqual([]);
  }, 240_000);

  it('the fast solution has no errors either', () => {
    const cantus = newCantus({ kind: 'cantus', tonality: modal('dorian'), length: 9, seed: 5, voices: 3, cantusVoice: 2, species: 3, active: 0 });
    const solution = fastSolution({ cantus, voices: 3, cantusVoice: 2, active: 0, species: 3 });
    expect(solution).toBeDefined();
    expect(checkExercise(solution!.exercise).filter((v) => v.severity === 'error')).toEqual([]);
  }, 60_000);
});

