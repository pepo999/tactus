/**
 * Fifth (florid) species, two voices, tonal setting (Dubois: docs/dubois-rules-sheet.md). Every note value follows the
 * rules of its species (minims as in second, crotchets as in third, ties as in fourth); quavers are new. What is specific
 * here is the dissonance by note value, the suspension, the quavers and the rhythm. Time is counted in eighths of a bar.
 */
import { directionBetween, intervalBetween, simpleNumber, type Exercise, type Pitch } from '../../core';
import { counterpointIndices, isConsonance, isStep, perfectKind, type HarmonicPoint } from '../analysis';
import { intervalParams, runs, violation } from '../helpers';
import { counterpointSide, isDownbeat, points, refs } from '../species2';
import { closingInterval, voiceSpacing } from '../species1';
import { limpingCrotchets, monotonousRhythmFor, timing, tonalSpecies5Rhythm } from '../species5';
import type { NoteRef, Rule, RuleId, Violation } from '../types';
import {
  duboisCrossing,
  duboisLinePrefix,
  duboisLineRules,
  duboisRepeatedNote,
  floridOpeningRest,
  minorSecondClash,
  noFinalSuspension,
  separatedPerfects,
  thirdAcrossBar,
  tritoneRelation,
  unisonByClash,
  unisonNeighbour,
  chordsInBar,
} from './dubois';
import {
  antiparallelPerfects,
  crossRelation,
  perfectInMiddleOn,
  tonalCadence,
  tonalConsecutiveLeaps,
  tonalForbiddenLeap,
  tonalLeapNotRecovered,
  tonalLeapsInRow,
  tonalNonDiatonicLine,
  tonalOpening,
  tonalPerfectMotion,
  unisonOctaveExchange,
  voiceOverlap,
} from './species1';
import { sameDownbeatInterval } from './species2';
import { motionOf, reachedByLeap, tonalMultipleClimax3 } from './species3';

/** More than this many bars in a row of the same prevailing note value or the same figure is a suggestion. */
export const MAX_SAME_VALUE_BARS = 2;

export { tonalSpecies5Rhythm };

function counterpointVoice(exercise: Exercise): number {
  return counterpointIndices(exercise)[0] ?? 0;
}

/** The pitch of an event of the counterpoint, if it is a note. */
function pitchAt(exercise: Exercise, voiceIndex: number, eventIndex: number): Pitch | undefined {
  const event = exercise.voices[voiceIndex]?.events[eventIndex];
  return event?.kind === 'note' ? event.pitch : undefined;
}

function stepDown(from: Pitch, to: Pitch): boolean {
  return intervalBetween(from, to).number === 2 && directionBetween(from, to) === 'descending';
}

// ---------------------------------------------------------------- dissonance on the downbeat: the suspension

/**
 * A dissonant downbeat must be the tied note of a suspension: prepared by a minim (a consonant one, see `weakDissonance`),
 * resolved by a step down to a consonance on the second half of the bar. The dissonant note may be shortened to a crotchet
 * followed by one consonant crotchet (a decorated resolution). The forms are those of tonal fourth species.
 */
