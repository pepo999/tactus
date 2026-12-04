import { describe, expect, it } from 'vitest';
import { checkExercise } from '../../rules';
import { examplesFor } from './examples';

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
});
