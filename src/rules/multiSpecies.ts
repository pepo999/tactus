/**
 * Species 2-5 in three and four voices, Fux's way (Gradus ad Parnassum, Latin edition pp. 94-136):
 * ONE voice, the active voice, moves in the species being taught, and the other voices (the
 * cantus firmus and any other counterpoint voice) are in semibreves, first species. The rules here
 * are not new rules: they apply the two-voice rules of the species to the active voice against each
 * other voice, and the first-species rules for more voices (`multivoice.ts`) to the chords the
 * voices make at the semibreve, with the loosenings Fux allows for more parts. Decided by Claude on
 * the owner's delegation, to be reviewed (see CLAUDE.md):
 * - the active voice against the outer voice (or both outer voices) gets the whole set of rules of the species
 *   (opening, closing, penultimate bar, cadence, dissonance, parallels, unisons, melody);
 * - against any other voice only the harmony (dissonance, parallels, unison) is checked, and the
 *   fourth (or diminished fifth) between two upper voices is a consonance, as in first species (p. 117);
 * - a fifth or octave reached by similar motion (hidden) and a unison in the middle are suggestions,
 *   not errors (Fux allows them where unavoidable);
 * - a leap of a third saves two fifths or octaves (p. 94): a remark (owner's decision);
 * - a third in the last chord, "excused by necessity" (p. 96), is a suggestion (owner's decision);
 * - the chords at the semibreve are judged by the first-species rules for more voices (triad, spacing,
 *   crossing, opening, closing and cadence), the penultimate chord taking the weak half of the active voice.
 */
import {
  cantusFirmus,
  cantusFirmusOf,
  comparePitch,
  counterpoint,
  exercise as makeExercise,
  intervalBetween,
  note,
  type Exercise,
  type Pitch,
  type Species,
  type Voice,
} from '../core';
import {
  consecutiveLeaps,
  forbiddenLeap,
  multipleClimax,
  outlinedTritone,
  perfectBySimilarMotion,
  repeatedNote,
  species1Rhythm,
  openingInterval,
  closingInterval,
  voiceCrossing,
  voiceSpacing,
} from './species1';
import {
  consecutiveImperfectDownbeats,
  hiddenPerfectsOnDownbeats,
  leapNotRecoveredSpecies2,
  penultimateBar,
  perfectsOnDownbeats,
  species2Rules,
  subdividedRhythm,
  unisonInMiddleSpecies2,
  downbeatDissonance,
  weakBeatDissonance,
} from './species2';
import { perfectsOnWeakHalves, species4Rhythm, species4Rules, syncopation, weakHalfDissonance } from './species4';
import { finalSuspensionAdvised, perfectsAcrossLigatures, perfectsOnDownbeatsSpecies5, species5Rhythm, species5Rules, weakPositionDissonance } from './species5';
import { perfectsAcrossBar, species3Rules, weakBeatDissonanceSpecies3 } from './species3';
import { multiCadence, multiVoiceRules } from './multivoice';
import { noFinalSuspension } from './tonal/dubois';
import type { NoteRef, Rule, RuleId, Violation } from './types';

/** The voice that moves in the species, and which species it is. */
export interface MultiSpeciesShape {
  readonly species: Exclude<Species, 1>;
  readonly active: number;
}

/**
 * Three or four voices where exactly one counterpoint voice is in species 2-5 and the others are in
 * first species; undefined for anything else (all first species is `multivoice.ts`).
 */
export function multiSpeciesShape(exercise: Exercise): MultiSpeciesShape | undefined {
  if (exercise.voices.length < 3 || exercise.voices.length > 4) return undefined;
  const moving = exercise.voices.flatMap((voice, index) => (voice.role === 'counterpoint' && voice.species !== 1 ? [{ voice, index }] : []));
  const [only] = moving;
  if (moving.length !== 1 || !only || only.voice.role !== 'counterpoint' || only.voice.species === 1) return undefined;
  return { species: only.voice.species, active: only.index };
}

/** Notes per bar of the active voice (species 2: two minims, species 3: four crotchets). */
const perBar = (species: MultiSpeciesShape['species']): number => (species === 3 ? 4 : 2);

// ---------------------------------------------------------------- helpers

/** Violations with their notes moved to the voice numbers of the original exercise. */
export function remap(violations: readonly Violation[], indexes: readonly number[], events?: (voice: number, event: number) => number): Violation[] {
  return violations.map((v) => ({
    ...v,
    notes: v.notes.map((ref): NoteRef => {
      const voiceIndex = indexes[ref.voiceIndex] ?? ref.voiceIndex;
      return { voiceIndex, eventIndex: events ? events(voiceIndex, ref.eventIndex) : ref.eventIndex };
    }),
  }));
}

