/**
 * Melodic dictation: what is played as timed notes, and how the answer is checked. Pure.
 * A note is right when it sounds at the same pitch as the one played (so an enharmonic spelling passes).
 */
import { addDurations, duration, midi, ZERO, type Duration, type Offset, type PlaybackEvent, type Pitch } from '../core';
import { UNITS_PER_SEMIBREVE, pitchOfDegree, type Melody } from './melody';

/** Notes one after the other, each with its own length; a place with no pitch is silent (a note not yet written). */
export function sequenceEvents(pitches: readonly (Pitch | undefined)[], lengths: readonly Duration[], startAt: Offset = ZERO): PlaybackEvent[] {
  let start = startAt;
  return pitches.flatMap((pitch, index) => {
    const at = start;
    const length = lengths[index] as Duration;
    start = addDurations(start, length);
    return pitch ? [{ voiceIndex: 0, midi: midi(pitch), pitch, start: at, duration: length }] : [];
  });
}

/** The notes of the melody with their note values (a value of 4 is a minim, 2 a crotchet...). */
export function melodyEvents(melody: Melody, startAt: Offset = ZERO): PlaybackEvent[] {
  return sequenceEvents(melody.pitches, melody.values.map((units) => duration(units, UNITS_PER_SEMIBREVE)), startAt);
}

/**
 * The tonic chord (tonic, third and fifth of the scale together) for a minim, a crotchet of silence and then the
 * melody: it gives the ear its tonal centre.
 */
export function melodyWithContext(melody: Melody): PlaybackEvent[] {
  const chord = [0, 2, 4].map((degree): PlaybackEvent => {
    const pitch = pitchOfDegree(melody.tonality, degree, (melody.pitches[0] as Pitch).octave);
    return { voiceIndex: 0, midi: midi(pitch), pitch, start: ZERO, duration: duration(1, 2) };
  });
  return [...chord, ...melodyEvents(melody, duration(3, 4))];
}

/**
 * The tempo (quarter notes per minute) that suits a melody (owner's rule): 60 when it has sixteenth notes, 120 when it only
 * has crotchets and longer notes, 90 in between (quavers and no sixteenths).
 */
export function suggestedTempo(values: readonly number[]): number {
  if (values.includes(1)) return 60;
  return values.every((units) => units >= UNITS_PER_SEMIBREVE / 4) ? 120 : 90;
}

export interface DictationResult {
  /** For each note of the melody: did the answer have the right pitch there? */
  readonly correct: readonly boolean[];
  /** Positions that are wrong or missing, in order. */
  readonly wrong: readonly number[];
  /** 0-100, the share of right notes. */
  readonly score: number;
  readonly passed: boolean;
}

/** Compares the answer with the melody played, note by note (an empty place counts as wrong). */
export function checkDictation(target: readonly Pitch[], answer: readonly (Pitch | undefined)[]): DictationResult {
  const correct = target.map((pitch, index) => {
    const given = answer[index];
    return given !== undefined && midi(given) === midi(pitch);
  });
  const wrong = correct.flatMap((ok, index) => (ok ? [] : [index]));
  const score = target.length === 0 ? 0 : Math.round((100 * (target.length - wrong.length)) / target.length);
  return { correct, wrong, score, passed: wrong.length === 0 };
}
