/**
 * Breaking the music into systems (lines of staves) for a given width, so a long
 * exercise wraps on a phone. Pure arithmetic, in pixels.
 */

/** Width of a bar that holds `notes` notes, at its widest voice. */
export function barWidth(notes: number): number {
  return Math.max(54, 26 * notes + 24);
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
