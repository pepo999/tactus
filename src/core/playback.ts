/**
 * Turns voices into timed notes that a sound player can schedule.
 * Pure data, no audio: the app feeds these events to Tone.js (or anything else).
 * Takes voices, not an exercise, so unfinished work can be played too.
 */
import { addDurations, ZERO, type Duration, type Offset } from './duration';
import { midi, type Pitch } from './pitch';
import type { Voice } from './voice';

/** A sounding note. Start and duration are exact fractions of a whole note. */
export interface PlaybackEvent {
  readonly voiceIndex: number;
  /** MIDI note number (C4 = 60). */
  readonly midi: number;
  /** The spelled pitch, when known (a temperament built on the tonic needs the spelling: G sharp is not A flat). */
  readonly pitch?: Pitch;
  readonly start: Offset;
  readonly duration: Duration;
}

/**
 * The notes to play, ordered by start time. A tied note and the note it is
 * tied to sound once, for their total length. Rests are silent.
 * `voiceIndexes` selects which voices to play (default: all), for example
 * only the counterpoint while the user is working on it.
 */
export function playbackEvents(voices: readonly Voice[], voiceIndexes?: readonly number[]): PlaybackEvent[] {
  const events: PlaybackEvent[] = [];
  voices.forEach((voice, voiceIndex) => {
    if (voiceIndexes && !voiceIndexes.includes(voiceIndex)) return;
    let time: Offset = ZERO;
    let held: { midi: number; pitch: Pitch; start: Offset; duration: Duration } | undefined;
    for (const event of voice.events) {
      if (event.kind === 'rest') {
        time = addDurations(time, event.duration);
        continue;
      }
      held = held
        ? { ...held, duration: addDurations(held.duration, event.duration) }
        : { midi: midi(event.pitch), pitch: event.pitch, start: time, duration: event.duration };
      if (!event.tiedToNext) {
        events.push({ voiceIndex, ...held });
        held = undefined;
      }
      time = addDurations(time, event.duration);
    }
    // A voice never ends on a tie (Voice construction forbids it), so nothing is left held.
  });
  return events.sort((a, b) => a.start.numerator * b.start.denominator - b.start.numerator * a.start.denominator || a.voiceIndex - b.voiceIndex);
}

/** A playback event in seconds, ready for an audio scheduler. */
export interface TimedNote {
  readonly voiceIndex: number;
  readonly midi: number;
  /** The spelled pitch, when the event had one. */
  readonly pitch?: Pitch;
  readonly startSeconds: number;
  readonly durationSeconds: number;
  /** Cents to add to the note's equal-temperament pitch (a temperament's deviation, see `temperNotes`). Absent: none. */
  readonly cents?: number;
}

/** The silence put at the end of a note that is repeated at once by the same voice, so that the two can be told apart (a breath). */
export const REPEAT_GAP_SECONDS = 0.07;
/** The gap is never more than this share of the shortened note. */
const MAX_GAP_SHARE = 0.3;

/**
 * Converts to seconds. `quarterNotesPerMinute` is the usual metronome mark;
 * a whole note is four quarter notes. Floats appear only here, at the audio boundary.
 * When a voice plays the same pitch twice in a row with no silence between, the first note is cut a little
 * short (a breath), or the two would sound like one long note. Unisons between voices are sounded once
 * (see `mergeUnisons`). This applies to every exercise that is played.
 */
export function toSeconds(events: readonly PlaybackEvent[], quarterNotesPerMinute: number): TimedNote[] {
  if (!(quarterNotesPerMinute > 0)) {
    throw new RangeError(`Tempo must be positive, got ${quarterNotesPerMinute}`);
  }
  const secondsPerWholeNote = (4 * 60) / quarterNotesPerMinute;
  const at = (fraction: Offset): number => (fraction.numerator / fraction.denominator) * secondsPerWholeNote;
  const key = (voiceIndex: number, pitch: number, seconds: number): string => `${voiceIndex}:${pitch}:${seconds.toFixed(6)}`;
  const starts = new Set(events.map((event) => key(event.voiceIndex, event.midi, at(event.start))));
  const timed = events.map((event) => {
    const startSeconds = at(event.start);
    const durationSeconds = at(event.duration);
    const repeated = starts.has(key(event.voiceIndex, event.midi, startSeconds + durationSeconds));
    return {
      voiceIndex: event.voiceIndex,
      midi: event.midi,
      ...(event.pitch ? { pitch: event.pitch } : {}),
      startSeconds,
      durationSeconds: repeated ? breathe(durationSeconds) : durationSeconds,
    };
  });
  return mergeUnisons(timed);
}

/** A note cut short by the breath before the same pitch is struck again. */
const breathe = (seconds: number): number => seconds - Math.min(REPEAT_GAP_SECONDS, seconds * MAX_GAP_SHARE);

