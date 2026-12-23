/**
 * Transcription: the melody as a list of items (notes and rests, contiguous from step 0, in grid steps) and the pure operations the
 * editor needs on it, then the layout into bars (long items cut at the bar lines into writable values, tied). The melody is stored
 * as sounding MIDI numbers; the key, the metre and the shift only change how it is written. Time is in steps: a crotchet is `perBeat` steps.
 */
import type { GridItem, PerBeat } from './rhythm';

/** The lower number of a time signature: 4/4 is `beats` 4 over `unit` 4. */
export type MetreUnit = 2 | 4 | 8;
/** Steps in one beat of the metre (a quaver of 6/8, a minim of 3/2). A /8 metre needs a grid of quavers or finer. */
export const unitSteps = (perBeat: PerBeat, unit: MetreUnit = 4): number => (perBeat * 4) / unit;
export const stepsInBar = (beats: number, perBeat: PerBeat, unit: MetreUnit = 4): number => beats * unitSteps(perBeat, unit);
/** True when the grid can show the metre (a /8 bar of a crotchet grid has half steps). */
export const gridFits = (perBeat: PerBeat, unit: MetreUnit = 4): boolean => Number.isInteger(unitSteps(perBeat, unit));

/** The beats of each group of the bar (where its strong beats are): 2+2, 3+2, 3+3 and so on. */
export function beatGroups(beats: number, unit: MetreUnit = 4): number[] {
  if (unit === 8 && beats % 3 === 0) return Array.from({ length: beats / 3 }, () => 3);
  if (beats === 4) return [2, 2];
  if (beats === 5) return [3, 2];
  if (beats === 6) return [3, 3];
  if (beats === 7) return unit === 8 ? [2, 2, 3] : [4, 3];
  return [beats];
}

/** Contiguous items from step 0: gaps become rests, neighbouring rests merge, empty items go. Items must be in time order. */
export function normalizeItems(items: readonly GridItem[]): GridItem[] {
  const result: GridItem[] = [];
  let at = 0;
  for (const item of [...items].sort((a, b) => a.start - b.start)) {
    if (item.length <= 0) continue;
    if (item.start > at) result.push({ start: at, length: item.start - at });
    const previous = result[result.length - 1];
    if (item.midi === undefined && previous && previous.midi === undefined) result[result.length - 1] = { start: previous.start, length: previous.length + item.length };
    else result.push({ ...item, start: Math.max(item.start, at) });
    at = item.start + item.length;
  }
  return result;
}

const end = (items: readonly GridItem[]): number => {
  const last = items[items.length - 1];
  return last ? last.start + last.length : 0;
};

/** Gives item `index` the pitch `midi` (a rest becomes a note of the same length). */
export function setPitch(items: readonly GridItem[], index: number, midi: number): GridItem[] {
  const item = items[index];
  if (!item) return [...items];
  const { uncertain: _drop, ...rest } = item;
  return items.map((it, i) => (i === index ? { ...rest, midi } : it));
}

/** Turns item `index` into a rest. */
export function toRest(items: readonly GridItem[], index: number): GridItem[] {
  const item = items[index];
  if (!item) return [...items];
  return normalizeItems(items.map((it, i) => (i === index ? { start: it.start, length: it.length } : it)));
}

/**
 * Gives item `index` another length. Shorter: the time that is freed becomes a rest. Longer: it overwrites what follows (a note it
 * only partly covers is cut at its start, never to nothing); it cannot grow past the end of the piece unless `extend` (the piece
 * then gets longer).
 */
