/**
 * First-species solver: finds a counterpoint above or below a cantus firmus.
 * Used to reject cantus firmi with no correct answer, and to show a model
 * solution. It only uses the species 1 rules; it never re-implements one.
 */
import {
  cantusFirmus,
  cantusFirmusOf,
  counterpoint,
  exercise,
  formatPitch,
  intervalBetween,
  motionBetween,
  note,
  scalePitchClasses,
  seededRandom,
  type Exercise,
  keyAt,
  type Tonality,
  type Note,
  type Pitch,
  type Random,
  type Step,
} from '../core';
import { DEFAULT_STYLE, type CounterpointStyle } from '../rules/style';
import { tonalSpecies1Prefix } from '../rules/tonal/species1';
import { raisedSixth } from '../rules/tonal/cantusFirmus';
import {
  checkExercise,
  consecutiveImperfect,
  consecutiveLeaps,
  dissonance,
  forbiddenLeap,
  isConsonance,
  isImperfectConsonance,
  leapIntoOctave,
  leapNotRecovered,
  openingInterval,
  perfectBySimilarMotion,
  raisedLeadingTone,
  repeatedNote,
  unisonByLeap,
  unisonInMiddle,
  voiceCrossing,
  voiceSpacing,
  type Rule,
} from '../rules';

export type CounterpointPosition = 'above' | 'below';

export interface SolveOptions {
  /** An exercise holding only the cantus firmus (e.g. from generateCantusFirmus). */
  readonly cantus: Exercise;
  readonly position: CounterpointPosition;
  /** Different seeds give different solutions. Default 0. */
  readonly seed?: number;
  /** The rules to follow. Default: modal. */
  readonly style?: CounterpointStyle;
}

export interface Solution {
  readonly exercise: Exercise;
  /** True when the solution has no suggestions either, false when it only has no errors. */
  readonly strict: boolean;
}

/** How far the counterpoint may go from the cantus firmus, in diatonic steps (a twelfth). */
const MAX_DISTANCE = 11;
/** How far it may cross to the other side (a fifth): crossing is only a remark. */
const MAX_CROSSING = 4;
/** Budget of the strict search (no suggestions); the search without suggestions is exhaustive. */
const STRICT_STEPS_PER_ATTEMPT = 300;
const STRICT_ATTEMPTS = 4;

/**
 * Rules whose violations on the beginning of a counterpoint can never
 * disappear by adding notes; used to discard a beginning early.
 * The others (closing interval, cadence, outlined tritone, high point) only
 * make sense on the complete counterpoint.
 */
const PREFIX_RULES: readonly Rule[] = [
  dissonance,
  openingInterval,
  perfectBySimilarMotion,
  leapIntoOctave,
  unisonByLeap,
  unisonInMiddle,
  forbiddenLeap,
  repeatedNote,
  consecutiveImperfect,
  leapNotRecovered,
  consecutiveLeaps,
  voiceSpacing,
  voiceCrossing,
];

/**
 * Returns a solution with no errors and no suggestions if one is found
 * (budgeted search), otherwise one with no errors (exhaustive search),
 * otherwise undefined: no first-species counterpoint without errors exists
 * among the candidate notes (diatonic, within a twelfth of the cantus firmus,
 * plus the raised leading tone before the final).
 */
export function solveSpecies1({ cantus, position, seed = 0, style = DEFAULT_STYLE }: SolveOptions): Solution | undefined {
  const cantusNotes = cantusNotesOf(cantus);
  const random = seededRandom(seed);
  for (const strict of [true, false]) {
    const found = search(cantus, cantusNotes, position, strict, random, style);
    if (found) return { exercise: found, strict };
  }
  return undefined;
}

/** True if a first-species counterpoint without errors exists (exhaustive, fast). */
export function hasSpecies1Solution(cantus: Exercise, position: CounterpointPosition, style: CounterpointStyle = DEFAULT_STYLE): boolean {
  return search(cantus, cantusNotesOf(cantus), position, false, seededRandom(0), style) !== undefined;
}

export function cantusNotesOf(cantus: Exercise): Note[] {
  return cantusFirmusOf(cantus).events.map((event) => {
    if (event.kind !== 'note' || event.tiedToNext) {
      throw new RangeError('The cantus firmus must contain only untied notes');
    }
    return event;
  });
}

