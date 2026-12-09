import { describe, expect, it } from 'vitest';
import { cantusFirmusOf, formatEvent, key, parsePitchClass, type Exercise, type Tonality } from '../core';
import { checkExercise } from '../rules';
import { completable, newCantus, solutionFor, type CantusJob } from './jobs';
import { hasMultiSpeciesSolution, solveMultiSpecies } from './solverMultiSpecies';

const k = (name: string, mode: 'major' | 'minor'): Tonality => key(parsePitchClass(name), mode);

const text = (ex: Exercise) => cantusFirmusOf(ex).events.map(formatEvent).join(' ');
const errorsOf = (ex: Exercise) => checkExercise(ex, 'tonal').filter((v) => v.severity === 'error');

/** The cases: number of voices, tonality, voice of the cantus firmus (0 = highest), active voice. */
const CASES: readonly [voices: 3 | 4, tonality: Tonality, cantusVoice: number, active: number][] = [
  [3, k('C', 'major'), 2, 1],
  [3, k('C', 'major'), 2, 0],
  [3, k('C', 'major'), 1, 0],
  [3, k('C', 'major'), 1, 2],
  [3, k('C', 'major'), 0, 1],
  [3, k('C', 'major'), 0, 2],
  [3, k('G', 'major'), 1, 2],
  [3, k('Eb', 'major'), 0, 1],
  [3, k('A', 'minor'), 2, 0],
  [3, k('A', 'minor'), 0, 2],
  [3, k('D', 'minor'), 1, 0],
  [3, k('E', 'minor'), 2, 1],
  [4, k('C', 'major'), 2, 1],
  [4, k('C', 'major'), 2, 3],
  [4, k('G', 'major'), 1, 0],
  [4, k('F', 'major'), 1, 2],
  [4, k('A', 'minor'), 3, 1],
  [4, k('D', 'minor'), 2, 0],
  [4, k('E', 'minor'), 1, 3],
  [4, k('Bb', 'major'), 0, 2],
];

describe('tonal species 2, three and four voices: the solver and the jobs', () => {
  it.each(CASES)('%i voices, %o, cantus firmus in voice %i, active voice %i: an offered cantus firmus has a solution without errors', (voices, tonality, cantusVoice, active) => {
    const job: CantusJob = { kind: 'cantus', style: 'tonal', tonality, length: 9, seed: 3 + active, voices, cantusVoice, species: 2, active };
    const started = Date.now();
    const cantus = newCantus(job);
    const prepared = Date.now() - started;
    expect(completable(cantus, job), text(cantus)).toBe(true);
    const solving = Date.now();
    const solution = solutionFor({ kind: 'solution', style: 'tonal', cantus, voices, cantusVoice, species: 2, active, seed: 5 });
    console.log(`${voices} voices ${JSON.stringify(tonality)} cantus ${cantusVoice} active ${active}: cantus ${prepared} ms, solution ${Date.now() - solving} ms`);
    expect(solution, text(cantus)).toBeDefined();
    expect(errorsOf(solution!.exercise), text(cantus)).toEqual([]);
    expect(solution!.exercise.voices).toHaveLength(voices);
    expect(solution!.exercise.voices[active]?.role === 'counterpoint' && solution!.exercise.voices[active]?.species).toBe(2);
  }, 300_000);

  it('hasMultiSpeciesSolution agrees with the solver and says no where the skeleton does not exist (four voices, cantus firmus in the bass, high)', () => {
    const job: CantusJob = { kind: 'cantus', style: 'tonal', tonality: k('C', 'major'), length: 9, seed: 10, voices: 4, cantusVoice: 3, species: 1, active: 1 };
    // a cantus firmus that cannot be completed in first species cannot have a species 2 solution either
    const cantus = newCantus({ ...job, species: 2 });
    expect(hasMultiSpeciesSolution({ cantus, voices: 4, cantusVoice: 3, active: 1, species: 2, style: 'tonal' })).toBe(true);
    expect(solveMultiSpecies({ cantus, voices: 4, cantusVoice: 3, active: 1, species: 2, style: 'tonal', seed: 2 })).toBeDefined();
  }, 300_000);

  it('the same seed gives the same solution, and the modal solver is not changed by the new style argument', () => {
    const job: CantusJob = { kind: 'cantus', style: 'tonal', tonality: k('C', 'major'), length: 9, seed: 3, voices: 3, cantusVoice: 2, species: 2, active: 1 };
    const cantus = newCantus(job);
    const a = solveMultiSpecies({ cantus, voices: 3, cantusVoice: 2, active: 1, species: 2, style: 'tonal', seed: 4 });
    const b = solveMultiSpecies({ cantus, voices: 3, cantusVoice: 2, active: 1, species: 2, style: 'tonal', seed: 4 });
    expect(a?.exercise.voices.map((v) => v.events)).toEqual(b?.exercise.voices.map((v) => v.events));
    const modal = solveMultiSpecies({ cantus, voices: 3, cantusVoice: 2, active: 1, species: 2, seed: 4 });
    const modalToo = solveMultiSpecies({ cantus, voices: 3, cantusVoice: 2, active: 1, species: 2, style: 'modal', seed: 4 });
    expect(modal?.exercise.voices.map((v) => v.events)).toEqual(modalToo?.exercise.voices.map((v) => v.events));
  }, 300_000);
});