export function setLength(items: readonly GridItem[], index: number, length: number, extend = true): GridItem[] {
  const item = items[index];
  if (!item || length < 1 || length === item.length) return [...items];
  const stop = item.start + length;
  const before = items.slice(0, index);
  const after: GridItem[] = [];
  for (const next of items.slice(index + 1)) {
    const nextEnd = next.start + next.length;
    if (nextEnd <= stop) continue; // covered
    after.push(next.start >= stop ? next : { ...next, start: stop, length: nextEnd - stop });
  }
  if (!extend && stop > end(items)) return [...items];
  return normalizeItems([...before, { ...item, length }, ...(length < item.length ? [{ start: stop, length: item.start + item.length - stop }] : []), ...after]);
}

/** Writes a note of `length` steps with pitch `midi` at item `index` (a rest or a note), covering what follows if it is longer. */
export function writeNote(items: readonly GridItem[], index: number, midi: number, length: number): GridItem[] {
  const item = items[index];
  if (!item) return [...items];
  const { uncertain: _drop, ...rest } = item;
  const base = items.map((it, i) => (i === index ? { ...rest, midi } : it));
  return setLength(base, index, length);
}

/** A written value: 0 = semibreve, 1 = minim ... 4 = semiquaver, with or without a dot. */
export interface NoteValue {
  readonly index: number;
  readonly dotted: boolean;
}

/** The length of a value in steps; not a whole number when the grid is too coarse for it (see `gridFor`). */
export const stepsOfValue = ({ index, dotted }: NoteValue, perBeat: PerBeat): number => (4 * perBeat * (dotted ? 1.5 : 1)) / 2 ** index;

/** The value a length is written with, or undefined when it takes tied notes. */
export function valueOfSteps(length: number, perBeat: PerBeat): NoteValue | undefined {
  for (let index = 0; index <= 4; index++) {
    for (const dotted of [false, true]) if (stepsOfValue({ index, dotted }, perBeat) === length) return { index, dotted };
  }
  return undefined;
}

/** The coarsest grid, from the one in use on, that can hold the value (a dotted crotchet needs quavers); undefined when none can. */
export function gridFor(value: NoteValue, perBeat: PerBeat): PerBeat | undefined {
  return ([1, 2, 4] as const).find((grid) => grid >= perBeat && Number.isInteger(stepsOfValue(value, grid)));
}

export interface BarPiece {
  readonly bar: number;
  /** Steps from the start of the bar. */
  readonly offset: number;
  readonly length: number;
  readonly midi?: number;
  readonly uncertain?: boolean;
  /** The index of the item this piece belongs to. */
  readonly item: number;
  readonly tiedToNext: boolean;
}

/** The writable lengths in steps: plain values and dotted ones (that are a whole number of steps), longest first. */
function writable(perBeat: PerBeat): number[] {
  const values = new Set<number>();
  for (let base = perBeat * 4; base >= 1; base = base / 2) {
    if (Number.isInteger(base)) values.add(base);
    if (Number.isInteger(base * 1.5)) values.add(base * 1.5);
  }
  return [...values].sort((a, b) => b - a);
}

function fits(offset: number, length: number, beats: number, perBeat: PerBeat, unit: MetreUnit): boolean {
  const u = unitSteps(perBeat, unit);
  const bar = beats * u;
  if (offset + length > bar) return false;
  if (length >= u) {
    if (offset % u !== 0) return false;
    const starts: number[] = [];
    let edge = 0;
    for (const group of beatGroups(beats, unit)) {
      starts.push(edge * u);
      edge += group;
    }
    if (length % u !== 0 && !(length === u * 1.5 && ((beats === 3 && unit === 4) || starts.includes(offset)))) return false; // a dotted beat starts on a strong beat
    // a note does not cross the middle of the bar (a group boundary), except the whole bar or, in 4/4, three beats from the start
    const crosses = starts.some((edgeAt) => edgeAt > 0 && offset < edgeAt && offset + length > edgeAt);
    if (crosses && !(offset === 0 && (length === bar || (beats === 4 && unit === 4 && length === 3 * u)))) return false;
    return true;
  }
  // inside a beat: must not cross it, and a dotted value starts on an even step
  if (Math.floor(offset / u) !== Math.floor((offset + length - 1) / u)) return false;
  const base = Number.isInteger(Math.log2(length)) ? length : (length * 2) / 3;
  return offset % base === 0;
}

