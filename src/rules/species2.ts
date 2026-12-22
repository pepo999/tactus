/**
 * Second species, two voices (Fux): two minims against each cantus firmus
 * semibreve. The first minim is the downbeat (thesis), the second the weak
 * beat (arsis). Rules that mean the same as in first species are reused from
 * species1.ts; only what is specific to the rhythm is defined here.
 * Which findings are errors, suggestions or remarks was decided by the project
 * owner (see CLAUDE.md). Page numbers refer to Fux's Latin first edition (1725).
 */
import {
  cantusFirmusOf,
  directionBetween,
  duration,
  durationEquals,
  intervalBetween,
  motionBetween,
  scalePitchClasses,
  simpleNumber,
  type Duration,
  type Exercise,
  type Pitch,
  type Step,
} from '../core';
import {
  counterpointIndices,
  harmonicPoints,
  isConsonance,
  isImperfectConsonance,
  perfectKind,
  type HarmonicPoint,
} from './analysis';
import { intervalParams, pairs, runs, violation } from './helpers';
import { leapNotRecoveredAnyDirectionLine } from './melodic';
import type { NoteRef, Rule } from './types';
import {
  cadence,
  closingInterval,
  consecutiveLeaps,
  forbiddenLeap,
  multipleClimax,
  onCounterpoint,
  openingInterval,
  outlinedTritone,
  perfectBySimilarMotion,
  repeatedNote,
  voiceCrossing,
  voiceSpacing,
} from './species1';

const UPPER = 0;
const LOWER = 1;

export function points(exercise: Exercise): HarmonicPoint[] {
  return harmonicPoints(exercise, UPPER, LOWER);
}

export function refs(...pts: HarmonicPoint[]): NoteRef[] {
  return pts.flatMap((point) => [point.upper.ref, point.lower.ref]);
}

/** The cantus firmus note begins here: this is a downbeat. */
export function isDownbeat(exercise: Exercise, point: HarmonicPoint): boolean {
  return exercise.voices[UPPER]?.role === 'cantusFirmus' ? point.upperStartsHere : point.lowerStartsHere;
}

/** Which of the two voices is the counterpoint. */
export function counterpointSide(exercise: Exercise): 'upper' | 'lower' {
  return exercise.voices[UPPER]?.role === 'counterpoint' ? 'upper' : 'lower';
}

// ---------------------------------------------------------------- structure

interface Expected {
  readonly rest: boolean;
  readonly duration: Duration;
}

/**
 * Two minims for every cantus firmus note except the last, which gets one
 * semibreve; the first minim may be a rest (Fux, p. 59).
 */
function expectedPattern(cantus: Exercise, withRest: boolean, parts: number): Expected[] {
  const events = cantusFirmusOf(cantus).events;
  const pattern: Expected[] = [];
  events.forEach((event, index) => {
    if (index === events.length - 1) {
      pattern.push({ rest: false, duration: event.duration });
    } else {
      const part = duration(event.duration.numerator, event.duration.denominator * parts);
      for (let k = 0; k < parts; k++) pattern.push({ rest: index === 0 && k === 0 && withRest, duration: part });
    }
  });
  return pattern;
}

/** Index of the first event that does not fit the pattern, or -1 if all fit. */
function firstMismatch(
  events: Exercise['voices'][number]['events'],
  pattern: readonly Expected[],
  tieAllowed: (index: number) => boolean,
): number {
  const common = Math.min(events.length, pattern.length);
  for (let index = 0; index < common; index++) {
    const event = events[index];
    const expected = pattern[index];
    const fits =
      event !== undefined &&
      expected !== undefined &&
      (event.kind === 'rest') === expected.rest &&
      durationEquals(event.duration, expected.duration) &&
      !(event.kind === 'note' && event.tiedToNext && !tieAllowed(index));
    if (!fits) return index;
  }
  return events.length === pattern.length ? -1 : common;
}

/**
 * `parts` equal notes per cantus firmus note (2 minims, 4 crotchets), the last bar one note.
 * `tieAllowed(index, bars)` says whether the note at that index of the pattern may be tied
 * to the next one (never, except in fourth species).
 */
export function subdividedRhythm(
  ruleId: 'species2Rhythm' | 'species3Rhythm' | 'species4Rhythm',
  parts: number,
  tieAllowed: (index: number, bars: number) => boolean = () => false,
): Rule {
  return (exercise) =>
    counterpointIndices(exercise).flatMap((voiceIndex) => {
      const voice = exercise.voices[voiceIndex];
      if (!voice) return [];
      const bars = cantusFirmusOf(exercise).events.length;
      const mismatches = [false, true].map((withRest) =>
        firstMismatch(voice.events, expectedPattern(exercise, withRest, parts), (index) => tieAllowed(index, bars)),
      );
      if (mismatches.includes(-1)) return [];
      const eventIndex = Math.max(...mismatches);
      return [violation(ruleId, 'error', [{ voiceIndex, eventIndex: Math.min(eventIndex, voice.events.length - 1) }])];
    });
}

export const species2Rhythm: Rule = subdividedRhythm('species2Rhythm', 2);

