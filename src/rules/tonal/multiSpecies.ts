/**
 * Species 2-5 in three and four voices, tonal setting (Dubois: docs/dubois-rules-sheet.md). As in the modal setting ONE voice,
 * the active voice, moves in the species and every other voice (the cantus firmus included) is in semibreves. Only the
 * species-specific parts live in a `SpeciesKit`; the rest is common to every species:
 * - the chords the voices make at the semibreve (the active voice's chord note: its downbeat, in the penultimate bar the cadence
 *   note, in the first bar the first sounding note) are judged by the tonal first-species rules for more voices
 *   (`tonalMultiRules`); what those say about the active voice's melody is left out (the real line is judged below);
 * - the active voice against each other voice gets the two-voice tonal rules of the species (every pair, dissonance right against
 *   both other voices, parallels, the weak beat), the melody of the active voice is judged once;
 * - the loosenings of more voices: a hidden fifth or octave that does not involve both outer voices, and a unison of tenor
 *   and bass with four voices, are lighter than in two voices.
 * Species 2-5 each have a `SpeciesKit` in `KITS`; nothing else needs to change here.
 */
import { exercise as makeExercise, intervalBetween, simpleNumber, type Exercise, type Pitch, type Voice } from '../../core';
import { isStep } from '../analysis';
import { violation } from '../helpers';
import {
  chordExercise,
  multiSpeciesShape,
  pairExercise,
  remap,
  unique,
  type MultiSpeciesShape,
} from '../multiSpecies';
import { species1Rhythm } from '../species1';
import { downbeatDissonance, isDownbeat, species2Rhythm } from '../species2';
import { species3Rhythm } from '../species3';
import { tonalSpecies5Rhythm } from '../species5';
import type { Rule, RuleId, Violation } from '../types';
import {
  chordsInBar,
  duboisLinePrefix,
  duboisLineRules,
  duboisRepeatedNote,
  duboisCrossing,
  floridOpeningRest,
  minorSecondClash,
  openingRest,
  separatedPerfects,
  thirdAcrossBar,
  tritoneRelation,
  unisonByClash,
  unisonNeighbour,
} from './dubois';
import { pairFindings } from '../canon/pairs';
import { isDiminishedSix, tonalMultiPrefix, tonalMultiRules } from './multivoice';
import {
  antiparallelPerfects,
  crossRelation,
  perfectInMiddleOn,
  tonalConsecutiveLeaps,
  tonalForbiddenLeap,
  tonalLeapNotRecovered,
  tonalLeapsInRow,
  tonalMultipleClimax,
  tonalNonDiatonicLine,
  tonalPerfectMotion,
  unisonOctaveExchange,
  voiceOverlap,
} from './species1';
import { tonalUnisonInMiddle, tonalWeakBeatDissonance } from './species2';
import { sixthAcrossBar, tonalMultipleClimax3, tonalUnisonInMiddle3, tonalWeakBeatDissonance3 } from './species3';
import {
  interruptedSyncopation,
  perfectsBehindSuspension,
  perfectsOnWeakHalves,
  tonalSpecies4Rhythm,
  tonalSyncopation,
  tonalUnisonInMiddle4,
  tonalWeakHalfDissonance,
} from './species4';
import { dottedMinim, eighthMotion, exemptDecorations, floridMonotony, manyQuavers, perfectsAcrossSuspension5, tonalLimpingCrotchets, tonalSuspension5, tonalUnisonInMiddle5, tonalWeakDissonance5, valueRun } from './species5';

// ---------------------------------------------------------------- what each species brings

/** What is specific to one species of the active voice; the code below is the same for all of them. */
export interface SpeciesKit {
  /** The rhythm of the active voice, as a two-voice exercise (the voice against one other voice). */
  readonly rhythm: Rule;
  /** Rules of the active voice against ONE other voice (a two-voice exercise), applied to every pair. */
  readonly pair: readonly Rule[];
  /** Pair rules for the outer pair only. */
  readonly outerPair: readonly Rule[];
  /** Rules about the active voice's own line, applied once. */
  readonly melody: readonly Rule[];
  /** Rule ids of the pair rules that judge a beat that is not struck on the downbeat (the solver ignores them on the last, unfinished note). */
  readonly weakIds: readonly RuleId[];
  /** `pair` and `melody` that can already be judged on the beginning of an exercise (they never disappear by adding notes). */
  readonly prefixPair: readonly Rule[];
  readonly prefixMelody: readonly Rule[];
  /** Notes per bar of the active voice, for the chord note of a bar (see `chordExercise`). */
  readonly perBar: number;
}