/** Cuts a stretch of one bar into writable values, longest first and never across the middle of a 4/4 bar or a beat. */
export function valuesFor(offset: number, length: number, beats: number, perBeat: PerBeat, unit: MetreUnit = 4): number[] {
  const parts: number[] = [];
  let at = offset;
  const stop = offset + length;
  while (at < stop) {
    const part = writable(perBeat).find((c) => c <= stop - at && fits(at, c, beats, perBeat, unit)) ?? 1;
    parts.push(part);
    at += part;
  }
  return parts;
}

/** The items cut into bars; the last bar is completed with a rest. */
export function layoutBars(items: readonly GridItem[], beats: number, perBeat: PerBeat, unit: MetreUnit = 4): BarPiece[] {
  const bar = stepsInBar(beats, perBeat, unit);
  const total = Math.max(bar, Math.ceil(end(items) / bar) * bar);
  const padded = end(items) < total ? [...items, { start: end(items), length: total - end(items) }] : [...items];
  const pieces: BarPiece[] = [];
  padded.forEach((item, index) => {
    let at = item.start;
    const stop = item.start + item.length;
    const mine: { bar: number; offset: number; length: number }[] = [];
    while (at < stop) {
      const barIndex = Math.floor(at / bar);
      const offset = at - barIndex * bar;
      const inBar = Math.min(stop, (barIndex + 1) * bar) - at;
      for (const length of valuesFor(offset, inBar, beats, perBeat, unit)) {
        const o = at - barIndex * bar;
        mine.push({ bar: barIndex, offset: o, length });
        at += length;
      }
    }
    mine.forEach((piece, i) => {
      pieces.push({
        ...piece,
        ...(item.midi !== undefined ? { midi: item.midi } : {}),
        ...(item.uncertain ? { uncertain: true } : {}),
        item: index,
        tiedToNext: item.midi !== undefined && i < mine.length - 1,
      });
    });
  });
  return pieces;
}

/** The same melody on a finer grid (a crotchet grid becomes a quaver grid): every start and length is multiplied. */
export function regrid(items: readonly GridItem[], from: PerBeat, to: PerBeat): GridItem[] {
  const factor = to / from;
  return items.map((item) => ({ ...item, start: item.start * factor, length: item.length * factor }));
}

/** The most measures the editor lets a melody have (a recording of a minute stays well under it). */
export const MAX_BARS = 64;

/** The measures the sheet shows: at least one, the last one counted even if only partly filled. */
export function barCount(items: readonly GridItem[], beats: number, perBeat: PerBeat, unit: MetreUnit = 4): number {
  return Math.max(1, Math.ceil(end(items) / stepsInBar(beats, perBeat, unit)));
}

/** The melody with one more measure, empty, at the end. */
export function addBar(items: readonly GridItem[], beats: number, perBeat: PerBeat, unit: MetreUnit = 4): GridItem[] {
  const count = barCount(items, beats, perBeat, unit);
  if (count >= MAX_BARS) return [...items];
  const stop = (count + 1) * stepsInBar(beats, perBeat, unit);
  return normalizeItems([...items, { start: end(items), length: stop - end(items) }]);
}

/** The melody without its last measure (what is in it goes; a note that runs into it is cut at the bar line). One measure always stays. */
export function removeBar(items: readonly GridItem[], beats: number, perBeat: PerBeat, unit: MetreUnit = 4): GridItem[] {
  const count = barCount(items, beats, perBeat, unit);
  if (count <= 1) return [...items];
  const stop = (count - 1) * stepsInBar(beats, perBeat, unit);
  return normalizeItems(items.filter((item) => item.start < stop).map((item) => ({ ...item, length: Math.min(item.length, stop - item.start) })));
}