/** The active voice against one other voice, as a two-voice exercise: the other voice plays the cantus firmus. */
export function pairExercise(exercise: Exercise, active: number, other: number): Exercise {
  const [high, low] = active < other ? [active, other] : [other, active];
  const voices = [high, low].map((index) => {
    const voice = exercise.voices[index] as Voice;
    return index === active ? voice : cantusFirmus(voice.events);
  });
  return makeExercise({ tonality: exercise.tonality, voices, source: exercise.source, ...(exercise.sections ? { sections: exercise.sections } : {}) });
}

const bassOf = (exercise: Exercise) => exercise.voices.length - 1;

/** Index in the active voice of the note that stands for bar `bar` in the chords: the downbeat, but the last note of the bar in the penultimate bar (the cadence). */
function chordEvent(bar: number, bars: number, events: Voice['events'], per: number, species: number, barOf?: readonly number[], held?: HeldPick): number {
  if (species === 5 && barOf && held && bar !== bars - 2) {
    // tonal florid: the note sounding on the downbeat (a tied one too) when it is consonant with the bass, else the first later one that is
    // (the end of a tie is an event of its own, the first of the bar)
    const found = events.findIndex((event, index) => barOf[index] === bar && event.kind === 'note' && held(bar, index));
    if (found >= 0) return found;
  }
  if (species === 5 && barOf) {
    // florid: the first note struck in the bar (not the end of a tie); in the penultimate bar the last note, the cadence
    const inBar = events.flatMap((event, index) => (barOf[index] === bar && event.kind === 'note' ? [index] : []));
    if (bar === bars - 2) return inBar.at(-1) ?? 0;
    return inBar.find((index) => !((events[index - 1] as { tiedToNext?: boolean } | undefined)?.tiedToNext)) ?? inBar[0] ?? 0;
  }
  // fourth species: the downbeat is a tie, maybe dissonant; the chord is the note struck on the weak half (the first note sounding in the first bar)
  if (species === 4) return bar === 0 ? (events[0]?.kind === 'note' ? 0 : 1) : 2 * bar + 1;
  const first = bar === bars - 2 ? per * bar + per - 1 : per * bar;
  return events[first]?.kind === 'note' ? first : first + 1;
}

/** True when a note of the active voice (bar, event index) can stand for the chord of its bar. */
export type HeldPick = (bar: number, index: number) => boolean;

/** The bar each event of a voice falls in (the bars have the length of a cantus firmus note). */
function barsOfEvents(exercise: Exercise, voice: Voice): number[] {
  const unit = cantusFirmusOf(exercise).events[0]?.duration;
  if (!unit) return [];
  let start = 0;
  return voice.events.map((event) => {
    const bar = Math.floor(start + 1e-9);
    start += (event.duration.numerator * unit.denominator) / (event.duration.denominator * unit.numerator);
    return bar;
  });
}

/** The notes the active voice strikes in the penultimate bar (event indexes), the candidates for its chord note there. */
export function penultimateNotes(exercise: Exercise, active: number): number[] {
  const bars = cantusFirmusOf(exercise).events.length;
  const voice = exercise.voices[active] as Voice;
  const barOf = barsOfEvents(exercise, voice);
  return voice.events.flatMap((event, index) => (barOf[index] === bars - 2 && event.kind === 'note' ? [index] : []));
}

/**
 * The exercise with the active voice reduced to one semibreve per bar, to apply the first-species rules for more voices to its chords.
 * `penultimate` chooses the note that stands for the penultimate bar (default: its last note, the cadence). `held` (florid only, the tonal
 * setting) lets a tied or later note stand for a bar: the first note sounding in the bar that it accepts.
 */
export function chordExercise(
  exercise: Exercise,
  active: number,
  per: number,
  species: number,
  penultimate?: number,
  held?: HeldPick,
): { chords: Exercise; eventOf: (bar: number) => number } | undefined {
  const bars = cantusFirmusOf(exercise).events.length;
  const voice = exercise.voices[active] as Voice;
  const barOf = barsOfEvents(exercise, voice);
  const picks = Array.from({ length: bars }, (_, bar) =>
    bar === bars - 1 ? voice.events.length - 1 : bar === bars - 2 && penultimate !== undefined ? penultimate : chordEvent(bar, bars, voice.events, per, species, barOf, held));
  const length = cantusFirmusOf(exercise).events[0]?.duration;
  const pitches = picks.flatMap((index) => {
    const event = voice.events[index];
    return event?.kind === 'note' ? [event.pitch] : [];
  });
  if (!length || pitches.length !== bars) return undefined;
  const reduced = counterpoint(1, pitches.map((pitch) => note(pitch, length)));
  const voices = exercise.voices.map((v, index) => (index === active ? reduced : v));
  return { chords: makeExercise({ tonality: exercise.tonality, voices, source: exercise.source, ...(exercise.sections ? { sections: exercise.sections } : {}) }), eventOf: (bar) => picks[bar] as number };
}

