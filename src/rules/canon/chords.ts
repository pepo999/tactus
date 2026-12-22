/**
 * The chords of a canon in three or four voices (the given cantus firmus included): from the bar where the last voice has
 * entered, the notes sounding on each downbeat (at the end of the penultimate bar) are sorted by pitch (the highest first, the real bass last) and judged as a first species exercise in more voices:
 * doubling, repetition, spacing, the closing chord and the cadence (docs/dubois-rules-sheet.md). The motion between
 * chords is judged by the pair rules, which follow the real voices when they cross. Findings are mapped back to the notes
 * that sound.
 */
import { counterpoint, duration, midi, note, type Exercise, type Pitch } from '../../core';
import {
  tonalChordDoubling,
  tonalFifthDoubled,
  tonalCrossedPerfects,
  tonalMultiCadence,
  tonalMultiClosing,
  tonalMultiPerfectInMiddle,
  tonalOuterSpacing,
  tonalUpperSpacing,
} from '../tonal/multivoice';
import type { NoteRef, Rule, Violation } from '../types';
import { unique } from '../multiSpecies';
import { barOfCanon, eventStarts, lengthOf } from './clock';

interface Sonorities {
  readonly view: Exercise;
  /** `refs[chord][rank]`: the event that sounds the note of that rank of the chord (rank 0 = highest). */
  readonly refs: readonly (readonly NoteRef[])[];
}

const CACHE = new WeakMap<Exercise, Sonorities | undefined>();

function build(exercise: Exercise): Sonorities | undefined {
  if (!exercise.canon) return undefined;
  const voices = exercise.voices.length;
  const BAR = barOfCanon(exercise);
  // where each voice enters: the start of its first note
  const entries = exercise.voices.map((voice, v) => eventStarts(exercise, v)[Math.max(0, voice.events.findIndex((event) => event.kind === 'note'))] ?? 0);
  const firstBar = Math.ceil(Math.max(...entries) / BAR);
  const total = (exercise.voices[0]?.events ?? []).reduce((sum, event) => sum + lengthOf(event), 0);
  const lastBar = Math.round(total / BAR) - 1;
  const chords: { pitch: Pitch; ref: NoteRef }[][] = [];
  for (let bar = firstBar; bar <= lastBar; bar++) {
    // the chord of a bar is what sounds on its downbeat; in the penultimate bar, the cadence, what sounds at its end
    const time = !exercise.canon.infinite && bar === lastBar - 1 ? (bar + 1) * BAR - 1 : bar * BAR;
    const chord: { pitch: Pitch; ref: NoteRef }[] = [];
    for (let voice = 0; voice < voices; voice++) {
      const events = exercise.voices[voice]?.events ?? [];
      const starts = eventStarts(exercise, voice);
      const index = events.findIndex((event, i) => time >= (starts[i] as number) && time < (starts[i] as number) + lengthOf(event));
      const event = events[index];
      if (event?.kind === 'note') chord.push({ pitch: event.pitch, ref: { voiceIndex: voice, eventIndex: index } });
    }
    if (chord.length === voices) chords.push(chord.sort((x, y) => midi(y.pitch) - midi(x.pitch) || x.ref.voiceIndex - y.ref.voiceIndex));
  }
  if (chords.length === 0) return undefined;
  const view: Exercise = {
    tonality: exercise.tonality,
    voices: Array.from({ length: voices }, (_, rank) => counterpoint(1, chords.map((chord) => note((chord[rank] as { pitch: Pitch }).pitch, duration(1, 1))))),
    source: exercise.source,
  };
  return { view, refs: chords.map((chord) => chord.map((entry) => entry.ref)) };
}

function sonorities(exercise: Exercise): Sonorities | undefined {
  if (!CACHE.has(exercise)) CACHE.set(exercise, build(exercise));
  return CACHE.get(exercise);
}

/** The pitches of the chord sounding at bar `bar` (highest first), for the tests and the generator. */
export const chordsOf = (exercise: Exercise): readonly (readonly NoteRef[])[] => sonorities(exercise)?.refs ?? [];

function onChords(rules: readonly Rule[]): Rule {
  return (exercise) => {
    const made = sonorities(exercise);
    if (!made) return [];
    const found = rules.flatMap((rule) => rule(made.view)).map(
      (v): Violation => ({ ...v, notes: v.notes.map((n) => made.refs[n.eventIndex]?.[n.voiceIndex] ?? n) }),
    );
    return unique(found);
  };
}

/**
 * The chord rules that apply to any number of chords. Not the doubled repetition: two chords here are a bar apart with other notes between
 * them, and Dubois keeps two voices on their notes from bar to bar in all his imitations over a theme.
 */
const MIDDLE: readonly Rule[] = [tonalCrossedPerfects, tonalChordDoubling, tonalFifthDoubled, tonalOuterSpacing, tonalUpperSpacing, tonalMultiPerfectInMiddle];
/** An infinite canon has no close. */
export const canonChordRules: Rule = (exercise) => onChords(exercise.canon?.infinite ? MIDDLE : [...MIDDLE, tonalMultiClosing, tonalMultiCadence])(exercise);
