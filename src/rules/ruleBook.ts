import type { Exercise } from '../core';
import { isFirstSpeciesOnly, multiVoiceRhythm, multiVoiceRules } from './multivoice';
import { multiSpeciesRhythm, multiSpeciesRules, multiSpeciesShape } from './multiSpecies';
import { species1Rhythm, species1Rules } from './species1';
import { species2Rhythm, species2Rules } from './species2';
import { species3Rhythm, species3Rules } from './species3';
import { species4Rhythm, species4Rules } from './species4';
import { species5Rhythm, species5Rules } from './species5';
import type { CounterpointStyle } from './style';
import { cantusFirmusRules } from './cantusFirmus';
import { tonalCantusRules } from './tonal/cantusFirmus';
import { figureReturns, sequence } from './tonal/dubois';
import { tonalMultiRhythm, tonalMultiRules } from './tonal/multivoice';
import { tonalMixedRhythm, tonalMixedRules, tonalMixedShape, tonalMultiSpeciesRhythm, tonalMultiSpeciesRules, tonalMultiSpeciesShape } from './tonal/multiSpecies';
import { tonalSpecies1Rhythm, tonalSpecies1Rules } from './tonal/species1';
import { tonalSpecies2Rhythm, tonalSpecies2Rules } from './tonal/species2';
import { tonalSpecies3Rhythm, tonalSpecies3Rules } from './tonal/species3';
import { tonalSpecies4Rhythm, tonalSpecies4Rules } from './tonal/species4';
import { tonalSpecies5Rhythm, tonalSpecies5Rules } from './tonal/species5';
import { canonMultiRuleBook, canonRuleBook } from './canon/book';
import type { Violation } from './types';

export type Rule = (exercise: Exercise) => Violation[];

/** The rules that apply to one kind of exercise. The only place that maps a style to its rules. */
export interface RuleBook {
  /** The rhythm check: if it reports anything, nothing else is checked (the other rules assume it). */
  readonly structure: Rule;
  /** The full check, errors first. */
  readonly rules: readonly Rule[];
}

/** The rule book of an exercise, or `undefined` when its shape is not supported in that style. */
export function ruleBookFor(style: CounterpointStyle, exercise: Exercise): RuleBook | undefined {
  // A canon has its own rule book (tonal only): never judge it as a species exercise.
  if (exercise.canon) return style === 'tonal' ? (exercise.voices.length > 2 ? canonMultiRuleBook : canonRuleBook) : undefined;
  if (style !== 'tonal') return modalRuleBook(exercise);
  const book = tonalRuleBook(exercise);
  // Formulas and sequences are judged on the finished lines, whatever the species and the number of voices (not in a canon).
  return book && { structure: book.structure, rules: [...book.rules, sequence, figureReturns] };
}

/** The tonal rule book: two voices in species 1-5, three and four voices in first species, or with one voice in species 2, 3 or 4; anything else has none yet. */
function tonalRuleBook(exercise: Exercise): RuleBook | undefined {
  if ((exercise.voices.length === 3 || exercise.voices.length === 4) && isFirstSpeciesOnly(exercise)) {
    return { structure: tonalMultiRhythm, rules: tonalMultiRules(exercise.voices.length) };
  }
  const moving = tonalMultiSpeciesShape(exercise);
  if (moving) return { structure: tonalMultiSpeciesRhythm(moving), rules: tonalMultiSpeciesRules(moving) };
  const mixed = tonalMixedShape(exercise);
  if (mixed) return { structure: tonalMixedRhythm(mixed), rules: tonalMixedRules(mixed) };
  const [first] = exercise.voices.filter((voice) => voice.role === 'counterpoint');
  if (exercise.voices.length !== 2 || !first || first.role !== 'counterpoint') return undefined;
  if (first.species === 1) return { structure: tonalSpecies1Rhythm, rules: tonalSpecies1Rules };
  if (first.species === 2) return { structure: tonalSpecies2Rhythm, rules: tonalSpecies2Rules };
  if (first.species === 3) return { structure: tonalSpecies3Rhythm, rules: tonalSpecies3Rules };
  if (first.species === 4) return { structure: tonalSpecies4Rhythm, rules: tonalSpecies4Rules };
  if (first.species === 5) return { structure: tonalSpecies5Rhythm, rules: tonalSpecies5Rules };
  return undefined;
}

function modalRuleBook(exercise: Exercise): RuleBook | undefined {
  const moving = multiSpeciesShape(exercise);
  if (moving) return { structure: multiSpeciesRhythm(moving), rules: multiSpeciesRules(moving) };
  if (exercise.voices.length >= 3 && exercise.voices.length <= 4 && isFirstSpeciesOnly(exercise)) {
    return { structure: multiVoiceRhythm, rules: multiVoiceRules };
  }
  const [first] = exercise.voices.filter((voice) => voice.role === 'counterpoint');
  if (exercise.voices.length !== 2 || !first || first.role !== 'counterpoint') return undefined;
  switch (first.species) {
    case 1:
      return { structure: species1Rhythm, rules: species1Rules };
    case 2:
      return { structure: species2Rhythm, rules: species2Rules };
    case 3:
      return { structure: species3Rhythm, rules: species3Rules };
    case 4:
      return { structure: species4Rhythm, rules: species4Rules };
    case 5:
      return { structure: species5Rhythm, rules: species5Rules };
    default:
      return undefined;
  }
}

/** The cantus firmus rules of a style. */
export function cantusRulesFor(style: CounterpointStyle): readonly Rule[] {
  return style === 'tonal' ? tonalCantusRules : cantusFirmusRules;
}

/** Checks the cantus firmus of an exercise against the rules of a style. */
export function checkCantusFirmusIn(style: CounterpointStyle, exercise: Exercise): Violation[] {
  return cantusRulesFor(style).flatMap((rule) => rule(exercise));
}
