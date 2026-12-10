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
 * short (a breath), or the two would sound like one long note. This applies to every exercise that is played.
 */
export function toSeconds(events: readonly PlaybackEvent[], quarterNotesPerMinute: number): TimedNote[] {
  if (!(quarterNotesPerMinute > 0)) {
    throw new RangeError(`Tempo must be positive, got ${quarterNotesPerMinute}`);
  }
  const secondsPerWholeNote = (4 * 60) / quarterNotesPerMinute;
  const at = (fraction: Offset): number => (fraction.numerator / fraction.denominator) * secondsPerWholeNote;
  const key = (voiceIndex: number, pitch: number, seconds: number): string => `${voiceIndex}:${pitch}:${seconds.toFixed(6)}`;
  const starts = new Set(events.map((event) => key(event.voiceIndex, event.midi, at(event.start))));
  return events.map((event) => {
    const startSeconds = at(event.start);
    const durationSeconds = at(event.duration);
    const repeated = starts.has(key(event.voiceIndex, event.midi, startSeconds + durationSeconds));
    return {
      voiceIndex: event.voiceIndex,
      midi: event.midi,
      ...(event.pitch ? { pitch: event.pitch } : {}),
      startSeconds,
      durationSeconds: repeated ? durationSeconds - Math.min(REPEAT_GAP_SECONDS, durationSeconds * MAX_GAP_SHARE) : durationSeconds,
    };
  });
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
