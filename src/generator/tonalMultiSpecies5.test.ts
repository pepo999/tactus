import { describe, expect, it, vi } from 'vitest';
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

describe('tonal species 5, three and four voices: the solver and the jobs', () => {
  it.each(CASES)('%i voices, %o, cantus firmus in voice %i, active voice %i: an offered cantus firmus has a solution without errors', (voices, tonality, cantusVoice, active) => {
    const job: CantusJob = { kind: 'cantus', style: 'tonal', tonality, length: 9, seed: 3 + active, voices, cantusVoice, species: 5, active };
    const started = Date.now();
    const cantus = newCantus(job);
    const prepared = Date.now() - started;
    expect(completable(cantus, job), text(cantus)).toBe(true);
    const solving = Date.now();
    const solution = solutionFor({ kind: 'solution', style: 'tonal', cantus, voices, cantusVoice, species: 5, active, seed: 5 });
    console.log(`${voices} voices ${JSON.stringify(tonality)} cantus ${cantusVoice} active ${active}: cantus ${prepared} ms, solution ${Date.now() - solving} ms, strict ${solution?.strict}`);
    expect(solution, text(cantus)).toBeDefined();
    expect(errorsOf(solution!.exercise), text(cantus)).toEqual([]);
    expect(solution!.exercise.voices).toHaveLength(voices);
    expect(solution!.exercise.voices[active]?.role === 'counterpoint' && solution!.exercise.voices[active]?.species).toBe(5);
  }, 300_000);

  it('the same seed gives the same solution', () => {
    const job: CantusJob = { kind: 'cantus', style: 'tonal', tonality: k('C', 'major'), length: 9, seed: 3, voices: 3, cantusVoice: 2, species: 5, active: 1 };
    const cantus = newCantus(job);
    // the search keeps the best it finds in its 15 seconds: a clock that moves by the same step at every look makes the two runs
    // stop at the same point, however fast the computer is
    const solve = () => {
      let looks = 0;
      const clock = vi.spyOn(Date, 'now').mockImplementation(() => 1e12 + looks++ * 30);
      try {
        return solveMultiSpecies({ cantus, voices: 3, cantusVoice: 2, active: 1, species: 5, style: 'tonal', seed: 4 });
      } finally {
        clock.mockRestore();
      }
    };
    const a = solve();
    const b = solve();
    expect(a).toBeDefined();
    expect(a?.exercise.voices.map((v) => v.events)).toEqual(b?.exercise.voices.map((v) => v.events));
    expect(hasMultiSpeciesSolution({ cantus, voices: 3, cantusVoice: 2, active: 1, species: 5, style: 'tonal' })).toBe(true);
  }, 300_000);
});