// ---------------------------------------------------------------- dissonance

/** The downbeat is always consonant (the fourth counts as a dissonance). */
export const downbeatDissonance: Rule = (exercise) =>
  points(exercise)
    .filter((point) => isDownbeat(exercise, point) && !isConsonance(point.interval))
    .map((point) => violation('dissonance', 'error', refs(point), { beat: 'strong', ...intervalParams(point.interval) }));

/**
 * A dissonance on the weak beat is allowed only as a passing note: reached and
 * left by step in the same direction, "filling the third" (p. 56). Reached or
 * left by leap it must be consonant; a neighbour note (up and back) is not
 * allowed, since Fux only mentions the passing note.
 */
export const weakBeatDissonanceWith = (options: { neighbours: boolean }): Rule => (exercise) => {
  const side = counterpointSide(exercise);
  return points(exercise)
    .filter((point) => !isDownbeat(exercise, point) && !isConsonance(point.interval))
    .flatMap((point) => {
      const { ref, note } = point[side];
      const events = exercise.voices[ref.voiceIndex]?.events ?? [];
      const previous = events[ref.eventIndex - 1];
      const next = events[ref.eventIndex + 1];
      const params = intervalParams(point.interval);
      if (previous?.kind !== 'note' || next?.kind !== 'note') {
        return [violation('weakBeatDissonance', 'error', refs(point), { reason: 'leap', ...params })];
      }
      const toStep = intervalBetween(previous.pitch, note.pitch).number === 2;
      const fromStep = intervalBetween(note.pitch, next.pitch).number === 2;
      if (!toStep || !fromStep) {
        return [violation('weakBeatDissonance', 'error', refs(point), { reason: 'leap', ...params })];
      }
      const passing = directionBetween(previous.pitch, note.pitch) === directionBetween(note.pitch, next.pitch);
      return passing || options.neighbours ? [] : [violation('weakBeatDissonance', 'error', refs(point), { reason: 'neighbor', ...params })];
    });
};

export const weakBeatDissonance: Rule = weakBeatDissonanceWith({ neighbours: false });

// ---------------------------------------------------------------- cadence

/**
 * True when the scale has no perfect fifth over (or under) the cantus firmus
 * note, because its diatonic fifth is diminished ("mi contra fa") or, under
 * the raised leading tone, augmented.
 */
function fifthIsDiminished(exercise: Exercise, cantus: Pitch, side: 'above' | 'below'): boolean {
  const index = cantus.octave * 7 + cantus.step + (side === 'above' ? 4 : -4);
  const step = (((index % 7) + 7) % 7) as Step;
  const natural = scalePitchClasses(exercise.tonality).find((pc) => pc.step === step);
  if (!natural) return false;
  const fifth: Pitch = { step, alter: natural.alter, octave: Math.floor(index / 7) };
  return intervalBetween(cantus, fifth).quality !== 'perfect';
}

/**
 * The penultimate bar starts on a fifth (Fux, p. 56). When the diatonic fifth
 * over the cantus firmus note is diminished ("mi contra fa": Phrygian with the
 * counterpoint below, p. 61; the second degree of a minor scale with the
 * counterpoint above) a sixth is used instead (owner's decision, any mode or
 * key). The weak beat and the final are checked by `cadence`.
 */
export const penultimateBar: Rule = (exercise) => {
  const downbeat = points(exercise).filter((point) => isDownbeat(exercise, point)).at(-2);
  if (!downbeat || !isDownbeat(exercise, downbeat)) return [];
  const { interval } = downbeat;
  if (interval.number === 5 && interval.quality === 'perfect') return [];
  const side = counterpointSide(exercise);
  const cantus = (side === 'upper' ? downbeat.lower : downbeat.upper).note.pitch;
  const diminished = fifthIsDiminished(exercise, cantus, side === 'upper' ? 'above' : 'below');
  const sixth = simpleNumber(interval) === 6 && isImperfectConsonance(interval);
  if (diminished && sixth) return [];
  return [violation('penultimateBar', 'error', refs(downbeat), { ...intervalParams(interval), diminishedFifth: diminished ? 1 : 0 })];
};

// ---------------------------------------------------------------- perfect intervals

/**
 * Two fifths or two octaves on consecutive beats of the same kind (`select`) in
 * similar motion are parallel even with a note between them: a leap of a third
 * does not save them (pp. 57-58). A leap of a fourth or more between them does:
 * "the ear forgets the first" (p. 58). That case is a remark, not an error.
 * Second species checks the downbeats; fourth species the weak halves, where
 * the syncopes leave the consonances (p. 71: "retardatione sublata").
 */
