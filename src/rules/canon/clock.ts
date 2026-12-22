/**
 * The clock of a canon: where a note starts, in eighths of a semibreve, and which points are downbeats. In the species the
 * downbeat is where the cantus firmus note begins; a canon has no cantus firmus, so the downbeat comes from the bar.
 */
import { barLength, intervalBetween, type Exercise, type VoiceEvent } from '../../core';
import type { HarmonicPoint, PlacedNote } from '../analysis';
import type { PairClock } from '../tonal/species5';

/** A semibreve, in eighths. */
const SEMIBREVE = 8;

/** The bar of a canon, in eighths: a semibreve, or three beats (`CanonSpec.metre`). */
export const barOfCanon = (exercise: Exercise): number => barLength(exercise.canon);
export const isDownbeatTime = (exercise: Exercise, time: number): boolean => time % barOfCanon(exercise) === 0;

/** The length of an event in eighths (not an integer when the event is off the eighth grid). */
export function lengthOf(event: VoiceEvent): number {
  return (event.duration.numerator * SEMIBREVE) / event.duration.denominator;
}

const STARTS = new WeakMap<readonly VoiceEvent[], number[]>();

/** The start of every event of a voice, in eighths. */
export function eventStarts(exercise: Exercise, voiceIndex: number): readonly number[] {
  const events = exercise.voices[voiceIndex]?.events ?? [];
  let starts = STARTS.get(events);
  if (!starts) {
    let time = 0;
    starts = events.map((event) => {
      const start = time;
      time += lengthOf(event);
      return start;
    });
    STARTS.set(events, starts);
  }
  return starts;
}

/** The time of a harmonic point: the later of the two notes' starts (the points are cut at every event of either voice). */
export function pointTime(exercise: Exercise, point: HarmonicPoint): number {
  const upper = eventStarts(exercise, point.upper.ref.voiceIndex)[point.upper.ref.eventIndex] ?? 0;
  const lower = eventStarts(exercise, point.lower.ref.voiceIndex)[point.lower.ref.eventIndex] ?? 0;
  return Math.max(upper, lower);
}

/** The note is struck here: it starts here and is not the continuation of a tie. */
export function isStruck(exercise: Exercise, placed: PlacedNote, startsHere: boolean): boolean {
  if (!startsHere) return false;
  const previous = exercise.voices[placed.ref.voiceIndex]?.events[placed.ref.eventIndex - 1];
  return !(previous?.kind === 'note' && previous.tiedToNext);
}

export const upperStruck = (exercise: Exercise, point: HarmonicPoint): boolean => isStruck(exercise, point.upper, point.upperStartsHere);
export const lowerStruck = (exercise: Exercise, point: HarmonicPoint): boolean => isStruck(exercise, point.lower, point.lowerStartsHere);

function struckByLeap(exercise: Exercise, placed: PlacedNote, startsHere: boolean): boolean {
  if (!isStruck(exercise, placed, startsHere)) return false;
  const previous = exercise.voices[placed.ref.voiceIndex]?.events[placed.ref.eventIndex - 1];
  return previous?.kind === 'note' && intervalBetween(previous.pitch, placed.note.pitch).number > 2;
}

/** The clock of a canon for the perfect-interval rules: the bar decides the downbeat, either voice may be emphasised by a leap. */
export const CANON_CLOCK: PairClock = {
  downbeat: (exercise, point) => isDownbeatTime(exercise, pointTime(exercise, point)),
  leap: (exercise, point) => struckByLeap(exercise, point.upper, point.upperStartsHere) || struckByLeap(exercise, point.lower, point.lowerStartsHere),
};