/**
 * Two voices on the same pitch at the same time would add their identical waves (twice as loud, heavy on the harmonics), so
 * the pitch sounds only once (owner's request). Struck together: one note, as long as the longer. Struck while the other still
 * holds it: the held one stops (with a breath, so the new attack is heard) and the new one lasts at least to where the held one
 * would have ended, so the pitch is not lost early.
 */
function mergeUnisons(notes: readonly TimedNote[]): TimedNote[] {
  const same = 1e-6;
  const sounding = new Map<number, { index: number; end: number }>();
  const out: (TimedNote | undefined)[] = [...notes];
  const order = notes.map((_note, index) => index).sort((a, b) => notes[a]!.startSeconds - notes[b]!.startSeconds || a - b);
  for (const index of order) {
    const note = notes[index]!;
    let end = note.startSeconds + note.durationSeconds;
    const before = sounding.get(note.midi);
    const held = before ? out[before.index] : undefined;
    if (before && held && held.voiceIndex !== note.voiceIndex && note.startSeconds < before.end - same) {
      // Ends a breath apart are the same length, one of them cut short before its voice strikes again: keep the breath.
      end = Math.abs(end - before.end) <= REPEAT_GAP_SECONDS + same ? Math.min(end, before.end) : Math.max(end, before.end);
      if (note.startSeconds - held.startSeconds < same) {
        out[before.index] = { ...held, durationSeconds: end - held.startSeconds };
        out[index] = undefined;
        sounding.set(note.midi, { index: before.index, end });
        continue;
      }
      out[before.index] = { ...held, durationSeconds: breathe(note.startSeconds - held.startSeconds) };
      out[index] = { ...note, durationSeconds: end - note.startSeconds };
    }
    sounding.set(note.midi, { index, end });
  }
  return out.filter((note): note is TimedNote => note !== undefined);
}

/** A silence that is not in the score, as singers breathe at the end of a phrase: `at` is its place in the written music. Both in seconds. */
export interface PhraseBreath {
  readonly at: number;
  readonly seconds: number;
}

/** Two times this close are the same one. */
const SAME_TIME = 1e-4;

/** The notes with the breaths put in: what begins at a breath or after it comes later, a note held across it lasts longer. */
export function withBreaths(notes: readonly TimedNote[], breaths: readonly PhraseBreath[]): TimedNote[] {
  const waited = (seconds: number, atIt: boolean): number =>
    breaths.reduce((sum, { at, seconds: gap }) => sum + (seconds > at + SAME_TIME || (atIt && seconds > at - SAME_TIME) ? gap : 0), 0);
  return notes.map((note) => {
    const end = note.startSeconds + note.durationSeconds;
    const startSeconds = note.startSeconds + waited(note.startSeconds, true);
    return { ...note, startSeconds, durationSeconds: end + waited(end, false) - startSeconds };
  });
}

/** The place in the written music at a moment of the playback; it waits during a breath. */
export function writtenTime(seconds: number, breaths: readonly PhraseBreath[]): number {
  let written = seconds;
  for (const { at, seconds: gap } of [...breaths].sort((a, b) => a.at - b.at)) {
    if (written <= at) break;
    written = Math.max(at, written - gap);
  }
  return written;
}

/** The tempo of playback, in quarter notes per minute (bpm). */
export const MIN_TEMPO = 30;
export const MAX_TEMPO = 240;
export const DEFAULT_TEMPO = 60;

/**
 * The note that the tempo number counts (owner's request: 60 can be kept while the first species counts it on the semibreve, the second on
 * the minim, the third on the crotchet). The stored tempo stays "a number per minute"; the unit says how many quarter notes each one is.
 */
export const TEMPO_UNITS = ['semibreve', 'minim', 'crotchet'] as const;
export type TempoUnit = (typeof TEMPO_UNITS)[number];
export const DEFAULT_TEMPO_UNIT: TempoUnit = 'minim';
const UNIT_QUARTERS: Readonly<Record<TempoUnit, number>> = { semibreve: 4, minim: 2, crotchet: 1 };

export function isTempoUnit(value: unknown): value is TempoUnit {
  return TEMPO_UNITS.includes(value as TempoUnit);
}

/** The highest tempo number that still plays as written when counted on `unit` (a semibreve: 60, a minim: 120, a crotchet: 240). */
export function maxTempoFor(unit: TempoUnit): number {
  return Math.floor(MAX_TEMPO / UNIT_QUARTERS[unit]);
}

/** Quarter notes per minute for a tempo counted on `unit`, kept inside what the player allows (`MAX_TEMPO`). */
export function quarterTempo(tempo: number, unit: TempoUnit): number {
  return Math.min(MAX_TEMPO, Math.max(MIN_TEMPO, Math.round(tempo * UNIT_QUARTERS[unit])));
}

/** A tempo the user typed, made valid: a whole number within the range (anything else gives the default). */
export function clampTempo(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_TEMPO;
  return Math.min(MAX_TEMPO, Math.max(MIN_TEMPO, Math.round(value)));
}
