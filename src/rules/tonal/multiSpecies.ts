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
import { asKey, comparePitch, directionBetween, exercise as makeExercise, intervalBetween, midi, simpleNumber, tonicOf, type Exercise, type Pitch, type Voice } from '../../core';
import { isConsonance, isStep } from '../analysis';
import { violation } from '../helpers';
import {
  chordExercise,
  multiSpeciesShape,
  penultimateNotes,
  pairExercise,
  remap,
  unique,
  type HeldPick,
  type MultiSpeciesShape,
} from '../multiSpecies';
import { species1Rhythm } from '../species1';
import { downbeatDissonance, isDownbeat, species2Rhythm, subdividedRhythm } from '../species2';
import { species3Rhythm } from '../species3';
import { tonalMultiSpecies5Rhythm } from '../species5';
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
  secondDegreeWith,
  separatedPerfects,
  thirdAcrossBar,
  tritoneRelation,
  unisonByClash,
  unisonNeighbour,
  octaveLeap,
} from './dubois';
import { pairFindings } from '../canon/pairs';
import { augmentedMediantClash, cadenceDegreesComplete, degreeAboveTonic, isDiminishedSix, MULTI_MIDDLE_PERFECT_SHARE, steppedAround, tonalMultiPrefix, tonalMultiRules } from './multivoice';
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
import { penultimateTie, tonalDownbeat2, tonalUnisonInMiddle, tonalWeakBeatDissonance } from './species2';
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
  tonalDownbeat2,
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

/**
 * Minims in three or four voices: the weak half of the third-last bar may be tied into the penultimate bar, in any voice (Dubois' mixture of
 * minims and crotchets, PDF 36, ties the minim bass there under the cantus firmus; rule-check.md, S2-5); the tied note is judged as a
 * suspension and the tie is a remark.
 */
const species2MultiRhythm: Rule = subdividedRhythm('species2Rhythm', 2, (index, bars) => index === (bars - 3) * 2 + 1);

const SPECIES2_KIT: SpeciesKit = {
  rhythm: species2MultiRhythm,
  pair: SPECIES2_PAIR,
  outerPair: [perfectInMiddleOn(isDownbeat, MULTI_MIDDLE_PERFECT_SHARE), tritoneRelation],
  melody: [openingRest, tonalMultipleClimax, repeatedNoteButLast, penultimateTie, ...LINE_PREFIX, ...duboisLineRules],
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
  outerPair: [perfectInMiddleOn(isDownbeat, MULTI_MIDDLE_PERFECT_SHARE), tritoneRelation],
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
  outerPair: [perfectInMiddleOn((exercise, point) => !isDownbeat(exercise, point), MULTI_MIDDLE_PERFECT_SHARE)],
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
  rhythm: tonalMultiSpecies5Rhythm,
  pair: SPECIES5_PAIR,
  outerPair: [perfectInMiddleOn(isDownbeat, MULTI_MIDDLE_PERFECT_SHARE), tritoneRelation],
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

/** The first notes of the two voices of a finding make a perfect fourth (for findings that carry no interval). */
function notesMakeFourth(exercise: Exercise, v: Violation): boolean {
  const voices = [...new Set(v.notes.map((n) => n.voiceIndex))];
  if (voices.length !== 2) return false;
  const [a, b] = voices.map((voice) => {
    const n = v.notes.find((x) => x.voiceIndex === voice)!;
    return pitchOf(exercise, n.voiceIndex, n.eventIndex);
  });
  if (!a || !b) return false;
  const [low, high] = comparePitch(a, b) <= 0 ? [a, b] : [b, a];
  const interval = intervalBetween(low, high);
  return interval.quality === 'perfect' && ((interval.number - 1) % 7) + 1 === 4;
}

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
 * The species voice in more voices (Dubois, three voices, second species, rules 5 and 6, PDF 29: "the part that characterises the species,
 * or in this case the part in minims"; so the third and fifth species too, as all his examples show; the syncopes are free, PDF 38, rule
 * 9): when the active voice is not the bass, its first note
 * is a unison, fifth or octave with the note of the bass; when it is the bass (it opens with a rest), the voice just above it starts
 * on the tonic.
 */
export const speciesStart: Rule = (exercise) => {
  const shape = multiSpeciesShape(exercise);
  return shape ? speciesStartOf(exercise, shape) : [];
};

function speciesStartOf(exercise: Exercise, shape: MultiSpeciesShape): Violation[] {
  const bass = bassOf(exercise);
  if (shape.species === 4) return [];
  if (shape.active === bass) {
    const above = exercise.voices[bass - 1]?.events[0];
    const tonic = tonicOf(exercise.tonality);
    if (above?.kind !== 'note' || (above.pitch.step === tonic.step && above.pitch.alter === tonic.alter)) return [];
    // with four voices the third is tolerated "because of the difficulty of doing otherwise" (Dubois, four voices, second species,
    // PDF 51, note 1, the A minor example with the minims in the bass: the tenor starts on C)
    const degree = degreeAboveTonic(exercise, above.pitch);
    const third = exercise.voices.length >= 4 && (degree === 3 || degree === 4);
    if (third) return [violation('speciesStart', 'remark', [{ voiceIndex: bass - 1, eventIndex: 0 }], { reason: 'third' })];
    return [violation('speciesStart', 'error', [{ voiceIndex: bass - 1, eventIndex: 0 }], { reason: 'tonic' })];
  }
  const events = exercise.voices[shape.active]?.events ?? [];
  const index = events.findIndex((event) => event.kind === 'note');
  const own = pitchOf(exercise, shape.active, index);
  const low = pitchOf(exercise, bass, 0);
  if (!own || !low) return [];
  const interval = intervalBetween(own, low);
  const simple = simpleNumber(interval);
  // with four voices the other three already make the chord and the minims may enter on its third (Dubois, four voices, second species,
  // PDF 49, first example: C5 over A2)
  const third = exercise.voices.length >= 4 && simple === 3;
  const stable = ((simple === 1 || simple === 8 || simple === 5) && interval.quality === 'perfect') || third;
  return stable
    ? []
    : [violation('speciesStart', 'error', [{ voiceIndex: shape.active, eventIndex: index }, { voiceIndex: bass, eventIndex: 0 }], { number: interval.number, quality: interval.quality })];
};

// ---------------------------------------------------------------- the pair rules, loosened for more voices

const HIDDEN: readonly RuleId[] = ['hiddenFifths', 'hiddenOctaves'];

/** With four voices only the soprano keeps these suggestions (see `bassLeapsLoosened` in `multivoice.ts`); elsewhere they are remarks. */
const LEAP_PATTERNS: readonly RuleId[] = ['leapNotRecovered', 'consecutiveLeaps', 'leapsInRow'];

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
  // V to ii 6 is no V-IV: the pair rule cannot see the voice with the second degree
  if (v.ruleId === 'tritoneRelation' && v.params.reason === 'fifthToFourth' && v.notes.length === 4 && secondDegreeWith(exercise, v.notes[2]!, v.notes[3]!)) return undefined;
  if (v.ruleId === 'unisonInMiddle' && v.severity === 'error' && exercise.voices.length === 4 && Math.min(active, other) === 2) return { ...v, severity: 'suggestion' };
  // the two inner voices of four may stay crossed longer (`tonalMultiCrossing`)
  if (v.ruleId === 'voiceCrossing' && v.severity === 'suggestion' && exercise.voices.length >= 4 && Math.min(active, other) === 1 && Math.max(active, other) === 2) return { ...v, severity: 'remark' };
  if (v.ruleId === 'separatedFifths' && v.severity === 'error' && !v.params.diminished && foreignThenOffBeat(exercise, active, v)) return undefined;
  if (v.ruleId === 'separatedFifths' && v.severity === 'error' && !v.params.diminished && !outerPair && contraryCrotchets(exercise, active, v)) return undefined;
  if ((v.ruleId === 'separatedFifths' || v.ruleId === 'separatedOctaves') && v.severity === 'error' && other !== bass && suspendedLast(exercise, active, v)) return undefined;
  if (isFlorid(exercise, active) && (crotchetsApart(exercise, v) || (!outerPair && heldIntoPerfect(exercise, active, other, v)))) return undefined;
  return v;
}

function isFlorid(exercise: Exercise, index: number): boolean {
  const voice = exercise.voices[index];
  return voice?.role === 'counterpoint' && voice.species === 5;
}

/**
 * Dubois' mixtures in four voices, rule 3 (PDF 57): "two or three crotchets are enough to save the fifths and octaves, provided that the
 * second never comes on the first crotchet of the bar". The fifth species keeps it (PDF 59, rule 1; PDF 59, the example in A major, bars
 * 3-4, and the one in F major, bars 7-8; PDF 61, the one in C major, bar 6). Read as: at least two crotchets lie between the two.
 */
function crotchetsApart(exercise: Exercise, v: Violation): boolean {
  if (exercise.voices.length < 4 || v.notes.length < 4) return false;
  const separated = v.ruleId === 'separatedFifths' || v.ruleId === 'separatedOctaves';
  const parallel = (v.ruleId === 'parallelFifths' || v.ruleId === 'parallelOctaves') && Number(v.params.distance ?? 0) >= 1;
  if (!separated && !parallel) return false;
  const start = (n: { voiceIndex: number; eventIndex: number }) => startOf(exercise.voices[n.voiceIndex] as Voice, n.eventIndex);
  const unit = cantusUnit(exercise);
  const t1 = Math.max(start(v.notes[0]!), start(v.notes[1]!));
  const t2 = Math.max(start(v.notes[2]!), start(v.notes[3]!));
  const downbeat = Math.abs(t2 / unit - Math.round(t2 / unit)) < 1e-9;
  return !downbeat && t2 - t1 >= (3 * unit) / 4 - 1e-9;
}

/**
 * Fifths or octaves whose second one is made on a first beat by a tied note of the florid part, struck before against another interval:
 * the struck notes count, as in the syncopes (fourth species, rule 10). Four voices, not between the outer voices (PDF 60, the example in
 * E flat major, bars 7-8: G over C, F struck over C and held over B flat; PDF 61, the one in G major, bars 13-14).
 */
function heldIntoPerfect(exercise: Exercise, active: number, other: number, v: Violation): boolean {
  if (exercise.voices.length < 4 || (v.ruleId !== 'separatedFifths' && v.ruleId !== 'separatedOctaves')) return false;
  const last = v.notes.filter((n) => n.voiceIndex === active).map((n) => n.eventIndex).sort((a, b) => a - b).at(-1);
  if (last === undefined) return false;
  const line = exercise.voices[active] as Voice;
  const before = line.events[last - 1];
  if (before?.kind !== 'note' || !before.tiedToNext) return false;
  const against = soundingAt(exercise.voices[other] as Voice, startOf(line, last - 1));
  return against !== undefined && ![1, 5].includes(((simpleNumber(intervalBetween(before.pitch, against)) - 1) % 7) + 1);
}

/**
 * The bass touching the fifth of the chord on an off-beat crotchet and coming back to the root (F C F under A, C, F: PDF 59, the example in
 * F major, bar 8): no 6/4 chord, the harmony stays on the root. Four voices, where the chord is complete in the other parts.
 */
function bassTouchesFifth(exercise: Exercise, active: number, v: Violation): boolean {
  const own = v.notes.find((n) => n.voiceIndex === active);
  if (!own || exercise.voices.length < 4 || active !== bassOf(exercise)) return false;
  const [before, at, after] = [-1, 0, 1].map((k) => noteAt(exercise, active, own.eventIndex + k));
  if (!before || !at || !after || comparePitch(before, after) !== 0) return false;
  const line = exercise.voices[active] as Voice;
  const event = line.events[own.eventIndex];
  if (!event || event.duration.numerator / event.duration.denominator > cantusUnit(exercise) / 4 + 1e-9) return false;
  const over = (pitch: Pitch) => (((midi(pitch) - midi(before)) % 12) + 12) % 12;
  if (over(at) !== 7) return false;
  const others = exercise.voices.flatMap((voice, index) => {
    const pitch = index === active ? undefined : soundingAt(voice, startOf(line, own.eventIndex));
    return pitch ? [over(pitch)] : [];
  });
  return others.every((step) => [0, 3, 4, 7].includes(step)) && others.some((step) => step === 3 || step === 4);
}

