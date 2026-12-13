/**
 * Transcription: the melody as a list of items (notes and rests, contiguous from step 0, in grid steps) and the pure operations the
 * editor needs on it, then the layout into bars (long items cut at the bar lines into writable values, tied). The melody is stored
 * as sounding MIDI numbers; the key, the metre and the shift only change how it is written. Time is in steps: a crotchet is `perBeat` steps.
 */
import type { GridItem, PerBeat } from './rhythm';

export const stepsInBar = (beats: 3 | 4, perBeat: PerBeat): number => beats * perBeat;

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

function fits(offset: number, length: number, beats: 3 | 4, perBeat: PerBeat): boolean {
  const bar = beats * perBeat;
  if (offset + length > bar) return false;
  if (length >= perBeat) {
    if (offset % perBeat !== 0) return false;
    if (length % perBeat !== 0) return length === perBeat * 1.5 && (beats === 3 || offset % (2 * perBeat) === 0); // a dotted crotchet starts on a strong beat
    if (beats === 4) {
      const middle = 2 * perBeat;
      const crosses = offset < middle && offset + length > middle;
      if (crosses && !(offset === 0 && (length === bar || length === 3 * perBeat))) return false;
    }
    if (beats === 3 && length === 3 * perBeat && offset !== 0) return false;
    return true;
  }
  // inside a beat: must not cross it, and a dotted value starts on an even step
  if (Math.floor(offset / perBeat) !== Math.floor((offset + length - 1) / perBeat)) return false;
  const base = Number.isInteger(Math.log2(length)) ? length : (length * 2) / 3;
  return offset % base === 0;
}

/** Cuts a stretch of one bar into writable values, longest first and never across the middle of a 4/4 bar or a beat. */
export function valuesFor(offset: number, length: number, beats: 3 | 4, perBeat: PerBeat): number[] {
  const parts: number[] = [];
  let at = offset;
  const stop = offset + length;
  while (at < stop) {
    const part = writable(perBeat).find((c) => c <= stop - at && fits(at, c, beats, perBeat)) ?? 1;
    parts.push(part);
    at += part;
  }
  return parts;
}

/** The items cut into bars; the last bar is completed with a rest. */
export function layoutBars(items: readonly GridItem[], beats: 3 | 4, perBeat: PerBeat): BarPiece[] {
  const bar = stepsInBar(beats, perBeat);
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
      for (const length of valuesFor(offset, inBar, beats, perBeat)) {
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
