/**
 * Rules for a tonal cantus firmus (Salzer & Schachter, chapter 1, with the owner's decisions:
 * docs/tonal-species-rules-sheet.md section I and docs/tonal-counterpoint-design.md section 11).
 * Same shape as the modal ones: the checker and the generator use these same functions.
 * Major and minor only for now; the rules take the tonality, so the three modes can be added later.
 */
import {
  cantusFirmusOf,
  comparePitch,
  directionBetween,
  intervalBetween,
  midi,
  scalePitchClasses,
  STEP_SEMITONES,
  tonicOf,
  type Exercise,
  type PitchClass,
  type Tonality,
  sameKey,
} from '../../core';
import { isLeap, isStep, melodicLine, type PlacedNote } from '../analysis';
import { cantusEnding, cantusStart, raisedLeadingTone } from '../cantusFirmus';
import { monotonicSegments, pairs, runs, violation } from '../helpers';
import { forbiddenLeapLine } from '../melodic';
import type { Rule, Violation } from '../types';
import { keyOfNote, keysOfNote } from './keys';

/** S&S: "two to four leaps" (three or possibly four is the usual maximum). */
export const MIN_LEAPS = 2;
export const MAX_LEAPS = 4;
/** At most two leaps larger than a fourth. */
export const MAX_LARGE_LEAPS = 2;
/** The range of the cantus firmus: at most a tenth (by interval number). */
export const MAX_RANGE_NUMBER = 10;
/** More steps than this in one direction is a long run (owner: suggestion from 6). */
export const MAX_RUN_STEPS = 5;
/** The line changes direction at least this many times. */
export const MIN_DIRECTION_CHANGES = 3;
/** A pitch used in more than this share of the notes dominates the line. */
export const MAX_TONE_SHARE = 0.25;
/** A group of this many notes that returns is a repetition. */
export const GROUP_LENGTH = 3;

function samePitchClass(a: PitchClass, b: PitchClass): boolean {
  return a.step === b.step && a.alter === b.alter;
}

function lineOf(exercise: Exercise): PlacedNote[] {
  const cantus = cantusFirmusOf(exercise);
  return melodicLine(cantus, exercise.voices.indexOf(cantus));
}

function intervalOf(from: PlacedNote, to: PlacedNote) {
  return intervalBetween(from.note.pitch, to.note.pitch);
}

function isMinor(tonality: Tonality): boolean {
  const [, , third] = scalePitchClasses(tonality);
  const tonic = tonicOf(tonality);
  if (!third) return false;
  const semitones = (pc: PitchClass) => STEP_SEMITONES[pc.step] + pc.alter;
  return (((semitones(third) - semitones(tonic)) % 12) + 12) % 12 === 3;
}

/** The raised sixth step of the melodic minor scale, in a minor key. */
export function raisedSixth(tonality: Tonality): PitchClass | undefined {
  if (!isMinor(tonality)) return undefined;
  const sixth = scalePitchClasses(tonality)[5];
  return sixth ? { step: sixth.step, alter: (sixth.alter + 1) as PitchClass['alter'] } : undefined;
}

// ---------------------------------------------------------------- errors

export { cantusStart, cantusEnding };

/** The penultimate note is not reached by a leap larger than a third (S&S: otherwise the ending is disconnected). */
export const cantusPenultimateLeap: Rule = (exercise) => {
  const line = lineOf(exercise);
  const before = line.at(-3);
  const penultimate = line.at(-2);
  if (!before || !penultimate) return [];
  return intervalOf(before, penultimate).number > 3 ? [violation('cantusPenultimateLeap', 'error', [before.ref, penultimate.ref])] : [];
};

/**
 * Only notes of the key. In minor the raised seventh is allowed only just before the final,
 * and the raised sixth only in 6-7-1 (the sixth, then the raised seventh, then the tonic).
 */