export const tonalSuspension5: Rule = (exercise) => {
  const side = counterpointSide(exercise);
  const voiceIndex = counterpointVoice(exercise);
  const events = exercise.voices[voiceIndex]?.events ?? [];
  const timed = timing(exercise, voiceIndex);
  const all = points(exercise);
  return all.flatMap((point, k): Violation[] => {
    if (!isDownbeat(exercise, point) || isConsonance(point.interval)) return [];
    const params = intervalParams(point.interval);
    const { ref, note } = point[side];
    const i = ref.eventIndex;
    const previous = events[i - 1];
    if (!(previous?.kind === 'note' && previous.tiedToNext)) {
      return [violation('dissonance', 'error', refs(point), { beat: 'strong', reason: 'notTied', species: 5, ...params })];
    }
    const simple = simpleNumber(point.interval);
    if ((timed[i - 1]?.units ?? 0) < 4) return [violation('shortPreparation', 'error', refs(point))];
    if (simple !== 2 && simple !== 4 && simple !== 7) return [violation('syncopation', 'error', refs(point), { reason: 'type', ...params })];

    const where: NoteRef[] = [ref, ...[i + 1, i + 2].filter((n) => events[n] !== undefined).map((eventIndex) => ({ voiceIndex, eventIndex }))];
    const first = all[k + 1];
    const second = all[k + 2];
    const firstPitch = pitchAt(exercise, voiceIndex, i + 1);
    const secondPitch = pitchAt(exercise, voiceIndex, i + 2);
    const resolves = (pitch: Pitch | undefined, at: HarmonicPoint | undefined) => pitch !== undefined && at !== undefined && stepDown(note.pitch, pitch) && isConsonance(at.interval);

    let lateResolution = false;
    if (resolves(firstPitch, first)) {
      lateResolution = timed[i + 1]?.offset === 2;
    } else {
      const decorated =
        timed[i]?.units === 2 &&
        timed[i + 1]?.offset === 2 &&
        timed[i + 1]?.units === 2 &&
        first !== undefined &&
        isConsonance(first.interval) &&
        resolves(secondPitch, second) &&
        timed[i + 2]?.offset === 4;
      if (!decorated) return [violation('syncopation', 'error', [...refs(point), ...where.slice(1)], { reason: 'resolution', ...params })];
    }
    if (side === 'lower' && simple === 7) return [violation('syncopation', 'error', refs(point), { reason: 'seventhBelow', ...params })];
    if (side === 'upper' && point.interval.number === 2) return [violation('syncopation', 'error', refs(point), { reason: 'type', ...params })];
    const found: Violation[] = [];
    if (side === 'lower' && simple === 4) found.push(violation('unusualSuspension', 'suggestion', refs(point), { form: '4-5' }));
    if (lateResolution) found.push(violation('lateResolution', 'error', refs(point)));
    return found;
  });
};

// ---------------------------------------------------------------- dissonance off the downbeat

/**
 * A dissonance that is not on the downbeat: a passing note (step, same direction) or, shorter than a minim, a neighbour
 * note (step away and back), between two consonances. A tied note prepares a suspension and is consonant. A quaver of a
 * pair is reached and left by step, in either direction.
 */
export interface WeakDissonanceTarget {
  /** The voice whose note is judged, and its side of the harmonic points. */
  readonly voiceIndex: number;
  readonly side: 'upper' | 'lower';
  readonly downbeat: PairClock['downbeat'];
  /** Only the points for which this holds are judged (default: all). */
  readonly select?: (exercise: Exercise, point: HarmonicPoint) => boolean;
}

/** The weak-position dissonance rule of the voice `target` picks (the other voice is the one it sounds against). */
export const weakDissonanceFor = (target: (exercise: Exercise) => WeakDissonanceTarget): Rule => (exercise) => {
  const { side, voiceIndex, downbeat, select } = target(exercise);
  const events = exercise.voices[voiceIndex]?.events ?? [];
  const timed = timing(exercise, voiceIndex);
  const all = points(exercise);
  return all.flatMap((point, k): Violation[] => {
    if (downbeat(exercise, point) || isConsonance(point.interval) || (select && !select(exercise, point))) return [];
    const { ref, note } = point[side];
    const i = ref.eventIndex;
    const here = timed[i];
    if (!here) return [];
    const at = (offset: number): Pitch | undefined => pitchAt(exercise, voiceIndex, i + offset);
    const where: NoteRef[] = refs(point);
    const params = { tonal: 1, species: 5, beat: here.offset / 2 + 1, ...intervalParams(point.interval) };
    const fail = (reason: string): Violation[] => [violation('weakBeatDissonance', 'error', where, { reason, ...params })];
    if (note.tiedToNext) return fail('ligature');

    const before = at(-1);
    const after = at(1);
    if (!before || !after) return fail('leap');
    const framed = (() => {
      const earlier = all[k - 1];
      const later = all[k + 1];
      return earlier !== undefined && later !== undefined && isConsonance(earlier.interval) && isConsonance(later.interval);
    })();
    const toStep = intervalBetween(before, note.pitch).number === 2;
    const fromStep = intervalBetween(note.pitch, after).number === 2;
    const came = directionBetween(before, note.pitch);
    const went = directionBetween(note.pitch, after);

    if (here.units === 1) {
      if (!toStep || !fromStep) return fail('leap');
      return framed ? [] : fail('adjacent');
    }
    if (here.units === 4) {
      if (!toStep || !fromStep) return fail('leap');
      if (came !== went) return fail('neighbor');
      return framed ? [] : fail('thirdBeat');
    }
    // crotchets, as in third species
    if (!toStep || !fromStep) return fail('leap');
    return framed ? [] : fail('adjacent');
  });
};

