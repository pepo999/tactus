/**
 * Interval recognition: a seeded question (two notes, melodic up or down, or harmonic), its playback and the check
 * of the answer. Pure. Intervals are identified by their size in semitones (a tritone is one interval, with no
 * spelling), the way the ear hears them.
 */
import { duration, seededRandom, ZERO, type PlaybackEvent } from '../core';

/** The default tempo of the two notes, in quarter notes per minute (owner's decision: 60; it has its own setting, apart from the general tempo). */
export const DEFAULT_INTERVAL_TEMPO = 60;

export type IntervalKind = 'ascending' | 'descending' | 'harmonic';
/** Sizes in semitones that are asked (and so the answers offered): 1 is a minor second, 12 an octave. No levels: the weak ones come back more often. */
export const INTERVAL_SIZES: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

/** Lowest and highest note that can sound (MIDI numbers): from G3 to C6. */
const LOWEST = 55;
const HIGHEST = 84;

export interface IntervalQuestion {
  readonly kind: IntervalKind;
  readonly semitones: number;
  /** The note heard first (for a harmonic interval, the one that is also written first: the lower). */
  readonly first: number;
  readonly second: number;
  readonly seed: number;
}

export interface IntervalOptions {
  readonly kind: IntervalKind;
  readonly seed: number;
  /** Relative weight of an interval (by semitones, default 1): a way to ask the weak ones more often. */
  readonly weights?: Readonly<Record<number, number>>;
}

export function generateInterval({ kind, seed, weights = {} }: IntervalOptions): IntervalQuestion {
  const random = seededRandom(seed);
  const [semitones] = random.weightedOrder(INTERVAL_SIZES, (size) => weights[size] ?? 1) as [number];
  // the lower note leaves room for the interval inside the range
  const lower = LOWEST + random.int(HIGHEST - semitones - LOWEST + 1);
  const upper = lower + semitones;
  return kind === 'descending'
    ? { kind, semitones, first: upper, second: lower, seed }
    : { kind, semitones, first: lower, second: upper, seed };
}

/** The two notes as timed events: one after the other (melodic) or together (harmonic). */
export function intervalEvents(question: IntervalQuestion): PlaybackEvent[] {
  const length = duration(1, 2);
  if (question.kind === 'harmonic') {
    return [question.first, question.second].map((midiNumber) => ({ voiceIndex: 0, midi: midiNumber, start: ZERO, duration: length }));
  }
  return [
    { voiceIndex: 0, midi: question.first, start: ZERO, duration: duration(1, 4) },
    { voiceIndex: 0, midi: question.second, start: duration(1, 4), duration: length },
  ];
}

export function checkInterval(question: IntervalQuestion, answer: number): boolean {
  return question.semitones === answer;
}
