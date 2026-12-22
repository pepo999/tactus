/**
 * Score of a completed exercise, out of 100, with a passed / not passed outcome.
 * The weights are the project owner's decisions (see CLAUDE.md):
 * - one error alone still passes; one error with one suggestion, or two errors, do not;
 * - an exercise without errors can still fail if it sounds bad (many suggestions,
 *   few imperfect consonances, little contrary motion);
 * - a suggestion of one kind costs once in a bar, however many notes show it (errors are all counted).
 */
import { barLength, motionBetween, type Exercise } from '../core';
import { harmonicPoints, isImperfectConsonance } from './analysis';
import type { Violation } from './types';

export const SCORING = {
  errorPenalty: 38,
  suggestionPenalty: 4,
  /** Below this share of imperfect consonances, up to `ratioPenalty` points are lost, in proportion. */
  imperfectTarget: 0.5,
  /** Below this share of contrary or oblique motion, up to `ratioPenalty` points are lost, in proportion. */
  contraryTarget: 0.4,
  ratioPenalty: 15,
  passMark: 60,
} as const;

export interface ScoreBreakdown {
  readonly errors: number;
  readonly suggestions: number;
  /** Remarks are shown to the user but cost nothing. */
  readonly remarks: number;
  /** Share of harmonic intervals that are imperfect consonances (0-1). */
  readonly imperfectShare: number;
  /** Share of moves (at least one voice moving) that are not in similar motion: contrary or oblique (0-1). Armonia counts contrary only. */
  readonly contraryShare: number;
  readonly errorPenalty: number;
  readonly suggestionPenalty: number;
  readonly imperfectPenalty: number;
  readonly contraryPenalty: number;
}

export interface Score {
  /** 0-100, rounded to an integer. */
  readonly score: number;
  readonly passed: boolean;
  readonly breakdown: ScoreBreakdown;
}

/** Scores an exercise (the shares of imperfect consonances and contrary motion are those of the outer voices) from the violations `checkExercise` found in it. */
export function scoreExercise(exercise: Exercise, violations: readonly Violation[], { obliqueCounts = true } = {}): Score {
  const errors = violations.filter((v) => v.severity === 'error').length;
  const suggestions = violations.filter((v) => v.severity === 'suggestion').length;
  const remarks = violations.length - errors - suggestions; // remarks never change the score
  const imperfectShare = imperfectConsonanceShare(exercise);
  const contraryShare = contraryMotionShare(exercise, obliqueCounts);

  const breakdown: ScoreBreakdown = {
    errors,
    suggestions,
    remarks,
    imperfectShare,
    contraryShare,
    errorPenalty: errors * SCORING.errorPenalty,
    suggestionPenalty: chargedSuggestions(exercise, violations) * SCORING.suggestionPenalty,
    imperfectPenalty: shortfallPenalty(imperfectShare, SCORING.imperfectTarget),
    contraryPenalty: shortfallPenalty(contraryShare, SCORING.contraryTarget),
  };
  const total =
    breakdown.errorPenalty + breakdown.suggestionPenalty + breakdown.imperfectPenalty + breakdown.contraryPenalty;
  const score = Math.max(0, Math.round(100 - total));
  return { score, passed: score >= SCORING.passMark, breakdown };
}

/**
 * How many suggestions cost points: each rule counts once in a bar (owner's decision: with four notes a bar, one habit would
 * otherwise cost four times what it does in first species). A finding belongs to the bar of the latest note it names.
 */
export function chargedSuggestions(exercise: Exercise, violations: readonly Violation[]): number {
  const bars = exercise.voices.map((voice) => {
    let onset = 0;
    return voice.events.map((event) => {
      // bars are one semibreve long (in a canon in three, three crotchets); the small term keeps a sum of fractions from falling short of the bar line
      const bar = Math.floor((onset * 8) / barLength(exercise.canon) + 1e-9);
      onset += event.duration.numerator / event.duration.denominator;
      return bar;
    });
  });
  const charged = new Set<string>();
  let unplaced = 0;
  for (const violation of violations) {
    if (violation.severity !== 'suggestion') continue;
    const found = violation.notes.map((ref) => bars[ref.voiceIndex]?.[ref.eventIndex]).filter((bar) => bar !== undefined);
    if (found.length === 0) unplaced++;
    else charged.add(`${violation.ruleId}@${Math.max(...found)}`);
  }
  return charged.size + unplaced;
}

/** Full penalty at share 0, none at or above the target, linear in between. */
function shortfallPenalty(share: number, target: number): number {
  return (SCORING.ratioPenalty * Math.max(0, target - share)) / target;
}

function imperfectConsonanceShare(exercise: Exercise): number {
  const points = harmonicPoints(exercise, 0, exercise.voices.length - 1);
  if (points.length === 0) return 0;
  return points.filter((point) => isImperfectConsonance(point.interval)).length / points.length;
}

/** Dubois (general rule 17) and Fux recommend contrary and oblique motion alike (rule-check.md, G10). */
function contraryMotionShare(exercise: Exercise, obliqueCounts: boolean): number {
  const points = harmonicPoints(exercise, 0, exercise.voices.length - 1);
  const motions = points.slice(1).map((current, index) => {
    const previous = points[index];
    return previous
      ? motionBetween(
          previous.upper.note.pitch,
          current.upper.note.pitch,
          previous.lower.note.pitch,
          current.lower.note.pitch,
        )
      : 'noMotion';
  });
  const moves = motions.filter((motion) => motion !== 'noMotion');
  if (moves.length === 0) return 0;
  return moves.filter((motion) => motion === 'contraryMotion' || (obliqueCounts && motion === 'obliqueMotion')).length / moves.length;
}
