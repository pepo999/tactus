import { describe, expect, it } from 'vitest';
import { checkExercise, hasErrors } from './check';
import { fuxSpecies1, fuxSpecies1Pupil } from './fixtures/fux';

describe("Fux's first-species solutions (Gradus ad Parnassum, 1725)", () => {
  it.each(fuxSpecies1.map((f) => [f.name, f.exercise] as const))('%s has no errors', (_name, exercise) => {
    const errors = checkExercise(exercise).filter((v) => v.severity === 'error');
    expect(errors).toEqual([]);
  });
});

describe("the pupil's mistakes in Fux's first-species lesson", () => {
  it.each(fuxSpecies1Pupil.map((f) => [f.name, f] as const))('%s', (_name, fixture) => {
    const violations = checkExercise(fixture.exercise);
    expect(hasErrors(violations)).toBe(true);
    const errorIds = violations.filter((v) => v.severity === 'error').map((v) => v.ruleId);
    expect(errorIds).toEqual(fixture.expectedErrors);
  });
});