export const tonalNonDiatonic: Rule = (exercise) => {
  const line = lineOf(exercise);
  return line.flatMap((placed, index): Violation[] => {
    const pitchClass = placed.note.pitch;
    const next = line[index + 1];
    // in a modulating exercise every key the note may belong to counts (the key of its bar, and across a pivot the key on the other side);
    // in the home key the raised notes are for the end of the line, in another key for the notes that lead to its tonic
    const barKey = keyOfNote(exercise, placed.ref);
    if (isMinor(barKey) && next && samePitchClass(next.note.pitch, tonicOf(barKey)) && directionBetween(pitchClass, next.note.pitch) === 'ascending') {
      const natural7 = scalePitchClasses(barKey)[6];
      // the natural seventh does not rise to the tonic (the raised one does); across a pivot the other key may own the note
      const pivot = keysOfNote(exercise, placed.ref).some((other) => !sameKey(other, barKey) && scalePitchClasses(other).some((pc) => samePitchClass(pc, pitchClass)));
      if (natural7 && samePitchClass(natural7, pitchClass) && !pivot) return [violation('minorAlterations', 'error', [placed.ref], { degree: 7, natural: 1 })];
    }
    return keysOfNote(exercise, placed.ref).some((tonality) => {
      const home = sameKey(tonality, exercise.tonality);
      if (scalePitchClasses(tonality).some((pc) => samePitchClass(pc, pitchClass))) return true;
      const seventh = raisedLeadingTone(tonality);
      const sixth = raisedSixth(tonality);
      const tonic = tonicOf(tonality);
      if (seventh && samePitchClass(seventh, pitchClass) && (home ? index === line.length - 2 : next !== undefined && samePitchClass(next.note.pitch, tonic))) return true;
      if (sixth && samePitchClass(sixth, pitchClass) && (home ? index === line.length - 3 : true) && next && seventh && samePitchClass(seventh, next.note.pitch)) return true;
      return false;
    })
      ? []
      : [violation('tonalNonDiatonic', 'error', [placed.ref], { cantus: 1 })];
  });
};

/** At most a tenth between the lowest and the highest note. */
export const cantusRangeTenth: Rule = (exercise) => {
  const line = lineOf(exercise);
  if (line.length === 0) return [];
  const sorted = [...line].sort((a, b) => midi(a.note.pitch) - midi(b.note.pitch));
  const low = sorted[0];
  const high = sorted.at(-1);
  if (!low || !high) return [];
  const span = intervalOf(low, high);
  return span.number > MAX_RANGE_NUMBER ? [violation('cantusRangeTenth', 'error', line.map((placed) => placed.ref), { number: span.number })] : [];
};

/** Augmented/diminished intervals, sevenths, leaps over an octave. Sixths are allowed in the tonal setting. */
export const cantusForbiddenLeap: Rule = (exercise) => forbiddenLeapLine(lineOf(exercise), { sixths: 'tonal' });

export const cantusRepeatedNote: Rule = (exercise) =>
  runs(lineOf(exercise), (a, b) => comparePitch(a.note.pitch, b.note.pitch) === 0)
    .filter((run) => run.length >= 2)
    .map((run) => violation('repeatedNote', 'error', run.map((note) => note.ref), { count: run.length }));

/** One high point, never repeated (the final note included). */
export const cantusMultipleClimax: Rule = (exercise) => {
  const line = lineOf(exercise);
  if (line.length === 0) return [];
  const highest = Math.max(...line.map(({ note }) => midi(note.pitch)));
  const climaxes = line.filter(({ note }) => midi(note.pitch) === highest);
  return climaxes.length > 1 ? [violation('multipleClimax', 'error', climaxes.map((c) => c.ref), { count: climaxes.length })] : [];
};

/** The high point must not be the leading tone (the note a half step below the tonic): the ear expects the tonic. */
export const climaxOnLeadingTone: Rule = (exercise) => {
  const line = lineOf(exercise);
  if (line.length === 0) return [];
  const highest = Math.max(...line.map(({ note }) => midi(note.pitch)));
  const semitones = (pc: PitchClass) => STEP_SEMITONES[pc.step] + pc.alter;
  return line.flatMap((placed) => {
    if (midi(placed.note.pitch) !== highest) return [];
    const tonic = tonicOf(keyOfNote(exercise, placed.ref));
    const below = (((semitones(tonic) - semitones(placed.note.pitch)) % 12) + 12) % 12;
    return below === 1 ? [violation('climaxOnLeadingTone', 'error', [placed.ref])] : [];
  });
};

