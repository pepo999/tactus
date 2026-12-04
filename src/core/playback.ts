/**
 * Turns voices into timed notes that a sound player can schedule.
 * Pure data, no audio: the app feeds these events to Tone.js (or anything else).
 * Takes voices, not an exercise, so unfinished work can be played too.
 */
import { addDurations, ZERO, type Duration, type Offset } from './duration';
import { midi } from './pitch';
import type { Voice } from './voice';

/** A sounding note. Start and duration are exact fractions of a whole note. */
export interface PlaybackEvent {
  readonly voiceIndex: number;
  /** MIDI note number (C4 = 60). */
  readonly midi: number;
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
    let held: { midi: number; start: Offset; duration: Duration } | undefined;
    for (const event of voice.events) {
      if (event.kind === 'rest') {
        time = addDurations(time, event.duration);
        continue;
      }
      held = held
        ? { ...held, duration: addDurations(held.duration, event.duration) }
        : { midi: midi(event.pitch), start: time, duration: event.duration };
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
  readonly startSeconds: number;
  readonly durationSeconds: number;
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
      startSeconds,
      durationSeconds: repeated ? durationSeconds - Math.min(REPEAT_GAP_SECONDS, durationSeconds * MAX_GAP_SHARE) : durationSeconds,
    };
  });
}

/** The tempo of playback, in quarter notes per minute (bpm). */
export const MIN_TEMPO = 30;
export const MAX_TEMPO = 240;
export const DEFAULT_TEMPO = 72;

/** A tempo the user typed, made valid: a whole number within the range (anything else gives the default). */
export function clampTempo(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_TEMPO;
  return Math.min(MAX_TEMPO, Math.max(MIN_TEMPO, Math.round(value)));
}
