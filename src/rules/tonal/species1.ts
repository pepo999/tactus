/**
 * First species, two voices, tonal setting (Salzer & Schachter with the owner's decisions:
 * docs/tonal-species-rules-sheet.md, docs/tonal-counterpoint-design.md sections 3.1 and 11).
 * Voice 0 is the upper voice, voice 1 the lower. Major and minor only.
 */
import {
  comparePitch,
  directionBetween,
  intervalBetween,
  midi,
  motionBetween,
  scalePitchClasses,
  STEP_SEMITONES,
  tonicOf,
  type Exercise,
  type PitchClass,
  type Tonality,
} from '../../core';
import {
  counterpointIndices,
  harmonicPoints,
  isLeap,
  isStep,
  melodicLine,
  perfectKind,
  type HarmonicPoint,
  type PlacedNote,
} from '../analysis';
import { intervalParams, pairs, runs, violation } from '../helpers';
import { consecutiveLeapsLine, forbiddenLeapLine } from '../melodic';
import { closingInterval, dissonance, species1Rhythm, unisonInMiddle, consecutiveImperfect, voiceSpacing } from '../species1';
import type { NoteRef, Rule, RuleId, Severity, Violation } from '../types';
import { leapsInRowLine, raisedSixth } from './cantusFirmus';
import { raisedLeadingTone } from '../cantusFirmus';

const UPPER = 0;
const LOWER = 1;

/** Perfect consonances in the middle of the exercise: more than this share of the notes (at least two) is a suggestion. */
export const MIDDLE_PERFECT_SHARE = 0.25;
export const MIDDLE_PERFECT_MIN = 2;
/** Repeated notes (the "tie" expedient): at most this many in a row and in the whole exercise. */
export const MAX_REPEATS_IN_ROW = 2;
export const MAX_REPEATS = 2;
/** Leaps of a sixth or more: sparingly (owner: 1 to 3; the third one is already a suggestion). */
export const MAX_LARGE_LEAPS = 2;

function refs(...ps: HarmonicPoint[]): NoteRef[] {
  return ps.flatMap((p) => [p.upper.ref, p.lower.ref]);
}

function points(exercise: Exercise): HarmonicPoint[] {
  return harmonicPoints(exercise, UPPER, LOWER);
}

function semitones(pc: PitchClass): number {
  return STEP_SEMITONES[pc.step] + pc.alter;
}

function samePc(a: PitchClass, b: PitchClass): boolean {
  return a.step === b.step && a.alter === b.alter;
}

function counterpointLines(exercise: Exercise): PlacedNote[][] {
  return counterpointIndices(exercise).flatMap((index) => {
    const voice = exercise.voices[index];
    return voice ? [melodicLine(voice, index)] : [];
  });
}

function isMinorKey(tonality: Tonality): boolean {
  const third = scalePitchClasses(tonality)[2];
  const tonic = tonicOf(tonality);
  return !!third && (((semitones(third) - semitones(tonic)) % 12) + 12) % 12 === 3;
}

function counterpointIsUpper(exercise: Exercise): boolean {
  return exercise.voices[UPPER]?.role === 'counterpoint';
}

// ---------------------------------------------------------------- opening, cadence

/** Octave or fifth above the cantus, unison or octave below (no fifth below); a unison above only when the cantus descends first. */
export const tonalOpening: Rule = (exercise) => {
  const all = points(exercise);
  const [first] = all;
  if (!first) return [];
  const cantusSide = counterpointIsUpper(exercise) ? 'lower' : 'upper';
  // the next point where the cantus firmus has moved (in species 2 the first bar has two points)
  const second = all.find((p) => comparePitch(p[cantusSide].note.pitch, first[cantusSide].note.pitch) !== 0);
  const kind = perfectKind(first.interval);
  if (kind === undefined) {
    return [violation('tonalOpening', 'error', refs(first), { reason: 'notPerfect', ...intervalParams(first.interval) })];
  }
  const above = counterpointIsUpper(exercise);
  if (!above && kind === 'fifth') return [violation('tonalOpening', 'error', refs(first), { reason: 'fifthBelow' })];
  if (above && first.interval.number === 1 && second) {
    const cantusDescends = directionBetween(first[cantusSide].note.pitch, second[cantusSide].note.pitch) === 'descending';
    if (!cantusDescends) return [violation('tonalOpening', 'error', refs(first), { reason: 'unisonAbove' })];
  }
  return [];
};