export const tonalWeakDissonance5: Rule = weakDissonanceFor((exercise) => ({
  side: counterpointSide(exercise),
  voiceIndex: counterpointVoice(exercise),
  downbeat: isDownbeat,
}));

// ---------------------------------------------------------------- the quavers

/**
 * Quavers come in conjunct pairs (the second reached by step from the first; a leap may lead into the first). Leaving the
 * pair by a leap is a suggestion.
 */
export const eighthMotionFor =
  (select: (voiceIndex: number, eventIndex: number) => boolean = () => true): Rule =>
  (exercise) =>
  counterpointIndices(exercise).flatMap((voiceIndex) => {
    const timed = timing(exercise, voiceIndex);
    const found: Violation[] = [];
    timed.forEach((here, i) => {
      if (here.units !== 1 || !select(voiceIndex, i)) return;
      const place = (...indexes: number[]): NoteRef[] => indexes.filter((n) => n >= 0).map((eventIndex) => ({ voiceIndex, eventIndex }));
      const pitch = pitchAt(exercise, voiceIndex, i);
      const next = pitchAt(exercise, voiceIndex, i + 1);
      if (!pitch) return;
      if (here.offset % 2 === 0) {
        if (next && intervalBetween(pitch, next).number !== 2) found.push(violation('eighthStep', 'error', place(i, i + 1), { reason: 'pair' }));
      } else if (next && intervalBetween(pitch, next).number !== 2) {
        found.push(violation('eighthStep', 'suggestion', place(i, i + 1), { reason: 'leave' }));
      }
    });
    return found;
  });

export const eighthMotion: Rule = eighthMotionFor();

// ---------------------------------------------------------------- perfect intervals

/** What the perfect-interval rules need to know about time: the downbeats, and which notes are emphasised by a leap. */
export interface PairClock {
  readonly downbeat: (exercise: Exercise, point: HarmonicPoint) => boolean;
  readonly leap: (exercise: Exercise, point: HarmonicPoint) => boolean;
}

/** The clock of the species: the downbeat is where the cantus firmus note begins. */
export const SPECIES_CLOCK: PairClock = { downbeat: isDownbeat, leap: reachedByLeap };

/**
 * Fifths, octaves and unisons by the number of notes between them: next to each other an error; downbeat to downbeat with
 * one note between (two minims) an error for octaves, for fifths an error only when one is emphasised by a leap, otherwise
 * a suggestion; with two notes between an error if one of them is emphasised by a leap; with three or more allowed. Two
 * afterbeats are free except next to each other. A perfect interval reached in similar motion (hidden) is an error on a
 * downbeat and a suggestion off it; the cadence into the final octave is exempt.
 */