/**
 * A leap larger than a third is followed by a change of direction: error from a fifth,
 * suggestion for a fourth. A third may carry on in the same direction.
 */
export const cantusLeapNotRecovered: Rule = (exercise) => {
  const line = lineOf(exercise);
  return line.slice(0, -2).flatMap((from, index) => {
    const leapTo = line[index + 1];
    const next = line[index + 2];
    if (!leapTo || !next) return [];
    const leap = intervalOf(from, leapTo);
    if (leap.number < 4) return [];
    const back = directionBetween(leapTo.note.pitch, next.note.pitch);
    if (back !== 'unison' && back !== directionBetween(from.note.pitch, leapTo.note.pitch)) return [];
    return [violation('leapNotRecovered', leap.number >= 5 ? 'error' : 'suggestion', [from.ref, leapTo.ref, next.ref], { number: leap.number, quality: leap.quality })];
  });
};

/** Two leaps in the same direction: an error, except two thirds (a triad), which is a suggestion. */
export const cantusConsecutiveLeaps: Rule = (exercise) => {
  const line = lineOf(exercise);
  return line.slice(0, -2).flatMap((first, index) => {
    const second = line[index + 1];
    const third = line[index + 2];
    if (!second || !third) return [];
    const a = intervalOf(first, second);
    const b = intervalOf(second, third);
    const same = directionBetween(first.note.pitch, second.note.pitch) === directionBetween(second.note.pitch, third.note.pitch);
    if (!isLeap(a) || !isLeap(b) || !same) return [];
    const twoThirds = a.number === 3 && b.number === 3;
    return [violation('consecutiveLeaps', twoThirds ? 'suggestion' : 'error', [first.ref, second.ref, third.ref])];
  });
};

// ---------------------------------------------------------------- suggestions

function leapMoves(line: readonly PlacedNote[]): [PlacedNote, PlacedNote][] {
  return pairs(line).filter(([from, to]) => isLeap(intervalOf(from, to)));
}

/** More than two leaps in a row, even with a change of direction (a line rule, shared with the counterpoint). */
export const leapsInRowLine = (line: readonly PlacedNote[]) => {
  const found: ReturnType<typeof violation>[] = [];
  let streak: [PlacedNote, PlacedNote][] = [];
  const flush = () => {
    if (streak.length > 2) found.push(violation('leapsInRow', 'suggestion', [streak[0]![0].ref, ...streak.map(([, to]) => to.ref)], { count: streak.length }));
    streak = [];
  };
  for (const move of pairs(line)) {
    if (isLeap(intervalOf(move[0], move[1]))) streak.push(move);
    else flush();
  }
  flush();
  return found;
};

export const leapsInRow: Rule = (exercise) => leapsInRowLine(lineOf(exercise));

/** Two to four leaps in the whole line. */
export const cantusLeapCount: Rule = (exercise) => {
  const line = lineOf(exercise);
  if (line.length < 2) return [];
  const leaps = leapMoves(line);
  return leaps.length < MIN_LEAPS || leaps.length > MAX_LEAPS
    ? [violation('cantusLeapCount', 'suggestion', leaps.flatMap(([a, b]) => [a.ref, b.ref]), { leaps: leaps.length })]
    : [];
};

/** At most two leaps larger than a fourth. */
export const largeLeaps: Rule = (exercise) => {
  const large = leapMoves(lineOf(exercise)).filter(([from, to]) => intervalOf(from, to).number > 4);
  return large.length > MAX_LARGE_LEAPS
    ? [violation('largeLeaps', 'suggestion', large.flatMap(([a, b]) => [a.ref, b.ref]), { count: large.length })]
    : [];
};

/** The first and the last note of a motion in one direction form a dissonance (a tritone, a seventh, an augmented/diminished interval). */
export const outlinedDissonance: Rule = (exercise) =>
  monotonicSegments(lineOf(exercise))
    .filter((segment) => segment.length >= 3)
    .flatMap((segment) => {
      const start = segment[0];
      const end = segment.at(-1);
      if (!start || !end) return [];
      const span = intervalOf(start, end);
      const dissonant =
        span.quality === 'augmented' || span.quality === 'diminished' || span.number === 7 || span.number === 2 ||
        (span.number === 4 && span.quality !== 'perfect');
      return dissonant ? [violation('outlinedDissonance', 'suggestion', segment.map((n) => n.ref), { number: span.number, quality: span.quality })] : [];
    });

