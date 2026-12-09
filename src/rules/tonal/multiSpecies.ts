/**
 * Species 2-5 in three and four voices, tonal setting (Salzer & Schachter, three parts, with the four-voice relaxations decided by
 * the owner: docs/tonal-species-rules-sheet.md sections M and O). As in the modal setting ONE voice, the active voice, moves in the
 * species and every other voice (the cantus firmus included) is in semibreves. Only the species-specific parts live in a `SpeciesKit`;
 * the rest is common to every species:
 * - the chords the voices make at the semibreve (the active voice's chord note: its downbeat, in the penultimate bar the cadence
 *   note, in the first bar the first sounding note) are judged by the tonal first-species rules for more voices
 *   (`tonalMultiRules`); what those say about the active voice's melody is left out (the real line is judged below);
 * - the active voice against each other voice gets the two-voice tonal rules of the species (every pair, dissonance right against
 *   both other voices, parallels, the weak beat), the melody of the active voice is judged once;
 * - the loosenings of more voices: a hidden fifth or octave with an inner voice, an accented perfect interval of the active voice
 *   in the middle and (with four voices) a unison in the middle are lighter than in two voices;
 * - a species line that opens with a rest: the sonority of the other voices must be stable (`restOpening`).
 * Species 2-5 each have a `SpeciesKit` in `KITS`; nothing else needs to change here.
 */
import { directionBetween, exercise as makeExercise, intervalBetween, simpleNumber, type Exercise, type Pitch, type Voice } from '../../core';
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
import { repeatedNote, species1Rhythm } from '../species1';
import { downbeatDissonance, isDownbeat, species2Rhythm } from '../species2';
import { species3Rhythm } from '../species3';
import type { Rule, RuleId, Violation } from '../types';
import { isDiminishedSix, tonalMultiRules } from './multivoice';
import {
  antiparallelPerfects,
  crossRelation,
  perfectInMiddleOn,
  sixthLeaps,
  simultaneousLeaps,
  tendencyToneLeap,
  tonalConsecutiveLeaps,
  tonalForbiddenLeap,
  tonalLeapNotRecovered,
  tonalLeapsInRow,
  tonalMultipleClimax,
  tonalNonDiatonicLine,
  tonalPerfectMotion,
  tonalVoiceCrossing,
  unisonOctaveExchange,
  voiceOverlap,
} from './species1';
import {
  downbeatPerfects,
  noSubsidiaryClimax,
  ottavaBattuta,
  quintaBattuta,
  sameDownbeatInterval,
  thirdLeapAcrossBar,
  tonalUnisonInMiddle,
  tonalWeakBeatDissonance,
} from './species2';
import {
  consonantSyncopations,
  interruptedSyncopation,
  perfectsAcrossSuspension,
  perfectsByLeap,
  suspensionRun,
  tonalSpecies4Rhythm,
  tonalSyncopation,
  tonalUnisonInMiddle4,
  tonalWeakHalfDissonance,
} from './species4';
import { eighthMotion, perfectsAcrossSuspension5, tonalSpecies5Perfects, tonalSuspension5, tonalUnisonInMiddle5, tonalWeakDissonance5, valueRun } from './species5';
import { monotonousRhythm, tonalSpecies5Rhythm } from '../species5';
import {
  climaxBeat,
  fifthLeaps,
  perfectDownbeatRun,
  tonalMultipleClimax3,
  tonalSpecies3Perfects,
  tonalUnisonInMiddle3,
  tonalWeakBeatDissonance3,
  unbalancedLeap,
} from './species3';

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