export function perfectsOn(
  select: (exercise: Exercise, point: HarmonicPoint) => boolean,
  /** Pairs that are not neighbours (e.g. syncopes in bars far apart) are not compared. */
  neighbours: (previous: HarmonicPoint, current: HarmonicPoint) => boolean = () => true,
): Rule {
  return (exercise) => {
    const side = counterpointSide(exercise);
    const selected = points(exercise).filter((point) => select(exercise, point));
    return pairs(selected).flatMap(([previous, current]) => {
      const kind = perfectKind(current.interval);
      if (kind === undefined || perfectKind(previous.interval) !== kind || !neighbours(previous, current)) return [];
      const motion = motionBetween(
        previous.upper.note.pitch,
        current.upper.note.pitch,
        previous.lower.note.pitch,
        current.lower.note.pitch,
      );
      if (motion !== 'similarMotion') return [];

      const events = exercise.voices[previous[side].ref.voiceIndex]?.events ?? [];
      const between = events.slice(previous[side].ref.eventIndex, current[side].ref.eventIndex + 1);
      const leapOfFourthOrMore = pairs(between).some(
        ([from, to]) => from.kind === 'note' && to.kind === 'note' && intervalBetween(from.pitch, to.pitch).number >= 4,
      );
      const where = refs(previous, current);
      const weak = isDownbeat(exercise, current) ? {} : { weak: 1 };
      if (leapOfFourthOrMore) return [violation('perfectsSavedByLeap', 'remark', where, { fifth: kind === 'fifth' ? 1 : 0, ...weak })];
      return [violation(kind === 'fifth' ? 'parallelFifths' : 'parallelOctaves', 'error', where, { downbeats: 1, ...weak })];
    });
  };
}

export const perfectsOnDownbeats: Rule = perfectsOn(isDownbeat);

/**
 * A fifth or octave on a downbeat reached by similar motion from another interval on the downbeat before: the weak beat between does
 * not hide it unless it leaps a fourth or more, as for two fifths ("from an imperfect consonance to a perfect consonance one must
 * proceed in contrary motion", Mann p. 44; every such move in Fux's eleven examples has the leap).
 */
export const hiddenPerfectsOnDownbeats: Rule = (exercise) => {
  const side = counterpointSide(exercise);
  return pairs(points(exercise).filter((point) => isDownbeat(exercise, point))).flatMap(([previous, current]) => {
    const kind = perfectKind(current.interval);
    if (kind === undefined || perfectKind(previous.interval) === kind) return [];
    const motion = motionBetween(previous.upper.note.pitch, current.upper.note.pitch, previous.lower.note.pitch, current.lower.note.pitch);
    if (motion !== 'similarMotion') return [];
    const events = exercise.voices[previous[side].ref.voiceIndex]?.events ?? [];
    const between = events.slice(previous[side].ref.eventIndex, current[side].ref.eventIndex + 1);
    const saved = pairs(between).some(([from, to]) => from.kind === 'note' && to.kind === 'note' && intervalBetween(from.pitch, to.pitch).number >= 4);
    // reached by similar motion from the weak beat as well: `perfectBySimilarMotion` already says so
    const last = between.at(-2);
    const direct = last?.kind === 'note' && directionBetween(last.pitch, current[side].note.pitch) === directionBetween(previous[side].note.pitch, current[side].note.pitch);
    return saved || direct ? [] : [violation(kind === 'fifth' ? 'hiddenFifths' : 'hiddenOctaves', 'error', refs(previous, current), { downbeats: 1 })];
  });
};

// ---------------------------------------------------------------- unison

/**
 * A unison in the middle: on a downbeat it is an error, as in first species.
 * On the weak beat Fux's own examples have it, so it is a remark.
 */
export const unisonInMiddleSpecies2: Rule = (exercise) =>
  points(exercise)
    .slice(1, -1)
    .filter((point) => point.interval.number === 1)
    .map((point) =>
      isDownbeat(exercise, point)
        ? violation('unisonInMiddle', 'error', refs(point))
        : violation('weakBeatUnison', 'remark', refs(point)),
    );

// ---------------------------------------------------------------- suggestions

/** More than three consecutive thirds (or sixths) on the downbeats. */
export const consecutiveImperfectDownbeats: Rule = (exercise) =>
  runs(
    points(exercise).filter((point) => isDownbeat(exercise, point)),
    (a, b) => simpleNumber(a.interval) === simpleNumber(b.interval),
  )
    .filter((run) => run.length > 3 && run[0] !== undefined && isImperfectConsonance(run[0].interval))
    .map((run) =>
      violation('consecutiveImperfect', 'suggestion', refs(...run), {
        number: simpleNumber((run[0] as HarmonicPoint).interval),
        count: run.length,
      }),
    );

/** After a leap of a fourth or more the line should change direction (relaxed from species 1). */
export const leapNotRecoveredSpecies2: Rule = onCounterpoint(leapNotRecoveredAnyDirectionLine);

/** All species 2 rules, errors first. */
export const species2Rules: readonly Rule[] = [
  downbeatDissonance,
  weakBeatDissonance,
  openingInterval,
  closingInterval,
  penultimateBar,
  cadence,
  perfectBySimilarMotion,
  perfectsOnDownbeats,
  hiddenPerfectsOnDownbeats,
  unisonInMiddleSpecies2,
  forbiddenLeap,
  repeatedNote,
  consecutiveImperfectDownbeats,
  leapNotRecoveredSpecies2,
  consecutiveLeaps,
  outlinedTritone,
  multipleClimax,
  voiceSpacing,
  voiceCrossing,
];
