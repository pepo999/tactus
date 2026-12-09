/**
 * Fourth species, two voices, tonal setting (Salzer & Schachter with the owner's decisions:
 * docs/tonal-species-rules-sheet.md sections E and H). Two minims per cantus firmus note, the second tied over the
 * barline to the first of the next bar; the last bar one semibreve, never tied into. The opening, cadence, melodic,
 * crossing and minor rules are those of tonal species 1 and 2 (the pair rules look at every sounding point); what is
 * specific here is the suspension (its form decides the class), the perfect intervals "taken away the tie", and the
 * interruption of the syncopation.
 */
import { cantusFirmusOf, directionBetween, intervalBetween, motionBetween, simpleNumber, type Exercise } from '../../core';
import { counterpointIndices, isConsonance, isStep, perfectKind, type HarmonicPoint } from '../analysis';
import { intervalParams, pairs, runs, violation } from '../helpers';
import { counterpointSide, isDownbeat, points, refs } from '../species2';
import { closingInterval, repeatedNote, voiceSpacing } from '../species1';
import { species4Rhythm, weakHalfDissonance } from '../species4';
import type { NoteRef, Rule, Violation } from '../types';
import {
  antiparallelPerfects,
  crossRelation,
  perfectInMiddleOn,
  sixthLeaps,
  simultaneousLeaps,
  tendencyToneLeap,
  tonalCadence,
  tonalConsecutiveLeaps,
  tonalForbiddenLeap,
  tonalLeapNotRecovered,
  tonalLeapsInRow,
  tonalMultipleClimax,
  tonalNonDiatonicLine,
  tonalOpening,
  tonalPerfectMotion,
  tonalVoiceCrossing,
  unisonOctaveExchange,
  voiceOverlap,
} from './species1';
import { noSubsidiaryClimax } from './species2';

/** The same suspension form on more than this many consecutive bars is a suggestion. */
export const MAX_SAME_SUSPENSION = 3;
/** More than this share of the syncopations being consonant ties is a suggestion (the dissonant ones are the species). */
export const MAX_CONSONANT_SHARE = 2 / 3;
/** More than this share of the bars that could be tied but are not is a suggestion. */
export const MAX_UNSYNCOPATED_SHARE = 1 / 3;
/** Consonant ties are only counted from this many ties on. */
const MIN_TIES_COUNTED = 3;

export { species4Rhythm as tonalSpecies4Rhythm };

/** The counterpoint note of this point is the second half of a tie (a syncope). */
function tiedIn(exercise: Exercise, point: HarmonicPoint): boolean {
  const { ref } = point[counterpointSide(exercise)];
  const previous = exercise.voices[ref.voiceIndex]?.events[ref.eventIndex - 1];
  return previous?.kind === 'note' && previous.tiedToNext;
}

function tiedDownbeats(exercise: Exercise): HarmonicPoint[] {
  return points(exercise).filter((p) => isDownbeat(exercise, p) && tiedIn(exercise, p));
}

// ---------------------------------------------------------------- the suspension

/**
 * A dissonant downbeat must be the tied note: a second, fourth or seventh (with compounds), resolved by a step down to a
 * consonance. Upper counterpoint: 7-6 and 4-3 are the good forms, 9-8 and 2-1 are occasional (a suggestion). Lower
 * counterpoint: 2-3 and 9-10 are the good forms, 4-5 is occasional (a suggestion), 7-8 is excluded (an error).
 */
export const tonalSyncopation: Rule = (exercise) => {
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
    if (!stepDown || !resolved || !isConsonance(resolved.interval)) {
      return [violation('syncopation', 'error', resolved ? refs(point, resolved) : refs(point), { reason: 'resolution', ...params })];
    }
    if (side === 'lower' && simple === 7) return [violation('syncopation', 'error', refs(point, resolved), { reason: 'seventhBelow', ...params })];
    const compound = point.interval.number > 8;
    if (side === 'upper' && simple === 2) {
      return [violation('unusualSuspension', 'suggestion', refs(point, resolved), { form: compound ? '9-8' : '2-1' })];
    }
    if (side === 'lower' && simple === 4) return [violation('unusualSuspension', 'suggestion', refs(point, resolved), { form: '4-5' })];
    return [];
  });
};

/** The weak half is consonant when it prepares or resolves a syncope; in a bar without a tie it is free as in species 2 (a passing note). */
export const tonalWeakHalfDissonance: Rule = (exercise) =>
  weakHalfDissonance(exercise).map((v) => ({ ...v, params: { ...v.params, tonal: 1 } }));

