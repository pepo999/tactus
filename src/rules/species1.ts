/**
 * First species, two voices (Fux). Voice 0 is the upper voice, voice 1 the lower.
 * Which rules are errors and which are suggestions was decided by the project
 * owner (see CLAUDE.md).
 */
import {
  cantusFirmusOf,
  comparePitch,
  durationEquals,
  intervalBetween,
  motionBetween,
  simpleNumber,
  tonicOf,
  type Exercise,
} from '../core';
import {
  counterpointIndices,
  harmonicPoints,
  isConsonance,
  isImperfectConsonance,
  isLeap,
  isStep,
  melodicLine,
  perfectKind,
  type HarmonicPoint,
} from './analysis';
import { intervalParams, pairs, runs, violation } from './helpers';
import {
  consecutiveLeapsLine,
  forbiddenLeapLine,
  minorSixthDownLine,
  leapNotRecoveredLine,
  multipleClimaxLine,
  outlinedTritoneLine,
  repeatedNoteLine,
  type LineRule,
} from './melodic';
import type { NoteRef, Rule, RuleId, Violation } from './types';

const UPPER = 0;
const LOWER = 1;

function refs(...points: HarmonicPoint[]): NoteRef[] {
  return points.flatMap((point) => [point.upper.ref, point.lower.ref]);
}

function points(exercise: Exercise): HarmonicPoint[] {
  return harmonicPoints(exercise, UPPER, LOWER);
}

// ---------------------------------------------------------------- structure

/** Species 1: the counterpoint has one note against each cantus firmus note, same duration, no rests or ties. */
export const species1Rhythm: Rule = (exercise) => {
  const cantus = cantusFirmusOf(exercise);
  return counterpointIndices(exercise).flatMap((voiceIndex) => {
    const voice = exercise.voices[voiceIndex];
    if (!voice) return [];
    if (voice.events.length !== cantus.events.length) {
      return [violation('species1Rhythm', 'error', [], { reason: 'noteCount', voiceIndex })];
    }
    return voice.events.flatMap((event, eventIndex) => {
      const cantusEvent = cantus.events[eventIndex];
      const matches =
        event.kind === 'note' &&
        !event.tiedToNext &&
        cantusEvent !== undefined &&
        durationEquals(event.duration, cantusEvent.duration);
      return matches ? [] : [violation('species1Rhythm', 'error', [{ voiceIndex, eventIndex }], { reason: 'rhythm' })];
    });
  });
};

// ---------------------------------------------------------------- harmonic errors

export const dissonance: Rule = (exercise) =>
  points(exercise)
    .filter((point) => !isConsonance(point.interval))
    .map((point) => violation('dissonance', 'error', refs(point), intervalParams(point.interval)));

/** Start on a perfect consonance; with the counterpoint below, not on a fifth. */
export const openingInterval: Rule = (exercise) => {
  const [first] = points(exercise);
  if (!first) return [];
  const kind = perfectKind(first.interval);
  if (kind === undefined) {
    return [violation('openingInterval', 'error', refs(first), { reason: 'notPerfect', ...intervalParams(first.interval) })];
  }
  const counterpointBelow = exercise.voices[LOWER]?.role === 'counterpoint';
  if (kind === 'fifth' && counterpointBelow) {
    return [violation('openingInterval', 'error', refs(first), { reason: 'fifthBelow' })];
  }
  return [];
};

/** End on a unison or octave, both voices on the tonic (final). */
export const closingInterval: Rule = (exercise) => {
  const last = points(exercise).at(-1);
  if (!last) return [];
  if (perfectKind(last.interval) !== 'unisonOrOctave') {
    return [violation('closingInterval', 'error', refs(last), { reason: 'notOctave', ...intervalParams(last.interval) })];
  }
  const tonic = tonicOf(exercise.tonality);
  const onTonic = [last.upper, last.lower].every(
    ({ note }) => note.pitch.step === tonic.step && note.pitch.alter === tonic.alter,
  );
  return onTonic ? [] : [violation('closingInterval', 'error', refs(last), { reason: 'notTonic' })];
};