export const tonalSpecies5PerfectsWith = (clock: PairClock): Rule => (exercise) => {
  const isDownbeat = clock.downbeat;
  const reachedByLeap = clock.leap;
  const all = points(exercise);
  const found: Violation[] = [];
  const idOf = (kind: 'fifth' | 'unisonOrOctave', hidden: boolean): RuleId =>
    kind === 'fifth' ? (hidden ? 'hiddenFifths' : 'parallelFifths') : hidden ? 'hiddenOctaves' : 'parallelOctaves';
  for (let j = 1; j < all.length; j++) {
    const current = all[j] as HarmonicPoint;
    const kind = perfectKind(current.interval);
    if (kind === undefined) continue;
    for (let gap = 1; gap <= 3 && gap <= j; gap++) {
      const earlier = all[j - gap] as HarmonicPoint;
      if (perfectKind(earlier.interval) !== kind || motionOf(earlier, current) !== 'similarMotion') continue;
      const bothDownbeats = isDownbeat(exercise, earlier) && isDownbeat(exercise, current);
      const downbeats = isDownbeat(exercise, earlier) || isDownbeat(exercise, current);
      const emphasised = reachedByLeap(exercise, earlier) || reachedByLeap(exercise, current);
      const where = refs(earlier, current);
      const params = { distance: gap - 1 };
      if (gap === 1) found.push(violation(idOf(kind, false), 'error', where, params));
      else if (gap === 2 && bothDownbeats && kind === 'fifth' && !emphasised) found.push(violation(idOf(kind, false), 'suggestion', where, params));
      else if (gap === 2) found.push(violation(idOf(kind, false), downbeats ? 'error' : 'suggestion', where, params));
      else if (downbeats && emphasised) found.push(violation(idOf(kind, false), 'error', where, params));
    }
    const previous = all[j - 1] as HarmonicPoint;
    if (perfectKind(previous.interval) === kind || motionOf(previous, current) !== 'similarMotion') continue;
    if (j === all.length - 1 && kind === 'unisonOrOctave') {
      const stepUpper = intervalBetween(previous.upper.note.pitch, current.upper.note.pitch).number === 2;
      const stepLower = intervalBetween(previous.lower.note.pitch, current.lower.note.pitch).number === 2;
      if (stepUpper || stepLower) continue;
    }
    found.push(violation(idOf(kind, true), isDownbeat(exercise, current) ? 'error' : 'suggestion', refs(previous, current)));
  }
  return found;
};

export const tonalSpecies5Perfects: Rule = tonalSpecies5PerfectsWith(SPECIES_CLOCK);

/**
 * A perfect interval, a dissonant suspension and then the same perfect interval in similar motion: parallel once the
 * suspension is taken away ("retardatione sublata").
 */
export const perfectsAcrossSuspension5With = (downbeat: PairClock['downbeat']): Rule => (exercise) => {
  const isDownbeat = downbeat;
  const all = points(exercise);
  return all.flatMap((point, k): Violation[] => {
    if (!isDownbeat(exercise, point) || isConsonance(point.interval)) return [];
    const before = all[k - 1];
    const after = all.slice(k + 1).find((p) => isConsonance(p.interval));
    if (!before || !after) return [];
    const kind = perfectKind(after.interval);
    if (kind === undefined || perfectKind(before.interval) !== kind || motionOf(before, after) !== 'similarMotion') return [];
    return [violation(kind === 'fifth' ? 'parallelFifths' : 'parallelOctaves', 'error', refs(before, after), { suspension: 1 })];
  });
};

export const perfectsAcrossSuspension5: Rule = perfectsAcrossSuspension5With(isDownbeat);

/** A unison in the middle: never on a first beat; elsewhere it is tolerated (a remark). */
export const tonalUnisonInMiddle5: Rule = (exercise) =>
  points(exercise)
    .slice(1, -1)
    .filter((p) => p.interval.number === 1)
    .map((p) => (isDownbeat(exercise, p) ? violation('unisonInMiddle', 'error', refs(p)) : violation('weakBeatUnison', 'remark', refs(p), { tonal: 1 })));

