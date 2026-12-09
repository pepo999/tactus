import { describe, expect, it } from 'vitest';
import { isCanonOffered } from '../../core';
import { checkExercise } from '../../rules';
import { CANON_FAMILIES, canonExamplesFor, examplesFor, tonalExamplesFor } from './examples';
import { THEORY_CANON_FAMILIES } from './content.it';

describe('theory examples', () => {
  it.each([3, 4] as const)('has a correct first species example in %i voices', (voices) => {
    const examples = examplesFor(1, voices);
    expect(examples).toHaveLength(1);
    const exercise = examples[0]!.exercise;
    expect(exercise.voices).toHaveLength(voices);
    expect(checkExercise(exercise).filter((v) => v.severity === 'error')).toEqual([]);
  }, 120_000);

  it.each([[2, 3], [2, 4], [3, 3], [3, 4], [4, 3], [5, 3]] as const)('has a correct species %i example in %i voices', (species, voices) => {
    const examples = examplesFor(species, voices);
    expect(examples).toHaveLength(1);
    const exercise = examples[0]!.exercise;
    expect(exercise.voices).toHaveLength(voices);
    expect(exercise.voices.some((voice) => voice.role === 'counterpoint' && voice.species === species)).toBe(true);
    expect(checkExercise(exercise).filter((v) => v.severity === 'error')).toEqual([]);
  }, 120_000);

  it('keeps the two voice examples for every species', () => {
    for (const species of [1, 2, 3, 4, 5] as const) expect(examplesFor(species).length).toBeGreaterThan(0);
  });

  it.each([1, 2, 3, 4, 5] as const)('has a correct and a deliberately wrong tonal example for species %i', (species) => {
    const [correct, wrong] = tonalExamplesFor(species);
    expect(correct).toBeDefined();
    expect(checkExercise(correct!.exercise, 'tonal').filter((v) => v.severity === 'error')).toEqual([]);
    expect(wrong).toBeDefined();
    expect(wrong!.errors!.length).toBeGreaterThan(0);
    expect(checkExercise(wrong!.exercise, 'tonal').some((v) => v.severity === 'error')).toBe(true);
  }, 60_000);

  it.each([3, 4] as const)('has a correct and a deliberately wrong tonal first species example in %i voices', (voices) => {
    const [correct, wrong] = tonalExamplesFor(1, voices);
    expect(correct).toBeDefined();
    expect(correct!.exercise.voices).toHaveLength(voices);
    expect(checkExercise(correct!.exercise, 'tonal').filter((v) => v.severity === 'error')).toEqual([]);
    expect(wrong).toBeDefined();
    expect(wrong!.mistake?.severity).toBe('error');
    expect(wrong!.errors!.length).toBeGreaterThan(0);
    expect(checkExercise(wrong!.exercise, 'tonal').some((v) => v.severity === 'error')).toBe(true);
  }, 120_000);

  it.each([[2, 3], [2, 4], [3, 3], [3, 4], [4, 3], [4, 4], [5, 3], [5, 4]] as const)('has a correct and a deliberately wrong tonal species %i example in %i voices', (species, voices) => {
    const [correct, wrong] = tonalExamplesFor(species, voices);
    expect(correct).toBeDefined();
    expect(correct!.caption).toBe('');
    expect(correct!.exercise.voices).toHaveLength(voices);
    expect(correct!.exercise.voices.some((voice) => voice.role === 'counterpoint' && voice.species === species)).toBe(true);
    expect(checkExercise(correct!.exercise, 'tonal').filter((v) => v.severity === 'error')).toEqual([]);
    expect(wrong).toBeDefined();
    expect(wrong!.mistake?.severity).toBe('error');
    expect(wrong!.errors!.length).toBeGreaterThan(0);
    expect(checkExercise(wrong!.exercise, 'tonal').some((v) => v.severity === 'error')).toBe(true);
  }, 120_000);

  it('has a name and an offered setup for every canon family', () => {
    expect(THEORY_CANON_FAMILIES).toHaveLength(CANON_FAMILIES.length);
    for (const spec of CANON_FAMILIES) expect(isCanonOffered(spec)).toBe(true);
  });

  it.each(CANON_FAMILIES.map((_, family) => family))('has a correct and a deliberately wrong canon example for family %i', (family) => {
    const [correct, wrong] = canonExamplesFor(family);
    expect(correct).toBeDefined();
    expect(correct!.caption).toBe('');
    expect(correct!.exercise.canon).toEqual(CANON_FAMILIES[family]);
    expect(checkExercise(correct!.exercise, 'tonal').filter((v) => v.severity === 'error')).toEqual([]);
    expect(wrong).toBeDefined();
    expect(wrong!.mistake?.severity).toBe('error');
    expect(wrong!.errors!.length).toBeGreaterThan(0);
    expect(checkExercise(wrong!.exercise, 'tonal').some((v) => v.severity === 'error')).toBe(true);
  }, 120_000);

  it('gives nothing for an unknown canon family', () => {
    expect(canonExamplesFor(99)).toEqual([]);
  });
});
