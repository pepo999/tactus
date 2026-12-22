/**
 * First species, two voices, tonal setting (Dubois: docs/dubois-rules-sheet.md; where he says nothing, a few general
 * melodic suggestions are kept).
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
import { closingInterval, dissonance, species1Rhythm, unisonInMiddle, consecutiveImperfect } from '../species1';
import type { NoteRef, Rule, RuleId, Severity, Violation } from '../types';
import { leapsInRowLine, raisedSixth } from './cantusFirmus';
import { raisedLeadingTone } from '../cantusFirmus';
import { duboisCrossing, duboisLinePrefix, duboisLineRules, duboisRepeatedNote, tritoneRelation, duboisVoiceSpacing, impliedSixFour, hiddenMotion } from './dubois';
import { barOfNote, keyOfNote, keysOfNote } from './keys';

const UPPER = 0;
const LOWER = 1;

/** Perfect consonances in the middle of the exercise: more than this share of the notes (at least two) is a suggestion. */
export const MIDDLE_PERFECT_SHARE = 0.25;
export const MIDDLE_PERFECT_MIN = 2;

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

/** The first sonority is a perfect consonance: unison, fifth or octave, above or below. */
export const tonalOpening: Rule = (exercise) => {
  const [first] = points(exercise);
  if (!first || perfectKind(first.interval) !== undefined) return [];
  return [violation('tonalOpening', 'error', refs(first), { reason: 'notPerfect', ...intervalParams(first.interval) })];
};

/**
 * Penultimate sonority: the leading tone (raised in minor) and the second degree, one in each voice, both moving to the
 * final tonic by step; or (counterpoint below) the dominant leaping to the tonic against 2-1 above.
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
  // the cadence "in relation of a fifth": the lower note on the dominant leaping to the tonic against 2-1 above
  if (options.bass === 'pitch' || !counterpointIsUpper(exercise)) {
    const leap = intervalBetween(lower, last.lower.note.pitch);
    const dominantLeap =
      degree(lower) === 7 && (leap.number === 4 || leap.number === 5) && samePc(last.lower.note.pitch, tonic);
    if (dominantLeap && degree(upper) === 2 && toTonicByStep(upper, last.upper.note.pitch)) return [];
  }
  return [violation('tonalCadence', 'error', refs(penultimate, last))];
};

export const tonalCadence: Rule = tonalCadenceWith({ bass: 'role' });

// ---------------------------------------------------------------- perfect intervals

function motion(a: HarmonicPoint, b: HarmonicPoint) {
  return motionBetween(a.upper.note.pitch, b.upper.note.pitch, a.lower.note.pitch, b.lower.note.pitch);
}

/** Parallel fifths/octaves/unisons, and hidden ones (similar motion into a perfect interval): never between two outer voices. */
export const tonalPerfectMotion: Rule = (exercise) =>
  pairs(points(exercise)).flatMap(([previous, current]) => {
    const kind = perfectKind(current.interval);
    if (kind === undefined || motion(previous, current) !== 'similarMotion') return [];
    const parallel = perfectKind(previous.interval) === kind;
    if (!parallel && !hiddenMotion(previous.upper.note.pitch, current.upper.note.pitch, previous.lower.note.pitch, current.lower.note.pitch)) return [];
    const ruleId: RuleId =
      kind === 'fifth' ? (parallel ? 'parallelFifths' : 'hiddenFifths') : parallel ? 'parallelOctaves' : 'hiddenOctaves';
    return [violation(ruleId, 'error', refs(previous, current))];
  });

/** The same perfect interval by contrary motion in a different compound size (a fifth then a twelfth, an octave then a fifteenth). The same two
 * notes with an octave leap in both voices are no second fifth (Dubois, four voices, fourth species, PDF 55: B2 and F sharp 5, then B3 and
 * F sharp 4). */
export const antiparallelPerfects: Rule = (exercise) =>
  pairs(points(exercise)).flatMap(([previous, current]) => {
    const kind = perfectKind(current.interval);
    if (kind === undefined || perfectKind(previous.interval) !== kind) return [];
    if (motion(previous, current) !== 'contraryMotion') return [];
    const sameClass = (side: 'upper' | 'lower') => previous[side].note.pitch.step === current[side].note.pitch.step && previous[side].note.pitch.alter === current[side].note.pitch.alter;
    if (sameClass('upper') && sameClass('lower')) return [];
    return previous.interval.number !== current.interval.number
      ? [violation('antiparallelPerfects', 'error', refs(previous, current))]
      : [];
  });