/** More than three of the same suspension form in a row; the 4-5 of the lower voice never twice in a row. */
export const suspensionRun: Rule = (exercise) => {
  const side = counterpointSide(exercise);
  const downbeats = points(exercise).filter((p) => isDownbeat(exercise, p));
  const same = (a: HarmonicPoint, b: HarmonicPoint) =>
    !isConsonance(a.interval) && !isConsonance(b.interval) && simpleNumber(a.interval) === simpleNumber(b.interval);
  return runs(downbeats, same).flatMap((run): Violation[] => {
    const first = run[0] as HarmonicPoint;
    if (isConsonance(first.interval)) return [];
    const fourthBelow = side === 'lower' && simpleNumber(first.interval) === 4;
    if (run.length > MAX_SAME_SUSPENSION || (fourthBelow && run.length > 1)) {
      return [violation('suspensionRun', 'suggestion', refs(...run), { count: run.length, fourthBelow: fourthBelow ? 1 : 0 })];
    }
    return [];
  });
};

/** Consonant syncopations should not dominate: the dissonant suspensions are what the species is for. */
export const consonantSyncopations: Rule = (exercise) => {
  const ties = tiedDownbeats(exercise);
  const consonant = ties.filter((p) => isConsonance(p.interval));
  return ties.length >= MIN_TIES_COUNTED && consonant.length > ties.length * MAX_CONSONANT_SHARE
    ? [violation('consonantSyncopations', 'suggestion', refs(...consonant), { count: consonant.length, total: ties.length })]
    : [];
};

// ---------------------------------------------------------------- perfect intervals

/**
 * Two fifths or octaves on consecutive weak halves in similar motion with only a dissonant suspension between them are
 * parallel once the tie is taken away. With a consonant tie between them they are allowed.
 */
export const perfectsAcrossSuspension: Rule = (exercise) => {
  const all = points(exercise);
  const weak = all.filter((p) => !isDownbeat(exercise, p));
  return pairs(weak).flatMap(([previous, current]) => {
    const kind = perfectKind(current.interval);
    if (kind === undefined || perfectKind(previous.interval) !== kind) return [];
    const between = all.slice(all.indexOf(previous) + 1, all.indexOf(current));
    if (!between.some((p) => !isConsonance(p.interval))) return [];
    const similar =
      motionBetween(previous.upper.note.pitch, current.upper.note.pitch, previous.lower.note.pitch, current.lower.note.pitch) === 'similarMotion';
    return similar
      ? [violation(kind === 'fifth' ? 'parallelFifths' : 'parallelOctaves', 'error', refs(previous, current), { weak: 1, suspension: 1 })]
      : [];
  });
};

/** A perfect interval reached by a leap of the counterpoint in more than two consecutive bars. */
export const perfectsByLeap: Rule = (exercise) => {
  const side = counterpointSide(exercise);
  const other = side === 'upper' ? 'lower' : 'upper';
  const flagged = points(exercise).filter((p) => {
    if (perfectKind(p.interval) === undefined || tiedIn(exercise, p)) return false;
    const { ref, note } = p[side];
    const previous = exercise.voices[ref.voiceIndex]?.events[ref.eventIndex - 1];
    return previous?.kind === 'note' && intervalBetween(previous.pitch, note.pitch).number >= 3;
  });
  const bars = flagged.map((p) => ({ bar: p[other].ref.eventIndex, point: p }));
  return runs(bars, (a, b) => b.bar - a.bar === 1)
    .filter((run) => run.length > 2)
    .map((run) => violation('perfectsByLeap', 'suggestion', refs(...run.map((r) => r.point)), { count: run.length }));
};

/**
 * A unison in the middle. On a downbeat it is allowed when the counterpoint holds it (a tied note met by the cantus firmus,
 * oblique motion), an error otherwise. On a weak half it is the resolution of a 2-1 suspension (judged with the suspension),
 * a remark when approached and left by step in opposite directions, an error otherwise.
 */
export const tonalUnisonInMiddle4: Rule = (exercise) => {
  const side = counterpointSide(exercise);
  return points(exercise)
    .slice(1, -1)
    .filter((p) => p.interval.number === 1)
    .flatMap((p): Violation[] => {
      if (isDownbeat(exercise, p)) return tiedIn(exercise, p) ? [] : [violation('unisonInMiddle', 'error', refs(p))];
      const { ref, note } = p[side];
      const events = exercise.voices[ref.voiceIndex]?.events ?? [];
      const previous = events[ref.eventIndex - 1];
      const before = events[ref.eventIndex - 2];
      const next = events[ref.eventIndex + 1];
      if (before?.kind === 'note' && before.tiedToNext && previous?.kind === 'note' && intervalBetween(previous.pitch, note.pitch).number === 2) return [];
      if (previous?.kind !== 'note' || next?.kind !== 'note') return [];
      const byStep = isStep(intervalBetween(previous.pitch, note.pitch)) && isStep(intervalBetween(note.pitch, next.pitch));
      const opposite = directionBetween(previous.pitch, note.pitch) !== directionBetween(note.pitch, next.pitch);
      return byStep && opposite ? [violation('weakBeatUnison', 'remark', refs(p))] : [violation('unisonInMiddle', 'error', refs(p), { weak: 1 })];
    });
};

