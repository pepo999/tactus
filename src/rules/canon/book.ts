/**
 * The canon rule book (tonal setting only; the design is docs/canon-design.md, section 4). The structure (the follower is the
 * exact answer, the rhythm is florid) is checked first; if it fails nothing else is. Then the rules of two voices that
 * both move, the melodic rules of each voice with the echoes merged, and what a canon adds (the leader's first note, the
 * accidentals the user changed).
 */
import { directionBetween, intervalBetween, tonicOf, type Exercise, type Pitch } from '../../core';
import { harmonicPoints, type HarmonicPoint } from '../analysis';
import { violation } from '../helpers';
import type { Rule, RuleBook } from '../ruleBook';
import { closingInterval, consecutiveImperfect } from '../species1';
import {
  antiparallelPerfects,
  crossRelation,
  perfectInMiddleOn,
  tonalCadenceWith,
  unisonOctaveExchange,
  voiceOverlapWith,
} from '../tonal/species1';
import { duboisCrossing, tritoneRelation, duboisVoiceSpacing } from '../tonal/dubois';
import { perfectsAcrossSuspension5With, tonalSpecies5PerfectsWith } from '../tonal/species5';
import type { Violation } from '../types';
import { CANON_CLOCK, lowerStruck, upperStruck } from './clock';
import { canonDissonance, canonMinorSecondClash, canonUnisonInMiddle, canonWeakDissonance } from './dissonance';
import { canonChordRules } from './chords';
import { canonLines } from './lines';
import { canonMultiCrossing, canonMultiOverlap, canonPairs } from './pairs';
import { licensed } from './licences';
import { endless, endlessCrossing, endlessLines } from './infinite';
import { canonRests } from './rests';
import { inThree } from './triple';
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
  canonRests,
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
  canonMinorSecondClash,
  perfectInMiddleOn(CANON_CLOCK.downbeat),
  consecutiveImperfect,
  duboisVoiceSpacing,
  canonAlteration,
].map(licensed);

export const canonRuleBook: RuleBook = { structure: canonStructure, rules: canonRules };

/**
 * A canon in three or four voices: every pair of voices by the pair rules (a pair view is a two-voice canon), the chords from the
 * last entry on, the lines with the echoes of every follower merged into the leader's finding.
 */
export const canonMultiRules: readonly Rule[] = [canonLeaderStart, canonRests, canonPairs, canonChordRules, canonLines, canonMultiCrossing, canonMultiOverlap, canonAlteration].map(licensed);
export const canonMultiRuleBook: RuleBook = { structure: canonStructure, rules: canonMultiRules };

/** Judged on the drawn sheet, not on the canon sung on. */
const sheetRules: readonly Rule[] = [canonLeaderStart, canonAlteration];

/** An infinite canon in two voices: the same rules without the close, the return to the beginning included. */
export const canonInfiniteRules: readonly Rule[] = [
  ...sheetRules,
  ...[
    canonRests,
    canonDissonance,
    canonWeakDissonance,
    perfects,
    acrossSuspension,
    antiparallelPerfects,
    unisonOctaveExchange,
    tritoneRelation,
    canonUnisonInMiddle,
    endlessCrossing(canonCrossing),
    voiceOverlapWith('suggestion'),
    crossRelation,
    canonMinorSecondClash,
    perfectInMiddleOn(CANON_CLOCK.downbeat),
    consecutiveImperfect,
    duboisVoiceSpacing,
  ].map((rule) => endless(licensed(rule))),
  endlessLines,
];
export const canonInfiniteRuleBook: RuleBook = { structure: canonStructure, rules: canonInfiniteRules };

/** An infinite canon in three or four voices. */
export const canonInfiniteMultiRules: readonly Rule[] = [
  ...sheetRules,
  ...[canonRests, canonPairs, canonChordRules, endlessCrossing(canonMultiCrossing), canonMultiOverlap].map((rule) => endless(licensed(rule))),
  endlessLines,
];
export const canonInfiniteMultiRuleBook: RuleBook = { structure: canonStructure, rules: canonInfiniteMultiRules };

/** The rule book of a canon, by its setup. */
export function canonRuleBookFor(exercise: Exercise): RuleBook {
  const several = exercise.voices.length > 2;
  const book = exercise.canon?.infinite ? (several ? canonInfiniteMultiRuleBook : canonInfiniteRuleBook) : several ? canonMultiRuleBook : canonRuleBook;
  return exercise.canon?.metre === '3/4' ? inThree(book) : book;
}
