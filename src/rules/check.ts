import type { Exercise } from '../core';
import { DEFAULT_STYLE, type CounterpointStyle } from './style';
import { ruleBookFor } from './ruleBook';
import type { Violation } from './types';

export class UnsupportedExerciseError extends Error {}

/**
 * Checks an exercise and returns every violation found.
 * `style` picks the rule set: 'modal' (Fux, the default) or 'tonal' (Dubois). Supported:
 * two voices (one cantus firmus and one counterpoint) in first to fifth species; three or four
 * voices in first species, or with one voice in species 2-5 and the others in first (modal and
 * tonal); in the tonal setting also mixed species (two or more moving voices) and canons.
 * If the rhythm does not fit the species, only that is reported, because the
 * other rules assume it.
 */
export function checkExercise(exercise: Exercise, style: CounterpointStyle = DEFAULT_STYLE): Violation[] {
  const book = ruleBookFor(style, exercise);
  if (!book) {
    throw new UnsupportedExerciseError('No rule book covers this exercise: two voices (any species), three or four voices (one voice outside the first species, or mixed species in the tonal setting) and tonal canons are supported');
  }
  const problems = book.structure(exercise);
  return problems.length > 0 ? problems : book.rules.flatMap((rule) => rule(exercise));
}

export function hasErrors(violations: readonly Violation[]): boolean {
  return violations.some((violation) => violation.severity === 'error');
}