/**
 * Penultimate sonority: the leading tone (raised in minor) and the second degree, one in each voice, both
 * moving to the final tonic; the counterpoint reaches the final by step. The V-I form (the counterpoint below
 * leaps from the fifth degree to the tonic against 2-1 in the cantus) is accepted as a remark: S&S prefers
 * stepwise motion in the bass.
 */
export const tonalCadenceWith = (options: { bass: 'role' | 'pitch' }): Rule => (exercise) => {
  const all = points(exercise);
  const penultimate = all.at(-2);
  const last = all.at(-1);
  if (!penultimate || !last) return [];
  const tonic = tonicOf(exercise.tonality);
  const degree = (pc: PitchClass) => (((semitones(pc) - semitones(tonic)) % 12) + 12) % 12; // semitones above the tonic
  const upper = penultimate.upper.note.pitch;
  const lower = penultimate.lower.note.pitch;
  const toTonicByStep = (from: PitchClass & { octave: number }, to: PitchClass & { octave: number }) =>
    samePc(to, tonic) && isStep(intervalBetween(from, to));
  const leadingAndSecond =
    (degree(lower) === 11 && degree(upper) === 2) || (degree(upper) === 11 && degree(lower) === 2);
  if (leadingAndSecond && toTonicByStep(lower, last.lower.note.pitch) && toTonicByStep(upper, last.upper.note.pitch)) return [];
  // V-I form: the counterpoint is the lower voice and leaps from the fifth degree to the tonic, the cantus goes 2-1.
  if (options.bass === 'pitch' || !counterpointIsUpper(exercise)) {
    const leap = intervalBetween(lower, last.lower.note.pitch);
    const dominantLeap =
      degree(lower) === 7 && (leap.number === 4 || leap.number === 5) && samePc(last.lower.note.pitch, tonic);
    if (dominantLeap && degree(upper) === 2 && toTonicByStep(upper, last.upper.note.pitch)) {
      return [violation('tonalCadence', 'remark', refs(penultimate, last), { reason: 'dominantLeap' })];
    }
  }
  return [violation('tonalCadence', 'error', refs(penultimate, last))];
};

export const tonalCadence: Rule = tonalCadenceWith({ bass: 'role' });

// ---------------------------------------------------------------- perfect intervals

function motion(a: HarmonicPoint, b: HarmonicPoint) {
  return motionBetween(a.upper.note.pitch, b.upper.note.pitch, a.lower.note.pitch, b.lower.note.pitch);
}

/** Parallel fifths/octaves/unisons, and hidden ones (similar motion into a perfect interval), except into the final octave by a cadence. */
export const tonalPerfectMotion: Rule = (exercise) => {
  const all = points(exercise);
  return pairs(all).flatMap(([previous, current], index) => {
    const kind = perfectKind(current.interval);
    if (kind === undefined || motion(previous, current) !== 'similarMotion') return [];
    const parallel = perfectKind(previous.interval) === kind;
    const isFinal = current === all.at(-1) && index === all.length - 2;
    if (!parallel && isFinal && kind === 'unisonOrOctave') {
      const stepUpper = isStep(intervalBetween(previous.upper.note.pitch, current.upper.note.pitch));
      const stepLower = isStep(intervalBetween(previous.lower.note.pitch, current.lower.note.pitch));
      if (stepUpper || stepLower) return []; // the cadence (V-I with a leap in one voice)
    }
    const ruleId: RuleId =
      kind === 'fifth' ? (parallel ? 'parallelFifths' : 'hiddenFifths') : parallel ? 'parallelOctaves' : 'hiddenOctaves';
    return [violation(ruleId, 'error', refs(previous, current))];
  });
};

