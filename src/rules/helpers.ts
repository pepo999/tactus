import { directionBetween, type Interval } from '../core';
import type { PlacedNote } from './analysis';
import type { NoteRef, RuleId, Severity, Violation } from './types';

export function violation(
  ruleId: RuleId,
  severity: Severity,
  notes: readonly NoteRef[],
  params: Record<string, string | number> = {},
): Violation {
  return { ruleId, severity, notes, params };
}

export function intervalParams(interval: Interval): Record<string, string | number> {
  return { quality: interval.quality, number: interval.number };
}

/** Every pair of consecutive items. */
export function pairs<T>(items: readonly T[]): [T, T][] {
  return items.slice(1).map((item, index) => [items[index] as T, item]);
}

/** Splits items into maximal runs where consecutive items are `same`. */
export function runs<T>(items: readonly T[], same: (a: T, b: T) => boolean): T[][] {
  const result: T[][] = [];
  for (const item of items) {
    const current = result.at(-1);
    const previous = current?.at(-1);
    if (current && previous !== undefined && same(previous, item)) current.push(item);
    else result.push([item]);
  }
  return result;
}

/** Splits a melody into stretches that move in one direction (repeated notes do not break a stretch). */
export function monotonicSegments(line: readonly PlacedNote[]): PlacedNote[][] {
  const segments: PlacedNote[][] = [];
  let segment: PlacedNote[] = line[0] ? [line[0]] : [];
  let direction: 'ascending' | 'descending' | undefined;
  for (const note of line.slice(1)) {
    const previous = segment.at(-1);
    const step = previous ? directionBetween(previous.note.pitch, note.note.pitch) : 'unison';
    if (step !== 'unison' && direction !== undefined && step !== direction) {
      segments.push(segment);
      segment = previous ? [previous] : [];
    }
    if (step !== 'unison') direction = step;
    segment.push(note);
  }
  if (segment.length > 0) segments.push(segment);
  return segments;
}
