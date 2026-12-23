/**
 * Breaking the music into systems (lines of staves) for a given width, so a long
 * exercise wraps on a phone. Pure arithmetic, in pixels.
 */

/** Room an accidental takes before its note. */
export const ACCIDENTAL_WIDTH = 16;

/** Width of a bar that holds `notes` notes, at its widest voice, and `accidentals` places with an accidental. */
export function barWidth(notes: number, accidentals = 0): number {
  return Math.max(54, 26 * notes + 24) + ACCIDENTAL_WIDTH * accidentals;
}

/** What of a note or rest decides when it starts in its bar, and whether it needs room for an accidental. */
export interface TimedItem {
  readonly code: string;
  readonly dots?: number;
  readonly accidental?: string;
}

const SIXTEENTHS: Readonly<Record<string, number>> = { '1/2': 32, w: 16, h: 8, q: 4, '8': 2, '16': 1, '32': 0.5 };

/** The number of different moments of a bar that have an accidental in some voice (accidentals sounding together share the room). */
export function accidentalPlaces(voices: readonly (readonly TimedItem[])[]): number {
  const places = new Set<number>();
  for (const items of voices) {
    let at = 0;
    for (const item of items) {
      if (item.accidental) places.add(at);
      at += (SIXTEENTHS[item.code] ?? 0) * (2 - 0.5 ** (item.dots ?? 0));
    }
  }
  return places.size;
}

/** The number of different moments of a bar at which some voice starts a note or a rest: with voices in different rhythms, more than any one of them has. */
export function startPlaces(voices: readonly (readonly TimedItem[])[]): number {
  const places = new Set<number>();
  for (const items of voices) {
    let at = 0;
    for (const item of items) {
      places.add(at);
      at += (SIXTEENTHS[item.code] ?? 0) * (2 - 0.5 ** (item.dots ?? 0));
    }
  }
  return places.size;
}

export interface SystemPlan {
  /** Indices of the measures on this system. */
  readonly measures: readonly number[];
  /** Their widths after stretching the line to the full width (the last line is not stretched much). */
  readonly widths: readonly number[];
}

/**
 * Fills each system with as many bars as fit next to the header (clef and key
 * signature, repeated on every system), at least one. All but the last system
 * are stretched to the available width; the last one by at most `maxStretch`.
 */
export function planSystems(
  naturalWidths: readonly number[],
  available: number,
  header: number,
  maxStretch: number = 1.4,
): SystemPlan[] {
  const groups: number[][] = [];
  let current: number[] = [];
  let used = header;
  naturalWidths.forEach((width, index) => {
    if (current.length > 0 && used + width > available) {
      groups.push(current);
      current = [];
      used = header;
    }
    current.push(index);
    used += width;
  });
  if (current.length > 0) groups.push(current);

  return groups.map((measures, groupIndex) => {
    const natural = measures.map((index) => naturalWidths[index] as number);
    const total = natural.reduce((sum, width) => sum + width, 0);
    const room = Math.max(available - header, total);
    const isLast = groupIndex === groups.length - 1;
    const scale = Math.min(room / total, isLast ? maxStretch : Infinity);
    return { measures, widths: natural.map((width) => width * scale) };
  });
}