// ---------------------------------------------------------------- interruption of the syncopation

interface Interruption {
  readonly voiceIndex: number;
  readonly bar: number;
  readonly weak: number;
}

/** Bars whose weak half could be tied to the next downbeat (all but the last two) and is not. */
function interruptions(exercise: Exercise): { found: Interruption[]; chances: number } {
  const bars = cantusFirmusOf(exercise).events.length;
  const found: Interruption[] = [];
  let chances = 0;
  for (const voiceIndex of counterpointIndices(exercise)) {
    const events = exercise.voices[voiceIndex]?.events ?? [];
    for (let bar = 0; bar <= bars - 3; bar++) {
      const weak = events[2 * bar + 1];
      const downbeat = events[2 * bar + 2];
      if (weak?.kind !== 'note' || downbeat?.kind !== 'note') continue;
      chances++;
      if (!weak.tiedToNext) found.push({ voiceIndex, bar, weak: 2 * bar + 1 });
    }
  }
  return { found, chances };
}

/**
 * An interrupted syncopation (the bar then follows species 2) is accepted and reported as a remark; it is a suggestion when a
 * suspension was possible (the held note would be a suspension of an accepted form and the line steps down to a consonance),
 * and the lack of syncopation is a suggestion when it affects more than a third of the bars.
 */
export const interruptedSyncopation: Rule = (exercise) => {
  const cantus = cantusFirmusOf(exercise).events;
  const { found, chances } = interruptions(exercise);
  const result = found.flatMap((it): Violation[] => {
    const events = exercise.voices[it.voiceIndex]?.events ?? [];
    const held = events[it.weak];
    const struck = events[it.weak + 1];
    const cf = cantus[it.bar + 1];
    const where: NoteRef[] = [it.weak, it.weak + 1].map((eventIndex) => ({ voiceIndex: it.voiceIndex, eventIndex }));
    if (held?.kind !== 'note' || struck?.kind !== 'note' || cf?.kind !== 'note') return [];
    const above = counterpointSide(exercise) === 'upper';
    const interval = above ? intervalBetween(cf.pitch, held.pitch) : intervalBetween(held.pitch, cf.pitch);
    const allowed = above ? [2, 4, 7] : [2, 4];
    const stepDown = intervalBetween(held.pitch, struck.pitch).number === 2 && directionBetween(held.pitch, struck.pitch) === 'descending';
    const resolution = above ? intervalBetween(cf.pitch, struck.pitch) : intervalBetween(struck.pitch, cf.pitch);
    const possible = !isConsonance(interval) && allowed.includes(simpleNumber(interval)) && stepDown && isConsonance(resolution);
    return [violation(possible ? 'missedSuspension' : 'interruptedSyncopation', possible ? 'suggestion' : 'remark', where, { bar: it.bar + 1 })];
  });
  if (chances >= 3 && found.length > chances * MAX_UNSYNCOPATED_SHARE) {
    const weakRefs: NoteRef[] = found.map((it) => ({ voiceIndex: it.voiceIndex, eventIndex: it.weak }));
    result.push(violation('unsyncopatedShare', 'suggestion', weakRefs, { count: found.length, total: chances }));
  }
  return result;
};

// ---------------------------------------------------------------- the rule lists

/** All tonal species 4 rules (two voices), errors first. */
export const tonalSpecies4Rules: readonly Rule[] = [
  tonalSyncopation,
  tonalWeakHalfDissonance,
  tonalOpening,
  closingInterval,
  tonalCadence,
  tonalPerfectMotion,
  antiparallelPerfects,
  unisonOctaveExchange,
  perfectsAcrossSuspension,
  tonalUnisonInMiddle4,
  tonalVoiceCrossing,
  voiceOverlap,
  tonalForbiddenLeap,
  tonalMultipleClimax,
  tonalNonDiatonicLine,
  repeatedNote,
  suspensionRun,
  consonantSyncopations,
  interruptedSyncopation,
  perfectsByLeap,
  simultaneousLeaps,
  perfectInMiddleOn((exercise, point) => !isDownbeat(exercise, point)),
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  sixthLeaps,
  tendencyToneLeap,
  crossRelation,
  noSubsidiaryClimax,
  voiceSpacing,
];

/** Rules whose findings on a beginning never disappear by adding notes (the solver judges the last note only when the next exists). */
export const tonalSpecies4Prefix: readonly Rule[] = [
  tonalSyncopation,
  tonalWeakHalfDissonance,
  tonalOpening,
  tonalPerfectMotion,
  antiparallelPerfects,
  unisonOctaveExchange,
  perfectsAcrossSuspension,
  tonalUnisonInMiddle4,
  tonalVoiceCrossing,
  voiceOverlap,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  repeatedNote,
  suspensionRun,
  simultaneousLeaps,
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  sixthLeaps,
  tendencyToneLeap,
  crossRelation,
  voiceSpacing,
];
