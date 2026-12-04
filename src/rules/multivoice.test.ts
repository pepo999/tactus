import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, modal, parseEvents, type Exercise } from '../core';
import { checkExercise, hasErrors } from './check';
import { semibreves } from './fixtures/fux';
import { incompleteTriad, multiCadence, multiDissonance, multiOpening, multiParallels } from './multivoice';
import { scoreExercise } from './score';
import type { Rule, Violation } from './types';

/** Three voices, the cantus firmus in the bass: `top` and `mid` are counterpoint, `cf` the cantus firmus. */
function three(top: string, mid: string, cf: string): Exercise {
  return exercise({
    tonality: modal('dorian'),
    voices: [
      counterpoint(1, parseEvents(semibreves(top))),
      counterpoint(1, parseEvents(semibreves(mid))),
      cantusFirmus(parseEvents(semibreves(cf))),
    ],
    source: { kind: 'generated', seed: 0 },
  });
}

const summary = (violations: readonly Violation[]) => violations.map((v) => `${v.ruleId}/${v.severity}`);
const run = (rule: Rule, ex: Exercise) => summary(rule(ex));

// Dorian, cantus firmus D3 F3 E3 D3 in the bass.
const valid = () => three('D5 C5 E5 D5', 'A4 A4 C#5 D5', 'D3 F3 E3 D3');

describe('three voices, note against note', () => {
  it('accepts a correct exercise (a fourth between the upper voices is fine)', () => {
    expect(hasErrors(checkExercise(valid()))).toBe(false);
  });

  it('says the parallel octaves of the last move are only a remark', () => {
    const found = checkExercise(valid());
    expect(summary(found.filter((v) => v.severity === 'remark'))).toEqual(['parallelOctaves/remark']);
  });

  it('suggests a triad where a chord has no third or fifth over the bass', () => {
    expect(run(incompleteTriad, valid())).toEqual(['incompleteTriad/suggestion']);
  });

  it('passes with a score above the pass mark', () => {
    const ex = valid();
    expect(scoreExercise(ex, checkExercise(ex)).passed).toBe(true);
  });

  it('flags a voice that is dissonant with the bass', () => {
    // B4 over F3 is a diminished twelfth
    const found = multiDissonance(three('D5 B4 E5 D5', 'A4 A4 C#5 D5', 'D3 F3 E3 D3'));
    expect(found.map((v) => v.params.reason)).toContain('bass');
  });

  it('flags a dissonance between the upper voices (a second)', () => {
    const found = multiDissonance(three('D5 C5 E5 D5', 'A4 B4 C#5 D5', 'D3 F3 E3 D3'));
    expect(found.map((v) => v.params.reason)).toContain('upper');
  });

  it('flags parallel fifths between a voice and the bass', () => {
    const found = multiParallels(three('D5 F5 E5 D5', 'A4 C5 C#5 D5', 'D3 F3 E3 D3'));
    expect(summary(found)).toContain('parallelFifths/error');
  });

  it('flags a missing cadence', () => {
    expect(run(multiCadence, three('D5 C5 E5 D5', 'A4 A4 B4 D5', 'D3 F3 E3 D3'))).toEqual(['cadence/error']);
  });

  it('opens with a perfect interval between the outer voices', () => {
    expect(run(multiOpening, three('F5 C5 E5 D5', 'A4 A4 C#5 D5', 'D3 F3 E3 D3'))).toEqual(['openingInterval/error']);
  });

  it('checks four voices too', () => {
    const four = exercise({
      tonality: modal('dorian'),
      voices: [
        counterpoint(1, parseEvents(semibreves('D5 C5 E5 D5'))),
        counterpoint(1, parseEvents(semibreves('A4 A4 C#5 D5'))),
        counterpoint(1, parseEvents(semibreves('F4 F4 E4 D4'))),
        cantusFirmus(parseEvents(semibreves('D3 F3 E3 D3'))),
      ],
      source: { kind: 'generated', seed: 0 },
    });
    expect(() => checkExercise(four)).not.toThrow();
  });
});