/**
 * Cadence: major sixth expanding to the octave, or minor third contracting to
 * the unison (or their compounds), both voices by step in contrary motion.
 * This forces the raised leading tone; in Phrygian the half step is in the
 * other voice (F -> E), so the leading tone stays unraised, as in Fux.
 */
export const cadence: Rule = (exercise) => cadenceBetween(exercise, UPPER, LOWER);

/** The cadence of two given voices (the outer voices in three or four parts). */
export function cadenceBetween(exercise: Exercise, upperIndex: number, lowerIndex: number): Violation[] {
  const all = harmonicPoints(exercise, upperIndex, lowerIndex);
  const penultimate = all.at(-2);
  const last = all.at(-1);
  if (!penultimate || !last) return [];

  const { interval } = penultimate;
  const simple = simpleNumber(interval);
  const rightInterval = (simple === 6 && interval.quality === 'major') || (simple === 3 && interval.quality === 'minor');
  const motion = motionBetween(
    penultimate.upper.note.pitch,
    last.upper.note.pitch,
    penultimate.lower.note.pitch,
    last.lower.note.pitch,
  );
  const bySteps =
    isStep(intervalBetween(penultimate.upper.note.pitch, last.upper.note.pitch)) &&
    isStep(intervalBetween(penultimate.lower.note.pitch, last.lower.note.pitch));

  if (rightInterval && motion === 'contraryMotion' && bySteps && perfectKind(last.interval) === 'unisonOrOctave') {
    return [];
  }
  return [violation('cadence', 'error', refs(penultimate, last), intervalParams(interval))];
}

/** Perfect consonances may not be reached by similar motion: parallel and hidden fifths/octaves. */
export const perfectBySimilarMotion: Rule = (exercise) =>
  pairs(points(exercise)).flatMap(([previous, current]) => {
    const kind = perfectKind(current.interval);
    if (kind === undefined) return [];
    const motion = motionBetween(
      previous.upper.note.pitch,
      current.upper.note.pitch,
      previous.lower.note.pitch,
      current.lower.note.pitch,
    );
    if (motion !== 'similarMotion') return [];
    const parallel = perfectKind(previous.interval) === kind;
    const ruleId: RuleId =
      kind === 'fifth'
        ? parallel
          ? 'parallelFifths'
          : 'hiddenFifths'
        : parallel
          ? 'parallelOctaves'
          : 'hiddenOctaves';
    return [violation(ruleId, 'error', refs(previous, current))];
  });

/** The point of a harmonic point that belongs to the counterpoint voice. */
function counterpointSide(exercise: Exercise, point: HarmonicPoint): 'upper' | 'lower' {
  return exercise.voices[point.upper.ref.voiceIndex]?.role === 'counterpoint' ? 'upper' : 'lower';
}

function counterpointLeaps(exercise: Exercise, previous: HarmonicPoint, current: HarmonicPoint): boolean {
  const side = counterpointSide(exercise, current);
  return isLeap(intervalBetween(previous[side].note.pitch, current[side].note.pitch));
}

/**
 * An octave may not be reached by a leap of the counterpoint from a wider
 * interval, in contrary motion (Fux, p. 54: "malè"). Unisons: see unisonByLeap.
 */
export const leapIntoOctave: Rule = (exercise) =>
  pairs(points(exercise)).flatMap(([previous, current]) => {
    if (perfectKind(current.interval) !== 'unisonOrOctave' || current.interval.number === 1) return [];
    const converging = previous.interval.number > current.interval.number;
    const motion = motionBetween(
      previous.upper.note.pitch,
      current.upper.note.pitch,
      previous.lower.note.pitch,
      current.lower.note.pitch,
    );
    return converging && motion === 'contraryMotion' && counterpointLeaps(exercise, previous, current)
      ? [violation('leapIntoOctave', 'error', refs(previous, current))]
      : [];
  });

