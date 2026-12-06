/**
 * Solfeggio (rhythm reading): a random rhythm without pitches, in 4/4, and the matching of the user's taps against it.
 * Pure: no UI, no audio, no clock; times are passed in. Note values are counted in sixteenths of a semibreve
 * (4 = crotchet, 2 = quaver, 1 = semiquaver), like the melodies.
 */
import { seededRandom, type Random } from '../core';
import { UNITS_PER_SEMIBREVE } from './melody';

export interface RhythmEvent {
  readonly units: number;
  /** A rest: it takes time but the user must not tap. */
  readonly rest: boolean;
}

export interface Rhythm {
  /** The events of each bar (all in 4/4: they add up to 16). */
  readonly bars: readonly (readonly RhythmEvent[])[];
  readonly seed: number;
}

export const MIN_RHYTHM_BARS = 4;
export const MAX_RHYTHM_BARS = 16;
export const DEFAULT_RHYTHM_BARS = 4;
/** The beats of a bar (the count-in has this many clicks). */
export const BEATS_PER_BAR = 4;

/** Bar patterns (the note values of a bar, in sixteenths): from plain to syncopated and with semiquavers. */
const PATTERNS: readonly (readonly number[])[] = [
  [16],
  [8, 8],
  [4, 4, 4, 4],
  [8, 4, 4],
  [4, 4, 8],
  [4, 8, 4],
  [6, 2, 8],
  [6, 2, 4, 4],
  [4, 4, 6, 2],
  [2, 2, 4, 4, 4],
  [4, 2, 2, 4, 4],
  [4, 4, 2, 2, 4],
  [4, 4, 4, 2, 2],
  [2, 2, 2, 2, 8],
  [2, 4, 2, 4, 4],
  [4, 1, 1, 1, 1, 8],
  [1, 1, 1, 1, 4, 8],
  [4, 4, 1, 1, 1, 1, 4],
  [2, 2, 2, 2, 2, 2, 2, 2],
  [4, 2, 1, 1, 4, 4],
];
/** Chance that a note of a pattern becomes a rest. */
const REST_CHANCE = 0.15;

export interface RhythmOptions {
  readonly bars?: number;
  readonly seed: number;
}

function drawBar(random: Random, previous: readonly number[] | undefined, first: boolean, last: boolean): RhythmEvent[] {
  const options = PATTERNS.filter((pattern) => pattern.join() !== previous?.join());
  const pattern = options[random.int(options.length)] as readonly number[];
  const events = pattern.map((units): RhythmEvent => ({ units, rest: random.next() < REST_CHANCE }));
  // a bar is never only rests, the rhythm starts and ends on a note
  if (events.every((event) => event.rest)) events[0] = { units: (events[0] as RhythmEvent).units, rest: false };
  if (first) events[0] = { units: (events[0] as RhythmEvent).units, rest: false };
  if (last) events[events.length - 1] = { units: (events.at(-1) as RhythmEvent).units, rest: false };
  return events;
}

export function generateRhythm({ bars = DEFAULT_RHYTHM_BARS, seed }: RhythmOptions): Rhythm {
  if (!Number.isInteger(bars) || bars < MIN_RHYTHM_BARS || bars > MAX_RHYTHM_BARS) {
    throw new RangeError(`A rhythm has ${MIN_RHYTHM_BARS} to ${MAX_RHYTHM_BARS} bars, got ${bars}`);
  }
  const random = seededRandom(seed);
  const drawn: RhythmEvent[][] = [];
  let previous: readonly number[] | undefined;
  for (let bar = 0; bar < bars; bar++) {
    const events = drawBar(random, previous, bar === 0, bar === bars - 1);
    drawn.push(events);
    previous = events.map((event) => event.units);
  }
  return { bars: drawn, seed };
}

/** Start of every event of the rhythm, in sixteenths from the beginning, with whether it is a rest. */
export function eventStarts(rhythm: Rhythm): { start: number; units: number; rest: boolean }[] {
  let start = 0;
  return rhythm.bars.flatMap((bar) =>
    bar.map((event) => {
      const here = { start, units: event.units, rest: event.rest };
      start += event.units;
      return here;
    }),
  );
}

export const rhythmUnits = (rhythm: Rhythm): number => rhythm.bars.length * UNITS_PER_SEMIBREVE;

/** Seconds of one sixteenth at a tempo in quarter notes per minute. */
export const unitSeconds = (tempo: number): number => 60 / tempo / 4;

