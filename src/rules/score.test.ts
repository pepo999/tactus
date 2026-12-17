import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, modal, parseEvents } from '../core';
import { checkExercise } from './check';
import { dorianSpecies1Above, fuxSpecies1, semibreves } from './fixtures/fux';
import { SCORING, scoreExercise } from './score';
import type { Severity, Violation } from './types';

function violations(errors: number, suggestions: number): Violation[] {
  const make = (severity: Severity): Violation => ({ ruleId: 'dissonance', severity, notes: [], params: {} });
  return [...Array.from({ length: errors }, () => make('error')), ...Array.from({ length: suggestions }, () => make('suggestion'))];
}

// Fux's Dorian solution reaches both targets (64% imperfect consonances, contrary or oblique motion above 40%),
// so only the violations count.
const clean = dorianSpecies1Above;

describe('scoreExercise: pass / fail rules (owner decisions)', () => {
  it('scores 100 with no violations and both ratios on target', () => {
    expect(scoreExercise(clean, [])).toMatchObject({ score: 100, passed: true });
  });

  it('one error alone still passes', () => {
    expect(scoreExercise(clean, violations(1, 0))).toMatchObject({ score: 62, passed: true });
  });

  it('one error with one suggestion does not pass', () => {
    expect(scoreExercise(clean, violations(1, 1))).toMatchObject({ score: 58, passed: false });
  });

  it('two errors do not pass', () => {
    expect(scoreExercise(clean, violations(2, 0))).toMatchObject({ score: 24, passed: false });
  });

  it('without errors, up to ten suggestions pass', () => {
    expect(scoreExercise(clean, violations(0, 10))).toMatchObject({ score: 60, passed: true });
    expect(scoreExercise(clean, violations(0, 11))).toMatchObject({ score: 56, passed: false });
  });

  it('never goes below zero', () => {
    expect(scoreExercise(clean, violations(5, 0)).score).toBe(0);
  });
});

describe('scoreExercise: how it sounds', () => {
  it('reports the shares of imperfect consonances and of contrary or oblique motion', () => {
    const { breakdown } = scoreExercise(clean, []);
    expect(breakdown.imperfectShare).toBeCloseTo(7 / 11);
    expect(breakdown.contraryShare).toBeCloseTo(6 / 10);
  });

  it('takes the full ratio penalties with only perfect consonances and no contrary motion', () => {
    const bare = exercise({
      tonality: modal('dorian'),
      voices: [
        counterpoint(1, parseEvents(semibreves('D5 A4 D5 A4'))),
        // parallel fifths: every move is similar motion
        cantusFirmus(parseEvents(semibreves('G4 D4 G4 D4'))),
      ],
      source: { kind: 'generated', seed: 0 },
    });
    const result = scoreExercise(bare, []);
    expect(result.breakdown).toMatchObject({ imperfectPenalty: SCORING.ratioPenalty, contraryPenalty: SCORING.ratioPenalty });
    expect(result.score).toBe(70);
  });

  it("passes all of Fux's solutions", () => {
    for (const { exercise: ex } of fuxSpecies1) {
      expect(scoreExercise(ex, checkExercise(ex)).passed).toBe(true);
    }
  });
});
