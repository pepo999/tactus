/**
 * The metre of a harmony exercise (owner's decision: only 4/4 and 3/4 for now). Armonia writes one chord per beat, so an
 * exercise is a row of slots: one per beat, except the last, which is the whole final bar (a semibreve in 4/4, a dotted
 * minim in 3/4). An exercise may begin with an upbeat ("levare": the first, incomplete bar, counted as bar 0); the first
 * full bar is bar 1. Pure data and arithmetic, no UI.
 */
import { duration, type Duration } from './duration';

export type BeatsPerBar = 3 | 4;

export interface Metre {
  readonly beats: BeatsPerBar;
  /** Beats of the upbeat before the first full bar: 0 (none) up to `beats - 1`. */
  readonly upbeat: number;
}

export const METRES: readonly BeatsPerBar[] = [4, 3];

export const metre = (beats: BeatsPerBar, upbeat = 0): Metre => ({ beats, upbeat });

/** Every beat is a quarter note (the beat of both metres), so a bar is `beats / 4`. */
export const BEAT: Duration = duration(1, 4);

export function barDuration(m: Metre): Duration {
  return duration(m.beats, 4);
}

/** How many slots an exercise of `bars` full bars has: the upbeat's beats, a slot for each beat of the bars before the last, and one for the last bar. */
export function slotCount(m: Metre, bars: number): number {
  return m.upbeat + (bars - 1) * m.beats + 1;
}

/** The number of full bars of an exercise that has `slots` slots (undefined if the number does not fit the metre). */
export function barsOfSlots(m: Metre, slots: number): number | undefined {
  const inner = slots - m.upbeat - 1;
  return inner >= 0 && inner % m.beats === 0 ? inner / m.beats + 1 : undefined;
}

export interface SlotPosition {
  /** 0 for the upbeat, 1 for the first full bar. */
  readonly bar: number;
  /** 1-based beat of the bar (the upbeat's beats are the last ones of the bar: 4 in 4/4 with a one-beat upbeat). */
  readonly beat: number;
  /** The beats that carry the stress: the first of the bar, and the third in 4/4 (owner's decision). */
  readonly strong: boolean;
  /** The last slot: the whole final bar. */
  readonly final: boolean;
  /** The slot belongs to the upbeat. */
  readonly upbeat: boolean;
  /** The beats of a bar. */
  readonly beats: BeatsPerBar;
}

/** Where slot `index` of `slots` falls in the bars. */
export function slotPosition(m: Metre, index: number, slots: number): SlotPosition {
  const final = index === slots - 1;
  if (index < m.upbeat) {
    const beat = m.beats - m.upbeat + index + 1;
    return { bar: 0, beat, strong: isStrongBeat(m, beat), final: false, upbeat: true, beats: m.beats };
  }
  const inBars = index - m.upbeat;
  const bar = Math.floor(inBars / m.beats) + 1;
  const beat = (inBars % m.beats) + 1;
  return { bar, beat, strong: final || isStrongBeat(m, beat), final, upbeat: false, beats: m.beats };
}

export function isStrongBeat(m: Metre, beat: number): boolean {
  return beat === 1 || (m.beats === 4 && beat === 3);
}

/**
 * How many beats one written note can take from beat `beat0` (0-based) of a bar of `beats` when the same pitch is held for `run` beats: a
 * minim on a strong beat (in 3/4 also on the second), a dotted minim or a semibreve from the first; otherwise it is written as tied notes.
 */
export function longestNoteFrom(beats: number, beat0: number, run: number): number {
  for (let length = Math.min(run, beats - beat0, 4); length > 1; length--) {
    if (length === 2 ? beat0 % 2 === 0 || beats === 3 : beat0 === 0) return length;
  }
  return 1;
}

/** The length of slot `index` of `slots`: a beat, or the whole bar for the last. */
export function slotDuration(m: Metre, index: number, slots: number): Duration {
  return index === slots - 1 ? barDuration(m) : BEAT;
}

/** The text of a metre, "4/4" or "3/4", and back (undefined for anything else). */
export function formatMetre(m: Metre): string {
  return `${m.beats}/4`;
}

export function parseMetre(data: unknown): Metre | undefined {
  if (typeof data !== 'object' || data === null) return undefined;
  const { beats, upbeat } = data as Record<string, unknown>;
  if (beats !== 3 && beats !== 4) return undefined;
  if (upbeat !== undefined && !(Number.isInteger(upbeat) && (upbeat as number) >= 0 && (upbeat as number) < beats)) return undefined;
  return { beats, upbeat: (upbeat as number | undefined) ?? 0 };
}