/** A repeated minim is tolerated only from the penultimate bar into the last one. */
const repeatedNoteButLast: Rule = (exercise) =>
  duboisRepeatedNote(exercise).filter((v) => {
    const last = v.notes.at(-1);
    return !(v.notes.length === 2 && last && last.eventIndex === (exercise.voices[last.voiceIndex]?.events.length ?? 0) - 1);
  });

/** Leaps and accidentals, the same in every species. */
const LINE_PREFIX: readonly Rule[] = [tonalNonDiatonicLine, tonalForbiddenLeap, tonalLeapNotRecovered, tonalConsecutiveLeaps, tonalLeapsInRow];

const SPECIES2_PAIR: readonly Rule[] = [
  downbeatDissonance,
  tonalWeakBeatDissonance,
  tonalPerfectMotion,
  antiparallelPerfects,
  separatedPerfects,
  unisonOctaveExchange,
  tonalUnisonInMiddle,
  minorSecondClash,
  unisonByClash,
  crossRelation,
];

const SPECIES2_KIT: SpeciesKit = {
  rhythm: species2Rhythm,
  pair: SPECIES2_PAIR,
  outerPair: [perfectInMiddleOn(isDownbeat), tritoneRelation],
  melody: [openingRest, tonalMultipleClimax, repeatedNoteButLast, ...LINE_PREFIX, ...duboisLineRules],
  weakIds: ['weakBeatDissonance', 'unisonInMiddle'],
  prefixPair: SPECIES2_PAIR,
  prefixMelody: [openingRest, duboisRepeatedNote, ...LINE_PREFIX, ...duboisLinePrefix],
  perBar: 2,
};

const SPECIES3_PAIR: readonly Rule[] = [
  downbeatDissonance,
  tonalWeakBeatDissonance3,
  tonalPerfectMotion,
  antiparallelPerfects,
  separatedPerfects,
  unisonOctaveExchange,
  tonalUnisonInMiddle3,
  unisonNeighbour,
  unisonByClash,
  crossRelation,
];

const SPECIES3_LINE: readonly Rule[] = [openingRest, duboisRepeatedNote, sixthAcrossBar, thirdAcrossBar, ...LINE_PREFIX];

/** Species 3: four crotchets in a bar (a crotchet rest opens the voice); the pair and melody rules are those of the two-voice tonal species 3. */
const SPECIES3_KIT: SpeciesKit = {
  rhythm: species3Rhythm,
  pair: SPECIES3_PAIR,
  outerPair: [perfectInMiddleOn(isDownbeat), tritoneRelation],
  melody: [tonalMultipleClimax3, ...SPECIES3_LINE, ...duboisLineRules],
  weakIds: ['weakBeatDissonance', 'unisonInMiddle'],
  prefixPair: SPECIES3_PAIR,
  prefixMelody: [...SPECIES3_LINE, ...duboisLinePrefix],
  perBar: 4,
};

const SPECIES4_PAIR: readonly Rule[] = [
  tonalSyncopation,
  tonalWeakHalfDissonance,
  tonalPerfectMotion,
  antiparallelPerfects,
  unisonOctaveExchange,
  perfectsOnWeakHalves,
  perfectsBehindSuspension,
  tonalUnisonInMiddle4,
  interruptedSyncopation,
  crossRelation,
  minorSecondClash,
];

const SPECIES4_LINE: readonly Rule[] = [openingRest, duboisRepeatedNote, ...LINE_PREFIX];

/**
 * Species 4: the active voice syncopates (a minim rest opens it, the weak half is tied over the barline, never into the last bar); its
 * chord of a bar is the note struck on the weak half ("retardatione sublata", see `chordEvent`). The two-voice tonal rules of the species
 * hold against every other voice, so a suspension is right against both and the weak half is consonant with both.
 */
