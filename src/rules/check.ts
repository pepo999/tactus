import type { Exercise } from '../core';
import { DEFAULT_STYLE, type CounterpointStyle } from './style';
import { ruleBookFor } from './ruleBook';
import type { Violation } from './types';

export class UnsupportedExerciseError extends Error {}

/**
 * Checks an exercise and returns every violation found.
 * Supported so far: two voices (one cantus firmus and one counterpoint) in
 * first to fifth species, three or four voices in first species, and three or four
 * voices with one voice in second species and the others in first (Fux's model).
 * If the rhythm does not fit the species, only that is reported, because the
 * other rules assume it.
 */
export function checkExercise(exercise: Exercise, style: CounterpointStyle = DEFAULT_STYLE): Violation[] {
  const book = ruleBookFor(style, exercise);
  if (!book) {
    throw new UnsupportedExerciseError('Two voices (any species), or three or four voices with at most one voice outside the first species, are supported');
  }
  const problems = book.structure(exercise);
  return problems.length > 0 ? problems : book.rules.flatMap((rule) => rule(exercise));
}

export function hasErrors(violations: readonly Violation[]): boolean {
  return violations.some((violation) => violation.severity === 'error');
}