/** More than five steps in the same direction. */
export const longRun: Rule = (exercise) =>
  monotonicSegments(lineOf(exercise)).flatMap((segment) => {
    const steps = pairs(segment).filter(([a, b]) => isStep(intervalOf(a, b)));
    const allSteps = steps.length === segment.length - 1;
    return allSteps && steps.length > MAX_RUN_STEPS
      ? [violation('longRun', 'suggestion', segment.map((n) => n.ref), { steps: steps.length })]
      : [];
  });

/** The line changes direction several times. */
export const fewDirectionChanges: Rule = (exercise) => {
  const line = lineOf(exercise);
  const directions = pairs(line)
    .map(([a, b]) => directionBetween(a.note.pitch, b.note.pitch))
    .filter((d) => d !== 'unison');
  const changes = directions.filter((d, i) => i > 0 && d !== directions[i - 1]).length;
  return line.length >= 3 && changes < MIN_DIRECTION_CHANGES
    ? [violation('fewDirectionChanges', 'suggestion', line.map((n) => n.ref), { changes })]
    : [];
};

/** One pitch used in more than a quarter of the notes. */
export const dominantTone: Rule = (exercise) => {
  const line = lineOf(exercise);
  const counts = new Map<number, PlacedNote[]>();
  for (const placed of line) {
    const key = midi(placed.note.pitch);
    counts.set(key, [...(counts.get(key) ?? []), placed]);
  }
  return [...counts.values()]
    .filter((notes) => notes.length / line.length > MAX_TONE_SHARE)
    .map((notes) => violation('dominantTone', 'suggestion', notes.map((n) => n.ref), { count: notes.length }));
};

/** A group of three notes that returns, at the same pitch or as a sequence (a plain scale run does not count). */
export const melodicSequence: Rule = (exercise) => {
  const line = lineOf(exercise);
  const found: ReturnType<typeof violation>[] = [];
  const key = (start: number) => {
    const group = line.slice(start, start + GROUP_LENGTH);
    const steps = pairs(group).map(([a, b]) => midi(b.note.pitch) - midi(a.note.pitch));
    return { group, steps };
  };
  for (let i = 0; i + GROUP_LENGTH <= line.length; i++) {
    for (let j = i + GROUP_LENGTH; j + GROUP_LENGTH <= line.length; j++) {
      const a = key(i);
      const b = key(j);
      const scaleRun = a.steps.every((s) => Math.abs(s) <= 2 && Math.sign(s) === Math.sign(a.steps[0]!));
      if (!scaleRun && a.steps.every((s, k) => s === b.steps[k])) {
        found.push(violation('melodicSequence', 'suggestion', [...a.group, ...b.group].map((n) => n.ref)));
      }
    }
  }
  return found;
};

/** All tonal cantus firmus rules, errors first. */
export const tonalCantusRules: readonly Rule[] = [
  cantusStart,
  cantusEnding,
  cantusPenultimateLeap,
  tonalNonDiatonic,
  cantusRangeTenth,
  cantusForbiddenLeap,
  cantusRepeatedNote,
  cantusMultipleClimax,
  climaxOnLeadingTone,
  cantusLeapNotRecovered,
  cantusConsecutiveLeaps,
  leapsInRow,
  cantusLeapCount,
  largeLeaps,
  outlinedDissonance,
  longRun,
  fewDirectionChanges,
  dominantTone,
  melodicSequence,
];

/**
 * Rules whose violations on a beginning can never disappear by adding notes (the generator prunes with them).
 * The repeated climax is not one: a higher note may still come and make the earlier peak an ordinary note.
 */
export const tonalCantusPrefixRules: readonly Rule[] = [
  cantusStart,
  cantusRangeTenth,
  cantusForbiddenLeap,
  cantusRepeatedNote,
  cantusLeapNotRecovered,
  cantusConsecutiveLeaps,
  leapsInRow,
  largeLeaps,
];
