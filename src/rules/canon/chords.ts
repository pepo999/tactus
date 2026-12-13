/**
 * The chords of a canon in three or four voices: from the bar where the last voice has entered, the notes sounding on each
 * downbeat are sorted by pitch (the highest first, the real bass last) and judged as a first species exercise in more voices:
 * doubling, spacing, incomplete chords, the closing chord and the cadence (sheet K and O of the tonal rule sheet). The motion between
 * chords is judged by the pair rules, which follow the real voices when they cross. Findings are mapped back to the notes
 * that sound.
 */
import { counterpoint, duration, midi, note, type Exercise, type Pitch } from '../../core';
import { canonLayoutN } from '../../core';
import {
  tonalChordDoubling,
  tonalFifthDoubled,
  tonalIncompleteChords,
  tonalMiddleVoiceHigh,
  tonalMultiCadence,
  tonalMultiClosing,
  tonalMultiPerfectInMiddle,
  tonalOuterSpacing,
  tonalUpperSpacing,
} from '../tonal/multivoice';
import type { NoteRef, Rule, Violation } from '../types';
import { unique } from '../multiSpecies';
import { BAR, eventStarts, lengthOf } from './clock';

interface Sonorities {
  readonly view: Exercise;
  /** `refs[chord][rank]`: the event that sounds the note of that rank of the chord (rank 0 = highest). */
  readonly refs: readonly (readonly NoteRef[])[];
}

const CACHE = new WeakMap<Exercise, Sonorities | undefined>();

function build(exercise: Exercise): Sonorities | undefined {
  const spec = exercise.canon;
  const layout = spec ? canonLayoutN(spec) : undefined;
  if (!spec || !layout) return undefined;
  const voices = exercise.voices.length;
  const firstBar = Math.ceil((layout.followers[layout.followers.length - 1] as { start: number }).start / BAR);
  const lastBar = layout.total / BAR - 1;
  const chords: { pitch: Pitch; ref: NoteRef }[][] = [];
  for (let bar = firstBar; bar <= lastBar; bar++) {
    const time = bar * BAR;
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

/** The chord rules that apply to any number of chords. */
export const canonChordRules: Rule = (exercise) =>
  onChords([tonalChordDoubling, tonalFifthDoubled, tonalIncompleteChords, tonalOuterSpacing, tonalUpperSpacing, tonalMultiPerfectInMiddle, ...(exercise.voices.length === 3 ? [tonalMiddleVoiceHigh] : []), tonalMultiClosing, tonalMultiCadence])(exercise);

/** The chord rules whose findings only grow when a bar is added (for the generator): doubling and spacing. */
export const canonChordsPrefix: Rule = onChords([tonalChordDoubling, tonalOuterSpacing]);