/**
 * A unison followed by an octave, or the reverse, by similar or contrary motion (Dubois' rule 6, PDF 8). By oblique motion it is
 * the same note held under an octave leap, not a second octave (third species in three voices, C minor 3: the bass C4 C3 under
 * the held C4).
 */
export const unisonOctaveExchange: Rule = (exercise) =>
  pairs(points(exercise)).flatMap(([previous, current]) => {
    const a = previous.interval.number;
    const b = current.interval.number;
    if (!((a === 1 && b === 8) || (a === 8 && b === 1))) return [];
    return motion(previous, current) === 'obliqueMotion' ? [] : [violation('unisonOctaveExchange', 'error', refs(previous, current))];
  });

/**
 * More perfect consonances in the middle than the limit, counted on the selected points (species 2: the downbeats). `share` is the
 * share of the points allowed (more voices: `MULTI_MIDDLE_PERFECT_SHARE`, for the outer voices).
 */
export function perfectInMiddleOn(select: (exercise: Exercise, point: HarmonicPoint) => boolean = () => true, share = MIDDLE_PERFECT_SHARE): Rule {
  return (exercise) => {
    const all = points(exercise).filter((p) => select(exercise, p));
    const middle = all.slice(1, -1).filter((p) => perfectKind(p.interval) !== undefined && p.interval.number !== 1);
    const limit = Math.max(MIDDLE_PERFECT_MIN, Math.floor(all.length * share));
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


/**
 * A voice moves beyond the note the other voice has just left. Going into a crossing and out of it always overlaps; the
 * crossing has its own finding, so those moves are not counted twice (Dubois, four voices, second species, PDF 49). Leaving a
 * unison is no overlap: both voices left the same note (Dubois, four voices, second species, PDF 50).
 */
export const voiceOverlapWith = (severity: Severity): Rule => (exercise) =>
  pairs(points(exercise)).flatMap(([previous, current]) => {
    const crossed = (point: HarmonicPoint) => comparePitch(point.upper.note.pitch, point.lower.note.pitch) < 0;
    if (crossed(previous) || crossed(current)) return [];
    if (comparePitch(previous.upper.note.pitch, previous.lower.note.pitch) === 0) return [];
    const upperBelow = comparePitch(current.upper.note.pitch, previous.lower.note.pitch) < 0;
    const lowerAbove = comparePitch(current.lower.note.pitch, previous.upper.note.pitch) > 0;
    return upperBelow || lowerAbove ? [violation('voiceOverlap', severity, refs(previous, current))] : [];
  });

export const voiceOverlap: Rule = voiceOverlapWith('suggestion');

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
  counterpointLines(exercise).flatMap((line) => forbiddenLeapLine(line, { sixths: 'tonal' }).map((v) => ({ ...v, params: { ...v.params, tonal: 1 } })));

/** A high point reached once (a repeated note counts once; the final note is left out). Dubois is silent: a suggestion. */
export const tonalMultipleClimax: Rule = (exercise) =>
  counterpointLines(exercise).flatMap((full) => {
    const line = full.slice(0, -1);
    if (line.length === 0) return [];
    const highest = Math.max(...line.map(({ note }) => midi(note.pitch)));
    const climaxes = runs(line, (a, b) => comparePitch(a.note.pitch, b.note.pitch) === 0)
      .filter((run) => run[0] !== undefined && midi(run[0].note.pitch) === highest)
      .map((run) => run[0] as PlacedNote);
    return climaxes.length > 1 ? [violation('multipleClimax', 'suggestion', climaxes.map((n) => n.ref), { count: climaxes.length })] : [];
  });

/** A short note raised out of the key as a lower neighbour: the line leaves a note, steps below it and comes back. */
function isChromaticLowerNeighbour(exercise: Exercise, line: readonly PlacedNote[], index: number): boolean {
  const placed = line[index];
  const before = line[index - 1];
  const after = line[index + 1];
  if (!placed || !before || !after) return false;
  const event = exercise.voices[placed.ref.voiceIndex]?.events[placed.ref.eventIndex];
  if (!event || event.duration.numerator / event.duration.denominator > 0.25) return false;
  const step = intervalBetween(placed.note.pitch, before.note.pitch);
  return (
    comparePitch(before.note.pitch, after.note.pitch) === 0 &&
    comparePitch(placed.note.pitch, before.note.pitch) < 0 &&
    step.number === 2 &&
    step.quality === 'minor'
  );
}

/** Whether another voice sounds `pitch` in the bar of the note or in a neighbouring one. */
function soundsNearby(exercise: Exercise, ref: NoteRef, pitch: PitchClass): boolean {
  const bar = barOfNote(exercise, ref);
  return exercise.voices.some(
    (voice, voiceIndex) =>
      voiceIndex !== ref.voiceIndex &&
      voice.events.some(
        (event, eventIndex) =>
          event.kind === 'note' && samePc(event.pitch, pitch) && Math.abs(barOfNote(exercise, { voiceIndex, eventIndex }) - bar) <= 1,
      ),
  );
}

/**
 * Notes outside the key (errors); in minor, suggestions when the raised sixth does not go on to the raised seventh and when the
 * natural seventh goes up to the tonic (not where another voice has that natural seventh nearby: raising it would clash).
 */
export const tonalNonDiatonicLine: Rule = (exercise) => {
  return counterpointLines(exercise).flatMap((line) =>
    line.flatMap((placed, index): Violation[] => {
      const pc = placed.note.pitch;
      const next = line[index + 1];
      // the key of the note's bar (the home key unless the exercise modulates); across a pivot a note of the key on the other side is accepted
      const tonality = keyOfNote(exercise, placed.ref);
      const scale = scalePitchClasses(tonality);
      const minor = isMinorKey(tonality);
      const seventh = minor ? raisedLeadingTone(tonality) : undefined;
      const sixth = minor ? raisedSixth(tonality) : undefined;
      const tonic = tonicOf(tonality);
      const inScale = scale.some((s) => samePc(s, pc));
      if (!inScale && isChromaticLowerNeighbour(exercise, line, index)) return [];
      if (!inScale && keysOfNote(exercise, placed.ref).some((other) => scalePitchClasses(other).some((s) => samePc(s, pc)))) return [];
      if (!inScale && !(seventh && samePc(seventh, pc)) && !(sixth && samePc(sixth, pc))) {
        return [violation('tonalNonDiatonic', 'error', [placed.ref])];
      }
      if (!minor) return [];
      // the raised seventh may leave by leap or fall; only the augmented second is forbidden, a leap rule (rule-check.md, G4)
      if (seventh && samePc(seventh, pc)) return [];
      if (sixth && samePc(sixth, pc)) {
        const goesToSeventh = next && seventh && samePc(next.note.pitch, seventh);
        return goesToSeventh ? [] : [violation('minorAlterations', 'suggestion', [placed.ref], { degree: 6 })];
      }
      const natural7 = scale[6];
      if (
        natural7 &&
        samePc(natural7, pc) &&
        next &&
        samePc(next.note.pitch, tonic) &&
        directionBetween(pc, next.note.pitch) === 'ascending' &&
        !soundsNearby(exercise, placed.ref, natural7)
      ) {
        return [violation('minorAlterations', 'suggestion', [placed.ref], { degree: 7, natural: 1 })];
      }
      return [];
    }),
  );
};

/**
 * A leap of a fourth or more should be followed by a change of direction (by step or by leap). A second leap in the same
 * direction is left to `consecutiveLeaps`, which names that same gesture: one fault, one finding (rule-check.md, three
 * voices, first species).
 */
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
      if (back !== 'unison' && isLeap(intervalBetween(leapTo.note.pitch, next.note.pitch))) return [];
      return [violation('leapNotRecovered', 'suggestion', [from.ref, leapTo.ref, next.ref], { ...intervalParams(leap), relaxed: 1 })];
    }),
  );

export const tonalConsecutiveLeaps: Rule = (exercise) => counterpointLines(exercise).flatMap((line) => consecutiveLeapsLine(line));
export const tonalLeapsInRow: Rule = (exercise) => counterpointLines(exercise).flatMap((line) => leapsInRowLine(line));

/**
 * More than three thirds or sixths in a row: "Si asterrà dal fare più di tre terze o tre seste di seguito" (Dubois, first species,
 * rule 4), an error (severity audit, rule-check.md). The modal rule it reuses stays a suggestion (Fux).
 */
export const tonalConsecutiveImperfect: Rule = (exercise) => consecutiveImperfect(exercise).map((v) => ({ ...v, severity: 'error' }));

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
  duboisCrossing,
  tritoneRelation,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  duboisRepeatedNote,
  voiceOverlap,
  tonalMultipleClimax,
  tonalConsecutiveImperfect,
  perfectInMiddle,
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  crossRelation,
  duboisVoiceSpacing,
  impliedSixFour,
  ...duboisLineRules,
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
  duboisCrossing,
  tritoneRelation,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  duboisRepeatedNote,
  voiceOverlap,
  tonalConsecutiveImperfect,
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  crossRelation,
  duboisVoiceSpacing,
  ...duboisLinePrefix,
];