function search(
  cantus: Exercise,
  cantusNotes: readonly Note[],
  position: CounterpointPosition,
  strict: boolean,
  random: Random,
  style: CounterpointStyle = DEFAULT_STYLE,
): Exercise | undefined {
  const length = cantusNotes.length;
  const build = (pitches: readonly Pitch[]): Exercise => {
    const cp = counterpoint(1, pitches.map((p, i) => note(p, (cantusNotes[i] as Note).duration)));
    const cf = cantusFirmus(cantusNotes.slice(0, pitches.length));
    return exercise({ tonality: cantus.tonality, voices: position === 'above' ? [cp, cf] : [cf, cp], source: cantus.source, ...(cantus.sections ? { sections: cantus.sections } : {}) });
  };
  // Remarks never count: they are neither errors nor suggestions. Only a modal crossing (a remark) is still avoided in the strict search.
  const acceptable = (violations: readonly { severity: string; ruleId: string }[]) =>
    violations.every((v) => (!strict && v.severity === 'suggestion') || (v.severity === 'remark' && !(strict && style === 'modal' && v.ruleId === 'voiceCrossing')));

  const prefixRules = style === 'tonal' ? tonalSpecies1Prefix : PREFIX_RULES;
  const candidates = cantusNotes.map((cf, index) => candidatePitches(cantus, cf.pitch, position, index === length - 2, style, index));
  const line: Pitch[] = [];
  let steps = 0;

  // Without suggestions, every error rule depends only on the position and the
  // last two notes, so "from this note at this position nothing works" holds
  // whatever came before: remembering it makes the search exhaustive and fast.
  const deadEnds = new Set<string>();
  // The tonal high-point rule is an error that depends on the whole line, so the key also holds the highest
  // pitch so far and whether it has been reached twice (otherwise a remembered dead end could be wrong).
  const stateKey = () => {
    const last = line.length > 0 ? formatPitch(line[line.length - 1] as Pitch) : '';
    if (style === 'modal') return `${line.length}:${last}`;
    const top = Math.max(...line.map((p) => p.octave * 7 + p.step), -99);
    const twice = line.filter((p) => p.octave * 7 + p.step === top).length > 1 ? 1 : 0;
    return `${line.length}:${last}:${top}:${twice}`;
  };

  function extend(): boolean {
    if (line.length === length) return acceptable(checkExercise(build(line), style));
    if (strict && ++steps > STRICT_STEPS_PER_ATTEMPT) return false;
    if (!strict && deadEnds.has(stateKey())) return false;
    const index = line.length;
    const cfPitch = (cantusNotes[index] as Note).pitch;
    const options = random.weightedOrder(candidates[index] ?? [], (p) =>
      preference(p, cfPitch, line.at(-1), index > 0 ? (cantusNotes[index - 1] as Note).pitch : undefined),
    );
    for (const pitch of options) {
      line.push(pitch);
      const prefix = build(line);
      if (prefixRules.every((rule) => acceptable(rule(prefix))) && extend()) return true;
      line.pop();
    }
    if (!strict) deadEnds.add(stateKey());
    return false;
  }

  // The strict search (no suggestions) depends on the whole line, so it is
  // budgeted: several short attempts rather than one long one.
  const attempts = strict ? STRICT_ATTEMPTS : 1;
  for (let attempt = 0; attempt < attempts; attempt++) {
    line.length = 0;
    steps = 0;
    if (extend()) return build(line);
  }
  return undefined;
}

/**
 * Diatonic pitches consonant with the cantus firmus note: up to a twelfth on
 * the counterpoint's side, up to a fifth across it (crossing). Before the
 * final, the raised leading tone is added (the cadence needs it).
 */
function candidatePitches(cantus: Exercise, cf: Pitch, position: CounterpointPosition, penultimate: boolean, style: CounterpointStyle, bar: number): Pitch[] {
  return diatonicCandidates(cantus, cf, position, penultimate, style, undefined, bar).filter((p) => isConsonance(intervalBetween(p, cf)));
}

/** Like `candidatePitches`, but dissonant pitches are kept too (second species passing notes). */
export function diatonicCandidates(
  cantus: Exercise,
  cf: Pitch,
  position: CounterpointPosition,
  penultimate: boolean,
  style: CounterpointStyle = DEFAULT_STYLE,
  reach: number = MAX_DISTANCE,
  bar?: number,
): Pitch[] {
  // in an exercise that modulates, the notes of the key of the bar (and across a pivot of the key on the other side); otherwise the home key
  const keys = bar !== undefined && cantus.sections ? keysAtBar(cantus, bar) : [cantus.tonality];
  const scales = keys.map((tonality) => scalePitchClasses(tonality));
  const leadingTone = raisedLeadingTone(cantus.tonality);
  const cfIndex = cf.octave * 7 + cf.step;
  const pitches: Pitch[] = [];
  for (let distance = -MAX_CROSSING; distance <= reach; distance++) {
    const index = position === 'above' ? cfIndex + distance : cfIndex - distance;
    const step = (((index % 7) + 7) % 7) as Step;
    const octave = Math.floor(index / 7);
    for (const scale of scales) {
      const natural = scale.find((pc) => pc.step === step);
      if (natural && !pitches.some((p) => p.octave === octave && p.step === step && p.alter === natural.alter)) pitches.push({ step, alter: natural.alter, octave });
    }
    if (style === 'tonal') {
      // minor: the raised sixth and seventh may be used anywhere (the rules say where they may go)
      for (const tonality of keys) {
        for (const raised of [raisedLeadingTone(tonality), raisedSixth(tonality)]) {
          if (raised && raised.step === step && !pitches.some((p) => p.octave === octave && p.step === step && p.alter === raised.alter)) pitches.push({ step, alter: raised.alter, octave });
        }
      }
    } else if (penultimate && leadingTone && leadingTone.step === step) pitches.push({ step, alter: leadingTone.alter, octave });
  }
  return pitches;
}

/** Prefers imperfect consonances, contrary motion and steps, as Fux recommends. */
export function preference(pitch: Pitch, cf: Pitch, previous: Pitch | undefined, previousCf: Pitch | undefined): number {
  let weight = isImperfectConsonance(intervalBetween(pitch, cf)) ? 3 : 1;
  if (previous && previousCf) {
    const melodic = intervalBetween(previous, pitch).number;
    weight *= melodic === 2 ? 3 : melodic === 3 ? 2 : 1;
    if (motionBetween(previous, pitch, previousCf, cf) === 'contraryMotion') weight *= 2;
  }
  return weight;
}

/** The keys the counterpoint note of a bar may use: the key of the bar and, around a change of key, the key on the other side. */
function keysAtBar(cantus: Exercise, bar: number): Tonality[] {
  const keys = [keyAt(cantus.tonality, cantus.sections, bar)];
  for (const section of cantus.sections ?? []) {
    if (section.bar === bar) keys.push(keyAt(cantus.tonality, cantus.sections, bar - 1));
    if (section.bar === bar + 1) keys.push(section.tonality);
  }
  return keys;
}