const SPECIES2_KIT: SpeciesKit = {
  rhythm: species2Rhythm,
  pair: [
    downbeatDissonance,
    tonalWeakBeatDissonance,
    tonalPerfectMotion,
    antiparallelPerfects,
    unisonOctaveExchange,
    tonalUnisonInMiddle,
    sameDownbeatInterval,
    downbeatPerfects,
    ottavaBattuta,
    quintaBattuta,
    simultaneousLeaps,
    crossRelation,
    thirdLeapAcrossBar,
  ],
  outerPair: [perfectInMiddleOn(isDownbeat)],
  melody: [
    tonalMultipleClimax,
    tonalNonDiatonicLine,
    repeatedNote,
    tonalForbiddenLeap,
    tonalLeapNotRecovered,
    tonalConsecutiveLeaps,
    tonalLeapsInRow,
    sixthLeaps,
    tendencyToneLeap,
    noSubsidiaryClimax,
  ],
  weakIds: ['weakBeatDissonance', 'unisonInMiddle'],
  prefixPair: [
    downbeatDissonance,
    tonalWeakBeatDissonance,
    tonalPerfectMotion,
    antiparallelPerfects,
    unisonOctaveExchange,
    tonalUnisonInMiddle,
    sameDownbeatInterval,
    downbeatPerfects,
    ottavaBattuta,
    simultaneousLeaps,
    crossRelation,
    thirdLeapAcrossBar,
  ],
  prefixMelody: [tonalNonDiatonicLine, repeatedNote, tonalForbiddenLeap, tonalLeapNotRecovered, tonalConsecutiveLeaps, tonalLeapsInRow, sixthLeaps, tendencyToneLeap],
  perBar: 2,
};

const SPECIES3_PAIR: readonly Rule[] = [
  downbeatDissonance,
  tonalWeakBeatDissonance3,
  tonalSpecies3Perfects,
  antiparallelPerfects,
  unisonOctaveExchange,
  tonalUnisonInMiddle3,
  sameDownbeatInterval,
  perfectDownbeatRun,
  ottavaBattuta,
  quintaBattuta,
  simultaneousLeaps,
  crossRelation,
];

/** Species 3: four crotchets in a bar (a crotchet rest may open the voice); the pair and melody rules are those of the two-voice tonal species 3. */
const SPECIES3_KIT: SpeciesKit = {
  rhythm: species3Rhythm,
  pair: SPECIES3_PAIR,
  outerPair: [perfectInMiddleOn(isDownbeat)],
  melody: [
    tonalMultipleClimax3,
    tonalNonDiatonicLine,
    repeatedNote,
    tonalForbiddenLeap,
    tonalLeapNotRecovered,
    tonalConsecutiveLeaps,
    tonalLeapsInRow,
    fifthLeaps,
    unbalancedLeap,
    tendencyToneLeap,
    noSubsidiaryClimax,
    climaxBeat,
  ],
  weakIds: ['weakBeatDissonance', 'unisonInMiddle'],
  prefixPair: SPECIES3_PAIR.filter((rule) => rule !== quintaBattuta),
  prefixMelody: [tonalNonDiatonicLine, repeatedNote, tonalForbiddenLeap, tonalLeapNotRecovered, tonalConsecutiveLeaps, tonalLeapsInRow, fifthLeaps, unbalancedLeap, tendencyToneLeap],
  perBar: 4,
};

const SPECIES4_PAIR: readonly Rule[] = [
  tonalSyncopation,
  tonalWeakHalfDissonance,
  tonalPerfectMotion,
  antiparallelPerfects,
  unisonOctaveExchange,
  perfectsAcrossSuspension,
  tonalUnisonInMiddle4,
  suspensionRun,
  consonantSyncopations,
  interruptedSyncopation,
  perfectsByLeap,
  simultaneousLeaps,
  crossRelation,
];

/**
 * Species 4: the active voice syncopates (a minim rest may open it, the weak half is tied over the barline, never into the last bar); its
 * chord of a bar is the note struck on the weak half ("retardatione sublata", see `chordEvent`). The two-voice tonal rules of the species
 * hold against every other voice, so a suspension is right against both and the weak half is consonant with both.
 */