/**
 * A unison may not be reached or left by a leap of the counterpoint (Fux, p. 54).
 * A leap in the cantus firmus is tolerated, because it cannot be changed.
 */
export const unisonByLeap: Rule = (exercise) =>
  pairs(points(exercise)).flatMap(([previous, current]) => {
    const touchesUnison = previous.interval.number === 1 || current.interval.number === 1;
    return touchesUnison && counterpointLeaps(exercise, previous, current)
      ? [violation('unisonByLeap', 'error', refs(previous, current), { reached: current.interval.number === 1 ? 1 : 0 })]
      : [];
  });

/** The unison is allowed only at the beginning and at the end. */
export const unisonInMiddle: Rule = (exercise) =>
  points(exercise)
    .slice(1, -1)
    .filter((point) => point.interval.number === 1)
    .map((point) => violation('unisonInMiddle', 'error', refs(point)));

// ---------------------------------------------------------------- melodic rules (counterpoint voices)

/** Applies a shared melodic rule to every counterpoint voice. */
export function onCounterpoint(lineRule: LineRule): Rule {
  return (exercise) =>
    counterpointIndices(exercise).flatMap((voiceIndex) => {
      const voice = exercise.voices[voiceIndex];
      return voice ? lineRule(melodicLine(voice, voiceIndex)) : [];
    });
}

export const forbiddenLeap: Rule = onCounterpoint((line) => [...forbiddenLeapLine(line, { sixths: 'tonal' }), ...minorSixthDownLine(line)]);
/** Repeated notes are a suggestion, however many: Fux repeats a note three times (Mixolydian). */
export const repeatedNote: Rule = onCounterpoint(repeatedNoteLine('suggestion'));
export const leapNotRecovered: Rule = onCounterpoint(leapNotRecoveredLine);
export const consecutiveLeaps: Rule = onCounterpoint(consecutiveLeapsLine);
export const outlinedTritone: Rule = onCounterpoint(outlinedTritoneLine);
export const multipleClimax: Rule = onCounterpoint(multipleClimaxLine);

// ---------------------------------------------------------------- harmonic suggestions

/** More than three consecutive thirds (or sixths). */
export const consecutiveImperfect: Rule = (exercise) =>
  runs(points(exercise), (a, b) => simpleNumber(a.interval) === simpleNumber(b.interval))
    .filter((run) => run.length > 3 && run[0] !== undefined && isImperfectConsonance(run[0].interval))
    .map((run) =>
      violation('consecutiveImperfect', 'suggestion', refs(...run), {
        number: simpleNumber((run[0] as HarmonicPoint).interval),
        count: run.length,
      }),
    );

export const voiceSpacing: Rule = (exercise) =>
  points(exercise)
    .filter((point) => point.interval.number > 10)
    .map((point) => violation('voiceSpacing', 'suggestion', refs(point), intervalParams(point.interval)));

/** The voices cross: Fux recommends it where it helps the lines (p. 36 in Mann) and does it in many examples, so it is a remark. */
export const voiceCrossing: Rule = (exercise) =>
  points(exercise)
    .filter((point) => comparePitch(point.upper.note.pitch, point.lower.note.pitch) < 0)
    .map((point) => violation('voiceCrossing', 'remark', refs(point)));

/** All species 1 rules, errors first. */
export const species1Rules: readonly Rule[] = [
  dissonance,
  openingInterval,
  closingInterval,
  cadence,
  perfectBySimilarMotion,
  leapIntoOctave,
  unisonByLeap,
  unisonInMiddle,
  forbiddenLeap,
  repeatedNote,
  consecutiveImperfect,
  leapNotRecovered,
  consecutiveLeaps,
  outlinedTritone,
  multipleClimax,
  voiceSpacing,
  voiceCrossing,
];
