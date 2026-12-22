/** The canon in three: Dubois' four examples (PDF 81, 82, 87, 88), the figures of a bar and the wording of the messages. */
import { describe, expect, it } from 'vitest';
import type { Exercise } from '../../core';
import { CANON_TRIPLE, duboisCanon } from '../fixtures/dubois';
import { scoreExercise } from '../score';
import type { Violation } from '../types';
import { canonMultiRules, canonRules } from './book';
import { canonPatternsFor, canonRestFits, canonTieFits } from './figures';
import { doubled, halvedNames } from './triple';

/** His 3/2 is judged as it is, his 3/4 in doubled values, as the app does. */
function findings(exercise: Exercise): Violation[] {
  const judged = exercise.canon?.metre === '3/4' ? doubled(exercise) : exercise;
  return (exercise.voices.length > 2 ? canonMultiRules : canonRules).flatMap((rule) => rule(judged));
}

const EXCEPTIONS: Record<string, readonly string[]> = {
  'Three voices in 3/2, C major': ['weakBeatDissonance'], // a voice enters after a rest on a tritone, which resolves
  'Four voices in 3/4, G major': ['multiCadence', 'multiClosing', 'parallelFifths', 'weakBeatDissonance'], // it breaks off ("etc."): no close
};

describe('Dubois, canons in three', () => {
  it.each(CANON_TRIPLE.map((e) => [e.name, e] as const))('%s: only the errors of the known exceptions, and it passes', (name, example) => {
    const exercise = duboisCanon(example);
    const found = findings(exercise);
    expect(found.filter((v) => v.severity === 'error').map((v) => v.ruleId).sort()).toEqual([...(EXCEPTIONS[name] ?? [])].sort());
    expect(scoreExercise(exercise, found.filter((v) => v.severity !== 'error')).passed).toBe(true);
  });
});

describe('the figures of a bar of three', () => {
  const three = { metre: '3/4' as const };
  it('has notes of one, two or three beats, the dotted crotchet with its quaver and the syncope inside two beats', () => {
    const patterns = canonPatternsFor(three, 0, 10);
    for (const wanted of ['6', '4,2', '2,4', '2,2,2', '3,1,2', '2,3,1', '1,2,1,2', '1,1,1,1,1,1']) expect(patterns).toContain(wanted);
    for (const other of ['1,4,1', '3,3', '5,1', '8']) expect(patterns).not.toContain(other);
    expect(canonPatternsFor(three, 9, 10)).toEqual(['6']);
  });

  it('rests for a crotchet or a bar, never in the last one; ties a note that ends the bar', () => {
    expect([1, 2, 3, 4, 6].filter((units) => canonRestFits(three, 1, 0, units, 10))).toEqual([2, 6]);
    expect(canonRestFits(three, 1, 1, 2, 10)).toBe(false);
    expect(canonRestFits(three, 9, 0, 6, 10)).toBe(false);
    expect(canonTieFits(three, 1, 2, 4, 2, 10)).toBe(true);
    expect(canonTieFits(three, 1, 0, 4, 2, 10)).toBe(false);
    expect(canonTieFits(three, 1, 5, 1, 2, 10)).toBe(false);
    expect(canonTieFits(three, 8, 0, 6, 6, 10)).toBe(false);
  });
});

describe('the note values in the messages of a canon in three', () => {
  it('are one step shorter than in the rule', () => {
    expect(halvedNames('La minima e le semiminime della semibreve.', 'it')).toBe('La semiminima e le crome della minima.');
    expect(halvedNames('Minims, a crotchet and a dotted semibreve.', 'en')).toBe('Crotchets, a quaver and a dotted minim.');
  });
});