const SPECIES4_KIT: SpeciesKit = {
  rhythm: tonalSpecies4Rhythm,
  pair: SPECIES4_PAIR,
  outerPair: [perfectInMiddleOn((exercise, point) => !isDownbeat(exercise, point))],
  melody: [tonalMultipleClimax, ...SPECIES4_LINE, ...duboisLineRules],
  weakIds: ['weakBeatDissonance', 'unisonInMiddle'],
  prefixPair: SPECIES4_PAIR.filter((rule) => rule !== interruptedSyncopation),
  prefixMelody: [...SPECIES4_LINE, ...duboisLinePrefix],
  perBar: 2,
};

const SPECIES5_PAIR: readonly Rule[] = [
  tonalSuspension5,
  exemptDecorations(tonalWeakDissonance5),
  eighthMotion,
  exemptDecorations(tonalPerfectMotion),
  exemptDecorations(separatedPerfects),
  exemptDecorations(perfectsAcrossSuspension5),
  antiparallelPerfects,
  unisonOctaveExchange,
  tonalUnisonInMiddle5,
  unisonNeighbour,
  unisonByClash,
  minorSecondClash,
  crossRelation,
];

const SPECIES5_LINE: readonly Rule[] = [duboisRepeatedNote, thirdAcrossBar, ...LINE_PREFIX];

/**
 * Species 5 (florid): the active voice is written with the note values of the tonal two-voice species 5; its chord of a bar is the first
 * note struck in it (in the penultimate bar the last note, the cadence, see `chordEvent`). Every dissonance must be right against EVERY
 * other voice (a suspension is a suspension against both, a passing note passes in both), which is what applying the two-voice rules to each
 * pair gives.
 */
const SPECIES5_KIT: SpeciesKit = {
  rhythm: tonalSpecies5Rhythm,
  pair: SPECIES5_PAIR,
  outerPair: [perfectInMiddleOn(isDownbeat), tritoneRelation],
  melody: [floridOpeningRest, tonalMultipleClimax3, tonalLimpingCrotchets, manyQuavers, valueRun, floridMonotony, dottedMinim, ...SPECIES5_LINE, ...duboisLineRules],
  weakIds: ['weakBeatDissonance', 'unisonInMiddle', 'syncopation'],
  prefixPair: SPECIES5_PAIR,
  prefixMelody: [...SPECIES5_LINE, ...duboisLinePrefix],
  perBar: 2,
};

/** The species supported so far. */
const KITS: Readonly<Partial<Record<MultiSpeciesShape['species'], SpeciesKit>>> = { 2: SPECIES2_KIT, 3: SPECIES3_KIT, 4: SPECIES4_KIT, 5: SPECIES5_KIT };

/** True when the tonal setting has rules for this species in three and four voices. */
export function tonalMultiSpeciesSupported(species: MultiSpeciesShape['species']): boolean {
  return KITS[species] !== undefined;
}

/** The shape of an exercise (one voice in a species, the others in semibreves) if the tonal setting has rules for it. */
export function tonalMultiSpeciesShape(exercise: Exercise): MultiSpeciesShape | undefined {
  const shape = multiSpeciesShape(exercise);
  return shape && tonalMultiSpeciesSupported(shape.species) ? shape : undefined;
}

const kitOf = (shape: MultiSpeciesShape): SpeciesKit => {
  const kit = KITS[shape.species];
  if (!kit) throw new RangeError(`No tonal rules for species ${shape.species} in more than two voices yet`);
  return kit;
};

// ---------------------------------------------------------------- helpers

const bassOf = (exercise: Exercise): number => exercise.voices.length - 1;
const sorted = (a: number, b: number): number[] => [Math.min(a, b), Math.max(a, b)];

function pitchOf(exercise: Exercise, voice: number, event: number): Pitch | undefined {
  const found = exercise.voices[voice]?.events[event];
  return found?.kind === 'note' ? found.pitch : undefined;
}

function isTritone(a: Pitch, b: Pitch): boolean {
  const interval = intervalBetween(a, b);
  const simple = simpleNumber(interval);
  return (simple === 4 && interval.quality === 'augmented') || (simple === 5 && interval.quality === 'diminished');
}

const isPerfectFourth = (v: Violation): boolean => v.params.quality === 'perfect' && ((Number(v.params.number) - 1) % 7) + 1 === 4;

