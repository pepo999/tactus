import { describe, expect, it } from 'vitest';
import { cantusFirmusOf, key, modal } from '../core';
import { checkExercise, checkHarmony, hasErrors } from '../rules';
import { generateCantus, isQuick, newCantus, runJob } from './jobs';

const dorian = modal('dorian');

describe('jobs (what the app sends to its worker)', () => {
  it('a cantus job gives a cantus firmus of the asked length', () => {
    const cantus = runJob({ kind: 'cantus', tonality: dorian, length: 10, seed: 5, voices: 2, cantusVoice: 1, species: 1, active: 0 });
    expect(cantusFirmusOf(cantus).events).toHaveLength(10);
  });

  it('is reproducible: the same seed gives the same cantus firmus', () => {
    const a = generateCantus(dorian, 9, 42);
    const b = generateCantus(dorian, 9, 42);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });

  it('with two voices every cantus firmus can be completed', () => {
    const cantus = generateCantus(dorian, 9, 3);
    expect(runJob({ kind: 'completable', cantus, voices: 2, cantusVoice: 1, species: 1, active: 0 })).toBe(true);
  });

  it('with three voices it answers whether the cantus firmus can be completed', () => {
    const cantus = generateCantus(dorian, 9, 3);
    expect(typeof runJob({ kind: 'completable', cantus, voices: 3, cantusVoice: 1, species: 2, active: 0 })).toBe('boolean');
  }, 60_000);

  it('a solution job solves a first species exercise (cantus firmus in the top voice), without errors', () => {
    const cantus = generateCantus(dorian, 9, 3);
    const solution = runJob({ kind: 'solution', cantus, voices: 2, cantusVoice: 0, species: 1, active: 0, seed: 1 });
    expect(solution).toBeDefined();
    expect(hasErrors(checkExercise(solution!.exercise))).toBe(false);
    expect(solution!.exercise.voices.map((voice) => voice.role)).toEqual(['cantusFirmus', 'counterpoint']);
  });

  it('the work that is quick stays on the page, the rest goes to the worker', () => {
    const cantus = generateCantus(dorian, 9, 3);
    expect(isQuick({ kind: 'cantus', tonality: dorian, length: 9, seed: 1, voices: 2, cantusVoice: 1, species: 1, active: 0 })).toBe(true);
    expect(isQuick({ kind: 'cantus', tonality: dorian, length: 9, seed: 1, voices: 4, cantusVoice: 3, species: 2, active: 0 })).toBe(false);
    expect(isQuick({ kind: 'solution', cantus, voices: 2, cantusVoice: 1, species: 5, active: 0, seed: 1 })).toBe(false);
  });

  it('harmony jobs: a melody that can be harmonized, and a solution without errors', () => {
    const tonality = key({ step: 0, alter: 0 }, 'major');
    const melody = runJob({ kind: 'harmonyMelody', tonality, voice: 0, seed: 7, famous: false });
    expect(melody).toBeDefined();
    const solved = runJob({ kind: 'harmonySolution', melody: melody!, seed: 1 });
    expect(solved).toBeDefined();
    expect(checkHarmony(solved!.exercise).filter((v) => v.severity === 'error')).toEqual([]);
    expect(isQuick({ kind: 'harmonySolution', melody: melody!, seed: 1 })).toBe(false);
  }, 60_000);
});

describe('every exercise offered has a solution', () => {
  const job = { kind: 'cantus' as const, tonality: dorian, length: 9, seed: 7, voices: 3 as const, cantusVoice: 1, species: 2 as const, active: 0 };

  it('a cantus firmus whose checks time out on a slow device is looked for again with a longer limit, never offered as it is', () => {
    const seconds: number[] = [];
    const accepted: string[] = [];
    // every check of the first round "times out" (false); the first one of the longer round passes
    const check = (cantus: ReturnType<typeof generateCantus>, _layout: unknown, limit: number): boolean => {
      seconds.push(limit);
      const ok = seconds.length > 80;
      if (ok) accepted.push(JSON.stringify(cantus));
      return ok;
    };
    const cantus = newCantus(job, check);
    expect(seconds.slice(0, 80).every((limit) => limit === seconds[0])).toBe(true);
    expect(seconds[80]).toBeGreaterThan(seconds[0] as number);
    expect(seconds).toHaveLength(81);
    expect(JSON.stringify(cantus)).toBe(accepted[0]);
  });

  it('with several voices the cantus firmus offered gets a solution from the solution job, for every species and a few seeds', () => {
    for (const species of [1, 2, 3, 4, 5] as const) {
      const base = { ...job, species, active: species === 1 ? 0 : 2, seed: 11 + species };
      const cantus = newCantus(base);
      for (const seed of [1, 12345]) {
        const solution = runJob({ kind: 'solution', cantus, voices: 3, cantusVoice: 1, species, active: base.active, seed });
        expect(solution, `species ${species}, seed ${seed}`).toBeDefined();
        expect(hasErrors(checkExercise(solution!.exercise))).toBe(false);
      }
    }
  }, 240_000);

  it('with two voices every species has a solution above and below, whatever the seed', () => {
    for (const species of [1, 2, 3, 4, 5] as const) {
      const cantus = generateCantus(dorian, 10, 20 + species);
      for (const cantusVoice of [0, 1]) {
        for (const seed of [0, 987]) {
          expect(runJob({ kind: 'solution', cantus, voices: 2, cantusVoice, species, active: 0, seed }), `species ${species}, voice ${cantusVoice}`).toBeDefined();
        }
      }
    }
  }, 120_000);

  it('a famous or generated harmony melody that is offered gets a solution', () => {
    const tonality = key({ step: 0, alter: 0 }, 'major');
    for (const [voice, seed, famous] of [[0, 1, true], [3, 2, true], [1, 3, false]] as const) {
      const melody = runJob({ kind: 'harmonyMelody', tonality, voice, seed, famous });
      expect(melody).toBeDefined();
      const solution = runJob({ kind: 'harmonySolution', melody: melody!, seed: 9 });
      expect(solution).toBeDefined();
      expect(hasErrors(checkHarmony(solution!.exercise))).toBe(false);
    }
  }, 120_000);
});