/**
 * The florid part's cadence over the dominant in the bass, in four voices (PDF 60, the example in E flat major, bars 8-9: F held under G
 * over B flat, G, E flat tied, then D): the tied note of the last bar but two falls a step to the note on the third beat, a note of the
 * harmony between them (a decorated resolution), and that note is the fourth of the cadential 6/4 (`cadentialSixFour`).
 */
function floridSixFour(exercise: Exercise, active: number, v: Violation): boolean {
  if (exercise.voices.length < 4 || !isFlorid(exercise, active)) return false;
  const own = v.notes.find((n) => n.voiceIndex === active)?.eventIndex;
  if (own === undefined) return false;
  if (v.ruleId === 'weakBeatDissonance') return cadentialSixFour(exercise, active, own);
  if (v.ruleId !== 'dissonance' || v.params.reason !== 'upper') return false;
  const before = (exercise.voices[active] as Voice).events[own - 1];
  const held = noteAt(exercise, active, own);
  const resolved = noteAt(exercise, active, own + 2);
  if (before?.kind !== 'note' || !before.tiedToNext || !held || !resolved) return false;
  return isStep(intervalBetween(held, resolved)) && directionBetween(held, resolved) === 'descending' && cadentialSixFour(exercise, active, own + 2);
}

/**
 * Fifths or octaves between two upper voices whose second one is made by a suspension of the active voice, dissonant against the bass:
 * Dubois' test is to take the syncope away (fourth species, rule 10, PDF 21), and then the second interval is not perfect. His fifth species
 * in three voices, first manner, complete example in E flat (PDF 46, bars 3-4): A flat under E flat on the second crotchet, then B flat held
 * over the bass C (a seventh, resolved to A flat) with the top voice leaping down to E flat.
 */
function suspendedLast(exercise: Exercise, active: number, v: Violation): boolean {
  const last = v.notes.filter((n) => n.voiceIndex === active).map((n) => n.eventIndex).sort((a, b) => a - b).at(-1);
  if (last === undefined) return false;
  const line = exercise.voices[active] as Voice;
  const before = line.events[last - 1];
  const own = pitchOf(exercise, active, last);
  if (!own || before?.kind !== 'note' || !before.tiedToNext) return false;
  const low = soundingAt(exercise.voices[bassOf(exercise)] as Voice, startOf(line, last));
  return low !== undefined && !isConsonance(intervalBetween(low, own));
}

/**
 * Fifths a crotchet or more apart, the first on a passing or neighbour note of the moving voice and the second off the first beat (and not
 * both on the third crotchet): saved in three and four voices even when the second is reached by leap. Dubois asks the second to move by
 * step in two voices (PDF 18, "da evitarsi"), but writes it in three (third species, example C, bars 2-3: A3 passing against E4, then
 * G3 by leap against D4); more voices are freer (Fux p. 86), fifths at different places of the bar are good (Kennan p. 47-48), and the
 * chord changes between them (Knapik p. 24).
 */
function foreignThenOffBeat(exercise: Exercise, active: number, v: Violation): boolean {
  const line = exercise.voices[active] as Voice;
  const own = v.notes.filter((n) => n.voiceIndex === active).map((n) => n.eventIndex).sort((a, b) => a - b);
  const first = own[0];
  const second = own.at(-1);
  if (first === undefined || second === undefined || first === second) return false;
  const [before, at, after] = [first - 1, first, first + 1].map((index) => line.events[index]);
  if (before?.kind !== 'note' || at?.kind !== 'note' || after?.kind !== 'note') return false;
  if (!isStep(intervalBetween(before.pitch, at.pitch)) || !isStep(intervalBetween(at.pitch, after.pitch))) return false;
  const unit = cantusUnit(exercise);
  const placeOf = (index: number) => (startOf(line, index) / unit) % 1;
  const late = (place: number) => Math.abs(place - 0.5) < 1e-9;
  const secondPlace = placeOf(second);
  // "both in the second half" is a rule of crotchets (as in `separatedPerfects`): a florid minim on the third beat is free (fifth species
  // in three voices, third manner, the example in F minor: A flat over the passing D flat, then G over the minim C a bar later)
  const lengthOf = (index: number) => {
    const event = line.events[index];
    return event ? event.duration.numerator / event.duration.denominator : 0;
  };
  // a minim on the second half is free, in second species too (Dubois, four voices, second species, PDF 49, bars 4-5: B4 passing against
  // E4, then E5 against A4, both on the weak minim)
  const freeMinim = lengthOf(second) > unit / 4 + 1e-9;
  return secondPlace > 1e-9 && secondPlace < 1 - 1e-9 && !(late(placeOf(first)) && late(secondPlace) && !freeMinim);
}

/**
 * Fifths by contrary motion with crotchets between them, not between the outer voices, in four voices: saved also on a first beat. Dubois
 * asks a second fifth off the first beat in two voices, but writes three in a row by contrary motion between soprano and tenor in his
 * third species in four voices (PDF 53, B flat major, bars 3-5: C5 over F4, F5 over B flat 3, A4 over D4), and allows fifths by contrary
 * motion between the strong beats, not in the outer parts, in the mixture of minims and crotchets (PDF 34).
 */
function contraryCrotchets(exercise: Exercise, active: number, v: Violation): boolean {
  const voice = exercise.voices[active];
  if (exercise.voices.length < 4 || voice?.role !== 'counterpoint' || voice.species !== 3 || v.notes.length !== 4) return false;
  const [upperBefore, lowerBefore, upperAfter, lowerAfter] = v.notes.map((n) => noteAt(exercise, n.voiceIndex, n.eventIndex));
  if (!upperBefore || !lowerBefore || !upperAfter || !lowerAfter) return false;
  return (midi(upperAfter) - midi(upperBefore)) * (midi(lowerAfter) - midi(lowerBefore)) < 0;
}