// ---------------------------------------------------------------- rhythm

/** The active voice has the rhythm of the species, every other voice is in semibreves. */
export const tonalMultiSpeciesRhythm = (shape: MultiSpeciesShape): Rule => (exercise) => {
  const kit = kitOf(shape);
  const others = exercise.voices.map((_v, index) => index).filter((index) => index !== shape.active);
  const written = exercise.voices.filter((_v, index) => index !== shape.active);
  const base = remap(species1Rhythm(makeExercise({ tonality: exercise.tonality, voices: written, source: exercise.source, ...(exercise.sections ? { sections: exercise.sections } : {}) })), others);
  const cantusIndex = exercise.voices.findIndex((voice) => voice.role === 'cantusFirmus');
  const own = kit.rhythm(pairExercise(exercise, shape.active, cantusIndex));
  return [...base, ...remap(own, sorted(shape.active, cantusIndex))];
};

// ---------------------------------------------------------------- the opening of the species voice

/**
 * Second species in more voices: when the active voice is not the bass, its first note is a unison, fifth or octave with the
 * note of the bass. (When it is the bass, the voice above starts on the tonic, which the cantus firmus always does.)
 */
export const speciesStart: Rule = (exercise) => {
  const shape = multiSpeciesShape(exercise);
  return shape ? speciesStartOf(exercise, shape) : [];
};

function speciesStartOf(exercise: Exercise, shape: MultiSpeciesShape): Violation[] {
  const bass = bassOf(exercise);
  if (shape.species !== 2 || shape.active === bass) return [];
  const events = exercise.voices[shape.active]?.events ?? [];
  const index = events.findIndex((event) => event.kind === 'note');
  const own = pitchOf(exercise, shape.active, index);
  const low = pitchOf(exercise, bass, 0);
  if (!own || !low) return [];
  const interval = intervalBetween(own, low);
  const simple = simpleNumber(interval);
  const stable = (simple === 1 || simple === 8 || simple === 5) && interval.quality === 'perfect';
  return stable
    ? []
    : [violation('speciesStart', 'error', [{ voiceIndex: shape.active, eventIndex: index }, { voiceIndex: bass, eventIndex: 0 }], { number: interval.number, quality: interval.quality })];
};

// ---------------------------------------------------------------- the pair rules, loosened for more voices

const HIDDEN: readonly RuleId[] = ['hiddenFifths', 'hiddenOctaves'];

/**
 * What changes when the voices are three or four: a hidden fifth or octave other than between the outer voices is accepted when
 * one of the two voices moves by step, otherwise a suggestion; between the outer voices a hidden octave into the end is accepted
 * in species 2 and 4 when the upper voice rises a semitone; with four voices tenor and bass may meet in unison, with reserve.
 */
function loosen(exercise: Exercise, active: number, other: number, v: Violation): Violation | undefined {
  const bass = bassOf(exercise);
  const outerPair = (active === 0 && other === bass) || (active === bass && other === 0);
  if (HIDDEN.includes(v.ruleId) && v.severity === 'error') {
    if (!outerPair) return movesByStep(exercise, [active, other], v) ? undefined : { ...v, severity: 'suggestion', params: { ...v.params, inner: 1 } };
    return finalRise(exercise, v) ? undefined : v;
  }
  if (v.ruleId === 'unisonInMiddle' && v.severity === 'error' && exercise.voices.length === 4 && Math.min(active, other) === 2) return { ...v, severity: 'suggestion' };
  return v;
}

/** The time (in bars, as a number) at which an event of a voice starts. */
function startOf(voice: Voice, index: number): number {
  return voice.events.slice(0, index).reduce((sum, event) => sum + event.duration.numerator / event.duration.denominator, 0);
}

/** The pitch a voice sounds at a time (a rest or a time after its end: undefined). */
function soundingAt(voice: Voice, time: number): Pitch | undefined {
  let start = 0;
  for (const event of voice.events) {
    const end = start + event.duration.numerator / event.duration.denominator;
    if (time >= start - 1e-9 && time < end - 1e-9) return event.kind === 'note' ? event.pitch : undefined;
    start = end;
  }
  return undefined;
}