const SPECIES4_KIT: SpeciesKit = {
  rhythm: tonalSpecies4Rhythm,
  pair: SPECIES4_PAIR,
  outerPair: [perfectInMiddleOn((exercise, point) => !isDownbeat(exercise, point))],
  melody: [
    tonalMultipleClimax,
    tonalNonDiatonicLine,
    repeatedNote,
    tonalForbiddenLeap,
    tonalLeapNotRecovered,
    tonalConsecutiveLeaps,
    tonalLeapsInRow,
    sixthLeaps,
    tendencyToneLeap,
    noSubsidiaryClimax,
  ],
  weakIds: ['weakBeatDissonance', 'unisonInMiddle'],
  prefixPair: SPECIES4_PAIR.filter((rule) => ![consonantSyncopations, interruptedSyncopation, perfectsByLeap].includes(rule)),
  prefixMelody: [tonalNonDiatonicLine, repeatedNote, tonalForbiddenLeap, tonalLeapNotRecovered, tonalConsecutiveLeaps, tonalLeapsInRow, sixthLeaps, tendencyToneLeap],
  perBar: 2,
};

const SPECIES5_PAIR: readonly Rule[] = [
  tonalSuspension5,
  tonalWeakDissonance5,
  eighthMotion,
  tonalSpecies5Perfects,
  perfectsAcrossSuspension5,
  antiparallelPerfects,
  unisonOctaveExchange,
  tonalUnisonInMiddle5,
  sameDownbeatInterval,
  perfectDownbeatRun,
  ottavaBattuta,
  quintaBattuta,
  suspensionRun,
  simultaneousLeaps,
  crossRelation,
];

/**
 * Species 5 (florid): the active voice is written with the note values of the tonal two-voice species 5; its chord of a bar is the first
 * note struck in it (in the penultimate bar the last note, the cadence, see `chordEvent`). Every dissonance must be right against EVERY
 * other voice (a suspension is a suspension against both, a passing note passes in both), which is what applying the two-voice rules to each
 * pair gives. The share of parallel thirds and tenths with the whole-note voices is not judged.
 */
const SPECIES5_KIT: SpeciesKit = {
  rhythm: tonalSpecies5Rhythm,
  pair: SPECIES5_PAIR,
  outerPair: [perfectInMiddleOn(isDownbeat)],
  melody: [
    tonalMultipleClimax3,
    tonalNonDiatonicLine,
    repeatedNote,
    tonalForbiddenLeap,
    tonalLeapNotRecovered,
    tonalConsecutiveLeaps,
    tonalLeapsInRow,
    fifthLeaps,
    unbalancedLeap,
    tendencyToneLeap,
    noSubsidiaryClimax,
    valueRun,
    monotonousRhythm,
  ],
  weakIds: ['weakBeatDissonance', 'unisonInMiddle', 'syncopation'],
  prefixPair: SPECIES5_PAIR.filter((rule) => rule !== quintaBattuta),
  prefixMelody: [tonalNonDiatonicLine, repeatedNote, tonalForbiddenLeap, tonalLeapNotRecovered, tonalConsecutiveLeaps, tonalLeapsInRow, fifthLeaps, unbalancedLeap, tendencyToneLeap],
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
  const base = remap(species1Rhythm(makeExercise({ tonality: exercise.tonality, voices: written, source: exercise.source })), others);
  const cantusIndex = exercise.voices.findIndex((voice) => voice.role === 'cantusFirmus');
  const own = kit.rhythm(pairExercise(exercise, shape.active, cantusIndex));
  return [...base, ...remap(own, sorted(shape.active, cantusIndex))];
};

// ---------------------------------------------------------------- the opening with a rest

/**
 * The active voice opens with a rest, so the first sonority has only the other voices (S&S, second species, three parts): it
 * must be stable. Every sounding voice against the lowest sounding one is a unison or octave, a fifth or a third/tenth; a sixth or
 * a fourth over the lowest sounding voice (a "lower" sixth or fourth) is not stable enough, an error.
 */
