/**
 * Dissonance when both voices move (a canon: the other voice is not a cantus firmus in semibreves). A point is judged by
 * what is struck there:
 * - both voices struck together: a dissonance is an error;
 * - one voice struck on a downbeat against a held note: the held note must be a suspension (prepared by a consonance, a
 *   second, fourth or seventh, resolved by the held voice stepping down onto a consonance);
 * - one voice struck off the downbeat: the passing / neighbour / quaver classification of the species 5 rule,
 *   applied to the struck voice (`weakDissonanceFor`).
 */
import { comparePitch, directionBetween, intervalBetween, simpleNumber, type Exercise } from '../../core';
import { harmonicPoints, isConsonance, type HarmonicPoint } from '../analysis';
import { intervalParams, violation } from '../helpers';
import { weakDissonanceFor } from '../tonal/species5';
import type { NoteRef, Rule, Violation } from '../types';
import { CANON_CLOCK, lengthOf, lowerStruck, upperStruck } from './clock';

const points = (exercise: Exercise): HarmonicPoint[] => harmonicPoints(exercise, 0, 1);

export const canonDissonance: Rule = (exercise) => {
  const all = points(exercise);
  return all.flatMap((point, k): Violation[] => {
    if (isConsonance(point.interval)) return [];
    const upper = upperStruck(exercise, point);
    const lower = lowerStruck(exercise, point);
    const params = intervalParams(point.interval);
    const both: NoteRef[] = [point.upper.ref, point.lower.ref];
    if (upper && lower) return [violation('dissonance', 'error', both, { reason: 'together', ...params })];
    if (!upper && !lower) return []; // a dissonance carried over: judged where it began
    if (!CANON_CLOCK.downbeat(exercise, point)) return []; // off the downbeat: the passing-note rule
    // the held voice is the other one
    const held = upper ? point.lower : point.upper;
    const struck = upper ? point.upper : point.lower;
    const heldAbove = comparePitch(held.note.pitch, struck.note.pitch) > 0;
    const previous = exercise.voices[held.ref.voiceIndex]?.events[held.ref.eventIndex - 1];
    // the preparation is the point where the held note was struck (the other voice may pass by it before the bar line)
    const heldSide = upper ? 'lower' : 'upper';
    const struckAt = (p: HarmonicPoint) => (heldSide === 'upper' ? upperStruck(exercise, p) : lowerStruck(exercise, p));
    const attack = all.slice(0, k).reverse().find((p) => p[heldSide].ref.eventIndex === held.ref.eventIndex - 1 && struckAt(p));
    const before = all[k - 1];
    const prepared = [before, attack].some((p) => p !== undefined && isConsonance(p.interval));
    if (!(previous?.kind === 'note' && previous.tiedToNext) || !before || !prepared) {
      return [violation('dissonance', 'error', both, { reason: 'downbeat', ...params })];
    }
    const simple = simpleNumber(point.interval);
    if (simple !== 2 && simple !== 4 && simple !== 7) return [violation('syncopation', 'error', both, { reason: 'type', canon: 1, ...params })];
    if (heldAbove && point.interval.number === 2) return [violation('syncopation', 'error', both, { reason: 'type', canon: 1, ...params })];
    if (simple === 7 && !heldAbove) return [violation('syncopation', 'error', both, { reason: 'seventhBelow', canon: 1, ...params })];
    // the resolution: at the next point, the held voice steps down onto a consonance (or, if the other voice moved first, the point is consonant)
    const next = all[k + 1];
    const heldNow = next ? (upper ? next.lower : next.upper) : undefined;
    const resolved =
      next !== undefined &&
      heldNow !== undefined &&
      isConsonance(next.interval) &&
      (heldNow.ref.eventIndex === held.ref.eventIndex ||
        (intervalBetween(held.note.pitch, heldNow.note.pitch).number === 2 && directionBetween(held.note.pitch, heldNow.note.pitch) === 'descending'));
    if (!resolved) {
      const where = heldNow && heldNow.ref.eventIndex !== held.ref.eventIndex ? [...both, heldNow.ref] : both;
      return [violation('syncopation', 'error', where, { reason: 'resolution', canon: 1, ...params })];
    }
    const found: Violation[] = [];
    if (!heldAbove && simple === 4) found.push(violation('unusualSuspension', 'suggestion', both, { form: '4-5' }));
    return found;
  });
};

/** The weak-position rule for the voice at `voiceIndex`, judged only where that voice is the one struck. */
function weakDissonanceOf(voiceIndex: 0 | 1): Rule {
  const mine = voiceIndex === 0 ? upperStruck : lowerStruck;
  const other = voiceIndex === 0 ? lowerStruck : upperStruck;
  return weakDissonanceFor(() => ({
    voiceIndex,
    side: voiceIndex === 0 ? 'upper' : 'lower',
    downbeat: CANON_CLOCK.downbeat,
    select: (exercise, point) => mine(exercise, point) && !other(exercise, point),
  }));
}

const weakUpper = weakDissonanceOf(0);
const weakLower = weakDissonanceOf(1);

/** The off-the-downbeat dissonance of both voices. */
export const canonWeakDissonance: Rule = (exercise) => [...weakUpper(exercise), ...weakLower(exercise)];

/**
 * Dubois general rule 21: a passing or neighbour minim struck off the downbeat a minor second (not a ninth) from the other voice's
 * note is to be avoided; in crotchets it is acceptable.
 */
export const canonMinorSecondClash: Rule = (exercise) =>
  points(exercise).flatMap((point): Violation[] => {
    if (point.interval.number !== 2 || point.interval.quality !== 'minor' || CANON_CLOCK.downbeat(exercise, point)) return [];
    const upper = upperStruck(exercise, point);
    const lower = lowerStruck(exercise, point);
    if (upper === lower) return [];
    const struck = upper ? point.upper : point.lower;
    const event = exercise.voices[struck.ref.voiceIndex]?.events[struck.ref.eventIndex];
    return event && lengthOf(event) === 4 ? [violation('minorSecondClash', 'suggestion', [point.upper.ref, point.lower.ref])] : [];
  });

/** A unison in the middle: an error where both strike it on a downbeat; free when held; off the downbeat only a remark when left by step. */
export const canonUnisonInMiddle: Rule = (exercise) =>
  points(exercise)
    .slice(1, -1)
    .filter((p) => p.interval.number === 1)
    .flatMap((p): Violation[] => {
      const upper = upperStruck(exercise, p);
      const lower = lowerStruck(exercise, p);
      const where = [p.upper.ref, p.lower.ref];
      if (CANON_CLOCK.downbeat(exercise, p)) return upper && lower ? [violation('unisonInMiddle', 'error', where)] : [];
      if (!upper && !lower) return [];
      const mover = upper ? p.upper : p.lower;
      const next = exercise.voices[mover.ref.voiceIndex]?.events[mover.ref.eventIndex + 1];
      const left = next?.kind === 'note' && intervalBetween(mover.note.pitch, next.pitch).number === 2 && directionBetween(mover.note.pitch, next.pitch) !== 'unison';
      return left ? [violation('weakBeatUnison', 'remark', where)] : [violation('unisonInMiddle', 'error', where, { weak: 1 })];
    });

