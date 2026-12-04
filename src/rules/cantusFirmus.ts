/**
 * Rules for a cantus firmus on its own. Used to check a cantus firmus a user
 * enters and, by the generator, to build new ones: the same rules for both.
 * Fux gives no explicit rules for the cantus firmus; these were decided by the
 * project owner, with Fux's six cantus firmi as the reference (see CLAUDE.md).
 */
import {
  cantusFirmusOf,
  directionBetween,
  intervalBetween,
  midi,
  scalePitchClasses,
  STEP_SEMITONES,
  tonicOf,
  type Exercise,
  type PitchClass,
  type Tonality,
} from '../core';
import { isLeap, melodicLine, type PlacedNote } from './analysis';
import { pairs, violation } from './helpers';
import {
  consecutiveLeapsLine,
  forbiddenLeapLine,
  leapNotRecoveredLine,
  multipleClimaxLine,
  outlinedTritoneLine,
  repeatedNoteLine,
  type LineRule,
} from './melodic';
import type { Rule, Violation } from './types';

/** At most this share of the moves may be leaps. */
export const MAX_LEAP_SHARE = 1 / 3;

/** The largest range of a cantus firmus, in semitones (an octave). */
export const MAX_RANGE_SEMITONES = 12;

function samePitchClass(a: PitchClass, b: PitchClass): boolean {
  return a.step === b.step && a.alter === b.alter;
}

/**
 * The raised leading tone that may precede the final (7 -> 1), when the
 * seventh degree of the tonality is a whole tone below the tonic.
 * None in Phrygian, where the cadence is 2 -> 1 with the half step above.
 */
export function raisedLeadingTone(tonality: Tonality): PitchClass | undefined {
  if (tonality.kind === 'mode' && tonality.mode === 'phrygian') return undefined;
  const seventh = scalePitchClasses(tonality)[6];
  if (!seventh) return undefined;
  const tonic = tonicOf(tonality);
  const semitones = (pc: PitchClass) => STEP_SEMITONES[pc.step] + pc.alter;
  const distance = (((semitones(tonic) - semitones(seventh)) % 12) + 12) % 12;
  if (distance !== 2 || seventh.alter === 1) return undefined;
  return { step: seventh.step, alter: (seventh.alter + 1) as PitchClass['alter'] };
}

/** Applies a line rule to the cantus firmus. */
function onCantus(lineRule: LineRule): Rule {
  return (exercise) => lineRule(cantusLine(exercise));
}

function cantusLine(exercise: Exercise): PlacedNote[] {
  const cantus = cantusFirmusOf(exercise);
  return melodicLine(cantus, exercise.voices.indexOf(cantus));
}

// ---------------------------------------------------------------- errors

export const cantusStart: Rule = (exercise) => {
  const [first] = cantusLine(exercise);
  if (!first) return [];
  return samePitchClass(first.note.pitch, tonicOf(exercise.tonality))
    ? []
    : [violation('cantusStart', 'error', [first.ref])];
};

/** Ends on the tonic, reached by step from above (2 -> 1) or by half step from below (7 -> 1). */
export const cantusEnding: Rule = (exercise) => {
  const line = cantusLine(exercise);
  const last = line.at(-1);
  const penultimate = line.at(-2);
  if (!last || !penultimate) return [];
  const onTonic = samePitchClass(last.note.pitch, tonicOf(exercise.tonality));
  const approach = intervalBetween(penultimate.note.pitch, last.note.pitch);
  const direction = directionBetween(penultimate.note.pitch, last.note.pitch);
  const fromAbove = approach.number === 2 && direction === 'descending';
  const halfStepBelow = approach.number === 2 && approach.quality === 'minor' && direction === 'ascending';
  return onTonic && (fromAbove || halfStepBelow)
    ? []
    : [violation('cantusEnding', 'error', [penultimate.ref, last.ref])];
};

/** Only notes of the tonality; the raised leading tone only just before the final. */
export const nonDiatonic: Rule = (exercise) => {
  const line = cantusLine(exercise);
  const scale = scalePitchClasses(exercise.tonality);
  const leadingTone = raisedLeadingTone(exercise.tonality);
  return line.flatMap((placed, index) => {
    const pitchClass = placed.note.pitch;
    if (scale.some((pc) => samePitchClass(pc, pitchClass))) return [];
    const isPenultimate = index === line.length - 2;
    if (isPenultimate && leadingTone && samePitchClass(leadingTone, pitchClass)) return [];
    return [violation('nonDiatonic', 'error', [placed.ref])];
  });
};

export const cantusRange: Rule = (exercise) => {
  const line = cantusLine(exercise);
  if (line.length === 0) return [];
  const heights = line.map(({ note }) => midi(note.pitch));
  const span = Math.max(...heights) - Math.min(...heights);
  return span > MAX_RANGE_SEMITONES
    ? [violation('cantusRange', 'error', line.map((placed) => placed.ref), { semitones: span })]
    : [];
};

export const cantusForbiddenLeap: Rule = onCantus(forbiddenLeapLine);
export const cantusRepeatedNote: Rule = onCantus(repeatedNoteLine('error'));

// ---------------------------------------------------------------- suggestions

export const tooManyLeaps: Rule = (exercise) => {
  const moves = pairs(cantusLine(exercise));
  if (moves.length === 0) return [];
  const leaps = moves.filter(([from, to]) => isLeap(intervalBetween(from.note.pitch, to.note.pitch)));
  return leaps.length / moves.length > MAX_LEAP_SHARE
    ? [violation('tooManyLeaps', 'suggestion', leaps.flatMap(([from, to]) => [from.ref, to.ref]), { leaps: leaps.length, moves: moves.length })]
    : [];
};

export const cantusLeapNotRecovered: Rule = onCantus(leapNotRecoveredLine);
export const cantusConsecutiveLeaps: Rule = onCantus(consecutiveLeapsLine);
export const cantusOutlinedTritone: Rule = onCantus(outlinedTritoneLine);
export const cantusMultipleClimax: Rule = onCantus(multipleClimaxLine);

/** All cantus firmus rules, errors first. */
export const cantusFirmusRules: readonly Rule[] = [
  cantusStart,
  cantusEnding,
  nonDiatonic,
  cantusRange,
  cantusForbiddenLeap,
  cantusRepeatedNote,
  tooManyLeaps,
  cantusLeapNotRecovered,
  cantusConsecutiveLeaps,
  cantusOutlinedTritone,
  cantusMultipleClimax,
];

/**
 * Rules whose violations on the beginning of a melody can never disappear by
 * adding notes. The generator uses them to discard a beginning early.
 */
export const cantusFirmusPrefixRules: readonly Rule[] = [
  cantusStart,
  cantusRange,
  cantusForbiddenLeap,
  cantusRepeatedNote,
  cantusLeapNotRecovered,
  cantusConsecutiveLeaps,
];

/** Checks the cantus firmus of an exercise against all cantus firmus rules. */
export function checkCantusFirmus(exercise: Exercise): Violation[] {
  return cantusFirmusRules.flatMap((rule) => rule(exercise));
}
