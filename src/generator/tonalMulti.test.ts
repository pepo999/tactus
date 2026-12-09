import { describe, expect, it } from 'vitest';
import { cantusFirmusOf, formatEvent, key, parsePitchClass, type Exercise, type Tonality } from '../core';
import { checkExercise } from '../rules';
import { generateCantusFirmus } from './cantusFirmus';
import { completable, newCantus, solutionFor } from './jobs';
import { hasMultiSolution, solveMulti } from './solverMulti';

const C_MAJOR = key(parsePitchClass('C'), 'major');
const G_MAJOR = key(parsePitchClass('G'), 'major');
const E_FLAT = key(parsePitchClass('Eb'), 'major');
const A_MINOR = key(parsePitchClass('A'), 'minor');
const D_MINOR = key(parsePitchClass('D'), 'minor');

const text = (ex: Exercise) => cantusFirmusOf(ex).events.map(formatEvent).join(' ');
const errorsOf = (ex: Exercise) => checkExercise(ex, 'tonal').filter((v) => v.severity === 'error');

/** The cases of the table: where the cantus firmus is (0 = highest voice). */
const CASES: readonly [voices: 3 | 4, tonality: Tonality, cantusVoice: number][] = [
  [3, C_MAJOR, 0],
  [3, C_MAJOR, 1],
  [3, C_MAJOR, 2],
  [3, G_MAJOR, 1],
  [3, E_FLAT, 0],
  [3, A_MINOR, 0],
  [3, A_MINOR, 1],
  [3, D_MINOR, 2],
  [4, C_MAJOR, 2],
  [4, G_MAJOR, 2],
  [4, E_FLAT, 1],
  [4, D_MINOR, 1],
];

describe('tonal first species, three and four voices: the solver', () => {
  it.each(CASES)('%i voices, %o, cantus firmus in voice %i: a solution without errors', (voices, tonality, cantusVoice) => {
    const cantus = generateCantusFirmus({ tonality, length: 9, seed: 7 + cantusVoice, style: 'tonal' });
    const solution = solveMulti({ cantus, voices, cantusVoice, seed: 1, style: 'tonal', deadline: Date.now() + 25_000 });
    expect(solution, text(cantus)).toBeDefined();
    expect(errorsOf(solution!.exercise), text(cantus)).toEqual([]);
    expect(solution!.exercise.voices).toHaveLength(voices);
  }, 40_000);

  it('hasMultiSolution agrees with the solver and says no where there is none (four voices, cantus firmus in the bass, high register)', () => {
    const cantus = generateCantusFirmus({ tonality: C_MAJOR, length: 9, seed: 10, style: 'tonal' });
    expect(hasMultiSolution({ cantus, voices: 4, cantusVoice: 3, style: 'tonal' })).toBe(false);
    expect(solveMulti({ cantus, voices: 4, cantusVoice: 3, style: 'tonal' })).toBeUndefined();
    const good = generateCantusFirmus({ tonality: C_MAJOR, length: 9, seed: 7, style: 'tonal' });
    expect(hasMultiSolution({ cantus: good, voices: 3, cantusVoice: 0, style: 'tonal' })).toBe(true);
  }, 60_000);

  it('the modal solver is not changed by the style argument being absent', () => {
    const cantus = generateCantusFirmus({ tonality: D_MINOR, length: 9, seed: 3 });
    const a = solveMulti({ cantus, voices: 3, cantusVoice: 2, seed: 4 });
    const b = solveMulti({ cantus, voices: 3, cantusVoice: 2, seed: 4, style: 'modal' });
    expect(a?.exercise.voices.map((v) => v.events)).toEqual(b?.exercise.voices.map((v) => v.events));
  }, 60_000);
});

describe('tonal first species, three and four voices: the jobs', () => {
  it('a cantus firmus offered for four voices in the bass can be completed, and has a solution without errors', () => {
    const job = { kind: 'cantus' as const, style: 'tonal' as const, tonality: A_MINOR, length: 9, seed: 5, voices: 4 as const, cantusVoice: 3, species: 1 as const, active: 0 };
    const cantus = newCantus(job);
    expect(completable(cantus, job)).toBe(true);
    const solution = solutionFor({ kind: 'solution', style: 'tonal', cantus, voices: 4, cantusVoice: 3, species: 1, active: 0, seed: 2 });
    expect(solution).toBeDefined();
    expect(errorsOf(solution!.exercise)).toEqual([]);
  }, 600_000);
});
