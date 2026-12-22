/**
 * Fourth species, two voices (Fux): syncopation ("ligatura"), Latin first
 * edition pp. 69-76. The counterpoint has two minims per cantus firmus note;
 * the second minim (weak half, "arsis") is tied over the barline to the first
 * minim of the next bar (the downbeat, "thesis"). The tied note may be
 * consonant, or dissonant if it is prepared by a consonance and resolved by a
 * step down onto the next consonance (a suspension).
 * Everything that is not about syncopation is shared with second species.
 * Which findings are errors, suggestions or remarks follows Fux's text; the
 * choices he leaves open are recorded in CLAUDE.md.
 */
import { directionBetween, durationEquals, intervalBetween, simpleNumber, type Exercise } from '../core';
import { isConsonance, type HarmonicPoint } from './analysis';
import { intervalParams, violation } from './helpers';
import {
  counterpointSide,
  isDownbeat,
  leapNotRecoveredSpecies2,
  perfectsOn,
  points,
  refs,
  subdividedRhythm,
  unisonInMiddleSpecies2,
  weakBeatDissonanceWith,
} from './species2';
import {
  cadence,
  closingInterval,
  consecutiveLeaps,
  forbiddenLeap,
  multipleClimax,
  openingInterval,
  outlinedTritone,
  perfectBySimilarMotion,
  repeatedNote,
  voiceCrossing,
  voiceSpacing,
} from './species1';
import { noFinalSuspension } from './tonal/dubois';
import type { Rule, Violation } from './types';

/**
 * Two minims per bar (the first of the piece may be a rest), a semibreve in the
 * last bar. A weak-half note may be tied to the next downbeat, except into the last bar.
 */
export const species4Rhythm: Rule = subdividedRhythm(
  'species4Rhythm',
  2,
  (index, bars) => index % 2 === 1 && Math.floor(index / 2) < bars - 2,
);

/** The counterpoint note of this point is the second half of a tie (a syncope). */
function tiedIn(exercise: Exercise, point: HarmonicPoint): boolean {
  const { ref } = point[counterpointSide(exercise)];
  const previous = exercise.voices[ref.voiceIndex]?.events[ref.eventIndex - 1];
  return previous?.kind === 'note' && previous.tiedToNext;
}

// ---------------------------------------------------------------- dissonance

/**
 * Dissonance on the downbeat (Fux, pp. 69-73). It is allowed only as a tied
 * note, and then:
 * - it is a second, fourth or seventh (with its octave compounds), p. 71;
 * - it is resolved by a step down (never up) onto a consonance: "dissonances
 *   are always resolved by descending to the next consonance", p. 70;
 * - in florid counterpoint a syncope shortened to a crotchet may be "interrupted": a consonant crotchet between, then the step down
 *   on the half bar (Mann, Figs. 79-80, and five of Fux's florid examples);
 * - with the counterpoint below the cantus firmus the seventh is a suggestion:
 *   Fux leaves it out on the authority of the classical composers, p. 72.
 * The preparation (the weak half before) is checked by `weakHalfDissonance`.
 */
export const syncopation: Rule = (exercise) => {
  const side = counterpointSide(exercise);
  const all = points(exercise);
  return all.flatMap((point, index): Violation[] => {
    if (!isDownbeat(exercise, point) || isConsonance(point.interval)) return [];
    const params = intervalParams(point.interval);
    if (!tiedIn(exercise, point)) {
      return [violation('dissonance', 'error', refs(point), { beat: 'strong', reason: 'notTied', ...params })];
    }
    const simple = simpleNumber(point.interval);
    if (simple !== 2 && simple !== 4 && simple !== 7) {
      return [violation('syncopation', 'error', refs(point), { reason: 'type', ...params })];
    }
    const { ref, note } = point[side];
    const next = exercise.voices[ref.voiceIndex]?.events[ref.eventIndex + 1];
    const resolved = all[index + 1];
    const stepDown =
      next?.kind === 'note' &&
      intervalBetween(note.pitch, next.pitch).number === 2 &&
      directionBetween(note.pitch, next.pitch) === 'descending';
    const later = exercise.voices[ref.voiceIndex]?.events[ref.eventIndex + 2];
    const laterPoint = all[index + 2];
    const interrupted =
      !stepDown &&
      next?.kind === 'note' &&
      later?.kind === 'note' &&
      laterPoint !== undefined &&
      !isDownbeat(exercise, laterPoint) &&
      durationEquals(next.duration, note.duration) &&
      intervalBetween(note.pitch, later.pitch).number === 2 &&
      directionBetween(note.pitch, later.pitch) === 'descending' &&
      isConsonance(laterPoint.interval);
    if ((!stepDown && !interrupted) || !resolved || !isConsonance(resolved.interval)) {
      return [violation('syncopation', 'error', resolved ? refs(point, resolved) : refs(point), { reason: 'resolution', ...params })];
    }
    return side === 'lower' && simple === 7
      ? [violation('syncopatedSeventhBelow', 'suggestion', refs(point, resolved), params)]
      : [];
  });
};