/** The pitches of a voice at the two moments the two voices of a finding sound together, whatever their rhythm. */
function movesOf(exercise: Exercise, voices: readonly number[], v: Violation): (voice: number) => { from: Pitch; to: Pitch } | undefined {
  const [t0, t1] = [0, 1].map((k) => {
    const starts = voices.map((voice) => {
      const events = v.notes.filter((n) => n.voiceIndex === voice).map((n) => n.eventIndex).sort((a, b) => a - b);
      return events[k] === undefined ? undefined : startOf(exercise.voices[voice] as Voice, events[k] as number);
    });
    return starts.every((t) => t !== undefined) ? Math.max(...(starts as number[])) : undefined;
  });
  return (voice) => {
    if (t0 === undefined || t1 === undefined) return undefined;
    const line = exercise.voices[voice] as Voice;
    const from = soundingAt(line, t0);
    const to = soundingAt(line, t1);
    return from && to ? { from, to } : undefined;
  };
}

function movesByStep(exercise: Exercise, voices: readonly number[], v: Violation): boolean {
  const move = movesOf(exercise, voices, v);
  return voices.some((voice) => {
    const found = move(voice);
    return found !== undefined && isStep(intervalBetween(found.from, found.to));
  });
}

/** A hidden octave into the last bar with the upper voice rising a semitone (species 2 and 4). */
function finalRise(exercise: Exercise, v: Violation): boolean {
  const shape = multiSpeciesShape(exercise);
  if (!shape || v.ruleId !== 'hiddenOctaves' || (shape.species !== 2 && shape.species !== 4)) return false;
  const last = (exercise.voices[shape.active]?.events.length ?? 0) - 1;
  if (!v.notes.some((n) => n.voiceIndex === shape.active && n.eventIndex === last)) return false;
  const move = movesOf(exercise, [0, bassOf(exercise)], v)(0);
  return move !== undefined && intervalBetween(move.from, move.to).number === 2 && intervalBetween(move.from, move.to).quality === 'minor';
}

/** The pair and melody rules of the active voice; `pair` and `melody` choose the full lists or the ones for a beginning. */
function activeFindings(exercise: Exercise, shape: MultiSpeciesShape, pair: readonly Rule[], melody: readonly Rule[], outerPair: readonly Rule[], crossing: boolean, moving: ReadonlySet<number> = new Set()): Violation[] {
  const { active } = shape;
  const bass = bassOf(exercise);
  // another voice that moves is judged against this one by the rules for two moving lines (`tonalMixedRules`), not as a given melody
  const others = exercise.voices.map((_v, index) => index).filter((index) => index !== active && !moving.has(index));
  const found: Violation[] = [];
  // the line of the active voice: judged once, as the lower voice of the pair if it is the bass or an inner one (valleys count as climaxes there)
  const partner = ((active === bass ? others[0] : others.find((index) => index > active)) ?? others[0]) as number;
  const own = pairExercise(exercise, active, partner);
  found.push(...remap(melody.flatMap((rule) => rule(own)), sorted(active, partner)).flatMap((v) => loosen(exercise, active, partner, v) ?? []));
  for (const other of others) {
    const two = pairExercise(exercise, active, other);
    const indexes = sorted(active, other);
    const outer = (active === 0 && other === bass) || (active === bass && other === 0);
    const touchesBass = active === bass || other === bass;
    const rules = [...pair, ...(outer ? outerPair : []), ...(crossing && Math.abs(active - other) === 1 ? [duboisCrossing, voiceOverlap] : [])];
    for (const v of remap(rules.flatMap((rule) => rule(two)), indexes)) {
      // two upper voices: a perfect fourth is a consonance, a tritone only in the diminished 6 chord
      if (!touchesBass && (v.ruleId === 'dissonance' || v.ruleId === 'weakBeatDissonance' || v.ruleId === 'syncopation') && isPerfectFourth(v)) continue;
      // Dubois gives the delayed seventh "with the bass" only (rule-check.md, S5-4): above another voice it is not resolved
      const delayedAbove = v.ruleId === 'delayedSuspension' && !touchesBass;
      const judged: Violation = delayedAbove ? { ...v, ruleId: 'syncopation', severity: 'error', params: { ...v.params, reason: 'resolution' } } : v;
      const loosened = loosen(exercise, active, other, judged);
      if (loosened) found.push(loosened);
    }
  }
  return found;
}

