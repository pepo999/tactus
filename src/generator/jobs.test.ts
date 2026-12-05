import { describe, expect, it } from 'vitest';
import { cantusFirmusOf, key, modal } from '../core';
import { checkExercise, checkHarmony, hasErrors } from '../rules';
import { generateCantus, isQuick, runJob } from './jobs';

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
