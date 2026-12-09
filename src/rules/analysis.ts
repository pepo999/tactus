/**
 * Shared analysis used by the rules: harmonic intervals between two voices,
 * melodic lines, consonance classification.
 */
import {
  intervalBetween,
  simpleNumber,
  verticalSlices,
  type Exercise,
  type Interval,
  type Note,
  type Voice,
} from '../core';
import type { NoteRef } from './types';

/** A note with its position in the exercise. */
export interface PlacedNote {
  readonly note: Note;
  readonly ref: NoteRef;
}

/** A moment where both voices sound, with the interval between them. */
export interface HarmonicPoint {
  readonly upper: PlacedNote;
  readonly lower: PlacedNote;
  readonly interval: Interval;
  /** True when at least one of the two notes is struck here. */
  readonly anyStruck: boolean;
  /** True when the upper / lower note begins exactly here (not held over from before). */
  readonly upperStartsHere: boolean;
  readonly lowerStartsHere: boolean;
}

/**
 * The harmonic intervals between two voices, at every slice where both sound
 * a note (slices with a rest in either voice are skipped).
 */
export function harmonicPoints(exercise: Exercise, upperIndex: number, lowerIndex: number): HarmonicPoint[] {
  // the voices of an exercise never change, and the rules ask for the same pairs many times (the solvers check a candidate with every
  // rule), so the result is kept for as long as the voices exist
  let cached = POINTS_CACHE.get(exercise.voices);
  if (!cached) {
    cached = new Map();
    POINTS_CACHE.set(exercise.voices, cached);
  }
  const key = `${upperIndex}:${lowerIndex}`;
  const found = cached.get(key);
  if (found) return [...found];
  const points = pointsOf(exercise, upperIndex, lowerIndex);
  cached.set(key, points);
  return [...points];
}

const POINTS_CACHE = new WeakMap<readonly Voice[], Map<string, HarmonicPoint[]>>();
const SLICES_CACHE = new WeakMap<readonly Voice[], ReturnType<typeof verticalSlices>>();

function slicesOf(voices: readonly Voice[]): ReturnType<typeof verticalSlices> {
  let slices = SLICES_CACHE.get(voices);
  if (!slices) {
    slices = verticalSlices(voices);
    SLICES_CACHE.set(voices, slices);
  }
  return slices;
}

function pointsOf(exercise: Exercise, upperIndex: number, lowerIndex: number): HarmonicPoint[] {
  const points: HarmonicPoint[] = [];
  for (const slice of slicesOf(exercise.voices)) {
    const upper = slice.entries[upperIndex];
    const lower = slice.entries[lowerIndex];
    if (upper?.event.kind !== 'note' || lower?.event.kind !== 'note') continue;
    points.push({
      upper: { note: upper.event, ref: { voiceIndex: upperIndex, eventIndex: upper.eventIndex } },
      lower: { note: lower.event, ref: { voiceIndex: lowerIndex, eventIndex: lower.eventIndex } },
      interval: intervalBetween(upper.event.pitch, lower.event.pitch),
      anyStruck: upper.struck || lower.struck,
      upperStartsHere: upper.startsHere,
      lowerStartsHere: lower.startsHere,
    });
  }
  return points;
}

/**
 * The notes of a voice as a melody: rests are skipped and tied notes are
 * merged into the first note of the tie.
 */
export function melodicLine(voice: Voice, voiceIndex: number): PlacedNote[] {
  const line: PlacedNote[] = [];
  voice.events.forEach((event, eventIndex) => {
    if (event.kind !== 'note') return;
    const previous = voice.events[eventIndex - 1];
    if (previous?.kind === 'note' && previous.tiedToNext) return;
    line.push({ note: event, ref: { voiceIndex, eventIndex } });
  });
  return line;
}

/** Unison, octave and their compounds share one "kind" for parallel checks. */
export type PerfectKind = 'unisonOrOctave' | 'fifth';

/** Perfect consonance kind, or undefined if the interval is not a perfect consonance. */
export function perfectKind(interval: Interval): PerfectKind | undefined {
  if (interval.quality !== 'perfect') return undefined;
  const simple = simpleNumber(interval);
  if (simple === 1 || simple === 8) return 'unisonOrOctave';
  if (simple === 5) return 'fifth';
  return undefined; // the perfect fourth is a dissonance in two voices
}

export function isImperfectConsonance(interval: Interval): boolean {
  const simple = simpleNumber(interval);
  return (simple === 3 || simple === 6) && (interval.quality === 'major' || interval.quality === 'minor');
}

/** Consonance between two voices: unison, 3rd, 5th, 6th, octave and compounds. The 4th is dissonant. */
export function isConsonance(interval: Interval): boolean {
  return perfectKind(interval) !== undefined || isImperfectConsonance(interval);
}

/** A melodic step is a second; anything larger is a leap. */
export function isStep(interval: Interval): boolean {
  return interval.number === 2;
}

export function isLeap(interval: Interval): boolean {
  return interval.number > 2;
}

/** Indices of the counterpoint voices in the exercise. */
export function counterpointIndices(exercise: Exercise): number[] {
  return exercise.voices.flatMap((voice, index) => (voice.role === 'counterpoint' ? [index] : []));
}