/** The same perfect interval by contrary motion in a different compound size (a fifth then a twelfth, an octave then a fifteenth). */
export const antiparallelPerfects: Rule = (exercise) =>
  pairs(points(exercise)).flatMap(([previous, current]) => {
    const kind = perfectKind(current.interval);
    if (kind === undefined || perfectKind(previous.interval) !== kind) return [];
    if (motion(previous, current) !== 'contraryMotion') return [];
    return previous.interval.number !== current.interval.number
      ? [violation('antiparallelPerfects', 'error', refs(previous, current))]
      : [];
  });

/** A unison followed by an octave, or the reverse. */
export const unisonOctaveExchange: Rule = (exercise) =>
  pairs(points(exercise)).flatMap(([previous, current]) => {
    const a = previous.interval.number;
    const b = current.interval.number;
    return (a === 1 && b === 8) || (a === 8 && b === 1) ? [violation('unisonOctaveExchange', 'error', refs(previous, current))] : [];
  });

/** More perfect consonances in the middle than the limit, counted on the selected points (species 2: the downbeats). */
export function perfectInMiddleOn(select: (exercise: Exercise, point: HarmonicPoint) => boolean = () => true): Rule {
  return (exercise) => {
    const all = points(exercise).filter((p) => select(exercise, p));
    const middle = all.slice(1, -1).filter((p) => perfectKind(p.interval) !== undefined && p.interval.number !== 1);
    const limit = Math.max(MIDDLE_PERFECT_MIN, Math.floor(all.length * MIDDLE_PERFECT_SHARE));
    return middle.length > limit ? [violation('perfectInMiddle', 'suggestion', refs(...middle), { count: middle.length, limit })] : [];
  };
}

export const perfectInMiddle: Rule = perfectInMiddleOn();

// ---------------------------------------------------------------- two voices together

/** The voices cross; `perStretch` reports a run of crossed points once. */
export const tonalVoiceCrossingWith = (severity: Severity, options: { perStretch?: boolean } = {}): Rule => (exercise) => {
  const crossed = points(exercise).filter((p) => comparePitch(p.upper.note.pitch, p.lower.note.pitch) < 0);
  if (!options.perStretch) return crossed.map((p) => violation('voiceCrossing', severity, refs(p)));
  const all = points(exercise);
  return runs(crossed, (a, b) => all.indexOf(b) === all.indexOf(a) + 1).map((stretch) => violation('voiceCrossing', severity, refs(...stretch)));
};

export const tonalVoiceCrossing: Rule = tonalVoiceCrossingWith('error');

/** A voice moves beyond the note the other voice has just left. */
export const voiceOverlapWith = (severity: Severity): Rule => (exercise) =>
  pairs(points(exercise)).flatMap(([previous, current]) => {
    const upperBelow = comparePitch(current.upper.note.pitch, previous.lower.note.pitch) < 0;
    const lowerAbove = comparePitch(current.lower.note.pitch, previous.upper.note.pitch) > 0;
    return upperBelow || lowerAbove ? [violation('voiceOverlap', severity, refs(previous, current))] : [];
  });

export const voiceOverlap: Rule = voiceOverlapWith('error');

/** Both voices leap at once (`similar` = 1 when in the same direction). */
export const simultaneousLeaps: Rule = (exercise) =>
  pairs(points(exercise)).flatMap(([previous, current]) => {
    const upperLeap = isLeap(intervalBetween(previous.upper.note.pitch, current.upper.note.pitch));
    const lowerLeap = isLeap(intervalBetween(previous.lower.note.pitch, current.lower.note.pitch));
    if (!upperLeap || !lowerLeap) return [];
    return [violation('simultaneousLeaps', 'suggestion', refs(previous, current), { similar: motion(previous, current) === 'similarMotion' ? 1 : 0 })];
  });

/** A chromatic pair split between the two voices on neighbouring notes (F natural in one, F sharp in the other). */
export const crossRelation: Rule = (exercise) =>
  pairs(points(exercise)).flatMap(([previous, current]) => {
    const split = (a: PitchClass, b: PitchClass) => a.step === b.step && a.alter !== b.alter;
    return split(previous.upper.note.pitch, current.lower.note.pitch) || split(previous.lower.note.pitch, current.upper.note.pitch)
      ? [violation('crossRelation', 'suggestion', refs(previous, current))]
      : [];
  });