/** Rules about the chords at the semibreve that are about the active voice too (the ones about the other voices only are always kept). */
const CHORD_KEEP: readonly RuleId[] = ['multiOpening', 'multiClosing', 'multiCadence', 'chordDoubling', 'outerSpacing', 'upperSpacing', 'dissonance', 'crossedPerfects', 'chordSuccession'];

/** The chords at the semibreve judged by the first-species rules for more voices. */
function chordFindings(exercise: Exercise, shape: MultiSpeciesShape, kit: SpeciesKit): Violation[] {
  const { active } = shape;
  const reduced = chordExercise(exercise, active, kit.perBar, shape.species);
  if (!reduced) return [];
  const mapEvent = (voice: number, event: number) => (voice === active ? reduced.eventOf(event) : event);
  const all = tonalMultiRules(exercise.voices.length as 3 | 4).flatMap((rule) => rule(reduced.chords));
  const mapped = remap(all, exercise.voices.map((_v, index) => index), mapEvent);
  return mapped.filter((v) => !v.notes.some((n) => n.voiceIndex === active) || CHORD_KEEP.includes(v.ruleId));
}

/**
 * The same on the beginning of an exercise, for the generator: a first-species exercise made of the chords written so far (one note per
 * voice per bar, the active voice with its chord notes).
 */
export const tonalMultiSpeciesChordPrefix = (active: number): Rule => (chords) =>
  tonalMultiPrefix(chords.voices.length as 3 | 4)
    .flatMap((rule) => rule(chords))
    .filter((v) => !v.notes.some((n) => n.voiceIndex === active) || CHORD_KEEP.includes(v.ruleId));

/** The upper-voice tritone allowed by the diminished 6 chord: a downbeat dissonance of the active voice that the chord rules accept. */
function acceptedTritone(exercise: Exercise, active: number, v: Violation): boolean {
  if (v.ruleId !== 'dissonance' || v.notes.length < 2 || v.notes.some((n) => n.voiceIndex === bassOf(exercise))) return false;
  const own = v.notes.find((n) => n.voiceIndex === active);
  const other = v.notes.find((n) => n.voiceIndex !== active);
  if (!own || !other) return false;
  const a = pitchOf(exercise, own.voiceIndex, own.eventIndex);
  const b = pitchOf(exercise, other.voiceIndex, other.eventIndex);
  if (!a || !b || !isTritone(a, b)) return false;
  // the chord of the bar: the other voices are in semibreves, so their event number is the bar
  const chord = exercise.voices.flatMap((_voice, index) => {
    const pitch = index === active ? a : pitchOf(exercise, index, other.eventIndex);
    return pitch ? [pitch] : [];
  });
  return isDiminishedSix(chord);
}

// ---------------------------------------------------------------- the rule book

/** Rules on all the voices at once: the chords of a bar, where the species voice can change chord (crotchets and florid). */
const wholeFindings = (exercise: Exercise, shape: MultiSpeciesShape): Violation[] => (shape.species === 3 || shape.species === 5 ? chordsInBar(exercise) : []);

/** All the tonal rules for one voice in a species 2-5 and the others in semibreves, as one rule. */
export const tonalMultiSpeciesRules = (shape: MultiSpeciesShape): readonly Rule[] => {
  const kit = kitOf(shape);
  return [
    (exercise) => {
      const found = [...chordFindings(exercise, shape, kit), ...wholeFindings(exercise, shape), ...speciesStart(exercise), ...activeFindings(exercise, shape, kit.pair, kit.melody, kit.outerPair, true)];
      return unique(found.filter((v) => !acceptedTritone(exercise, shape.active, v)));
    },
  ];
};

/**
 * The part of the rules that can be judged on the beginning of an exercise (the active voice written so far, the other voices cut to the
 * same bars): pair and melody rules only. `ignoreLast` is the index of the last placed note of the active voice: a weak-beat finding on it is
 * not judged until the next note exists. Nor is a suspension on it, which has no resolution yet.
 */