export const restOpening: Rule = (exercise) => {
  const shape = multiSpeciesShape(exercise);
  if (!shape || exercise.voices[shape.active]?.events[0]?.kind !== 'rest') return [];
  const sounding = exercise.voices.flatMap((_voice, voice) => {
    const pitch = voice === shape.active ? undefined : pitchOf(exercise, voice, 0);
    return pitch ? [{ voice, pitch }] : [];
  });
  const lowest = sounding.at(-1);
  if (!lowest) return [];
  return sounding.slice(0, -1).flatMap((entry) => {
    const interval = intervalBetween(entry.pitch, lowest.pitch);
    const simple = simpleNumber(interval);
    const stable = (simple === 8 || simple === 1 || simple === 3) && interval.quality !== 'diminished' && interval.quality !== 'augmented';
    const fifth = simple === 5 && interval.quality === 'perfect';
    return stable || fifth
      ? []
      : [violation('restOpening', 'error', [{ voiceIndex: entry.voice, eventIndex: 0 }, { voiceIndex: lowest.voice, eventIndex: 0 }], { number: interval.number, quality: interval.quality })];
  });
};

// ---------------------------------------------------------------- the pair rules, loosened for more voices

const HIDDEN: readonly RuleId[] = ['hiddenFifths', 'hiddenOctaves'];

/**
 * What changes when the voices are three or four: a hidden fifth or octave that involves an inner voice is a suggestion (the three-part
 * exception of S&S, simplified); an accented fifth or octave on consecutive downbeats is only a remark when the active voice is an inner
 * one ("more tolerable"); a unison in the middle is a suggestion with four voices; a repeated high point of the active voice is an error in the top voice and only a remark in an inner voice or the bass.
 */
