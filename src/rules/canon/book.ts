/**
 * The canon rule book (tonal setting only; the design is docs/canon-design.md, section 4). The structure (the follower is the
 * exact answer, the rhythm fits the level) is checked first; if it fails nothing else is. Then the rules of two voices that
 * both move, the melodic rules of each voice with the echoes merged, and what a canon adds (the leader's first note, the
 * accidentals the user changed).
 */
import { directionBetween, intervalBetween, tonicOf, type Exercise, type Pitch } from '../../core';
import { harmonicPoints, type HarmonicPoint } from '../analysis';
import { violation } from '../helpers';
import type { Rule, RuleBook } from '../ruleBook';
import { closingInterval, consecutiveImperfect, voiceSpacing } from '../species1';
import {
  antiparallelPerfects,
  crossRelation,
  perfectInMiddleOn,
  tonalCadenceWith,
  unisonOctaveExchange,
  voiceOverlapWith,
} from '../tonal/species1';
import { duboisCrossing, tritoneRelation } from '../tonal/dubois';
import { perfectsAcrossSuspension5With, tonalSpecies5PerfectsWith } from '../tonal/species5';
import type { Violation } from '../types';
import { CANON_CLOCK, lowerStruck, upperStruck } from './clock';
import { canonDissonance, canonUnisonInMiddle, canonWeakDissonance } from './dissonance';
export { canonUnisonInMiddle };
import { canonChordRules, canonChordsPrefix } from './chords';
import { canonLines } from './lines';
import { canonMultiCrossing, canonMultiOverlap, canonPairs, canonPairsHard } from './pairs';
export { canonPrefixLines } from './lines';
import { canonContext, canonStructure, mergedNotes } from './structure';

const points = (exercise: Exercise): HarmonicPoint[] => harmonicPoints(exercise, 0, 1);

/** The leader begins on the first, third or fifth degree of the scale. */
export const canonLeaderStart: Rule = (exercise) => {
  const context = canonContext(exercise);
  const first = context ? mergedNotes(exercise, context.leaderIndex)[0] : undefined;
  if (!context || !first) return [];
  const degree = (((first.pitch.step - tonicOf(exercise.tonality).step) % 7) + 7) % 7;
  return degree === 0 || degree === 2 || degree === 4 ? [] : [violation('canonLeaderStart', 'error', [{ voiceIndex: context.leaderIndex, eventIndex: first.eventIndex }])];
};

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const SIGNS: Record<number, string> = { [-1]: '♭', 0: '', 1: '♯' };
const nameOf = (p: Pitch): string => `${LETTERS[p.step] ?? '?'}${SIGNS[p.alter] ?? ''}`;

/** A remark for every accidental the user changed on the follower. */
export const canonAlteration: Rule = (exercise) =>
  (canonContext(exercise)?.followers ?? []).flatMap((f) => f.alterations).map((a) => violation('canonAlteration', 'remark', [a.follower, a.leader], { from: nameOf(a.actual), to: nameOf(a.derived) }));

/**
 * Crossing as everywhere in the tonal setting (an error in the first and last bar, tolerated inside), but only a remark inside
 * a canon at the unison or the second, where it cannot be avoided.
 */
export const canonCrossing: Rule = (exercise) => {
  const interval = exercise.canon && !exercise.canon.inversion ? Math.abs(exercise.canon.interval) : undefined;
  const found = duboisCrossing(exercise);
  return interval !== undefined && interval <= 1 ? found.map((v) => (v.severity === 'suggestion' ? { ...v, severity: 'remark' as const } : v)) : found;
};

const perfects = tonalSpecies5PerfectsWith(CANON_CLOCK);
const acrossSuspension = perfectsAcrossSuspension5With(CANON_CLOCK.downbeat);
const cadence = tonalCadenceWith({ bass: 'pitch' });

/** Every rule of the canon, errors first. */
export const canonRules: readonly Rule[] = [
  canonLeaderStart,
  canonDissonance,
  canonWeakDissonance,
  perfects,
  acrossSuspension,
  antiparallelPerfects,
  unisonOctaveExchange,
  tritoneRelation,
  canonUnisonInMiddle,
  closingInterval,
  cadence,
  canonLines,
  canonCrossing,
  voiceOverlapWith('suggestion'),
  crossRelation,
  perfectInMiddleOn(CANON_CLOCK.downbeat),
  consecutiveImperfect,
  voiceSpacing,
  canonAlteration,
];

/**
 * Rules whose findings on a beginning never disappear by adding notes, for the generator. Not here: the cadence, the closing
 * interval, the high point, the shares, and the dissonance rules that wait for the notes after the last one.
 */
export const canonPrefix: readonly Rule[] = [canonLeaderStart, perfects, acrossSuspension, antiparallelPerfects, unisonOctaveExchange, tritoneRelation, canonLines];

/** The rules of a beginning the generator adds to `canonPrefix`: the pair rules that wait for the next note (checked up to the last two notes) and the suggestions that only grow. */
export const canonPendingRules: readonly Rule[] = [canonDissonance, canonWeakDissonance, canonUnisonInMiddle];
export const canonPrefixHard: readonly Rule[] = [perfects, acrossSuspension, antiparallelPerfects, unisonOctaveExchange, tritoneRelation];
export const canonPrefixSoft: readonly Rule[] = [canonCrossing, voiceOverlapWith('suggestion'), crossRelation, consecutiveImperfect, voiceSpacing];

export const canonRuleBook: RuleBook = { structure: canonStructure, rules: canonRules, prefix: canonPrefix };

/**
 * A canon in three or four voices: every pair of voices by the pair rules (a pair view is a two-voice canon), the chords from the
 * last entry on, the lines with the echoes of every follower merged into the leader's finding.
 */
export const canonMultiRules: readonly Rule[] = [canonLeaderStart, canonPairs, canonChordRules, canonLines, canonMultiCrossing, canonMultiOverlap, canonAlteration];
export const canonMultiPrefix: readonly Rule[] = [canonLeaderStart, canonPairsHard, canonChordsPrefix, canonLines];
export const canonMultiRuleBook: RuleBook = { structure: canonStructure, rules: canonMultiRules, prefix: canonMultiPrefix };