// ---------------------------------------------------------------- the counterpoint line

export const tonalForbiddenLeap: Rule = (exercise) =>
  counterpointLines(exercise).flatMap((line) => forbiddenLeapLine(line, { sixths: 'allowed' }));

/** A high point reached once (a repeated note counts once); the final note is left out, so the line may end on it. */
export const tonalMultipleClimax: Rule = (exercise) =>
  counterpointLines(exercise).flatMap((full) => {
    const line = full.slice(0, -1);
    if (line.length === 0) return [];
    const highest = Math.max(...line.map(({ note }) => midi(note.pitch)));
    const climaxes = runs(line, (a, b) => comparePitch(a.note.pitch, b.note.pitch) === 0)
      .filter((run) => run[0] !== undefined && midi(run[0].note.pitch) === highest)
      .map((run) => run[0] as PlacedNote);
    return climaxes.length > 1 ? [violation('multipleClimax', 'error', climaxes.map((n) => n.ref), { count: climaxes.length })] : [];
  });

/**
 * Notes outside the key; in minor, the raised sixth and seventh go up (the seventh to the tonic, the sixth to the raised seventh),
 * and the natural seventh does not go up to the tonic.
 */
export const tonalNonDiatonicLine: Rule = (exercise) => {
  const scale = scalePitchClasses(exercise.tonality);
  const minor = isMinorKey(exercise.tonality);
  const seventh = minor ? raisedLeadingTone(exercise.tonality) : undefined;
  const sixth = minor ? raisedSixth(exercise.tonality) : undefined;
  const tonic = tonicOf(exercise.tonality);
  return counterpointLines(exercise).flatMap((line) =>
    line.flatMap((placed, index): Violation[] => {
      const pc = placed.note.pitch;
      const next = line[index + 1];
      const inScale = scale.some((s) => samePc(s, pc));
      if (!inScale && !(seventh && samePc(seventh, pc)) && !(sixth && samePc(sixth, pc))) {
        return [violation('tonalNonDiatonic', 'error', [placed.ref])];
      }
      if (!minor) return [];
      if (seventh && samePc(seventh, pc)) {
        const goesToTonic = next && samePc(next.note.pitch, tonic) && directionBetween(pc, next.note.pitch) === 'ascending';
        return goesToTonic || (!next && true) ? [] : [violation('minorAlterations', 'error', [placed.ref], { degree: 7 })];
      }
      if (sixth && samePc(sixth, pc)) {
        const goesToSeventh = next && seventh && samePc(next.note.pitch, seventh);
        return goesToSeventh ? [] : [violation('minorAlterations', 'error', [placed.ref], { degree: 6 })];
      }
      const natural7 = scale[6];
      if (natural7 && samePc(natural7, pc) && next && samePc(next.note.pitch, tonic) && directionBetween(pc, next.note.pitch) === 'ascending') {
        return [violation('minorAlterations', 'error', [placed.ref], { degree: 7, natural: 1 })];
      }
      return [];
    }),
  );
};

/** More than two repeated notes in the exercise, or more than two in a row (the "tie" expedient of S&S). */
export const tonalRepeatedNote: Rule = (exercise) =>
  counterpointLines(exercise).flatMap((line) => {
    const repeats = runs(line, (a, b) => comparePitch(a.note.pitch, b.note.pitch) === 0).filter((run) => run.length >= 2);
    const total = repeats.reduce((sum, run) => sum + run.length - 1, 0);
    const longest = Math.max(0, ...repeats.map((run) => run.length - 1));
    if (total <= MAX_REPEATS && longest <= MAX_REPEATS_IN_ROW) return [];
    return repeats.map((run) => violation('repeatedNote', 'suggestion', run.map((n) => n.ref), { count: run.length }));
  });

