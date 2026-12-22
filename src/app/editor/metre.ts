/**
 * Filling a bar with notes of chosen values, without any species in it: a bar is a
 * list of pieces whose lengths add up to the bar, some of them holding a value (a
 * note or a rest) and the others empty. Time is in whole units (the editor uses
 * eighths of a semibreve). Pure and immutable; reusable by any editor where the user
 * chooses the note values.
 */

/** A stretch of the bar: `value` is undefined while it is empty. */
export interface Piece<T> {
  readonly units: number;
  readonly value: T | undefined;
}

/** The lengths a single written note can have (a semibreve down to a quaver, in eighths). */
export const PLAIN_UNITS: readonly number[] = [8, 4, 2, 1];

/** The values a note may be given: the plain ones, the dotted minim and the dotted crotchet (only in a bar of three; whether a bar allows a value is up to its patterns). */
export const NOTE_UNITS: readonly number[] = [8, 6, 4, 3, 2, 1];

/** A bar of three beats, in eighths. */
const TRIPLE = 6;

/**
 * Splits the empty time from `start` to `end` into plain values placed on the beat
 * grid: each is the longest value that starts on a multiple of its own length. In a bar of three (`bar` = 6): whole bars, then beats.
 */
export function fillGap(start: number, end: number, bar = 8): number[] {
  const values = bar === TRIPLE ? [6, 2, 1] : PLAIN_UNITS;
  const parts: number[] = [];
  let at = start;
  while (at < end) {
    const part = values.find((units) => at % units === 0 && at + units <= end);
    if (part === undefined) throw new RangeError(`Cannot fill the gap ${start}-${end}`);
    parts.push(part);
    at += part;
  }
  return parts;
}

export function offsetsOf<T>(pieces: readonly Piece<T>[]): number[] {
  let at = 0;
  return pieces.map((piece) => {
    const start = at;
    at += piece.units;
    return start;
  });
}

/** Merges neighbouring empty pieces and cuts the empty time again into plain values. */
export function normalize<T>(pieces: readonly Piece<T>[], bar = 8): Piece<T>[] {
  const result: Piece<T>[] = [];
  let at = 0;
  let gapStart: number | undefined;
  const closeGap = () => {
    if (gapStart !== undefined) result.push(...fillGap(gapStart, at, bar).map((units) => ({ units, value: undefined })));
    gapStart = undefined;
  };
  for (const piece of pieces) {
    if (piece.value === undefined) gapStart ??= at;
    else {
      closeGap();
      result.push(piece);
    }
    at += piece.units;
  }
  closeGap();
  return result;
}

/**
 * Puts `value` with length `units` where piece `index` starts. What it covers is
 * overwritten (a piece only partly covered loses its value: the rest of it is empty);
 * a shorter value frees the time it used. Undefined if it would pass the end of the window (`barUnits`); `bar` is the length of a whole bar.
 */
export function overwrite<T>(pieces: readonly Piece<T>[], index: number, units: number, value: T, barUnits: number, bar = 8): Piece<T>[] | undefined {
  const starts = offsetsOf(pieces);
  const start = starts[index];
  if (start === undefined || !NOTE_UNITS.includes(units) || (units === 3 && bar !== TRIPLE) || start + units > barUnits) return undefined;
  const end = start + units;
  const result: Piece<T>[] = pieces.slice(0, index);
  result.push({ units, value });
  pieces.forEach((piece, i) => {
    if (i < index) return;
    const pieceStart = starts[i] as number;
    const pieceEnd = pieceStart + piece.units;
    if (pieceEnd <= end) return; // covered
    if (pieceStart >= end) result.push(piece);
    else result.push({ units: pieceEnd - end, value: undefined }); // the tail that is left
  });
  return normalize(result, bar);
}

/**
 * True when some allowed pattern (a list of lengths) has a piece exactly where every
 * filled piece is: the bar can still be completed into a correct one.
 */
export function fitsSomePattern<T>(pieces: readonly Piece<T>[], patterns: readonly (readonly number[])[]): boolean {
  const filled = offsetsOf(pieces).flatMap((start, i) => ((pieces[i] as Piece<T>).value === undefined ? [] : [`${start}:${(pieces[i] as Piece<T>).units}`]));
  return patterns.some((pattern) => {
    let at = 0;
    const slots = new Set(pattern.map((units) => {
      const key = `${at}:${units}`;
      at += units;
      return key;
    }));
    return filled.every((key) => slots.has(key));
  });
}