export const tonalMultiSpeciesPrefix = (shape: MultiSpeciesShape, ignoreLast?: number): Rule => {
  const kit = kitOf(shape);
  const open = (v: Violation): boolean => {
    if (ignoreLast === undefined) return false;
    const active = v.notes.filter((n) => n.voiceIndex === shape.active);
    if (kit.weakIds.includes(v.ruleId) && active.some((n) => n.eventIndex >= ignoreLast)) return true;
    return v.ruleId === 'syncopation' && active.length > 0 && active.every((n) => n.eventIndex >= ignoreLast);
  };
  return (exercise) =>
    unique(
      [...wholeFindings(exercise, shape), ...speciesStart(exercise), ...activeFindings(exercise, shape, kit.prefixPair, kit.prefixMelody, [], true)].filter(
        (v) => !acceptedTritone(exercise, shape.active, v) && !open(v),
      ),
    );
};


// ---------------------------------------------------------------- mixed species

/** Two or more counterpoint voices in different species (species 1 is a voice in semibreves), over one cantus firmus. */
export interface MixedShape {
  readonly moving: readonly MultiSpeciesShape[];
}

/**
 * Three or four voices where at least two counterpoint voices move (species 2-5, in any combination, each with its own); undefined
 * for anything else (one moving voice is `tonalMultiSpeciesShape`, none is first species).
 */
export function tonalMixedShape(exercise: Exercise): MixedShape | undefined {
  if (exercise.voices.length < 3 || exercise.voices.length > 4) return undefined;
  const moving: MultiSpeciesShape[] = [];
  for (const [index, voice] of exercise.voices.entries()) {
    if (voice.role === 'counterpoint' && voice.species !== 1) {
      if (!KITS[voice.species]) return undefined;
      moving.push({ species: voice.species, active: index });
    }
  }
  return moving.length >= 2 ? { moving } : undefined;
}

/** Every moving voice has the rhythm of its species, every other voice is in semibreves. */
export const tonalMixedRhythm = (mixed: MixedShape): Rule => (exercise) => {
  const movingIndexes = new Set(mixed.moving.map((m) => m.active));
  const kept = exercise.voices.map((_v, index) => index).filter((index) => !movingIndexes.has(index));
  const base = remap(species1Rhythm(makeExercise({ tonality: exercise.tonality, voices: kept.map((index) => exercise.voices[index] as Voice), source: exercise.source, ...(exercise.sections ? { sections: exercise.sections } : {}) })), kept);
  const cantusIndex = exercise.voices.findIndex((voice) => voice.role === 'cantusFirmus');
  const own = mixed.moving.flatMap((m) => remap(kitOf(m).rhythm(pairExercise(exercise, m.active, cantusIndex)), sorted(m.active, cantusIndex)));
  return [...base, ...own];
};

/** The chords at the semibreve, every moving voice reduced to its chord note, judged by the first-species rules for more voices. */
function mixedChordFindings(exercise: Exercise, mixed: MixedShape): Violation[] {
  let chords = exercise;
  const eventOf = new Map<number, (bar: number) => number>();
  for (const m of mixed.moving) {
    const reduced = chordExercise(chords, m.active, kitOf(m).perBar, m.species);
    if (!reduced) return [];
    chords = reduced.chords;
    eventOf.set(m.active, reduced.eventOf);
  }
  const all = tonalMultiRules(exercise.voices.length as 3 | 4).flatMap((rule) => rule(chords));
  const mapped = remap(all, exercise.voices.map((_v, index) => index), (voice, event) => eventOf.get(voice)?.(event) ?? event);
  return mapped.filter((v) => !v.notes.some((n) => eventOf.has(n.voiceIndex)) || CHORD_KEEP.includes(v.ruleId));
}

/** An upper-voice tritone of a downbeat dissonance that all the voices make into the diminished 6 chord, found by time (the voices move at different speeds). */
function acceptedMixedTritone(exercise: Exercise, v: Violation): boolean {
  if (v.ruleId !== 'dissonance' || v.notes.length < 2 || v.notes.some((n) => n.voiceIndex === bassOf(exercise))) return false;
  const pitches = v.notes.map((n) => pitchOf(exercise, n.voiceIndex, n.eventIndex));
  const [a, b] = pitches;
  if (!a || !b || !isTritone(a, b)) return false;
  const time = Math.max(...v.notes.map((n) => startOf(exercise.voices[n.voiceIndex] as Voice, n.eventIndex)));
  const chord = exercise.voices.flatMap((voice) => {
    const pitch = soundingAt(voice, time);
    return pitch ? [pitch] : [];
  });
  return chord.length === exercise.voices.length && isDiminishedSix(chord);
}