/** A leap of a fourth or more should be followed by a change of direction (by step or by leap). */
export const tonalLeapNotRecovered: Rule = (exercise) =>
  counterpointLines(exercise).flatMap((line) =>
    line.slice(0, -2).flatMap((from, index) => {
      const leapTo = line[index + 1];
      const next = line[index + 2];
      if (!leapTo || !next) return [];
      const leap = intervalBetween(from.note.pitch, leapTo.note.pitch);
      if (leap.number < 4) return [];
      const back = directionBetween(leapTo.note.pitch, next.note.pitch);
      if (back !== 'unison' && back !== directionBetween(from.note.pitch, leapTo.note.pitch)) return [];
      return [violation('leapNotRecovered', 'suggestion', [from.ref, leapTo.ref, next.ref], { ...intervalParams(leap), relaxed: 1 })];
    }),
  );

export const tonalConsecutiveLeaps: Rule = (exercise) => counterpointLines(exercise).flatMap((line) => consecutiveLeapsLine(line));
export const tonalLeapsInRow: Rule = (exercise) => counterpointLines(exercise).flatMap((line) => leapsInRowLine(line));

/** Leaps of a sixth or more used sparingly: the third and later ones are a suggestion. */
export const sixthLeaps: Rule = (exercise) =>
  counterpointLines(exercise).flatMap((line) => {
    const large = pairs(line).filter(([a, b]) => intervalBetween(a.note.pitch, b.note.pitch).number >= 6);
    return large.length > MAX_LARGE_LEAPS
      ? [violation('sixthLeaps', 'suggestion', large.slice(MAX_LARGE_LEAPS).flatMap(([a, b]) => [a.ref, b.ref]), { count: large.length })]
      : [];
  });

/** A leap away from the leading tone or the raised sixth, which need to resolve. */
export const tendencyToneLeap: Rule = (exercise) => {
  const tonic = tonicOf(exercise.tonality);
  const sixth = isMinorKey(exercise.tonality) ? raisedSixth(exercise.tonality) : undefined;
  return counterpointLines(exercise).flatMap((line) =>
    pairs(line).flatMap(([from, to]) => {
      const pc = from.note.pitch;
      const leading = (((semitones(tonic) - semitones(pc)) % 12) + 12) % 12 === 1;
      const raised6 = sixth !== undefined && samePc(sixth, pc);
      return (leading || raised6) && isLeap(intervalBetween(from.note.pitch, to.note.pitch))
        ? [violation('tendencyToneLeap', 'suggestion', [from.ref, to.ref])]
        : [];
    }),
  );
};

/** All tonal species 1 rules (two voices), errors first. */
export const tonalSpecies1Rules: readonly Rule[] = [
  dissonance,
  tonalOpening,
  closingInterval,
  tonalCadence,
  tonalPerfectMotion,
  antiparallelPerfects,
  unisonOctaveExchange,
  unisonInMiddle,
  tonalVoiceCrossing,
  voiceOverlap,
  tonalForbiddenLeap,
  tonalMultipleClimax,
  tonalNonDiatonicLine,
  tonalRepeatedNote,
  consecutiveImperfect,
  simultaneousLeaps,
  perfectInMiddle,
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  sixthLeaps,
  tendencyToneLeap,
  crossRelation,
  voiceSpacing,
];

export { species1Rhythm as tonalSpecies1Rhythm };

/**
 * Rules whose findings on the beginning of a counterpoint can never disappear by adding notes: the solver
 * discards a beginning with them. Left out on purpose: the cadence, the closing interval, the high point
 * (a higher note may still come) and the share of perfect intervals (its limit grows with the length).
 */
export const tonalSpecies1Prefix: readonly Rule[] = [
  dissonance,
  tonalOpening,
  tonalPerfectMotion,
  antiparallelPerfects,
  unisonOctaveExchange,
  unisonInMiddle,
  tonalVoiceCrossing,
  voiceOverlap,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  tonalRepeatedNote,
  consecutiveImperfect,
  simultaneousLeaps,
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  sixthLeaps,
  tendencyToneLeap,
  crossRelation,
  voiceSpacing,
];