/** The length of a bar (a cantus firmus note), in the units of `startOf`. */
function cantusUnit(exercise: Exercise): number {
  const cantus = exercise.voices.find((voice) => voice.role === 'cantusFirmus');
  const first = cantus?.events[0];
  return first ? first.duration.numerator / first.duration.denominator : 1;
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

/** The downbeat between the two points of a "fifths across a suspension" finding is no dissonance in the texture: a perfect fourth between the two upper voices, or the tritone of a diminished 6 chord. */
function heldFourth(exercise: Exercise, active: number, other: number, v: Violation): boolean {
  const later = Math.max(...v.notes.map((n) => startOf(exercise.voices[n.voiceIndex] as Voice, n.eventIndex)));
  const downbeat = Math.floor(later - 1e-9);
  const a = soundingAt(exercise.voices[active] as Voice, downbeat);
  const b = soundingAt(exercise.voices[other] as Voice, downbeat);
  if (!a || !b) return false;
  const [lower, upper] = comparePitch(a, b) <= 0 ? [a, b] : [b, a];
  const interval = intervalBetween(lower, upper);
  if (interval.quality === 'perfect' && ((interval.number - 1) % 7) + 1 === 4) return true;
  // nor the tritone of a diminished 6 chord (PDF 47, the second manner in C minor: B flat-F, then A flat against D over F, then G-D)
  const chord = exercise.voices.flatMap((voice) => {
    const pitch = soundingAt(voice, downbeat);
    return pitch ? [pitch] : [];
  });
  return chord.length === exercise.voices.length && isDiminishedSix(chord);
}

/**
 * A suspension in the bass that makes a fourth with one voice while another makes a second (or ninth) with it: the 4/2 chord resolving to
 * the 5/3, where the 4-5 is the companion of the 2-3, not a suspension of its own (Dubois, fifth species in three voices, third manner,
 * the example in C major with the cantus firmus in the middle: E held in the bass under A and F, then D).
 */
function bassSecondSuspension(exercise: Exercise, active: number, v: Violation): boolean {
  if (active !== bassOf(exercise) || !v.notes.some((n) => n.voiceIndex === active)) return false;
  const later = Math.max(...v.notes.map((n) => startOf(exercise.voices[n.voiceIndex] as Voice, n.eventIndex)));
  // a "fifths across a suspension" finding: the held note is at the downbeat before the later fifth (as in `heldFourth`)
  const time = v.params.suspension ? Math.floor(later - 1e-9) : later;
  const low = soundingAt(exercise.voices[active] as Voice, time);
  if (!low) return false;
  return exercise.voices.some((voice, index) => {
    if (index === active || v.notes.some((n) => n.voiceIndex === index)) return false;
    const pitch = soundingAt(voice, time);
    return pitch !== undefined && comparePitch(low, pitch) < 0 && ((intervalBetween(low, pitch).number - 1) % 7) + 1 === 2;
  });
}

/** The pair and melody rules of the active voice; `pair` and `melody` choose the full lists or the ones for a beginning. */
function activeFindings(exercise: Exercise, shape: MultiSpeciesShape, pair: readonly Rule[], melody: readonly Rule[], outerPair: readonly Rule[], crossing: boolean, moving: ReadonlySet<number> = new Set()): Violation[] {
  const { active } = shape;
  const bass = bassOf(exercise);
  // another voice that moves is judged against this one by the rules for two moving lines (`tonalMixedRules`), not as a given melody
  const others = exercise.voices.map((_v, index) => index).filter((index) => index !== active && !moving.has(index));
  const found: Violation[] = [];
  // the decorations of a suspension whose resolution is delayed (the observation of the two-voice florid chapter, given with the bass):
  // the decoration may clash with another upper voice (Dubois, fifth species in three voices, first manner, the example with the cantus
  // firmus on top, bar 5, his note (1): B flat held over C, D flat against the E flat above, then C)
  const decorations = new Set<number>();
  if (shape.species === 5 && active !== bass && others.includes(bass)) {
    for (const v of remap(pair.flatMap((rule) => rule(pairExercise(exercise, active, bass))), sorted(active, bass))) {
      if (v.ruleId !== 'delayedSuspension') continue;
      for (const n of v.notes) if (n.voiceIndex === active) decorations.add(n.eventIndex + 1);
    }
  }
  // the line of the active voice: judged once, as the lower voice of the pair if it is the bass or an inner one (valleys count as climaxes there)
  const partner = ((active === bass ? others[0] : others.find((index) => index > active)) ?? others[0]) as number;
  const own = pairExercise(exercise, active, partner);
  found.push(
    ...remap(melody.flatMap((rule) => rule(own)), sorted(active, partner))
      .filter((v) => !(v.ruleId === 'limpingCrotchets' && fourthCrotchetStruck(exercise, active, v)))
      .map((v) => (exercise.voices.length >= 4 && active !== 0 && v.severity === 'suggestion' && LEAP_PATTERNS.includes(v.ruleId) ? { ...v, severity: 'remark' as const } : v))
      .flatMap((v) => loosen(exercise, active, partner, v) ?? []),
  );
  for (const other of others) {
    const two = pairExercise(exercise, active, other);
    const indexes = sorted(active, other);
    const outer = (active === 0 && other === bass) || (active === bass && other === 0);
    const touchesBass = active === bass || other === bass;
    const rules = [...pair, ...(outer ? outerPair : []), ...(crossing && Math.abs(active - other) === 1 ? [duboisCrossing, voiceOverlap] : [])];
    for (const v of remap(rules.flatMap((rule) => rule(two)), indexes)) {
      // two upper voices: a perfect fourth is a consonance, a tritone only in the diminished 6 chord
      // (also a fourth held over the barline and "resolved" late: no suspension at all; the first-manner example in G major, bar 4: D held
      // under the cantus firmus G over the bass B)
      if ((!touchesBass || crossedBelow(exercise, active, v)) && (v.ruleId === 'dissonance' || v.ruleId === 'weakBeatDissonance' || v.ruleId === 'syncopation') && isPerfectFourth(v)) continue;
      if (!touchesBass && v.ruleId === 'lateResolution' && notesMakeFourth(exercise, v)) continue;
      // nor is a fourth held below another upper voice a suspension (4-5)
      if (!touchesBass && v.ruleId === 'unusualSuspension' && v.params.form === '4-5') continue;
      // nor in the bass when another voice makes the 2-3 with it (the 4/2 chord)
      if (v.ruleId === 'unusualSuspension' && v.params.form === '4-5' && bassSecondSuspension(exercise, active, v)) continue;
      // and the fifths around that 4-5 are no fifths across a suspension: the 2-3 is the suspension (the example in F minor of the third
      // manner: B flat over E flat, E flat held under A flat and F, then A flat over D flat)
      if ((v.ruleId === 'parallelFifths' || v.ruleId === 'parallelOctaves') && v.params.suspension && bassSecondSuspension(exercise, active, v)) continue;
      if (!touchesBass && v.ruleId === 'weakBeatDissonance' && v.notes.some((n) => n.voiceIndex === active && decorations.has(n.eventIndex))) continue;
      // and two fifths with such a held fourth between them are not "fifths across a suspension" (Dubois, fifth species in three voices,
      // first manner, the example with the florid upper part: B flat over E flat, held over F, then C)
      if (!touchesBass && (v.ruleId === 'parallelFifths' || v.ruleId === 'parallelOctaves') && v.params.suspension && heldFourth(exercise, active, other, v)) continue;
      if (!touchesBass && (v.ruleId === 'weakBeatDissonance' || (v.ruleId === 'syncopation' && v.params.reason === 'type')) && upperDissonanceAccepted(exercise, active, other, v)) continue;
      if (shape.species === 4 && syncopeLicence(exercise, active, v)) continue;
      if (v.ruleId === 'weakBeatDissonance' && bassTouchesFifth(exercise, active, v)) continue;
      if (shape.species === 5 && floridSixFour(exercise, active, v)) continue;
      // florid ties follow the fourth species (Dubois, fifth species in three voices, rule 9): its licence for the tied diminished fifth
      if (shape.species === 5 && v.ruleId === 'syncopation' && v.params.reason === 'type' && syncopeLicence(exercise, active, v)) continue;
      // Dubois gives the delayed seventh "with the bass" only (rule-check.md, S5-4): above another voice it is not resolved
      const delayedAbove = v.ruleId === 'delayedSuspension' && !touchesBass;
      const judged: Violation = delayedAbove ? { ...v, ruleId: 'syncopation', severity: 'error', params: { ...v.params, reason: 'resolution' } } : v;
      const loosened = loosen(exercise, active, other, judged);
      if (loosened) found.push(loosened);
    }
  }
  return found;
}

/**
 * Another voice sounds below both notes of a pair finding at the active voice's note: the bass part is crossed and the pair is two
 * upper voices of the texture there (Dubois, four voices, second species, PDF 51, the A minor example with the cantus firmus on top,
 * bar 9: the tenor F under the bass A, the alto's D a fourth over the bass part and a sixth over the real bass).
 */
function crossedBelow(exercise: Exercise, active: number, v: Violation): boolean {
  const own = v.notes.find((n) => n.voiceIndex === active);
  if (!own || v.notes.length < 2) return false;
  const time = startOf(exercise.voices[active] as Voice, own.eventIndex);
  const pair = new Set(v.notes.map((n) => n.voiceIndex));
  const low = Math.min(...v.notes.flatMap((n) => {
    const pitch = n.voiceIndex === active ? pitchOf(exercise, active, n.eventIndex) : soundingAt(exercise.voices[n.voiceIndex] as Voice, time);
    return pitch ? [midi(pitch)] : [];
  }));
  return exercise.voices.some((voice, index) => {
    if (pair.has(index)) return false;
    const pitch = soundingAt(voice, time);
    return pitch !== undefined && midi(pitch) < low;
  });
}

/**
 * Dubois, fifth species in three voices, rule 8 (PDF 45): two crotchets at the start of a bar followed by a minim that is not tied "no longer
 * have a drawback if another part strikes the fourth crotchet of the bar". `v` is the finding on the first crotchet.
 */
function fourthCrotchetStruck(exercise: Exercise, active: number, v: Violation): boolean {
  const n = v.notes.find((note) => note.voiceIndex === active);
  if (!n) return false;
  const unit = cantusUnit(exercise);
  const time = startOf(exercise.voices[active] as Voice, n.eventIndex) + (3 * unit) / 4;
  return exercise.voices.some(
    (voice, index) =>
      index !== active &&
      voice.events.some((event, i) => {
        const before = voice.events[i - 1];
        return event.kind === 'note' && !(before?.kind === 'note' && before.tiedToNext) && Math.abs(startOf(voice, i) - time) < 1e-9;
      }),
  );
}

/**
 * A weak-beat "dissonance" between two upper voices that the whole texture accepts: the tritone of a diminished 6 chord (Dubois writes
 * it on any crotchet, the chord tone left by leap: third species, C minor 1, bar 4, F A flat D; C minor 2, bar 7, D F B), or a passing or
 * neighbour note whose neighbours are consonant with the other upper voice counting the perfect fourth and that tritone as consonances
 * (C minor 2: F E flat D against B; C minor 5: G F E flat against G and then A flat, a fourth over the bass C).
 */
function upperDissonanceAccepted(exercise: Exercise, active: number, other: number, v: Violation): boolean {
  const own = v.notes.find((n) => n.voiceIndex === active);
  if (!own) return false;
  const line = exercise.voices[active] as Voice;
  const accepted = (index: number): boolean => {
    const pitch = pitchOf(exercise, active, index);
    if (!pitch) return false;
    const time = startOf(line, index);
    const against = soundingAt(exercise.voices[other] as Voice, time);
    if (!against) return true;
    const interval = intervalBetween(pitch, against);
    if (isConsonance(interval) || (simpleNumber(interval) === 4 && interval.quality === 'perfect')) return true;
    if (!isTritone(pitch, against)) return false;
    const chord = exercise.voices.flatMap((voice, index2) => {
      const sounding = index2 === active ? pitch : soundingAt(voice, time);
      return sounding ? [sounding] : [];
    });
    return isDiminishedSix(chord);
  };
  if (accepted(own.eventIndex)) return true;
  // a passing crotchet or quaver ('adjacent'), or a passing minim of a florid line ('thirdBeat'; the mixture of the fifth species, PDF 47:
  // the minims of the F major mixture of PDF 35 written as a florid line, B flat between A and C, the C a fourth over the cantus firmus G)
  return (v.params.reason === 'adjacent' || v.params.reason === 'thirdBeat') && accepted(own.eventIndex - 1) && accepted(own.eventIndex + 1);
}

/** The pitches sounding at a time in every voice, the active voice's own note given (a rest: left out). */
function sonorityAt(exercise: Exercise, active: number, index: number): Pitch[] {
  const time = startOf(exercise.voices[active] as Voice, index);
  return exercise.voices.flatMap((voice, voiceIndex) => {
    const pitch = voiceIndex === active ? pitchOf(exercise, active, index) : soundingAt(voice, time);
    return pitch ? [pitch] : [];
  });
}

/** Pitches that make a diminished triad, in any position and doubling (a root, its minor third and diminished fifth, the fifth present). */
function isDiminishedTriad(pitches: readonly Pitch[]): boolean {
  const classes = [...new Set(pitches.map((pitch) => ((midi(pitch) % 12) + 12) % 12))];
  return classes.some((root) => {
    const above = classes.map((value) => (value - root + 12) % 12);
    return above.includes(6) && above.every((value) => value === 0 || value === 3 || value === 6);
  });
}

/**
 * Dubois' fourth species in three voices, rule 2 (PDF 37): "the chord of the diminished fifth, prepared by the syncope, may be used".
 * His example has the bass C held under D and F, then B: the diminished chord comes on the note after the syncope, reached by a step
 * down, and goes on by step (B to C). He writes it so at the cadence (sixth combination, bar 9: E flat held under A flat and F, then D,
 * then E flat) and with a consonant syncope stepping down into it (fifth combination, bar 9: D held over F sharp, then C, then B).
 */
function syncopeChord(exercise: Exercise, active: number, index: number): boolean {
  const line = (exercise.voices[active] as Voice).events;
  const [tie, held, at, after] = [index - 2, index - 1, index, index + 1].map((i) => line[i]);
  if (tie?.kind !== 'note' || !tie.tiedToNext || held?.kind !== 'note' || at?.kind !== 'note' || after?.kind !== 'note') return false;
  const fall = intervalBetween(held.pitch, at.pitch);
  if (!isStep(fall) || directionBetween(held.pitch, at.pitch) !== 'descending' || !isStep(intervalBetween(at.pitch, after.pitch))) return false;
  return isDiminishedTriad(sonorityAt(exercise, active, index));
}

/**
 * Dubois' fourth species in three voices, rule 6 (PDF 38): "the chord of the fourth and sixth may be used with the fourth prepared at the
 * end of the counterpoint, but only as a retardation". His example: G3, E4 and C5 on the weak half (C reached from the held D), C tied
 * over the bass G2 into the penultimate bar and resolved to B. So a weak-half fourth over the bass, with a sixth over it, is accepted when
 * it is tied into the penultimate bar over the same bass note (the dominant) and falls a step there.
 */
function cadentialSixFour(exercise: Exercise, active: number, index: number): boolean {
  const bass = bassOf(exercise);
  if (active === bass) return false;
  const line = exercise.voices[active] as Voice;
  const [at, held, after] = [index, index + 1, index + 2].map((i) => line.events[i]);
  if (at?.kind !== 'note' || !at.tiedToNext || held?.kind !== 'note' || after?.kind !== 'note') return false;
  if (penultimateNotes(exercise, active)[0] !== index + 1) return false;
  if (!isStep(intervalBetween(held.pitch, after.pitch)) || directionBetween(held.pitch, after.pitch) !== 'descending') return false;
  const low = soundingAt(exercise.voices[bass] as Voice, startOf(line, index));
  const next = soundingAt(exercise.voices[bass] as Voice, startOf(line, index + 1));
  if (!low || !next || (midi(low) - midi(next)) % 12 !== 0 || degreeAboveTonic(exercise, low) !== 7) return false;
  const fourth = intervalBetween(low, at.pitch);
  if (simpleNumber(fourth) !== 4 || fourth.quality !== 'perfect') return false;
  return sonorityAt(exercise, active, index).some((pitch) => [8, 9].includes((((midi(pitch) - midi(low)) % 12) + 12) % 12));
}

/**
 * Where the syncopation is interrupted (two struck minims, no tie on either side) the second minim may be a passing or neighbour note, as in
 * the second species. The chord of a bar is read on the second minim, so the chord rules would call it a dissonance; the pair rules judge
 * how it is reached and left.
 */
function passingWhereInterrupted(exercise: Exercise, active: number, index: number): boolean {
  const events = (exercise.voices[active] as Voice).events;
  const [before, struck, at, after] = [index - 2, index - 1, index, index + 1].map((i) => events[i]);
  if (index % 2 === 0 || struck?.kind !== 'note' || at?.kind !== 'note' || after?.kind !== 'note') return false;
  if ((before?.kind === 'note' && before.tiedToNext) || struck.tiedToNext || at.tiedToNext) return false;
  return isStep(intervalBetween(struck.pitch, at.pitch)) && isStep(intervalBetween(at.pitch, after.pitch));
}

/**
 * Four voices, the penultimate bar: after a consonant tie the last minim may be a dissonant passing or neighbour note, as in the second
 * species. Dubois' four-voice cadences: G held over G B D, then F, E flat (PDF 56, C minor); A held over C sharp E, then B, A (PDF 55, D major).
 */
function afterConsonantTie(exercise: Exercise, active: number, index: number): boolean {
  if (exercise.voices.length < 4 || penultimateNotes(exercise, active).at(-1) !== index) return false;
  const line = exercise.voices[active] as Voice;
  const [struck, held, at, after] = [index - 2, index - 1, index, index + 1].map((i) => line.events[i]);
  if (struck?.kind !== 'note' || !struck.tiedToNext || held?.kind !== 'note' || at?.kind !== 'note' || at.tiedToNext || after?.kind !== 'note') return false;
  if (!isStep(intervalBetween(held.pitch, at.pitch)) || !isStep(intervalBetween(at.pitch, after.pitch))) return false;
  const bass = bassOf(exercise);
  const time = startOf(line, index - 1);
  return exercise.voices.every((voice, other) => {
    if (other === active) return true;
    const pitch = soundingAt(voice, time);
    if (!pitch) return true;
    const interval = intervalBetween(held.pitch, pitch);
    return isConsonance(interval) || (active !== bass && other !== bass && simpleNumber(interval) === 4 && interval.quality === 'perfect');
  });
}

/**
 * What rule 2 allows to the voice in syncopes: the tied note a diminished fifth from another voice when it falls a step to a consonance
 * with it (sixth combination, bar 3: the bass D held under A flat, then C), and the diminished chord on the note after the syncope
 * (`syncopeChord`), in the pair rules (the weak half, a resolution into that chord) and in the chord rules (its tritone with the bass,
 * the leading-tone triad in root position as the cadence chord). In four voices also: the tied note an augmented fifth from another upper
 * voice, a sixth over the bass, falling a step (PDF 56, D minor: F held under C sharp over A, then E); two voices that repeat their note
 * under the cadential six-four (PDF 54, G major: D and D under G-F sharp); the last minim after a consonant tie (`afterConsonantTie`).
 */
function syncopeLicence(exercise: Exercise, active: number, v: Violation): boolean {
  const own = v.notes.filter((n) => n.voiceIndex === active).map((n) => n.eventIndex).sort((a, b) => a - b);
  if (v.ruleId === 'doubleRepetition') {
    if (exercise.voices.length < 4) return false;
    const tied = penultimateNotes(exercise, active)[0];
    return tied !== undefined && cadentialSixFour(exercise, active, tied - 1) && v.notes.every((n) => n.eventIndex >= (exercise.voices[n.voiceIndex]?.events.length ?? 0) - 3);
  }
  const first = own[0];
  if (first === undefined) return false;
  if (v.ruleId === 'dissonance' && v.params.beat === undefined && passingWhereInterrupted(exercise, active, first)) return true;
  if (v.ruleId === 'weakBeatDissonance' && v.params.reason === 'ligature' && afterConsonantTie(exercise, active, first)) return true;
  if (exercise.voices.length >= 4 && v.ruleId === 'syncopation' && v.params.reason === 'type' && v.params.quality === 'augmented' && ((Number(v.params.number) - 1) % 7) + 1 === 5) {
    const bass = bassOf(exercise);
    const other = v.notes.find((n) => n.voiceIndex !== active);
    const held = pitchOf(exercise, active, first);
    const next = pitchOf(exercise, active, first + 1);
    if (!other || active === bass || other.voiceIndex === bass || !held || !next) return false;
    if (!isStep(intervalBetween(held, next)) || directionBetween(held, next) !== 'descending') return false;
    const line = exercise.voices[active] as Voice;
    const low = soundingAt(exercise.voices[bass] as Voice, startOf(line, first));
    const against = soundingAt(exercise.voices[other.voiceIndex] as Voice, startOf(line, first + 1));
    return low !== undefined && against !== undefined && isConsonance(intervalBetween(low, held)) && isConsonance(intervalBetween(next, against));
  }
  if (v.ruleId === 'syncopation' && v.params.reason === 'type') {
    if (v.params.quality !== 'diminished' || ((Number(v.params.number) - 1) % 7) + 1 !== 5) return false;
    const other = v.notes.find((n) => n.voiceIndex !== active);
    const held = pitchOf(exercise, active, first);
    const next = pitchOf(exercise, active, first + 1);
    if (!other || !held || !next || !isStep(intervalBetween(held, next)) || directionBetween(held, next) !== 'descending') return false;
    const against = soundingAt(exercise.voices[other.voiceIndex] as Voice, startOf(exercise.voices[active] as Voice, first + 1));
    if (against === undefined || isConsonance(intervalBetween(next, against))) return true;
    // between two upper voices the fourth is a consonance (a seventh chord: Dubois, fifth species, first manner, complete example, bar 5:
    // D flat held over the bass E flat and G, resolved to C)
    const fourth = intervalBetween(next, against);
    const bass = bassOf(exercise);
    return active !== bass && other.voiceIndex !== bass && simpleNumber(fourth) === 4 && fourth.quality === 'perfect';
  }
  if (v.ruleId === 'syncopation' && v.params.reason === 'resolution') return syncopeChord(exercise, active, first + 1);
  if ((v.ruleId === 'weakBeatDissonance' || v.ruleId === 'dissonance') && cadentialSixFour(exercise, active, first)) return true;
  if (v.ruleId === 'weakBeatDissonance' || v.ruleId === 'dissonance') {
    const other = v.notes.find((n) => n.voiceIndex !== active);
    const a = pitchOf(exercise, active, first);
    const b = other && pitchOf(exercise, other.voiceIndex, other.eventIndex);
    return a !== undefined && b !== undefined && isTritone(a, b) && syncopeChord(exercise, active, first);
  }
  if (v.ruleId === 'multiCadence' && v.params.reason === 'notDominant') {
    const last = penultimateNotes(exercise, active).at(-1);
    if (last === undefined || !syncopeChord(exercise, active, last)) return false;
    const degrees = new Set(sonorityAt(exercise, active, last).map((pitch) => degreeAboveTonic(exercise, pitch)));
    return [...degrees].sort((x, y) => x - y).join(',') === '2,5,11';
  }
  return false;
}

/**
 * Dubois' fourth species in three voices, rule 3 (PDF 37): with the cantus firmus on top and the syncopes in the second voice, a direct
 * octave between the outer voices into the last bar is tolerated to avoid a unison of the two lower voices. His example: top D to C, bass
 * G down to C ("permesso"), where the bass going up would meet the middle voice's C in unison; with the middle voice ending elsewhere
 * the same octave is forbidden ("vietato, l'unisono non essendo da evitarsi").
 */
function finalOctaveTolerated(exercise: Exercise, shape: MultiSpeciesShape, v: Violation): boolean {
  const bass = bassOf(exercise);
  // the fifth species keeps it (rule 9; first manner, the example with the cantus firmus on top: B flat-A flat over E flat-A flat, the middle on A flat)
  // also in four voices and the second species (PDF 51, the A minor example with the cantus firmus on top: B-A over E-A, the tenor on A)
  if (shape.species === 3 || exercise.voices[0]?.role !== 'cantusFirmus') return false;
  if (v.ruleId !== 'hiddenOctaves' || v.severity !== 'error') return false;
  const lastOf = (voice: number) => (exercise.voices[voice]?.events.length ?? 0) - 1;
  if (!v.notes.some((n) => n.voiceIndex === bass && n.eventIndex === lastOf(bass))) return false;
  const move = movesOf(exercise, [0, bass], v);
  const top = move(0);
  const low = move(bass);
  if (!top || !low || !isStep(intervalBetween(top.from, top.to))) return false;
  const down = midi(low.to) < midi(low.from);
  const other = midi(low.to) + (down ? 12 : -12);
  return exercise.voices.some((_voice, index) => {
    if (index === 0 || index === bass) return false;
    const middle = pitchOf(exercise, index, lastOf(index));
    return middle !== undefined && midi(middle) === other;
  });
}

/**
 * Dubois' fourth species in three voices, rule 8 (PDF 38): "with reserve" the syncope that delays the doubled bass of the 6 chord on the
 * third and the seventh degree of a major key (his example is marked "debole", weak): the resolution doubles a bass that is better not
 * doubled there (the third of the tonic, the leading tone). A suggestion.
 */
function weakSuspension(exercise: Exercise, shape: MultiSpeciesShape): Violation[] {
  const bass = bassOf(exercise);
  if (shape.species !== 4 || shape.active === bass || asKey(exercise.tonality)?.scale !== 'major') return [];
  const line = (exercise.voices[shape.active] as Voice).events;
  const classOf = (pitch: Pitch) => ((midi(pitch) % 12) + 12) % 12;
  return line.flatMap((held, index): Violation[] => {
    const tie = line[index - 1];
    const resolution = line[index + 1];
    if (tie?.kind !== 'note' || !tie.tiedToNext || held.kind !== 'note' || resolution?.kind !== 'note') return [];
    if (!isStep(intervalBetween(held.pitch, resolution.pitch)) || directionBetween(held.pitch, resolution.pitch) !== 'descending') return [];
    const time = startOf(exercise.voices[shape.active] as Voice, index + 1);
    const low = soundingAt(exercise.voices[bass] as Voice, time);
    if (!low || classOf(low) !== classOf(resolution.pitch) || ![4, 11].includes(degreeAboveTonic(exercise, low))) return [];
    const above = sonorityAt(exercise, shape.active, index + 1).map((pitch) => (((midi(pitch) - midi(low)) % 12) + 12) % 12);
    // a 6 chord: a sixth over the bass and no fifth (with three voices and the bass doubled there is no room for the third)
    if (!above.some((value) => value === 8 || value === 9) || above.some((value) => value === 7)) return [];
    const bar = Math.round(time / cantusUnit(exercise) - 0.5);
    return [violation('chordDoubling', 'suggestion', [{ voiceIndex: shape.active, eventIndex: index }, { voiceIndex: shape.active, eventIndex: index + 1 }, { voiceIndex: bass, eventIndex: bar }], { reason: 'suspendedBass' })];
  });
}

/**
 * Dubois' fourth species in three voices, rule 7 (PDF 38): "despite the difficulty of the syncopes", no more than three thirds in a row in
 * the two voices in semibreves. When those are the outer voices the outer-voice rule already counts them. The fifth species (rule 2, PDF 44,
 * first manner): no more than three thirds or three sixths in a row in the two voices in semibreves.
 */
function semibreveThirds(exercise: Exercise, shape: MultiSpeciesShape): Violation[] {
  if ((shape.species !== 4 && shape.species !== 5) || exercise.voices.length !== 3 || shape.active === 1) return [];
  const [upper, lower] = [0, 1, 2].filter((voice) => voice !== shape.active) as [number, number];
  const numberAt = (index: number): number | undefined => {
    const a = pitchOf(exercise, upper, index);
    const b = pitchOf(exercise, lower, index);
    return a !== undefined && b !== undefined ? simpleNumber(intervalBetween(b, a)) : undefined;
  };
  const counted = shape.species === 4 ? [3] : [3, 6];
  const length = Math.min(exercise.voices[upper]?.events.length ?? 0, exercise.voices[lower]?.events.length ?? 0);
  const found: Violation[] = [];
  for (const number of counted) {
    let start = 0;
    for (let index = 0; index <= length; index++) {
      if (index < length && numberAt(index) === number) continue;
      if (index - start > 3) {
        const notes = Array.from({ length: index - start }, (_v, k) => [{ voiceIndex: upper, eventIndex: start + k }, { voiceIndex: lower, eventIndex: start + k }]).flat();
        // species 5 is a firm ban (severity audit, rule-check.md); species 4 stays a suggestion
        found.push(violation('consecutiveImperfect', shape.species === 5 ? 'error' : 'suggestion', notes, { number, count: index - start }));
      }
      start = index + 1;
    }
  }
  return found;
}

/**
 * An incomplete cadence chord over a suspension: Dubois' second combination (PDF 38, E flat major) ends with the syncope E flat held over
 * the bass F and resolved to D, with F on top: F D F, no fourth degree. His first-species rule asks for a complete penultimate chord
 * (PDF 26), his own fourth species shows the syncope excusing it: a suggestion.
 */
function syncopeCadence(exercise: Exercise, shape: MultiSpeciesShape, v: Violation): Violation {
  // florid ties follow the fourth species (Dubois, fifth species in three voices, rule 9; first manner, the example with the florid bass)
  if ((shape.species !== 4 && shape.species !== 5) || v.ruleId !== 'multiCadence' || v.params.reason !== 'incomplete' || v.severity !== 'error') return v;
  const first = penultimateNotes(exercise, shape.active)[0];
  const before = first === undefined ? undefined : exercise.voices[shape.active]?.events[first - 1];
  return before?.kind === 'note' && before.tiedToNext ? { ...v, severity: 'suggestion', params: { ...v.params, syncope: 1 } } : v;
}

/** Rules about the chords at the semibreve that are about the active voice too (the ones about the other voices only are always kept). */
const CHORD_KEEP: readonly RuleId[] = ['multiOpening', 'multiClosing', 'multiCadence', 'chordDoubling', 'outerSpacing', 'upperSpacing', 'dissonance', 'crossedPerfects', 'chordSuccession'];

/**
 * The chord findings without what concerns only a moving voice's own line. A note repeated by two semibreve voices stays reported when the
 * chord note of the moving voice happens to repeat too: only the moving voice is taken out of it.
 */
function withoutOwnLines(found: readonly Violation[], moving: (voice: number) => boolean): Violation[] {
  return found.flatMap((v): Violation[] => {
    if (CHORD_KEEP.includes(v.ruleId) || !v.notes.some((n) => moving(n.voiceIndex))) return [v];
    if (v.ruleId !== 'doubleRepetition') return [];
    const notes = v.notes.filter((n) => !moving(n.voiceIndex));
    return new Set(notes.map((n) => n.voiceIndex)).size > 1 ? [{ ...v, notes }] : [];
  });
}

/** The chords at the semibreve judged by the first-species rules for more voices. */
function chordFindings(exercise: Exercise, shape: MultiSpeciesShape, kit: SpeciesKit): Violation[] {
  const { active } = shape;
  const held = shape.species === 5 ? floridChordNote(exercise, active) : undefined;
  const judge = (penultimate?: number): Violation[] | undefined => {
    const reduced = chordExercise(exercise, active, kit.perBar, shape.species, penultimate, held);
    if (!reduced) return undefined;
    const mapEvent = (voice: number, event: number) => (voice === active ? reduced.eventOf(event) : event);
    const all = tonalMultiRules(exercise.voices.length as 3 | 4).flatMap((rule) => rule(reduced.chords));
    const mapped = remap(all, exercise.voices.map((_v, index) => index), mapEvent);
    return withoutOwnLines(mapped, (voice) => voice === active);
  };
  return withBarCadence(exercise, [active], bestReading([undefined, ...penultimateNotes(exercise, active)].map(judge)));
}

/**
 * The chord note of a florid bar: the note sounding on the downbeat, a tied one too, when it is consonant with the bass (the active voice
 * being the bass: with every other voice), else the first later note that is (the resolution of a suspension, or the note after it).
 * Dubois' first manner, complete example (PDF 46, bar 7): F tied over the bass D flat, then G passing to A flat; the first struck note,
 * G, would make a tritone with the bass that the bar does not hold.
 */
function floridChordNote(exercise: Exercise, active: number): HeldPick {
  const bass = bassOf(exercise);
  return (bar, index) => {
    const own = pitchOf(exercise, active, index);
    if (!own) return false;
    const against = active === bass ? exercise.voices.map((_v, voice) => voice).filter((voice) => voice !== active) : [bass];
    return against.every((voice) => {
      const pitch = pitchOf(exercise, voice, bar);
      return pitch === undefined || isConsonance(intervalBetween(active === bass ? own : pitch, active === bass ? pitch : own));
    });
  };
}

/**
 * The cadence chord may be spread over the penultimate bar: Dubois' third species in three voices (PDF 31, the first example) has the
 * semibreves G and G over the cantus firmus G and the crotchets B flat, C, D, E, the leading-tone chord G B flat E, which no single
 * note of the bar makes. So the cadence is complete if the semibreves and the moving notes consonant with the bass in that bar hold its
 * degrees (a moving bass is judged by its chord note only).
 */
function withBarCadence(exercise: Exercise, moving: readonly number[], found: Violation[]): Violation[] {
  if (!found.some((v) => v.ruleId === 'multiCadence' && v.severity === 'error')) return found;
  const bass = bassOf(exercise);
  if (moving.includes(bass)) return found;
  const pitchesOf = (voice: number): Pitch[] =>
    penultimateNotes(exercise, voice).flatMap((index) => {
      const event = (exercise.voices[voice] as Voice).events[index];
      return event?.kind === 'note' ? [event.pitch] : [];
    });
  const bassPitch = pitchesOf(bass)[0];
  if (!bassPitch) return found;
  const degrees = new Set<number>();
  exercise.voices.forEach((_voice, voice) => {
    for (const pitch of pitchesOf(voice)) {
      if (!moving.includes(voice) || isConsonance(intervalBetween(bassPitch, pitch))) degrees.add(degreeAboveTonic(exercise, pitch));
    }
  });
  return cadenceDegreesComplete(degrees, degreeAboveTonic(exercise, bassPitch))
    ? found.filter((v) => !(v.ruleId === 'multiCadence' && v.severity === 'error'))
    : found;
}

/**
 * The chord of the penultimate bar is the whole bar (Dubois, three voices: the penultimate chord complete), so the moving voice may give
 * its chord note on any of its notes there (a passing seventh on the weak half, the third on the downbeat: PDF 29-30). Of the readings,
 * the one with the fewest errors, then the fewest suggestions; the first (the cadence note) on a tie.
 */
function bestReading(readings: readonly (Violation[] | undefined)[]): Violation[] {
  const weight = (found: readonly Violation[]) => found.filter((v) => v.severity === 'error').length * 1000 + found.filter((v) => v.severity === 'suggestion').length;
  let best: Violation[] | undefined;
  for (const found of readings) if (found && (!best || weight(found) < weight(best))) best = found;
  return best ?? [];
}

/**
 * The same on the beginning of an exercise, for the generator: a first-species exercise made of the chords written so far (one note per
 * voice per bar, the active voice with its chord notes).
 */
export const tonalMultiSpeciesChordPrefix = (active: number): Rule => (chords) =>
  withoutOwnLines(tonalMultiPrefix(chords.voices.length as 3 | 4).flatMap((rule) => rule(chords)), (voice) => voice === active);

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

/** The third degree against the raised seventh in III+ of minor, both reached and left by step (Dubois' note 2, PDF 51; `isAugmentedMediant`). */
function acceptedAugmented(exercise: Exercise, active: number, v: Violation): boolean {
  if (v.ruleId !== 'dissonance' || v.notes.length < 2 || v.notes.some((n) => n.voiceIndex === bassOf(exercise))) return false;
  const own = v.notes.find((n) => n.voiceIndex === active);
  const other = v.notes.find((n) => n.voiceIndex !== active);
  if (!own || !other) return false;
  const a = pitchOf(exercise, own.voiceIndex, own.eventIndex);
  const b = pitchOf(exercise, other.voiceIndex, other.eventIndex);
  if (!a || !b) return false;
  const chord = exercise.voices.flatMap((_voice, index) => {
    const pitch = index === active ? a : pitchOf(exercise, index, other.eventIndex);
    return pitch ? [pitch] : [];
  });
  return augmentedMediantClash(exercise, chord, a, b) && steppedAround(exercise, own) && steppedAround(exercise, other);
}

/**
 * Florid counterpoint keeps the licences of the syncopes (rule 9), among them the seventh chord at the cadence: the dominant seventh with a
 * note left out, the leading tone or the dominant in the bass (Dubois, fifth species in three voices, first manner, the example with the
 * florid bass in the tenor clef: F held under B flat and G, then E). Its cadence and the dissonances of the penultimate bar that sound in a
 * seventh chord are accepted.
 */
function floridSeventhCadence(exercise: Exercise, v: Violation): boolean {
  if (!seventhCadenceChord(exercise)) return false;
  if (v.ruleId === 'multiCadence') return v.severity === 'error' && (v.params.reason === 'notDominant' || v.params.reason === 'incomplete');
  if (v.ruleId !== 'dissonance' && v.ruleId !== 'syncopation' && v.ruleId !== 'weakBeatDissonance') return false;
  const bars = exercise.voices.find((voice) => voice.role === 'cantusFirmus')?.events.length ?? 0;
  const unit = cantusUnit(exercise);
  const times = v.notes.map((n) => startOf(exercise.voices[n.voiceIndex] as Voice, n.eventIndex));
  const time = Math.max(...times);
  return time >= (bars - 2) * unit - 1e-9 && time < (bars - 1) * unit - 1e-9 && seventhChordAt(exercise, time);
}

// ---------------------------------------------------------------- the rule book

/** Rules on all the voices at once: the chords of a bar, where the species voice can change chord (crotchets and florid). */
const wholeFindings = (exercise: Exercise, shape: MultiSpeciesShape): Violation[] => (shape.species === 3 || shape.species === 5 ? chordsInBar(exercise) : []);

/** All the tonal rules for one voice in a species 2-5 and the others in semibreves, as one rule. */
export const tonalMultiSpeciesRules = (shape: MultiSpeciesShape): readonly Rule[] => {
  const kit = kitOf(shape);
  return [
    (exercise) => {
      const found = [...chordFindings(exercise, shape, kit), ...wholeFindings(exercise, shape), ...speciesStart(exercise), ...weakSuspension(exercise, shape), ...semibreveThirds(exercise, shape), ...activeFindings(exercise, shape, kit.pair, kit.melody, kit.outerPair, true)];
      const licensed = (v: Violation) =>
        (shape.species === 4 && syncopeLicence(exercise, shape.active, v)) || finalOctaveTolerated(exercise, shape, v) || (shape.species === 5 && (floridSeventhCadence(exercise, v) || floridSixFour(exercise, shape.active, v)));
      return unique(found.filter((v) => !acceptedTritone(exercise, shape.active, v) && !acceptedAugmented(exercise, shape.active, v) && !licensed(v)).map((v) => syncopeCadence(exercise, shape, v)));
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
  const own = mixed.moving.flatMap((m) => {
    const halves = m.species === 5 ? halvedSemibreves(exercise, mixed, m.active) : { exercise, eventOf: (event: number) => event };
    const { events: late, bars: restBars } = lateEntry(exercise, mixed, m.active);
    if (late === 0) return remap(kitOf(m).rhythm(pairExercise(halves.exercise, m.active, cantusIndex)), sorted(m.active, cantusIndex), (voice, event) => (voice === m.active ? halves.eventOf(event) : event));
    // a late entry: the rhythm is judged from the bar where the voice enters, opening there as its species does
    const cut = (index: number, events: number): Exercise => {
      const voice = halves.exercise.voices[index] as Voice;
      return { ...exercise, voices: exercise.voices.map((v, i) => (i === index ? { ...voice, events: voice.events.slice(events) } : i === cantusIndex ? { ...v, events: v.events.slice(restBars) } : v)) };
    };
    const shortened = cut(m.active, late);
    const pair = pairExercise(shortened, m.active, cantusIndex);
    return remap(kitOf(m).rhythm(pair), sorted(m.active, cantusIndex), (voice, event) => (voice === m.active ? halves.eventOf(event + late) : event + restBars));
  });
  return [...base, ...own];
};

/**
 * Semibreves in florid parts. Dubois, fifth species in three voices, rule 6 (PDF 44): with two florid parts, one of them may hold a
 * semibreve, but not in two successive bars (the example in A minor of PDF 45, the bass E under the B of the cantus firmus in the
 * penultimate bar). Read as: a bar where exactly one florid part holds a semibreve, with no florid semibreve in the bar before or after
 * it. Four voices (PDF 59): the semibreve is used "rather often" when at least two parts are florid; with three florid parts his complete
 * examples (PDF 61-62) hold it in two parts at once and in successive bars, never twice running in one part, the third part moving. It may be
 * tied into the next bar (never into the last one).
 */
function floridSemibreves(exercise: Exercise, mixed: MixedShape): (voice: number, event: number) => boolean {
  const florid = mixed.moving.filter((m) => m.species === 5).map((m) => m.active);
  const unit = cantusUnit(exercise);
  const bars = exercise.voices.find((voice) => voice.role === 'cantusFirmus')?.events.length ?? 0;
  // the bars (before the last) where a florid part strikes one note that fills the bar
  const barsOf = new Map(
    florid.map((index) => {
      const voice = exercise.voices[index] as Voice;
      const held = voice.events.flatMap((event, i) => {
        const start = startOf(voice, i);
        const before = voice.events[i - 1];
        const tiedIn = before?.kind === 'note' && before.tiedToNext;
        const whole = event.kind === 'note' && !tiedIn && Math.abs(event.duration.numerator / event.duration.denominator - unit) < 1e-9;
        const bar = Math.round(start / unit);
        return whole && Math.abs(start - bar * unit) < 1e-9 && bar < bars - 1 ? [bar] : [];
      });
      return [index, held] as const;
    }),
  );
  return (voiceIndex, eventIndex) => {
    const own = barsOf.get(voiceIndex);
    if (!own || florid.length < 2) return false;
    const time = startOf(exercise.voices[voiceIndex] as Voice, eventIndex) / unit;
    const bar = Math.round(time);
    if (Math.abs(time - bar) > 1e-9 || !own.includes(bar) || own.includes(bar - 1) || own.includes(bar + 1)) return false;
    const all = [...barsOf.values()].flat();
    if (florid.length > 2) return all.filter((b) => b === bar).length < florid.length;
    return all.filter((b) => b === bar).length === 1 && !all.includes(bar - 1) && !all.includes(bar + 1);
  };
}

/** The exercise with the allowed semibreves of a florid part written as two minims, for the rhythm rule; `eventOf` gives back the event numbers. */
function halvedSemibreves(exercise: Exercise, mixed: MixedShape, active: number): { readonly exercise: Exercise; readonly eventOf: (event: number) => number } {
  const allowed = floridSemibreves(exercise, mixed);
  const voice = exercise.voices[active] as Voice;
  const origin: number[] = [];
  const events = voice.events.flatMap((event, index) => {
    if (event.kind !== 'note' || !allowed(active, index)) {
      origin.push(index);
      return [event];
    }
    origin.push(index, index);
    const half = { ...event, duration: { numerator: event.duration.numerator, denominator: event.duration.denominator * 2 } };
    return [{ ...half, tiedToNext: false }, half];
  });
  return {
    exercise: { ...exercise, voices: exercise.voices.map((v, i) => (i === active ? { ...voice, events } : v)) },
    eventOf: (event) => origin[event] ?? voice.events.length - 1,
  };
}

/**
 * Dubois' staggered entries (mixtures of syncopes, p. 36-37 and 38-39): the second moving part may rest through the first bar and enter in
 * the second, opening there as its species does; the third one may rest through two bars (four voices, PDF 57, rule 5: the parts enter in
 * succession "as far as possible"; the complete florid example in G major of PDF 61). The number of rest events that fill whole bars at the
 * start of `voice`, and of those bars, when as many other moving voices have entered before it as there are bars; zeros otherwise.
 */
function lateEntry(exercise: Exercise, mixed: MixedShape, voice: number): { readonly events: number; readonly bars: number } {
  const none = { events: 0, bars: 0 };
  const events = (exercise.voices[voice] as Voice).events;
  const length = exercise.voices.find((v) => v.role === 'cantusFirmus')?.events.length ?? 0;
  let time = 0;
  let last = none;
  for (const [index, event] of events.entries()) {
    if (event.kind !== 'rest') break;
    time += event.duration.numerator / event.duration.denominator;
    if (Math.abs(time - Math.round(time)) < 1e-9 && events[index + 1]?.kind === 'rest') last = { events: index + 1, bars: Math.round(time) };
  }
  if (last.bars === 0 || length < last.bars + 2) return none;
  const entered = mixed.moving.filter((m) => {
    const other = exercise.voices[m.active] as Voice;
    return m.active !== voice && other.events.some((event, index) => event.kind === 'note' && startOf(other, index) < last.bars - 1e-9);
  });
  return entered.length >= last.bars ? last : none;
}

/**
 * The opening rule of a moving part in a mixture, except for a part that enters late (after a whole bar of rest, another moving part having
 * begun): it enters inside the harmony (Dubois, fifth species in three voices, PDF 45, the example in F major: the minim part enters on G
 * over E, a tenth).
 */
function openingOf(exercise: Exercise, mixed: MixedShape, m: MultiSpeciesShape): Violation[] {
  if (lateEntry(exercise, mixed, m.active).bars > 0) return [];
  // crotchets with syncopes: the third is allowed, "quite exceptionally", for the difficulty of the species (PDF 42, note 1)
  const third = (v: Violation) => simpleOf(Number(v.params.number)) === 3 && m.species === 3 && mixed.moving.some((other) => other.species === 4);
  return speciesStartOf(exercise, m).map((v) => (third(v) ? { ...v, severity: 'remark' as const } : v));
}

const simpleOf = (number: number): number => ((number - 1) % 7) + 1;

/**
 * Two florid parts: no more than three thirds or three sixths in a row between them (Dubois, fifth species in three voices, rule 2, PDF
 * 44), counted wherever one of them strikes a note, as in two voices: none of his examples has more than three. From four voices the
 * rule is softened (PDF 49, note 1): a remark.
 */
function floridImperfects(exercise: Exercise, a: number, b: number): Violation[] {
  const upper = exercise.voices[a] as Voice;
  const lower = exercise.voices[b] as Voice;
  const strikes = (voice: Voice): number[] =>
    voice.events.flatMap((event, i) => {
      const before = voice.events[i - 1];
      return event.kind === 'note' && !(before?.kind === 'note' && before.tiedToNext) ? [startOf(voice, i)] : [];
    });
  const indexAt = (voice: Voice, time: number) => voice.events.reduce((found, _event, i) => (startOf(voice, i) <= time + 1e-9 ? i : found), 0);
  const times = [...new Set([...strikes(upper), ...strikes(lower)])].sort((x, y) => x - y);
  const found: Violation[] = [];
  let run: number[] = [];
  let number = 0;
  const close = () => {
    if (run.length > 3 && (number === 3 || number === 6)) {
      const notes = run.flatMap((time) => [{ voiceIndex: a, eventIndex: indexAt(upper, time) }, { voiceIndex: b, eventIndex: indexAt(lower, time) }]);
      found.push(violation('consecutiveImperfect', exercise.voices.length >= 4 ? 'remark' : 'error', notes, { number, count: run.length }));
    }
  };
  for (const time of times) {
    const x = soundingAt(upper, time);
    const y = soundingAt(lower, time);
    const now = x && y ? simpleNumber(intervalBetween(y, x)) : 0;
    if (now !== number) {
      close();
      run = [];
      number = now;
    }
    run.push(time);
  }
  close();
  return found;
}

/** The chords at the semibreve, every moving voice reduced to its chord note, judged by the first-species rules for more voices. */
function mixedChordFindings(exercise: Exercise, mixed: MixedShape): Violation[] {
  const judge = (choice: readonly (number | undefined)[]): Violation[] | undefined => {
    let chords = exercise;
    const eventOf = new Map<number, (bar: number) => number>();
    for (const [index, m] of mixed.moving.entries()) {
      const reduced = chordExercise(chords, m.active, kitOf(m).perBar, m.species, choice[index]);
      if (!reduced) return undefined;
      chords = reduced.chords;
      eventOf.set(m.active, reduced.eventOf);
    }
    const all = tonalMultiRules(exercise.voices.length as 3 | 4).flatMap((rule) => rule(chords));
    const mapped = remap(all, exercise.voices.map((_v, index) => index), (voice, event) => eventOf.get(voice)?.(event) ?? event);
    // a dissonance between two moving voices is judged by time, by the rules for two moving lines (`pairFindings`): their chord notes
    // need not sound together (a syncope part's chord note is on the weak half, a crotchet part's on the downbeat)
    const between = (v: Violation) => v.ruleId === 'dissonance' && v.notes.every((n) => eventOf.has(n.voiceIndex));
    return withoutOwnLines(mapped, (voice) => eventOf.has(voice)).filter((v) => !between(v));
  };
  // every combination of the moving voices' penultimate notes (two moving voices: a few readings)
  let choices: (number | undefined)[][] = [[]];
  for (const m of mixed.moving) {
    const options = [undefined, ...penultimateNotes(exercise, m.active)];
    choices = choices.flatMap((choice) => options.map((option) => [...choice, option]));
  }
  return withBarCadence(exercise, mixed.moving.map((m) => m.active), bestReading(choices.map(judge)));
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

/** The note of a voice at an event index, if it is a note. */
function noteAt(exercise: Exercise, voiceIndex: number, eventIndex: number): Pitch | undefined {
  const event = exercise.voices[voiceIndex]?.events[eventIndex];
  return event?.kind === 'note' ? event.pitch : undefined;
}

/** A note reached and left by step in the same direction. */
function isPassing(exercise: Exercise, voiceIndex: number, eventIndex: number): boolean {
  const before = noteAt(exercise, voiceIndex, eventIndex - 1);
  const note = noteAt(exercise, voiceIndex, eventIndex);
  const after = noteAt(exercise, voiceIndex, eventIndex + 1);
  if (!before || !note || !after) return false;
  const into = directionBetween(before, note);
  return isStep(intervalBetween(before, note)) && isStep(intervalBetween(note, after)) && into !== 'unison' && into === directionBetween(note, after);
}

/**
 * Dubois' mixture of minims and crotchets (three voices, rule 4, p. 30-31): between the minim part and the crotchet part, a dissonance
 * struck by both at once is good when they move in contrary motion, by step at least in the crotchet part, or when both notes are passing
 * notes; never in contact of a second (a seventh or a ninth only). Rule 7: the minim part may enter a ninth from the crotchets (not a
 * second). A relation that is not struck at once (one note held while the other moves) is not restricted: each part answers only to the
 * cantus firmus (also the tied minim of the penultimate bar, judged as a suspension against the cantus firmus). Rule 2: fifths or octaves separated by a change of chord (an attack of another moving voice at a minim between them) are
 * not faults; fifths by contrary motion between the strong beats are allowed, except between the outer voices.
 */
function mixtureLicence(exercise: Exercise, mixed: MixedShape, v: Violation): boolean {
  const speciesOf = new Map(mixed.moving.map((m) => [m.active, m.species] as const));
  const voices = [...new Set(v.notes.map((n) => n.voiceIndex))];
  const noFlorid = mixed.moving.every((m) => m.species >= 2 && m.species <= 4);
  const start = (n: { voiceIndex: number; eventIndex: number }) => startOf(exercise.voices[n.voiceIndex] as Voice, n.eventIndex);
  // with a florid part (fifth species in three voices, second and third manner; rule 9 keeps the earlier rules): a relation that is not
  // struck at once is not restricted, each part answering to the cantus firmus (PDF 46, the second manner in B minor: C sharp passing under
  // the held D, then B against the held C sharp), and the seventh chord of the syncopes may be used (E, G sharp under the held D)
  // the mixtures of the fifth species (PDF 47: semibreves, crotchets and a florid part; semibreves, syncopes and a florid part) "present no
  // greater difficulty than the preceding ones": what is not about the florid part itself falls through to the licences of those mixtures
  // (the syncopes' held fifths, their minor sixth, the direct fifth of the lower parts, two chords in the penultimate bar; rule 2's fifths)
  const between = voices.length === 2 && voices.every((index) => speciesOf.has(index));
  if (exercise.voices.length >= 4 && fourVoiceLicence(exercise, mixed, voices, v)) return true;
  if (!noFlorid && between) {
    if (v.ruleId === 'weakBeatDissonance' || v.ruleId === 'syncopation' || v.ruleId === 'unusualSuspension') return true;
    if (v.ruleId === 'parallelFifths' && Number(v.params.distance ?? 0) >= 1 && passingIntoHeld(exercise, v)) return true;
  }
  if (!noFlorid && between && v.ruleId === 'dissonance' && v.params.reason === 'together') {
    if (seventhChordAt(exercise, Math.max(...v.notes.map(start)))) return true;
    // a note taken again an octave away is the same note, held (PDF 47, the second manner in B minor with the florid bass: E5-E4 over F sharp)
    const retaken = v.notes.some((n) => {
      const before = noteAt(exercise, n.voiceIndex, n.eventIndex - 1);
      const note = noteAt(exercise, n.voiceIndex, n.eventIndex);
      return before !== undefined && note !== undefined && octaveLeap(before, note);
    });
    if (retaken) return true;
    // the shorter note is the faster part (PDF 47, same example, bar 4: C sharp over B, contrary motion, the bass by step)
    const length = (index: number, eventIndex: number) => {
      const event = exercise.voices[index]?.events[eventIndex];
      return event ? event.duration.denominator / event.duration.numerator : 0;
    };
    return togetherLicence(exercise, voices, v, length);
  }
  // mixtures with syncopes (p. 36-39): a fifth or octave made with the held (tied) note of the syncope part does not make separated
  // fifths or octaves with another one, the syncope part not moving into it (in the fourth species the struck notes are what counts)
  if ((v.ruleId === 'parallelFifths' || v.ruleId === 'parallelOctaves') && Number(v.params.distance ?? 0) >= 1 && v.notes.length >= 4 && voices.length === 2 && voices.every((index) => speciesOf.has(index))) {
    const held = (pair: readonly { voiceIndex: number; eventIndex: number }[]) => {
      const time = Math.max(...pair.map(start));
      return pair.some((n) => {
        if (speciesOf.get(n.voiceIndex) !== 4) return false;
        const before = (exercise.voices[n.voiceIndex] as Voice).events[n.eventIndex - 1];
        return start(n) < time - 1e-9 || (before?.kind === 'note' && before.tiedToNext);
      });
    };
    if (held(v.notes.slice(0, 2)) || held(v.notes.slice(2, 4))) return true;
  }
  // the minor sixth of the crotchet part is used "for as long as the same chord lasts" (p. 13, rule 3): with syncopes the chord lasts over
  // the bar line while the syncope part holds its note, both notes of the sixth consonant with it (p. 38, the first example)
  if (v.ruleId === 'sixthAcrossBar' && v.notes.length === 2) {
    const [a, b] = v.notes.map((n) => noteAt(exercise, n.voiceIndex, n.eventIndex));
    const bar = start(v.notes[1]!);
    return mixed.moving.some((m) => {
      if (m.species !== 4) return false;
      const voice = exercise.voices[m.active] as Voice;
      const index = voice.events.findIndex((_e, i) => Math.abs(startOf(voice, i) - bar) < 1e-9);
      const held = noteAt(exercise, m.active, index);
      const before = voice.events[index - 1];
      return held !== undefined && before?.kind === 'note' && before.tiedToNext && a !== undefined && b !== undefined &&
        [a, b].every((p) => isConsonance(intervalBetween(midi(p) < midi(held) ? p : held, midi(p) < midi(held) ? held : p)));
    });
  }
  // mixtures with syncopes (p. 36, footnote): a direct fifth between the two lower parts is tolerated, "the rigour diminishing as the
  // difficulty grows" (so also with crotchets and syncopes)
  if (v.ruleId === 'hiddenFifths' && mixed.moving.some((m) => m.species === 4)) {
    const n = exercise.voices.length;
    if (voices.length === 2 && voices.includes(n - 1) && voices.includes(n - 2)) return true;
  }
  // the syncope tied into the penultimate bar resolves at its half, so the crotchets there change chord with it, two and two (p. 39, the
  // sixth combination: the bass F, D, then G, G under C resolving to B natural); the rule of one chord is for a bar of crotchets alone
  if (v.ruleId === 'chordsInBar' && v.params.reason === 'penultimate') {
    const bars = exercise.voices.find((voice) => voice.role === 'cantusFirmus')?.events.length ?? 0;
    const unit = cantusUnit(exercise);
    return mixed.moving.some((m) => {
      // a florid part may hold that syncope (four voices, PDF 60, the example in C major with two florid parts), a minim long
      if (m.species !== 4 && m.species !== 5) return false;
      const voice = exercise.voices[m.active] as Voice;
      const index = voice.events.findIndex((_e, i) => Math.abs(startOf(voice, i) - (bars - 2) * unit) < 1e-9);
      const before = voice.events[index - 1];
      const held = voice.events[index];
      if (!held || Math.abs(held.duration.numerator / held.duration.denominator - unit / 2) > 1e-9) return false;
      return index > 0 && before?.kind === 'note' && before.tiedToNext;
    });
  }
  // crotchets and syncopes (p. 38, rule 2): fifths and octaves between the crotchets and a semibreve voice are tolerated when two or three
  // crotchets lie between them, except from the first or second crotchet of a bar to the first of the next (the second on a downbeat)
  if ((v.ruleId === 'separatedFifths' || v.ruleId === 'separatedOctaves') && v.notes.length >= 4 && !v.params.diminished) {
    const kinds = new Set(mixed.moving.map((m) => m.species));
    const crotchets = voices.filter((index) => speciesOf.get(index) === 3);
    if (kinds.has(3) && kinds.has(4) && voices.length === 2 && crotchets.length === 1 && voices.some((index) => !speciesOf.has(index))) {
      const unit = cantusUnit(exercise);
      const t1 = Math.max(start(v.notes[0]!), start(v.notes[1]!));
      const t2 = Math.max(start(v.notes[2]!), start(v.notes[3]!));
      const between = Math.round((t2 - t1) / (unit / 4)) - 1;
      const downbeat = Math.abs(t2 / unit - Math.round(t2 / unit)) < 1e-9;
      if ((between === 2 || between === 3) && !downbeat) return true;
    }
  }
  if (v.ruleId === 'separatedFifths' || v.ruleId === 'separatedOctaves') return changeOfChord(exercise, mixed, v) || wholeBarApart(exercise, v);
  if (v.ruleId === 'antiparallelPerfects') {
    const outer = voices.includes(0) && voices.includes(exercise.voices.length - 1);
    const strong = v.notes.every((n) => Math.abs(start(n) * 2 - Math.round(start(n) * 2)) < 1e-9);
    const [, , x, y] = v.notes;
    const p = x && noteAt(exercise, x.voiceIndex, x.eventIndex);
    const q = y && noteAt(exercise, y.voiceIndex, y.eventIndex);
    const fifths = p !== undefined && q !== undefined && simpleNumber(intervalBetween(q, p)) === 5;
    return !outer && strong && fifths;
  }
  // the clashes: only between the two moving voices
  if (voices.length !== 2 || !voices.every((index) => speciesOf.has(index))) return false;
  // one note held: a passing or neighbour note, or the tied minim of the penultimate bar (judged as a suspension against the cantus firmus)
  if (v.ruleId === 'weakBeatDissonance' || v.ruleId === 'syncopation' || v.ruleId === 'unusualSuspension') return true;
  if (v.ruleId !== 'dissonance' || v.params.reason !== 'together') return false;
  // with syncopes, a seventh chord (p. 36, rule 3): the fifth combination of p. 39, bar 6 (the bass A flat under D and F)
  if (mixed.moving.some((m) => m.species === 4) && seventhChordAt(exercise, Math.max(...v.notes.map(start)))) return true;
  return togetherLicence(exercise, voices, v, (index) => (speciesOf.get(index) === 3 ? 4 : 2)); // notes per bar: minims (species 2 and 4) or crotchets
}

/** What Dubois' mixtures and florid counterpoint in four voices allow beyond three (PDF 57-62). */
function fourVoiceLicence(exercise: Exercise, mixed: MixedShape, voices: readonly number[], v: Violation): boolean {
  const last = exercise.voices.length - 1;
  const outer = voices.includes(0) && voices.includes(last);
  if (crotchetsApart(exercise, v)) return true;
  // rule 2: fifths and octaves separated by a change of chord are no faults, those of the syncopes included (PDF 58, C minor, bars 4-5)
  const parallel = (v.ruleId === 'parallelFifths' || v.ruleId === 'parallelOctaves') && (v.params.suspension !== undefined || Number(v.params.distance ?? 0) >= 1);
  if (parallel && changeOfChord(exercise, mixed, v)) return true;
  if (!outer && voices.length === 2 && voices.some((index) => isFlorid(exercise, index) && heldIntoPerfect(exercise, index, voices.find((i) => i !== index)!, v))) return true;
  // no direct motion into a note that follows a rest (PDF 61, C major, bar 8: the soprano's G after a crotchet rest, the bass on C)
  if (HIDDEN.includes(v.ruleId) && restBetween(exercise, voices, v)) return true;
  const shape = mixed.moving.find((m) => m.active === last) ?? mixed.moving[0]!;
  if (finalOctaveTolerated(exercise, shape, v)) return true;
  if (diminishedTritone(exercise, voices, v)) return true;
  // the seventh chord of the syncopes (three voices, p. 36, rule 3) with a held note falling a step (PDF 61, G major, bar 6)
  if (v.ruleId === 'dissonance' && v.params.reason === 'downbeat') {
    const time = Math.max(...v.notes.map((n) => startOf(exercise.voices[n.voiceIndex] as Voice, n.eventIndex)));
    return seventhChordAt(exercise, time) && voices.some((index) => fallsFromTie(exercise, index, time));
  }
  return false;
}

/** The voice holds at `time` a note tied from before and leaves it by a step down. */
function fallsFromTie(exercise: Exercise, index: number, time: number): boolean {
  const voice = exercise.voices[index] as Voice;
  const at = voice.events.findIndex((_event, i) => Math.abs(startOf(voice, i) - time) < 1e-9);
  const before = voice.events[at - 1];
  const held = noteAt(exercise, index, at);
  const after = noteAt(exercise, index, at + 1);
  if (before?.kind !== 'note' || !before.tiedToNext || !held || !after) return false;
  return isStep(intervalBetween(held, after)) && directionBetween(held, after) === 'descending';
}

/** One of the voices rests between its two notes of a finding. */
function restBetween(exercise: Exercise, voices: readonly number[], v: Violation): boolean {
  return voices.some((index) => {
    const events = v.notes.filter((n) => n.voiceIndex === index).map((n) => n.eventIndex);
    return (exercise.voices[index] as Voice).events.slice(Math.min(...events), Math.max(...events)).some((event) => event.kind === 'rest');
  });
}

/**
 * A tritone between two upper voices, both notes of it in the diminished 6 chord of the first beat of the bar: the chord lasts through the
 * bar while the other parts pass (PDF 58, B flat minor, bar 3: C over G flat over the bass E flat, D flat), and a syncope held into it
 * that falls a step is no part of it (C minor, bar 8: D and A flat over F, C held and falling to B natural).
 */
function diminishedTritone(exercise: Exercise, voices: readonly number[], v: Violation): boolean {
  if (v.ruleId !== 'dissonance' && v.ruleId !== 'syncopation' && v.ruleId !== 'weakBeatDissonance') return false;
  if (voices.length !== 2 || voices.includes(bassOf(exercise))) return false;
  const [a, b] = voices.map((index) => v.notes.find((n) => n.voiceIndex === index)!);
  const x = a && noteAt(exercise, a.voiceIndex, a.eventIndex);
  const y = b && noteAt(exercise, b.voiceIndex, b.eventIndex);
  if (!a || !b || !x || !y || !isTritone(x, y)) return false;
  const unit = cantusUnit(exercise);
  const time = Math.max(...[a, b].map((n) => startOf(exercise.voices[n.voiceIndex] as Voice, n.eventIndex)));
  const bar = Math.floor(time / unit + 1e-9) * unit;
  const chord = exercise.voices.flatMap((voice, index) => {
    const pitch = soundingAt(voice, bar);
    return !pitch || (!voices.includes(index) && index !== bassOf(exercise) && fallsFromTie(exercise, index, bar)) ? [] : [pitch];
  });
  const classes = new Set(chord.map((pitch) => ((midi(pitch) % 12) + 12) % 12));
  return chord.length >= 3 && isDiminishedSix(chord) && [x, y].every((pitch) => classes.has(((midi(pitch) % 12) + 12) % 12));
}

/**
 * Two fifths between the two moving voices with notes between them, the second made off the first beat by a passing note of one voice
 * against a note the other already holds: the fifth is saved as in Dubois' crotchets (a fifth off the first beat that is a passing note,
 * `separatedPerfects`), the held note having been struck against another interval (first manner with minims and the florid bass, the
 * example in D minor of PDF 45, bar 6: A over D, then D struck over F and the bass passing through G).
 */
function passingIntoHeld(exercise: Exercise, v: Violation): boolean {
  if (v.notes.length < 4) return false;
  const [c, d] = [v.notes[2]!, v.notes[3]!];
  const start = (n: { voiceIndex: number; eventIndex: number }) => startOf(exercise.voices[n.voiceIndex] as Voice, n.eventIndex);
  const later = start(c) > start(d) + 1e-9 ? c : start(d) > start(c) + 1e-9 ? d : undefined;
  if (!later) return false;
  const time = start(later);
  if (Math.abs(time - Math.round(time)) < 1e-9) return false;
  const [before, note, after] = [-1, 0, 1].map((k) => noteAt(exercise, later.voiceIndex, later.eventIndex + k));
  if (!before || !note || !after) return false;
  const up = comparePitch(before, note) < 0;
  return isStep(intervalBetween(before, note)) && isStep(intervalBetween(note, after)) && up === comparePitch(note, after) < 0;
}

/**
 * Rule 6 of the mixture of minims and crotchets (PDF 35): in the mixtures one may depart from the rule that a change of position does not
 * destroy fifths and octaves "when they are separated by a whole bar". Read as: the second comes a whole bar after the first, off the first
 * beat (two on consecutive first beats stay the fault of every species). The fifth species keeps the rules of the mixtures (rule 9): the
 * first manner with minims and the florid middle part in F major of PDF 45, bars 10-11, G over G, then C over C, on the third beats.
 */
function wholeBarApart(exercise: Exercise, v: Violation): boolean {
  if (v.notes.length < 4) return false;
  const start = (n: { voiceIndex: number; eventIndex: number }) => startOf(exercise.voices[n.voiceIndex] as Voice, n.eventIndex);
  const unit = cantusUnit(exercise);
  const t1 = Math.max(start(v.notes[0]!), start(v.notes[1]!));
  const t2 = Math.max(start(v.notes[2]!), start(v.notes[3]!));
  const downbeat = Math.abs(t2 / unit - Math.round(t2 / unit)) < 1e-9;
  return t2 - t1 >= unit - 1e-9 && !downbeat;
}

/** Rule 2 of the mixtures: fifths or octaves separated by a change of chord (another moving voice strikes a new note at a minim between them). */
function changeOfChord(exercise: Exercise, mixed: MixedShape, v: Violation): boolean {
  if (v.notes.length < 4) return false;
  const voices = [...new Set(v.notes.map((n) => n.voiceIndex))];
  const start = (n: { voiceIndex: number; eventIndex: number }) => startOf(exercise.voices[n.voiceIndex] as Voice, n.eventIndex);
  const t1 = Math.max(start(v.notes[0]!), start(v.notes[1]!));
  const t2 = Math.max(start(v.notes[2]!), start(v.notes[3]!));
  return mixed.moving.some(
    (m) =>
      !voices.includes(m.active) &&
      (exercise.voices[m.active] as Voice).events.some((event, index) => {
        const t = startOf(exercise.voices[m.active] as Voice, index);
        const before = (exercise.voices[m.active] as Voice).events[index - 1];
        const held = before?.kind === 'note' && before.tiedToNext; // a tied note is no new chord
        return event.kind === 'note' && !held && t > t1 + 1e-9 && t < t2 - 1e-9 && Math.abs(t * 2 - Math.round(t * 2)) < 1e-9;
      }),
  );
}

/**
 * Rule 4 of the mixture of minims and crotchets, for a dissonance struck by two moving parts at once: good in contrary motion with the faster
 * part moving by step, or when both notes are passing notes; never a second; the slower part's entry is free (rule 7). `pace` ranks the parts.
 */
function togetherLicence(exercise: Exercise, voices: readonly number[], v: Violation, pace: (index: number, eventIndex: number) => number): boolean {
  if (v.params.number === 2) return false;
  const [a, b] = voices.map((index) => v.notes.find((n) => n.voiceIndex === index)!);
  if (!a || !b) return false;
  const slow = pace(a.voiceIndex, a.eventIndex) <= pace(b.voiceIndex, b.eventIndex) ? a : b;
  const fast = slow === a ? b : a;
  if (!noteAt(exercise, slow.voiceIndex, slow.eventIndex - 1)) return true; // rule 7: the entry
  const motion = (n: typeof a) => {
    const before = noteAt(exercise, n.voiceIndex, n.eventIndex - 1);
    const note = noteAt(exercise, n.voiceIndex, n.eventIndex);
    return before && note ? { direction: directionBetween(before, note), step: isStep(intervalBetween(before, note)) } : undefined;
  };
  const ms = motion(slow);
  const mf = motion(fast);
  if (ms && mf && ms.direction !== 'unison' && mf.direction !== 'unison' && ms.direction !== mf.direction && mf.step) return true;
  return isPassing(exercise, a.voiceIndex, a.eventIndex) && isPassing(exercise, b.voiceIndex, b.eventIndex);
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
      found.push(...openingOf(exercise, mixed, m), ...activeFindings(exercise, m, kit.pair, kit.melody, kit.outerPair, true, movingIndexes));
    }
    for (const [i, a] of mixed.moving.entries()) for (const b of mixed.moving.slice(i + 1)) found.push(...pairFindings(exercise, a.active, b.active), ...(a.species === 5 && b.species === 5 ? floridImperfects(exercise, a.active, b.active) : []));
    // a dotted minim is good against a voice that moves (rule-check.md, S5-2)
    return unique(
      found
        .filter((v) => !acceptedMixedTritone(exercise, v) && v.ruleId !== 'dottedMinim' && !mixtureLicence(exercise, mixed, v) && !seventhCadence(exercise, mixed, v))
        .map((v) => crotchetUnison(exercise, mixed, v)),
    );
  },
];

/**
 * A unison off the downbeat struck by the crotchet part, between two moving voices (no florid one): Dubois' third species tolerates the
 * unison on every crotchet but the first (p. 13, rule 7), without asking that it be left by step; his mixture of crotchets and syncopes
 * strikes it and leaves it by leap (p. 39, the third, fifth and sixth combinations). A remark, as in the third species.
 */
function crotchetUnison(exercise: Exercise, mixed: MixedShape, v: Violation): Violation {
  if (v.ruleId !== 'unisonInMiddle' || v.severity !== 'error' || !v.params.weak) return v;
  const speciesOf = new Map(mixed.moving.map((m) => [m.active, m.species] as const));
  const struck = v.notes.filter((n) => {
    const time = Math.max(...v.notes.map((x) => startOf(exercise.voices[x.voiceIndex] as Voice, x.eventIndex)));
    return Math.abs(startOf(exercise.voices[n.voiceIndex] as Voice, n.eventIndex) - time) < 1e-9;
  });
  if (struck.length !== 1) return v;
  const one = struck[0]!;
  const event = exercise.voices[one.voiceIndex]?.events[one.eventIndex];
  // a florid part striking it with a crotchet, the other moving part holding its note (fifth species in three voices, third manner, the
  // example in B flat minor: F struck by the upper part against the dotted F of the middle part); with four voices also a minim (PDF 61, the
  // example in G major with three florid parts, bar 10: the alto's G under the soprano's semibreve)
  const floridCrotchet = speciesOf.get(one.voiceIndex) === 5 && event !== undefined && event.duration.numerator / event.duration.denominator <= (exercise.voices.length >= 4 ? 0.5 : 0.25);
  const crotchets = mixed.moving.every((m) => m.species >= 2 && m.species <= 4) && speciesOf.get(one.voiceIndex) === 3;
  return crotchets || floridCrotchet ? { ...v, ruleId: 'weakBeatUnison', severity: 'remark', params: { tonal: 1 } } : v;
}

/** The kinds of seventh chord, as semitones above the root: major-minor, minor, half-diminished, diminished, major. */
const SEVENTHS: readonly (readonly number[])[] = [
  [0, 4, 7, 10],
  [0, 3, 7, 10],
  [0, 3, 6, 10],
  [0, 3, 6, 9],
  [0, 4, 7, 11],
];

/**
 * The notes sounding at a time make a seventh chord in root position or in its first or third inversion (Dubois, mixtures with syncopes,
 * p. 36, rule 3: "the seventh chord and its first and third inversions may often be used"), three voices holding three of its notes, the
 * seventh among them.
 */
function seventhChordAt(exercise: Exercise, time: number): boolean {
  const pitches = exercise.voices.flatMap((voice) => {
    const pitch = soundingAt(voice, time);
    return pitch ? [pitch] : [];
  });
  if (pitches.length !== exercise.voices.length) return false;
  const low = pitches.reduce((a, b) => (midi(b) < midi(a) ? b : a));
  const classes = new Set(pitches.map((pitch) => ((midi(pitch) % 12) + 12) % 12));
  if (classes.size < 3) return false;
  for (let root = 0; root < 12; root += 1) {
    for (const kind of SEVENTHS) {
      const tones = kind.map((step) => (root + step) % 12);
      if (![...classes].every((c) => tones.includes(c)) || !classes.has(tones[3]!)) continue;
      const bass = ((midi(low) % 12) + 12) % 12;
      if ([tones[0], tones[1], tones[3]].includes(bass)) return true;
    }
  }
  return false;
}

/**
 * Mixtures with syncopes (p. 36, rule 3, kept in the later mixtures): the seventh chord and its first and third inversions may be used,
 * so the cadence chord may be the dominant seventh with a note left out (three voices), e.g. the leading tone in the bass with the
 * second and fourth degrees above it (p. 38, the first example): it holds the leading tone and the seventh. Measured on the notes that
 * sound in the penultimate bar from the bass's last note on.
 */
function seventhCadence(exercise: Exercise, mixed: MixedShape, v: Violation): boolean {
  if (v.ruleId !== 'multiCadence' || v.severity !== 'error' || (v.params.reason !== 'notDominant' && v.params.reason !== 'incomplete')) return false;
  if (!mixed.moving.some((m) => m.species === 4)) return false;
  return seventhCadenceChord(exercise);
}

/** The notes of the penultimate bar from the bass's last note on make the dominant seventh with the leading tone or the dominant in the bass. */
function seventhCadenceChord(exercise: Exercise): boolean {
  const bars = exercise.voices.find((voice) => voice.role === 'cantusFirmus')?.events.length ?? 0;
  const unit = cantusUnit(exercise);
  const bassVoice = exercise.voices[bassOf(exercise)] as Voice;
  const end = (bars - 1) * unit;
  let bassIndex = -1;
  bassVoice.events.forEach((event, index) => {
    if (event.kind === 'note' && startOf(bassVoice, index) < end - 1e-9) bassIndex = index;
  });
  const bass = noteAt(exercise, bassOf(exercise), bassIndex);
  if (!bass) return false;
  const from = Math.max(startOf(bassVoice, bassIndex), (bars - 2) * unit);
  const degrees = new Set<number>();
  for (const voice of exercise.voices) {
    let t = 0;
    for (const event of voice.events) {
      const next = t + event.duration.numerator / event.duration.denominator;
      if (event.kind === 'note' && next > from + 1e-9 && t < end - 1e-9) degrees.add(degreeAboveTonic(exercise, event.pitch));
      t = next;
    }
  }
  const bassDegree = degreeAboveTonic(exercise, bass);
  return [7, 11].includes(bassDegree) && degrees.has(11) && degrees.has(5) && [...degrees].every((d) => [2, 5, 7, 11].includes(d));
}

/**
 * The chords written so far (one note per voice per bar) for the generator of mixed species: the first-species rules for more voices,
 * without what concerns only a moving voice's own line (its chord note is judged there only by the rules in `CHORD_KEEP`).
 */
export const tonalMixedChordPrefix = (moving: readonly number[]): Rule => (chords) =>
  withoutOwnLines(tonalMultiPrefix(chords.voices.length as 3 | 4).flatMap((rule) => rule(chords)), (voice) => moving.includes(voice));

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
      found.push(...openingOf(exercise, mixed, m), ...activeFindings(exercise, m, kit.prefixPair, kit.prefixMelody, [], true, movingIndexes));
    }
    for (const [i, a] of mixed.moving.entries()) for (const b of mixed.moving.slice(i + 1)) found.push(...pairFindings(exercise, a.active, b.active), ...(a.species === 5 && b.species === 5 ? floridImperfects(exercise, a.active, b.active) : []));
    return unique(found.filter((v) => !acceptedMixedTritone(exercise, v) && !open(v) && !mixtureLicence(exercise, mixed, v)));
  };
};
