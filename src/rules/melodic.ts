/**
 * Melodic rules on a single line. Shared by the counterpoint rules and the
 * cantus firmus rules, so they are never duplicated.
 */
import { comparePitch, directionBetween, intervalBetween, midi, type Interval } from '../core';
import { isLeap, isStep, type PlacedNote } from './analysis';
import { intervalParams, monotonicSegments, pairs, runs, violation } from './helpers';
import type { Severity, Violation } from './types';

export type LineRule = (line: readonly PlacedNote[]) => Violation[];

function melodicInterval(from: PlacedNote, to: PlacedNote): Interval {
  return intervalBetween(from.note.pitch, to.note.pitch);
}

/** 'fux': only the ascending minor sixth; 'tonal' (Dubois): the minor sixth both ways, never the major one. */
export type SixthRule = 'fux' | 'tonal';

function isForbiddenLeap(interval: Interval, descending: boolean, sixths: SixthRule = 'fux'): boolean {
  const { quality, number } = interval;
  if (quality !== 'perfect' && quality !== 'major' && quality !== 'minor') return true; // augmented / diminished
  if (number === 7 || number > 8) return true;
  if (number === 6) return quality === 'major' || (sixths === 'fux' && descending);
  return false;
}

/** Augmented/diminished leaps, sevenths, leaps over an octave, major sixth, descending minor sixth. */
export const forbiddenLeapLine = (line: readonly PlacedNote[], options: { sixths?: SixthRule } = {}): Violation[] =>
  pairs(line).flatMap(([from, to]) => {
    const interval = melodicInterval(from, to);
    const descending = directionBetween(from.note.pitch, to.note.pitch) === 'descending';
    return isForbiddenLeap(interval, descending, options.sixths)
      ? [
          violation('forbiddenLeap', 'error', [from.ref, to.ref], {
            ...intervalParams(interval),
            direction: descending ? 'descending' : 'ascending',
          }),
        ]
      : [];
  });

/**
 * A leap of a minor sixth down (modal): Fux forbids the major sixth, and the ban on the descending minor one is the editor's reading
 * (Mann, p. 27); Fux's own examples take it four times (second, third and fourth species), so it is a remark.
 */
export const minorSixthDownLine: LineRule = (line) =>
  pairs(line).flatMap(([from, to]) => {
    const { quality, number } = melodicInterval(from, to);
    return number === 6 && quality === 'minor' && directionBetween(from.note.pitch, to.note.pitch) === 'descending'
      ? [violation('minorSixthDown', 'remark', [from.ref, to.ref])]
      : [];
  });

/** Runs of the same note. The severity depends on the voice: suggestion in a counterpoint, error in a cantus firmus. */
export function repeatedNoteLine(severity: Severity): LineRule {
  return (line) =>
    runs(line, (a, b) => comparePitch(a.note.pitch, b.note.pitch) === 0)
      .filter((run) => run.length >= 2)
      .map((run) => violation('repeatedNote', severity, run.map((note) => note.ref), { count: run.length }));
}

function changesDirection(from: PlacedNote, leapTo: PlacedNote, next: PlacedNote): boolean {
  const back = directionBetween(leapTo.note.pitch, next.note.pitch);
  return back !== 'unison' && back !== directionBetween(from.note.pitch, leapTo.note.pitch);
}

function leapNotRecoveredWith(
  isRecovered: (from: PlacedNote, leapTo: PlacedNote, next: PlacedNote) => boolean,
  params: Record<string, string | number>,
): LineRule {
  return (line) =>
    line.slice(0, -2).flatMap((from, index) => {
      const leapTo = line[index + 1];
      const next = line[index + 2];
      if (!leapTo || !next) return [];
      const leap = melodicInterval(from, leapTo);
      if (leap.number < 4 || isRecovered(from, leapTo, next)) return [];
      return [
        violation('leapNotRecovered', 'suggestion', [from.ref, leapTo.ref, next.ref], { ...intervalParams(leap), ...params }),
      ];
    });
}

/** Leaps of a fourth or more should be followed by a step in the opposite direction. */
export const leapNotRecoveredLine: LineRule = leapNotRecoveredWith(
  (from, leapTo, next) => isStep(melodicInterval(leapTo, next)) && changesDirection(from, leapTo, next),
  {},
);

/**
 * Relaxed version for second species, where the counterpoint leaps within a bar
 * all the time (also in Fux): after a leap of a fourth or more it is enough to
 * change direction, by step or by leap.
 */
export const leapNotRecoveredAnyDirectionLine: LineRule = leapNotRecoveredWith(changesDirection, { relaxed: 1 });

/** Two leaps in the same direction (two thirds outlining a triad are allowed). */
export const consecutiveLeapsLine: LineRule = (line) =>
  line.slice(0, -2).flatMap((first, index) => {
    const second = line[index + 1];
    const third = line[index + 2];
    if (!second || !third) return [];
    const a = melodicInterval(first, second);
    const b = melodicInterval(second, third);
    const sameDirection =
      directionBetween(first.note.pitch, second.note.pitch) === directionBetween(second.note.pitch, third.note.pitch);
    const twoThirds = a.number === 3 && b.number === 3;
    return isLeap(a) && isLeap(b) && sameDirection && !twoThirds
      ? [violation('consecutiveLeaps', 'suggestion', [first.ref, second.ref, third.ref])]
      : [];
  });

/** A tritone outlined by a stretch of motion in one direction (two or more moves). */
export const outlinedTritoneLine: LineRule = (line) =>
  monotonicSegments(line)
    .filter((segment) => segment.length >= 3)
    .flatMap((segment) => {
      const start = segment[0];
      const end = segment.at(-1);
      if (!start || !end) return [];
      const span = melodicInterval(start, end);
      const tritone =
        (span.number === 4 && span.quality === 'augmented') || (span.number === 5 && span.quality === 'diminished');
      return tritone
        ? [violation('outlinedTritone', 'suggestion', segment.map((note) => note.ref), intervalParams(span))]
        : [];
    });

/**
 * The highest note should be reached only once (a repeated note counts once).
 * The final note is left out: Fux's own solutions may end on the high point.
 */
export const multipleClimaxLine: LineRule = (fullLine) => {
  const line = fullLine.slice(0, -1);
  if (line.length === 0) return [];
  const highest = Math.max(...line.map(({ note }) => midi(note.pitch)));
  const climaxes = runs(line, (a, b) => comparePitch(a.note.pitch, b.note.pitch) === 0)
    .filter((run) => run[0] !== undefined && midi(run[0].note.pitch) === highest)
    .map((run) => run[0] as PlacedNote);
  return climaxes.length > 1
    ? [violation('multipleClimax', 'suggestion', climaxes.map((note) => note.ref), { count: climaxes.length })]
    : [];
};
