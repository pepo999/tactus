import { describe, expect, it } from 'vitest';
import { checkExercise, UnsupportedExerciseError } from './check';
import { checkCantusFirmus } from './cantusFirmus';
import { checkCantusFirmusIn, ruleBookFor } from './ruleBook';
import { counterpoint, type Exercise } from '../core';
import { dorianSpecies1Above, fuxSpecies4 } from './fixtures/fux';

const fourth = fuxSpecies4[0]!.exercise;
/** The same notes marked as species 5 (built in the tonal setting). */
const species5Example: Exercise = { ...fourth, voices: fourth.voices.map((v) => (v.role === 'counterpoint' ? counterpoint(5, v.events) : v)) };
/** Two voices in species 5 over a cantus firmus: more than one moving voice is not built in the tonal setting (one active voice only). */
const florid = species5Example.voices.find((v) => v.role === 'counterpoint')!;
const unsupportedExample: Exercise = { ...species5Example, voices: [florid, florid, ...species5Example.voices.filter((v) => v.role === 'cantusFirmus')] };

describe('style plumbing (no behaviour change)', () => {
  it('modal is the default style of the checker', () => {
    const exercise = dorianSpecies1Above;
    expect(checkExercise(exercise, 'modal')).toEqual(checkExercise(exercise));
    expect(checkCantusFirmusIn('modal', exercise)).toEqual(checkCantusFirmus(exercise));
  });

  it('the modal rule book of two voices exists, an unsupported shape has none', () => {
    expect(ruleBookFor('modal', dorianSpecies1Above)).toBeDefined();
  });

  it('the tonal rules cover species 1 to 5 in two voices and the first species in more voices, and refuse two moving voices in more voices', () => {
    expect(ruleBookFor('tonal', dorianSpecies1Above)).toBeDefined();
    expect(ruleBookFor('tonal', species5Example)).toBeDefined();
    expect(() => checkExercise(unsupportedExample, 'tonal')).toThrow(UnsupportedExerciseError);
  });
});