function loosen(exercise: Exercise, active: number, other: number, v: Violation): Violation | undefined {
  const bass = bassOf(exercise);
  const outerPair = (active === 0 && other === bass) || (active === bass && other === 0);
  const activeInner = active !== 0 && active !== bass;
  if (HIDDEN.includes(v.ruleId) && v.severity === 'error' && !outerPair) return hiddenException(exercise, active, other, v) ? undefined : { ...v, severity: 'suggestion', params: { ...v.params, inner: 1 } };
  if (v.ruleId === 'downbeatPerfects' && activeInner) return { ...v, severity: 'remark', params: { ...v.params, inner: 1 } };
  if (v.ruleId === 'unisonInMiddle' && v.severity === 'error' && exercise.voices.length === 4) return { ...v, severity: 'suggestion' };
  if (v.ruleId === 'multipleClimax' && v.severity === 'error' && active !== 0) return { ...v, severity: 'remark' };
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

/**
 * The three-part exception of S&S, as in first species (`hiddenAccepted` in `multivoice.ts`): a hidden fifth or octave between an inner voice and an
 * outer voice is accepted when the other outer voice moves in contrary motion and, if the top voice is one of the two, it moves by step.
 * The moves are taken at the two moments the pair sounds together, whatever the rhythm of the voices.
 */
function hiddenException(exercise: Exercise, active: number, other: number, v: Violation): boolean {
  const bass = bassOf(exercise);
  const outer = active === 0 || active === bass ? active : other;
  const thirdOuter = outer === 0 ? bass : 0;
  const times = [0, 1].map((k) => {
    const starts = [active, other].map((voice) => {
      const events = v.notes.filter((n) => n.voiceIndex === voice).map((n) => n.eventIndex).sort((a, b) => a - b);
      return events[k] === undefined ? undefined : startOf(exercise.voices[voice] as Voice, events[k] as number);
    });
    return starts.every((t) => t !== undefined) ? Math.max(...(starts as number[])) : undefined;
  });
  const [t0, t1] = times;
  if (t0 === undefined || t1 === undefined) return false;
  const move = (voice: number) => {
    const line = exercise.voices[voice] as Voice;
    const from = soundingAt(line, t0);
    const to = soundingAt(line, t1);
    return from && to ? { from, to } : undefined;
  };
  const mover = move(outer);
  const against = move(thirdOuter);
  if (!mover || !against) return false;
  const direction = directionBetween(mover.from, mover.to);
  const otherDirection = directionBetween(against.from, against.to);
  const contrary = direction !== 'unison' && otherDirection !== 'unison' && direction !== otherDirection;
  const top = move(0);
  const topInPair = active === 0 || other === 0;
  return contrary && (!topInPair || (top !== undefined && isStep(intervalBetween(top.from, top.to))));
}

/** The pair and melody rules of the active voice; `pair` and `melody` choose the full lists or the ones for a beginning. */
function activeFindings(exercise: Exercise, shape: MultiSpeciesShape, pair: readonly Rule[], melody: readonly Rule[], outerPair: readonly Rule[], crossing: boolean): Violation[] {
  const { active } = shape;
  const bass = bassOf(exercise);
  const others = exercise.voices.map((_v, index) => index).filter((index) => index !== active);
  const found: Violation[] = [];
  // the line of the active voice: judged once, as the lower voice of the pair if it is the bass or an inner one (valleys count as climaxes there)
  const partner = (active === bass ? others[0] : others.find((index) => index > active)) as number;
  const own = pairExercise(exercise, active, partner);
  found.push(...remap(melody.flatMap((rule) => rule(own)), sorted(active, partner)).flatMap((v) => loosen(exercise, active, partner, v) ?? []));
  for (const other of others) {
    const two = pairExercise(exercise, active, other);
    const indexes = sorted(active, other);
    const outer = (active === 0 && other === bass) || (active === bass && other === 0);
    const touchesBass = active === bass || other === bass;
    const rules = [...pair, ...(outer ? outerPair : []), ...(crossing && Math.abs(active - other) === 1 ? [tonalVoiceCrossing, voiceOverlap] : [])];
    for (const v of remap(rules.flatMap((rule) => rule(two)), indexes)) {
      // two upper voices: a perfect fourth is a consonance, a tritone only in the diminished 6 chord
      if (!touchesBass && (v.ruleId === 'dissonance' || v.ruleId === 'weakBeatDissonance' || v.ruleId === 'syncopation') && isPerfectFourth(v)) continue;
      const crossed = v.ruleId === 'voiceCrossing' || v.ruleId === 'voiceOverlap';
      const activeInner = active !== 0 && active !== bass;
      const loosened = crossed && activeInner && v.severity === 'error' ? { ...v, severity: 'suggestion' as const } : loosen(exercise, active, other, v);
      if (loosened) found.push(loosened);
    }
  }
  return found;
}

/** Rules about the chords at the semibreve that are about the active voice too (the ones about the other voices only are always kept). */
const CHORD_KEEP: readonly RuleId[] = ['multiOpening', 'multiClosing', 'multiCadence', 'chordDoubling', 'outerSpacing', 'upperSpacing', 'incompleteChords', 'middleVoiceLow', 'dissonance'];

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

/** All the tonal rules for one voice in a species 2-5 and the others in semibreves, as one rule. */
export const tonalMultiSpeciesRules = (shape: MultiSpeciesShape): readonly Rule[] => {
  const kit = kitOf(shape);
  return [
    (exercise) => {
      const found = [...chordFindings(exercise, shape, kit), ...restOpening(exercise), ...activeFindings(exercise, shape, kit.pair, kit.melody, kit.outerPair, true)];
      return unique(found.filter((v) => !acceptedTritone(exercise, shape.active, v)));
    },
  ];
};

/**
 * The part of the rules that can be judged on the beginning of an exercise (the active voice written so far, the other voices cut to the
 * same bars): pair and melody rules only. `ignoreLast` is the index of the last placed note of the active voice: a weak-beat finding on it is
 * not judged until the next note exists.
 */
export const tonalMultiSpeciesPrefix = (shape: MultiSpeciesShape, ignoreLast?: number): Rule => {
  const kit = kitOf(shape);
  return (exercise) =>
    unique(
      [...restOpening(exercise), ...activeFindings(exercise, shape, kit.prefixPair, kit.prefixMelody, [], true)].filter(
        (v) => !acceptedTritone(exercise, shape.active, v) && !(ignoreLast !== undefined && kit.weakIds.includes(v.ruleId) && v.notes.some((n) => n.voiceIndex === shape.active && n.eventIndex >= ignoreLast)),
      ),
    );
};