/**
 * All the tonal rules for several voices moving in their own species over the cantus firmus (Dubois' mixtures of species; decided by
 * Claude, to be reviewed). Each moving voice has the rules of its species against every voice that is NOT moving (the cantus firmus and
 * the semibreve voices) and its own line; two moving voices are judged by the rules for any two florid lines (a dissonance struck by
 * both is an error, one on the downbeat is a suspension, elsewhere a passing or neighbour note); the chords at the semibreve are judged
 * as in the other exercises with more voices.
 */
export const tonalMixedRules = (mixed: MixedShape): readonly Rule[] => [
  (exercise) => {
    const movingIndexes = new Set(mixed.moving.map((m) => m.active));
    const found: Violation[] = [...mixedChordFindings(exercise, mixed)];
    if (mixed.moving.some((m) => m.species === 3 || m.species === 5)) found.push(...chordsInBar(exercise));
    for (const m of mixed.moving) {
      const kit = kitOf(m);
      found.push(...speciesStartOf(exercise, m), ...activeFindings(exercise, m, kit.pair, kit.melody, kit.outerPair, true, movingIndexes));
    }
    for (const [i, a] of mixed.moving.entries()) for (const b of mixed.moving.slice(i + 1)) found.push(...pairFindings(exercise, a.active, b.active));
    // a dotted minim is good against a voice that moves (rule-check.md, S5-2)
    return unique(found.filter((v) => !acceptedMixedTritone(exercise, v) && v.ruleId !== 'dottedMinim'));
  },
];

/**
 * The chords written so far (one note per voice per bar) for the generator of mixed species: the first-species rules for more voices,
 * without what concerns only a moving voice's own line (its chord note is judged there only by the rules in `CHORD_KEEP`).
 */
export const tonalMixedChordPrefix = (moving: readonly number[]): Rule => (chords) =>
  tonalMultiPrefix(chords.voices.length as 3 | 4)
    .flatMap((rule) => rule(chords))
    .filter((v) => !v.notes.some((n) => moving.includes(n.voiceIndex)) || CHORD_KEEP.includes(v.ruleId));

/**
 * The part of the mixed rules that can be judged on the beginning of an exercise, for the generator: the species rules of each moving voice
 * against the voices that do not move, and the rules for two florid lines between the moving voices. `lastPlaced` maps a moving voice to
 * the event index of its last note: a weak-beat finding on it (or a suspension with no resolution yet) is not judged until the next one exists.
 */
export const tonalMixedPrefix = (mixed: MixedShape, lastPlaced: ReadonlyMap<number, number>): Rule => {
  const kits = new Map(mixed.moving.map((m) => [m.active, kitOf(m)] as const));
  const open = (v: Violation): boolean =>
    [...lastPlaced].some(([voice, last]) => {
      const mine = v.notes.filter((n) => n.voiceIndex === voice);
      if (mine.length === 0 || !mine.some((n) => n.eventIndex >= last)) return false;
      const kit = kits.get(voice);
      return (kit?.weakIds.includes(v.ruleId) ?? false) || (v.ruleId === 'syncopation' && mine.every((n) => n.eventIndex >= last));
    });
  return (exercise) => {
    const movingIndexes = new Set(mixed.moving.map((m) => m.active));
    const found: Violation[] = [];
    if (mixed.moving.some((m) => m.species === 3 || m.species === 5)) found.push(...chordsInBar(exercise));
    for (const m of mixed.moving) {
      const kit = kitOf(m);
      found.push(...speciesStartOf(exercise, m), ...activeFindings(exercise, m, kit.prefixPair, kit.prefixMelody, [], true, movingIndexes));
    }
    for (const [i, a] of mixed.moving.entries()) for (const b of mixed.moving.slice(i + 1)) found.push(...pairFindings(exercise, a.active, b.active));
    return unique(found.filter((v) => !acceptedMixedTritone(exercise, v) && !open(v)));
  };
};