/**
 * The weak half is consonant when it prepares or resolves a syncope: the note
 * before a tie is its preparation, the note after a dissonant tie its
 * resolution (pp. 69-71). In a bar without ligature the minims are free as in
 * second species (a passing note), as Fux says: "the bar is filled with minims
 * until a ligature is possible" (p. 74).
 */
export const weakHalfDissonanceWith = (options: { neighbours: boolean }): Rule => (exercise) => {
  const side = counterpointSide(exercise);
  const flagged = weakBeatDissonanceWith(options)(exercise);
  const flaggedEvents = new Set(flagged.flatMap((v) => v.notes.map((n) => `${n.voiceIndex}:${n.eventIndex}`)));
  const extra = points(exercise).flatMap((point): Violation[] => {
    if (isDownbeat(exercise, point) || isConsonance(point.interval)) return [];
    const { ref, note } = point[side];
    const events = exercise.voices[ref.voiceIndex]?.events ?? [];
    const previousStruck = events[ref.eventIndex - 2];
    const inTiedBar = previousStruck?.kind === 'note' && previousStruck.tiedToNext;
    if ((note.tiedToNext || inTiedBar) && !flaggedEvents.has(`${ref.voiceIndex}:${ref.eventIndex}`)) {
      return [violation('weakBeatDissonance', 'error', refs(point), { reason: 'ligature', ...intervalParams(point.interval) })];
    }
    return [];
  });
  return [...flagged, ...extra];
};

export const weakHalfDissonance: Rule = weakHalfDissonanceWith({ neighbours: false });

// ---------------------------------------------------------------- perfect intervals

/**
 * Perfect intervals across a syncope. "It is not permissible to proceed from the unison to the second or from the octave to the
 * ninth" (p. 71): octaves and unisons with a dissonant tie between them are an error. Fifths are another matter: the syncope softens
 * them ("the great masters" accept them, three voices, the ligature; Fux's own examples have them), and so are octaves whose tie is
 * consonant (Phrygian and Lydian examples): a remark. Without a tie between them the weak halves are free, as in second species.
 */
export const acrossLigature = (base: Rule): Rule => (exercise) => {
  const side = counterpointSide(exercise);
  const other = side === 'upper' ? 'lower' : 'upper';
  const downbeats = points(exercise).filter((point) => isDownbeat(exercise, point));
  return base(exercise).flatMap((found): Violation[] => {
    if (found.severity !== 'error') return [found];
    const given = found.notes.filter((n) => n.voiceIndex !== downbeats[0]?.[side].ref.voiceIndex).map((n) => n.eventIndex);
    const between = downbeats.find((point) => point[other].ref.eventIndex === Math.max(...given));
    if (!between || !tiedIn(exercise, between)) return [];
    const fifth = found.ruleId === 'parallelFifths';
    if (!fifth && !isConsonance(between.interval)) return [found];
    return [violation('perfectsAcrossLigature', 'remark', found.notes, { fifth: fifth ? 1 : 0 })];
  });
};

/**
 * Taking the tie away, a fifth, octave or unison on one weak half followed by
 * the same on the next in similar motion is a parallel (p. 71: unison to second,
 * octave to ninth, "retardatione sublata"). Same treatment as second species
 * applies to the weak halves.
 */
export const perfectsOnWeakHalves: Rule = acrossLigature(perfectsOn((exercise, point) => !isDownbeat(exercise, point)));

// ---------------------------------------------------------------- suggestions

/**
 * "Every bar should have its ligature, wherever it can be made" (p. 74): when
 * the weak half before would sound well held over the next cantus firmus note
 * (a consonance, not a unison) and the counterpoint strikes another note
 * instead, a ligature was missed.
 */
export const missedLigature: Rule = (exercise) => {
  const side = counterpointSide(exercise);
  const other = side === 'upper' ? 'lower' : 'upper';
  return points(exercise)
    .slice(0, -1)
    .flatMap((point): Violation[] => {
      if (!isDownbeat(exercise, point) || tiedIn(exercise, point)) return [];
      const { ref, note } = point[side];
      const previous = exercise.voices[ref.voiceIndex]?.events[ref.eventIndex - 1];
      if (previous?.kind !== 'note' || previous.tiedToNext) return [];
      const held = intervalBetween(previous.pitch, point[other].note.pitch);
      const different = intervalBetween(previous.pitch, note.pitch).number !== 1;
      return isConsonance(held) && held.number !== 1 && different
        ? [violation('missedLigature', 'suggestion', refs(point), intervalParams(held))]
        : [];
    });
};

/** All species 4 rules, errors first. */
export const species4Rules: readonly Rule[] = [
  syncopation,
  weakHalfDissonance,
  openingInterval,
  closingInterval,
  cadence,
  perfectBySimilarMotion,
  perfectsOnWeakHalves,
  unisonInMiddleSpecies2,
  forbiddenLeap,
  repeatedNote,
  leapNotRecoveredSpecies2,
  consecutiveLeaps,
  outlinedTritone,
  multipleClimax,
  voiceSpacing,
  voiceCrossing,
  missedLigature,
  noFinalSuspension,
];