function key(v: Violation): string {
  const notes = v.notes.map((n) => `${n.voiceIndex}.${n.eventIndex}`).sort().join(',');
  return `${v.ruleId}|${v.severity}|${notes}`;
}

export function unique(violations: readonly Violation[]): Violation[] {
  const seen = new Set<string>();
  return violations.filter((v) => {
    const k = key(v);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// ---------------------------------------------------------------- rhythm

/** The active voice has the rhythm of the species (second species: a tie into the penultimate bar is allowed, Fux p. 96); every other voice is in semibreves. */
export const multiSpeciesRhythm = (shape: MultiSpeciesShape): Rule => (exercise) => {
  const others = exercise.voices.map((_v, index) => index).filter((index) => index !== shape.active);
  const first = exercise.voices.map((voice, index) => (index === shape.active ? undefined : voice)).filter((voice): voice is Voice => voice !== undefined);
  const withoutActive = makeExercise({ tonality: exercise.tonality, voices: first, source: exercise.source, ...(exercise.sections ? { sections: exercise.sections } : {}) });
  const base = remap(species1Rhythm(withoutActive), others);
  const cantusIndex = exercise.voices.findIndex((voice) => voice.role === 'cantusFirmus');
  const pair = pairExercise(exercise, shape.active, cantusIndex);
  const own =
    shape.species === 2
      ? subdividedRhythm('species2Rhythm', 2, (index, bars) => index === (bars - 3) * 2 + 1)(pair)
      : shape.species === 3
        ? subdividedRhythm('species3Rhythm', 4)(pair)
        : shape.species === 4
          ? species4Rhythm(pair)
          : species5Rhythm(pair);
  const activeIndexes = [Math.min(shape.active, cantusIndex), Math.max(shape.active, cantusIndex)];
  return [...base, ...remap(own, activeIndexes)];
};

// ---------------------------------------------------------------- the rules

/**
 * Rules of two voices that only make sense for two: opening, closing, spacing and crossing (done on the chords), runs of thirds
 * (natural in the inner parts) and the fifth on the downbeat of the penultimate bar: with more voices another one
 * often has the sixth of the cadence there, and a fifth would clash with it (Fux does not keep it, pp. 96, 123).
 */
const EXCLUDED_IN_MORE_VOICES: readonly Rule[] = [openingInterval, closingInterval, voiceSpacing, voiceCrossing, consecutiveImperfectDownbeats, penultimateBar, hiddenPerfectsOnDownbeats, noFinalSuspension, finalSuspensionAdvised];

/** The rules of the species 2 pair set, with the dissonance rules that accept a tie into the penultimate bar. */
const PAIR_FULL: Readonly<Record<2 | 3 | 4 | 5, readonly Rule[]>> = {
  5: species5Rules.filter((rule) => !EXCLUDED_IN_MORE_VOICES.includes(rule)),
  4: species4Rules.filter((rule) => !EXCLUDED_IN_MORE_VOICES.includes(rule)),
  2: species2Rules
    .map((rule) => (rule === downbeatDissonance ? syncopation : rule === weakBeatDissonance ? weakHalfDissonance : rule))
    .filter((rule) => !EXCLUDED_IN_MORE_VOICES.includes(rule)),
  3: species3Rules.filter((rule) => !EXCLUDED_IN_MORE_VOICES.includes(rule)),
};
const PAIR_HARMONY: Readonly<Record<2 | 3 | 4 | 5, readonly Rule[]>> = {
  5: [syncopation, weakPositionDissonance, perfectsOnDownbeatsSpecies5, perfectsAcrossLigatures, unisonInMiddleSpecies2, perfectBySimilarMotion],
  4: [syncopation, weakHalfDissonance, perfectsOnWeakHalves, unisonInMiddleSpecies2, perfectBySimilarMotion],
  2: [syncopation, weakHalfDissonance, perfectsOnDownbeats, unisonInMiddleSpecies2, perfectBySimilarMotion],
  3: [downbeatDissonance, weakBeatDissonanceSpecies3, perfectsAcrossBar, unisonInMiddleSpecies2, perfectBySimilarMotion],
};
const PAIR_MELODY: readonly Rule[] = [forbiddenLeap, repeatedNote, leapNotRecoveredSpecies2, consecutiveLeaps, outlinedTritone, multipleClimax];

/** A fourth or a diminished fifth: a consonance between two upper voices, the bass supports it. */
const isSupported = (v: Violation) => [4, 5].includes(((Number(v.params.number) - 1) % 7) + 1);

/** Rules for the chords at the semibreve that are about the active voice too (the others are about the other voices only). */
const CHORD_KEEP: readonly RuleId[] = ['openingInterval', 'closingInterval', 'cadence', 'incompleteTriad', 'voiceSpacing', 'voiceCrossing'];

export const multiSpeciesRules = (shape: MultiSpeciesShape): readonly Rule[] => [(exercise) => checkMultiSpecies(exercise, shape)];

function checkMultiSpecies(exercise: Exercise, shape: MultiSpeciesShape): Violation[] {
  const { active } = shape;
  const bass = bassOf(exercise);
  const others = exercise.voices.map((_v, index) => index).filter((index) => index !== active);
  const found: Violation[] = [];

  // 1. the chords at the semibreve
  const reduced = chordExercise(exercise, active, perBar(shape.species), shape.species);
  let cadenceOk = false;
  if (reduced) {
    const mapEvent = (voice: number, event: number) => (voice === active ? reduced.eventOf(event) : event);
    cadenceOk = multiCadence(reduced.chords).length === 0;
    const chordViolations = multiVoiceRules.flatMap((rule) => rule(reduced.chords));
    for (const v of remap(chordViolations, exercise.voices.map((_x, i) => i), mapEvent)) {
      const withActive = v.notes.some((n) => n.voiceIndex === active);
      if (withActive && !CHORD_KEEP.includes(v.ruleId)) continue;
      if (v.ruleId === 'incompleteTriad') {
        if (completedInBar(exercise, active, v)) continue;
        // "the restrictions of this species make it impossible to have a harmony perfect in all parts" (Mann p. 102)
        found.push(shape.species === 4 ? { ...v, severity: 'remark' } : v);
        continue;
      }
      found.push(v);
    }
  }

  // 2. the active voice against each other voice
  const outer = (other: number) => (active === 0 && other === bass) || (active === bass && other === 0);
  const melody = pairExercise(exercise, active, others[0] as number);
  const melodyIndexes = [Math.min(active, others[0] as number), Math.max(active, others[0] as number)];
  found.push(...remap(PAIR_MELODY.flatMap((rule) => rule(melody)), melodyIndexes));
  for (const other of others) {
    const pair = pairExercise(exercise, active, other);
    const indexes = [Math.min(active, other), Math.max(active, other)];
    const rules = (outer(other) ? PAIR_FULL : PAIR_HARMONY)[shape.species];
    let violations = remap(rules.flatMap((rule) => rule(pair)), indexes);
    const touchesBass = active === bass || other === bass;
    violations = violations.filter((v) => !(!touchesBass && (v.ruleId === 'dissonance' || v.ruleId === 'weakBeatDissonance' || v.ruleId === 'syncopation') && isSupported(v)));
    violations = violations.filter((v) => !(v.ruleId === 'cadence' && cadenceOk));
    if (active === bass) violations = violations.filter((v) => !leadingToneInBass(exercise, active, other, v));
    if (other === bass) violations = violations.filter((v) => !preparedOverHeldBass(exercise, active, bass, v));
    found.push(...violations.map((v) => (touchesBass && cadenceOk && intoFinal(exercise, active, v) ? asCadenceRemark(v) : looser(exercise, active, v))));
  }
  return unique(found);
}

/**
 * "The first note of the ligature must always be consonant" only where the bass moves: over a bass that stays, a ligature made of
 * dissonances alone is "not only correct but even very beautiful" (Mann p. 98).
 */
function preparedOverHeldBass(exercise: Exercise, active: number, bass: number, v: Violation): boolean {
  if (v.ruleId !== 'weakBeatDissonance') return false;
  const own = v.notes.find((n) => n.voiceIndex === active);
  const under = v.notes.find((n) => n.voiceIndex === bass);
  const event = own && exercise.voices[active]?.events[own.eventIndex];
  const here = under && exercise.voices[bass]?.events[under.eventIndex];
  const after = under && exercise.voices[bass]?.events[under.eventIndex + 1];
  return event?.kind === 'note' && event.tiedToNext && here?.kind === 'note' && after?.kind === 'note' && comparePitch(here.pitch, after.pitch) === 0;
}

/**
 * The bass syncope of the cadence (2-3 with the cantus firmus) resolves onto the leading tone, and Fux puts a diminished fifth over it
 * (three voices, second species, third model: G over D, C sharp): only in the penultimate bar.
 */
function leadingToneInBass(exercise: Exercise, active: number, other: number, v: Violation): boolean {
  if (v.ruleId !== 'weakBeatDissonance' && v.ruleId !== 'syncopation' && v.ruleId !== 'dissonance') return false;
  const penultimate = cantusFirmusOf(exercise).events.length - 2;
  if (!v.notes.some((n) => n.voiceIndex === other) || v.notes.some((n) => n.voiceIndex === other && n.eventIndex !== penultimate)) return false;
  const above = exercise.voices[other]?.events[penultimate];
  const under = exercise.voices[active]?.events.at(-2);
  if (above?.kind !== 'note' || under?.kind !== 'note') return false;
  const interval = intervalBetween(above.pitch, under.pitch);
  return interval.quality === 'diminished' && ((interval.number - 1) % 7) + 1 === 5;
}

/** The notes of the moving voice complete, during the bar, the chord that its chord note leaves without a third or a fifth (or sixth). */
function completedInBar(exercise: Exercise, active: number, v: Violation): boolean {
  const bar = v.notes.find((n) => n.voiceIndex !== active)?.eventIndex;
  const bass = bassOf(exercise);
  const barOf = barsOfEvents(exercise, exercise.voices[active] as Voice);
  const moving = (exercise.voices[active] as Voice).events.flatMap((event, index) => (barOf[index] === bar && event.kind === 'note' ? [event.pitch] : []));
  const held = exercise.voices.flatMap((voice, index) => {
    const event = index === active || bar === undefined ? undefined : voice.events[bar];
    return event?.kind === 'note' ? [{ index, pitch: event.pitch }] : [];
  });
  const complete = (low: Pitch, others: readonly Pitch[]): boolean => {
    const numbers = new Set(others.map((pitch) => ((intervalBetween(pitch, low).number - 1) % 7) + 1));
    return numbers.has(3) && (numbers.has(5) || numbers.has(6));
  };
  const low = held.find((entry) => entry.index === bass)?.pitch;
  if (low) return complete(low, [...held.map((entry) => entry.pitch), ...moving]);
  return moving.some((pitch) => complete(pitch, held.map((entry) => entry.pitch)));
}

const PERFECT_MOTION: readonly RuleId[] = ['parallelFifths', 'parallelOctaves', 'hiddenFifths', 'hiddenOctaves'];

/** The violation is about the last note of the active voice. */
function intoFinal(exercise: Exercise, active: number, v: Violation): boolean {
  const last = (exercise.voices[active]?.events.length ?? 0) - 1;
  return PERFECT_MOTION.includes(v.ruleId) && v.notes.some((n) => n.voiceIndex === active && n.eventIndex === last);
}

/** Into a correct cadence, perfect-to-perfect motion with the bass is accepted by Fux "because it cannot be otherwise" (p. 86): a remark, as in first species. */
function asCadenceRemark(v: Violation): Violation {
  return { ...v, severity: 'remark', params: { ...v.params, cadence: 1 } };
}

/** Fux is looser with more parts: hidden fifths and octaves and a unison in the middle are suggestions, and a leap of a third saves parallel fifths or octaves (p. 94). */
function looser(exercise: Exercise, active: number, v: Violation): Violation {
  if (v.ruleId === 'hiddenFifths' || v.ruleId === 'hiddenOctaves' || (v.ruleId === 'unisonInMiddle' && v.severity === 'error')) {
    return { ...v, severity: 'suggestion' };
  }
  if ((v.ruleId === 'parallelFifths' || v.ruleId === 'parallelOctaves') && v.params.downbeats === 1 && v.params.weak === undefined) {
    const own = v.notes.filter((n) => n.voiceIndex === active).map((n) => n.eventIndex);
    const events = exercise.voices[active]?.events ?? [];
    const between = events.slice(Math.min(...own), Math.max(...own) + 1);
    const leapOfThird = between.some((from, i) => {
      const to = between[i + 1];
      return from.kind === 'note' && to?.kind === 'note' && intervalBetween(from.pitch, to.pitch).number === 3;
    });
    if (leapOfThird) return { ...v, ruleId: 'perfectsSavedByLeap', severity: 'remark', params: { fifth: v.ruleId === 'parallelFifths' ? 1 : 0, third: 1 } };
  }
  return v;
}