// ---------------------------------------------------------------- rhythm of the line

/** The prevailing value of each bar but the last: minims, crotchets (quavers do not count as a change), or a mixture. */
function barValues(exercise: Exercise, voiceIndex: number): { kind: 'minim' | 'crotchet' | 'mixed'; first: number }[] {
  const timed = timing(exercise, voiceIndex);
  const bars = Math.max(-1, ...timed.map((t) => t.bar));
  const result: { kind: 'minim' | 'crotchet' | 'mixed'; first: number }[] = [];
  for (let bar = 0; bar < bars; bar++) {
    const sizes = timed.filter((t) => t.bar === bar && t.units !== 1).map((t) => t.units);
    const kind = sizes.every((s) => s === 4) ? 'minim' : sizes.every((s) => s === 2) ? 'crotchet' : 'mixed';
    result.push({ kind, first: timed.findIndex((t) => t.bar === bar) });
  }
  return result;
}

/** More than two and a half bars of one prevailing note value upsets the balance: a mixture of values should prevail. */
export const valueRunFor =
  (voices: (exercise: Exercise) => number[] = counterpointIndices): Rule =>
  (exercise) =>
  voices(exercise).flatMap((voiceIndex) =>
    runs(barValues(exercise, voiceIndex), (a, b) => a.kind === b.kind && a.kind !== 'mixed')
      .filter((run) => run.length > MAX_SAME_VALUE_BARS && run[0]?.kind !== 'mixed')
      .map((run) => violation('valueRun', 'suggestion', [{ voiceIndex, eventIndex: (run[MAX_SAME_VALUE_BARS] as { first: number }).first }], { count: run.length })),
  );

export const valueRun: Rule = valueRunFor();

// ---------------------------------------------------------------- the rule sets

/** The same bar figure for more than two bars. */
export const floridMonotony: Rule = monotonousRhythmFor(counterpointIndices, MAX_SAME_VALUE_BARS);

/** All tonal species 5 rules (two voices), errors first. */
export const tonalSpecies5Rules: readonly Rule[] = [
  tonalSuspension5,
  tonalWeakDissonance5,
  eighthMotion,
  tonalOpening,
  closingInterval,
  tonalCadence,
  tonalPerfectMotion,
  chordsInBar,
  separatedPerfects,
  perfectsAcrossSuspension5,
  antiparallelPerfects,
  unisonOctaveExchange,
  tonalUnisonInMiddle5,
  unisonNeighbour,
  duboisCrossing,
  tritoneRelation,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  duboisRepeatedNote,
  voiceOverlap,
  floridOpeningRest,
  minorSecondClash,
  unisonByClash,
  thirdAcrossBar,
  noFinalSuspension,
  limpingCrotchets,
  tonalMultipleClimax3,
  sameDownbeatInterval,
  perfectInMiddleOn(isDownbeat),
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  crossRelation,
  valueRun,
  floridMonotony,
  voiceSpacing,
  ...duboisLineRules,
];

/**
 * Rules whose findings on a beginning never disappear by adding notes (the dissonance rules wait for the notes they
 * need after the last one, see the solver). Not here: the cadence, the closing interval, the high point and the
 * share of perfect intervals.
 */
export const tonalSpecies5Prefix: readonly Rule[] = [
  tonalSuspension5,
  tonalWeakDissonance5,
  eighthMotion,
  tonalOpening,
  tonalPerfectMotion,
  chordsInBar,
  separatedPerfects,
  perfectsAcrossSuspension5,
  antiparallelPerfects,
  unisonOctaveExchange,
  tonalUnisonInMiddle5,
  unisonNeighbour,
  duboisCrossing,
  tritoneRelation,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  duboisRepeatedNote,
  voiceOverlap,
  minorSecondClash,
  unisonByClash,
  thirdAcrossBar,
  sameDownbeatInterval,
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  crossRelation,
  voiceSpacing,
  ...duboisLinePrefix,
];
