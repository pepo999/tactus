/**
 * Random cantus firmus generation: constraint-based, with backtracking,
 * reproducible from a seed. It uses the same rules as the checker
 * (rules/cantusFirmus.ts): a generated cantus firmus has no errors and no
 * suggestions, and has a first-species solution both above and below
 * (checked with the solver), so a student is never given an impossible exercise.
 */
import {
  cantusFirmus,
  exercise,
  intervalBetween,
  note,
  pitchEquals,
  scalePitchClasses,
  seededRandom,
  tonicOf,
  WHOLE,
  type Exercise,
  type Pitch,
  type PitchClass,
  type Step,
  type Tonality,
} from '../core';
import {
  cantusFirmusPrefixRules,
  cantusOutlinedTritone,
  MAX_LEAP_SHARE,
  raisedLeadingTone,
} from '../rules';
import { checkCantusFirmusIn } from '../rules/ruleBook';
import { DEFAULT_STYLE, type CounterpointStyle } from '../rules/style';
import { MAX_LEAPS, outlinedDissonance, raisedSixth, tonalCantusPrefixRules } from '../rules/tonal/cantusFirmus';
import { hasSpecies1Solution } from './solver';

export const MIN_CANTUS_LENGTH = 8;
export const MAX_CANTUS_LENGTH = 14;

/** Search budget: partial melodies tried per attempt, and attempts before giving up. */
const STEPS_PER_ATTEMPT = 2_000;
const MAX_ATTEMPTS = 50;

/** How far the melody may go from the tonic, in diatonic steps. */
const LOWEST_DEGREE = -4;
const HIGHEST_DEGREE = 8;

export interface CantusFirmusOptions {
  readonly tonality: Tonality;
  /** Number of notes, 8 to 14 (Fux's are 10 to 14). */
  readonly length: number;
  readonly seed: number;
  /** The rules to follow. Default: modal. */
  readonly style?: CounterpointStyle;
}

export class GenerationError extends Error {}

export function generateCantusFirmus({ tonality, length, seed, style = DEFAULT_STYLE }: CantusFirmusOptions): Exercise {
  if (!Number.isInteger(length) || length < MIN_CANTUS_LENGTH || length > MAX_CANTUS_LENGTH) {
    throw new RangeError(`Length must be an integer from ${MIN_CANTUS_LENGTH} to ${MAX_CANTUS_LENGTH}, got ${length}`);
  }
  const random = seededRandom(seed);
  const source = { kind: 'generated', seed } as const;
  const build = (pitches: readonly Pitch[]): Exercise =>
    exercise({ tonality, voices: [cantusFirmus(pitches.map((p) => note(p, WHOLE)))], source });

  const tonal = style === 'tonal';
  const tonic = tonicPitch(tonality);
  const pool = candidatePitches(tonality, tonic);
  const finals = pool.filter((p) => isPitchClass(p, tonicOf(tonality)));
  const penultimates = penultimatePitches(tonality, tonic, pool);
  // minor: the raised sixth, just before the raised seventh (6-7-1)
  const raised6 = raisedSixth(tonality);
  const sixthBelow: Pitch | undefined = tonal && raised6
    ? { step: raised6.step, alter: raised6.alter, octave: Math.floor((tonic.octave * 7 + tonic.step - 2) / 7) }
    : undefined;

  const maxLeaps = tonal ? MAX_LEAPS : Math.floor(MAX_LEAP_SHARE * (length - 1));
  const prefixRules = tonal ? tonalCantusPrefixRules : cantusFirmusPrefixRules;
  const outlined = tonal ? outlinedDissonance : cantusOutlinedTritone;

  const melody: Pitch[] = [tonic];
  let steps = 0;

  function candidatesAt(position: number): readonly Pitch[] {
    if (position === length - 1) return finals;
    if (position === length - 2) return penultimates;
    if (tonal && position === length - 3 && sixthBelow) return [...pool, sixthBelow];
    return pool;
  }

  /** A beginning that can still become a valid cantus firmus. */
  function promising(prefix: Exercise): boolean {
    if (!prefixRules.every((rule) => rule(prefix).length === 0)) return false;
    if (leapCount(melody) > maxLeaps) return false;
    // An outlined tritone that does not involve the last note can no longer change.
    const lastIndex = melody.length - 1;
    return outlined(prefix).every((v) => v.notes.some((n) => n.eventIndex === lastIndex));
  }

  /** No errors, no suggestions, and a first-species counterpoint exists above and below. */
  function complete(candidate: Exercise): boolean {
    return (
      checkCantusFirmusIn(style, candidate).length === 0 &&
      hasSpecies1Solution(candidate, 'above', style) &&
      hasSpecies1Solution(candidate, 'below', style)
    );
  }

  function search(): boolean {
    if (melody.length === length) return complete(build(melody));
    if (++steps > STEPS_PER_ATTEMPT) return false;
    const previous = melody[melody.length - 1] as Pitch;
    const candidates = candidatesAt(melody.length).filter((p) => !pitchEquals(p, previous));
    for (const candidate of random.weightedOrder(candidates, (p) => motionWeight(previous, p))) {
      melody.push(candidate);
      if (promising(build(melody)) && search()) return true;
      melody.pop();
    }
    return false;
  }

  // Several short searches work better than one long one: a bad early choice
  // is abandoned instead of being explored to the end. The random sequence
  // continues across attempts, so the result still depends only on the seed.
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    melody.length = 1;
    steps = 0;
    if (search()) return build(melody);
  }
  throw new GenerationError(`No cantus firmus found (length ${length}, seed ${seed})`);
}