/** Times in seconds, from the start of the rhythm, at which the user has to tap. */
export function expectedTaps(rhythm: Rhythm, tempo: number): number[] {
  return eventStarts(rhythm)
    .filter((event) => !event.rest)
    .map((event) => event.start * unitSeconds(tempo));
}

/** The shortest time between two taps that are asked for, in seconds (the loop's end counts as a tap at the start). */
export function shortestGap(rhythm: Rhythm, tempo: number): number {
  const times = [...expectedTaps(rhythm, tempo), rhythmUnits(rhythm) * unitSeconds(tempo)];
  let shortest = Number.POSITIVE_INFINITY;
  times.forEach((time, index) => {
    if (index > 0) shortest = Math.min(shortest, time - (times[index - 1] as number));
  });
  return shortest;
}

/** The most a tap may be early or late, in seconds, and still count; never over two fifths of the shortest gap between taps. */
export const MIN_GRACE = 0.09;
export const MAX_GRACE = 0.2;
export function graceSeconds(shortest: number): number {
  return Math.min(MAX_GRACE, Math.max(MIN_GRACE, (shortest * 2) / 5));
}

export interface TapMatch {
  /** For each expected tap: the index of the tap that answers it and how early (-) or late (+) it was, or undefined if none. */
  readonly answers: readonly ({ tap: number; offset: number } | undefined)[];
  /** Indexes of the taps that answer nothing (too many, or too far from any wanted time). */
  readonly extra: readonly number[];
  /** Every wanted tap was made in time and there are no extra ones. */
  readonly right: boolean;
}

/**
 * Matches the taps against the wanted times: each wanted time takes the nearest tap within `grace` seconds, each tap
 * answers at most one wanted time. Taps are times in seconds, in any order.
 */
export function matchTaps(expected: readonly number[], taps: readonly number[], grace: number): TapMatch {
  const used = new Set<number>();
  const answers = expected.map((time) => {
    let best: number | undefined;
    taps.forEach((tap, index) => {
      if (used.has(index) || Math.abs(tap - time) > grace) return;
      if (best === undefined || Math.abs(tap - time) < Math.abs((taps[best] as number) - time)) best = index;
    });
    if (best === undefined) return undefined;
    used.add(best);
    return { tap: best, offset: (taps[best] as number) - time };
  });
  const extra = taps.map((_tap, index) => index).filter((index) => !used.has(index));
  return { answers, extra, right: answers.every((answer) => answer !== undefined) && extra.length === 0 };
}

/** The score (out of 100) from which a run of the solfeggio counts as passed. */
export const SOLFEGGIO_PASS_SCORE = 80;
/** A tap within this share of the grace time of its note is a full hit; farther away it counts less, down to nothing at the grace time. */
const FULL_HIT_SHARE = 0.25;
/** What an extra tap costs, in notes. */
const EXTRA_TAP_COST = 0.5;

export interface SolfeggioScore {
  /** 0..100. */
  readonly score: number;
  readonly passed: boolean;
  /** The mean distance of the answered taps from their notes, in milliseconds, after taking away the typical lateness. */
  readonly meanErrorMs: number;
  /** The typical lateness (+) or earliness (-) of the taps, in milliseconds (the median; it is not held against the player). */
  readonly driftMs: number;
}

/**
 * Scores a run: every note that was answered counts by how close its tap was (full marks near the note, fading to nothing at
 * the grace time), a missed note counts nothing and an extra tap costs half a note. The typical lateness of the taps (the
 * median) is taken away first, so a phone that is always late does not count against the player. Passed from 80.
 */
export function scoreTaps(match: TapMatch, grace: number): SolfeggioScore {
  const offsets = match.answers.flatMap((answer) => (answer ? [answer.offset] : []));
  const sorted = [...offsets].sort((a, b) => a - b);
  const median = sorted.length === 0 ? 0 : (sorted[Math.floor(sorted.length / 2)] as number);
  const errors = offsets.map((offset) => Math.abs(offset - median));
  const quality = (error: number): number => {
    const full = grace * FULL_HIT_SHARE;
    return error <= full ? 1 : Math.max(0, 1 - (error - full) / (grace - full));
  };
  const points = errors.reduce((sum, error) => sum + quality(error), 0) - EXTRA_TAP_COST * match.extra.length;
  const score = match.answers.length === 0 ? 0 : Math.min(100, Math.max(0, Math.round((100 * points) / match.answers.length)));
  const meanErrorMs = errors.length === 0 ? 0 : Math.round((1000 * errors.reduce((sum, error) => sum + error, 0)) / errors.length);
  return { score, passed: score >= SOLFEGGIO_PASS_SCORE, meanErrorMs, driftMs: Math.round(median * 1000) };
}
