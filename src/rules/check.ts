import type { Exercise } from '../core';
import { species1Rhythm, species1Rules } from './species1';
import { species2Rhythm, species2Rules } from './species2';
import { species3Rhythm, species3Rules } from './species3';
import { species4Rhythm, species4Rules } from './species4';
import { isFirstSpeciesOnly, multiVoiceRhythm, multiVoiceRules } from './multivoice';
import { species5Rhythm, species5Rules } from './species5';
import { multiSpeciesRhythm, multiSpeciesRules, multiSpeciesShape } from './multiSpecies';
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
export function checkExercise(exercise: Exercise): Violation[] {
  const [first] = exercise.voices.filter((voice) => voice.role === 'counterpoint');
  const moving = multiSpeciesShape(exercise);
  if (moving) return withStructure(exercise, multiSpeciesRhythm(moving), multiSpeciesRules(moving));
  if (exercise.voices.length >= 3 && exercise.voices.length <= 4 && isFirstSpeciesOnly(exercise)) {
    return withStructure(exercise, multiVoiceRhythm, multiVoiceRules);
  }
  if (exercise.voices.length !== 2 || !first || first.role !== 'counterpoint') {
    throw new UnsupportedExerciseError('Two voices (any species), or three or four voices with at most one voice outside the first species, are supported');
  }
  switch (first.species) {
    case 1:
      return withStructure(exercise, species1Rhythm, species1Rules);
    case 2:
      return withStructure(exercise, species2Rhythm, species2Rules);
    case 3:
      return withStructure(exercise, species3Rhythm, species3Rules);
    case 4:
      return withStructure(exercise, species4Rhythm, species4Rules);
    case 5:
      return withStructure(exercise, species5Rhythm, species5Rules);
    default:
      throw new UnsupportedExerciseError(`Species ${first.species} is not supported yet`);
  }
}

function withStructure(
  exercise: Exercise,
  structure: (exercise: Exercise) => Violation[],
  rules: readonly ((exercise: Exercise) => Violation[])[],
): Violation[] {
  const problems = structure(exercise);
  return problems.length > 0 ? problems : rules.flatMap((rule) => rule(exercise));
}

export function hasErrors(violations: readonly Violation[]): boolean {
  return violations.some((violation) => violation.severity === 'error');
}