function leapCount(melody: readonly Pitch[]): number {
  return melody.slice(1).filter((pitch, index) => intervalBetween(melody[index] as Pitch, pitch).number > 2).length;
}

/** Steps are preferred over leaps, small leaps over large ones. */
function motionWeight(from: Pitch, to: Pitch): number {
  const { number } = intervalBetween(from, to);
  if (number === 2) return 6;
  if (number === 3) return 3;
  return 1;
}

/** The tonic in a comfortable register: C, D, E in octave 4; F, G, A, B in octave 3 (as in Fux). */
function tonicPitch(tonality: Tonality): Pitch {
  const tonic = tonicOf(tonality);
  return { ...tonic, octave: tonic.step <= 2 ? 4 : 3 };
}

/** Diatonic pitches of the tonality, from a fifth below to a ninth above the tonic. */
function candidatePitches(tonality: Tonality, tonic: Pitch): Pitch[] {
  const scale = scalePitchClasses(tonality);
  const tonicIndex = tonic.octave * 7 + tonic.step;
  const pitches: Pitch[] = [];
  for (let index = tonicIndex + LOWEST_DEGREE; index <= tonicIndex + HIGHEST_DEGREE; index++) {
    const step = (((index % 7) + 7) % 7) as Step;
    const pitchClass = scale.find((pc) => pc.step === step);
    if (pitchClass) pitches.push({ step, alter: pitchClass.alter, octave: Math.floor(index / 7) });
  }
  return pitches;
}

/** Second degree (2 -> 1), or the leading tone a half step below the tonic (7 -> 1), raised if needed. */
function penultimatePitches(tonality: Tonality, tonic: Pitch, pool: readonly Pitch[]): Pitch[] {
  const scale = scalePitchClasses(tonality);
  const second = scale[1];
  const seventh = raisedLeadingTone(tonality) ?? scale[6];
  const result = pool.filter((p) => second !== undefined && isPitchClass(p, second));
  if (seventh) {
    const leadingTone = pool.find((p) => p.step === seventh.step && p.octave * 7 + p.step === tonic.octave * 7 + tonic.step - 1);
    if (leadingTone) result.push({ ...leadingTone, alter: seventh.alter });
  }
  return result;
}

function isPitchClass(pitch: Pitch, pitchClass: PitchClass): boolean {
  return pitch.step === pitchClass.step && pitch.alter === pitchClass.alter;
}
