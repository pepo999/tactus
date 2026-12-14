/**
 * Second species, two voices, tonal setting (Dubois: docs/dubois-rules-sheet.md). The melodic, crossing, overlap and
 * minor rules are those of tonal first species (the pair rules look at every sounding point, so they judge the two
 * minims of a bar as neighbours).
 */
import { simpleNumber, type Exercise } from '../../core';
import type { HarmonicPoint } from '../analysis';
import { runs, violation } from '../helpers';
import { downbeatDissonance, isDownbeat, points, refs, species2Rhythm, weakBeatDissonance } from '../species2';
import { closingInterval, voiceSpacing } from '../species1';
import type { Rule } from '../types';
import {
  duboisCrossing,
  duboisLinePrefix,
  duboisLineRules,
  duboisRepeatedNote,
  minorSecondClash,
  openingRest,
  separatedPerfects,
  tritoneRelation,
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
  tonalMultipleClimax,
  tonalNonDiatonicLine,
  tonalOpening,
  tonalPerfectMotion,
  unisonOctaveExchange,
  voiceOverlap,
} from './species1';

/** The same interval on more than this many consecutive downbeats is a suggestion. */
export const MAX_SAME_DOWNBEAT = 3;

function downbeats(exercise: Exercise): HarmonicPoint[] {
  return points(exercise).filter((p) => isDownbeat(exercise, p));
}

/** A unison in the middle: an error on a downbeat, tolerated on the weak beat (a remark). */
export const tonalUnisonInMiddle: Rule = (exercise) =>
  points(exercise)
    .slice(1, -1)
    .filter((p) => p.interval.number === 1)
    .map((p) => (isDownbeat(exercise, p) ? violation('unisonInMiddle', 'error', refs(p)) : violation('weakBeatUnison', 'remark', refs(p), { tonal: 1 })));

/** Thirds or sixths on more than three consecutive downbeats. */
export const sameDownbeatInterval: Rule = (exercise) =>
  runs(downbeats(exercise), (a, b) => simpleNumber(a.interval) === simpleNumber(b.interval))
    .filter((run) => run.length > MAX_SAME_DOWNBEAT && [3, 6].includes(simpleNumber((run[0] as HarmonicPoint).interval)))
    .map((run) => violation('sameDownbeatInterval', 'suggestion', refs(...run), { count: run.length, number: simpleNumber((run[0] as HarmonicPoint).interval) }));

/** The weak-beat dissonance of species 2, worded for the tonal setting (neighbour notes come with species 3). */
export const tonalWeakBeatDissonance: Rule = (exercise) =>
  weakBeatDissonance(exercise).map((v) => ({ ...v, params: { ...v.params, tonal: 1 } }));

/** All tonal species 2 rules (two voices), errors first. */
export const tonalSpecies2Rules: readonly Rule[] = [
  openingRest,
  downbeatDissonance,
  tonalWeakBeatDissonance,
  tonalOpening,
  closingInterval,
  tonalCadence,
  tonalPerfectMotion,
  antiparallelPerfects,
  separatedPerfects,
  unisonOctaveExchange,
  tonalUnisonInMiddle,
  duboisCrossing,
  tritoneRelation,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  duboisRepeatedNote,
  voiceOverlap,
  minorSecondClash,
  tonalMultipleClimax,
  sameDownbeatInterval,
  perfectInMiddleOn(isDownbeat),
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  crossRelation,
  voiceSpacing,
  ...duboisLineRules,
];

export { species2Rhythm as tonalSpecies2Rhythm };

/**
 * Rules whose findings on a beginning never disappear by adding notes (the weak-beat rule and the
 * weak unison are judged without the last note, see the solver). Not here: the cadence, the closing interval,
 * the high point and the share of perfect intervals.
 */
export const tonalSpecies2Prefix: readonly Rule[] = [
  openingRest,
  downbeatDissonance,
  tonalWeakBeatDissonance,
  tonalOpening,
  tonalPerfectMotion,
  antiparallelPerfects,
  separatedPerfects,
  unisonOctaveExchange,
  tonalUnisonInMiddle,
  duboisCrossing,
  tritoneRelation,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  duboisRepeatedNote,
  voiceOverlap,
  minorSecondClash,
  sameDownbeatInterval,
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  crossRelation,
  voiceSpacing,
  ...duboisLinePrefix,
];
