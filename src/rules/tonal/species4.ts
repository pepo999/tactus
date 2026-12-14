/**
 * Fourth species, two voices, tonal setting (Dubois: docs/dubois-rules-sheet.md). Two minims per cantus firmus note, the
 * second tied over the barline to the first of the next bar; the last bar one semibreve, never tied into. The opening,
 * cadence, melodic, crossing and minor rules are those of tonal species 1 and 2; what is specific here is the
 * suspension, the perfect intervals on consecutive weak halves and the interruption of the syncopation.
 */
import { cantusFirmusOf, directionBetween, intervalBetween, motionBetween, simpleNumber, type Exercise } from '../../core';
import { counterpointIndices, isConsonance, perfectKind, type HarmonicPoint } from '../analysis';
import { intervalParams, pairs, violation } from '../helpers';
import { counterpointSide, isDownbeat, points, refs } from '../species2';
import { closingInterval, voiceSpacing } from '../species1';
import { species4Rhythm, weakHalfDissonance } from '../species4';
import type { NoteRef, Rule, Violation } from '../types';
import {
  duboisCrossing,
  duboisLinePrefix,
  duboisLineRules,
  duboisRepeatedNote,
  noFinalSuspension,
  openingRest,
  tritoneRelation,
} from './dubois';
import {
  antiparallelPerfects,
  crossRelation,
  perfectInMiddleOn,
  tonalCadence,
  tonalConsecutiveLeaps,
  tonalForbiddenLeap,
  tonalLeapNotRecovered,
  tonalLeapsInRow,
  tonalMultipleClimax,
  tonalNonDiatonicLine,
  tonalOpening,
  tonalPerfectMotion,
  unisonOctaveExchange,
  voiceOverlap,
} from './species1';

export { species4Rhythm as tonalSpecies4Rhythm };

/** The counterpoint note of this point is the second half of a tie (a syncope). */
function tiedIn(exercise: Exercise, point: HarmonicPoint): boolean {
  const { ref } = point[counterpointSide(exercise)];
  const previous = exercise.voices[ref.voiceIndex]?.events[ref.eventIndex - 1];
  return previous?.kind === 'note' && previous.tiedToNext;
}

// ---------------------------------------------------------------- the suspension

/**
 * A dissonant downbeat must be the tied note, resolved by a step down to a consonance. Dubois' suspensions: 4-3, 7-6 and
 * 9-8 above; 2-3 and 9-10 below, and 4-5 below with reserve (a suggestion). 2-1 above and 7-8 below are not among them.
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
    if (side === 'upper' && simple === 2 && point.interval.number === 2) {
      return [violation('syncopation', 'error', refs(point, resolved), { reason: 'type', ...params })];
    }
    if (side === 'lower' && simple === 4) return [violation('unusualSuspension', 'suggestion', refs(point, resolved), { form: '4-5' })];
    return [];
  });
};

/** The weak half is consonant when it prepares or resolves a syncope; in a bar without a tie it is free as in species 2 (a passing note). */
export const tonalWeakHalfDissonance: Rule = (exercise) =>
  weakHalfDissonance(exercise).map((v) => ({ ...v, params: { ...v.params, tonal: 1 } }));

// ---------------------------------------------------------------- perfect intervals

/**
 * Fifths and octaves on consecutive weak halves: forbidden (with the tie removed they are next to each other); fifths by
 * contrary motion are tolerated (a remark). On consecutive strong halves they are allowed, octaves being weaker (a remark).
 */
export const perfectsOnWeakHalves: Rule = (exercise) => {
  const all = points(exercise);
  const consecutive = (select: (p: HarmonicPoint) => boolean) =>
    pairs(all.filter(select)).filter(([a, b]) => {
      const kind = perfectKind(b.interval);
      return kind !== undefined && perfectKind(a.interval) === kind && all.indexOf(b) - all.indexOf(a) === 2;
    });
  const weak = consecutive((p) => !isDownbeat(exercise, p)).flatMap(([previous, current]): Violation[] => {
    const kind = perfectKind(current.interval);
    const moved = motionBetween(previous.upper.note.pitch, current.upper.note.pitch, previous.lower.note.pitch, current.lower.note.pitch);
    const id = kind === 'fifth' ? 'parallelFifths' : 'parallelOctaves';
    return [violation(id, kind === 'fifth' && moved === 'contraryMotion' ? 'remark' : 'error', refs(previous, current), { weak: 1 })];
  });
  const strong = consecutive((p) => isDownbeat(exercise, p))
    .filter(([, current]) => perfectKind(current.interval) === 'unisonOrOctave')
    .map(([previous, current]) => violation('separatedOctaves', 'remark', refs(previous, current)));
  return [...weak, ...strong];
};

/** A unison in the middle: never on a strong beat; on a weak one it is tolerated (a remark). */
export const tonalUnisonInMiddle4: Rule = (exercise) =>
  points(exercise)
    .slice(1, -1)
    .filter((p) => p.interval.number === 1)
    .map((p) => (isDownbeat(exercise, p) ? violation('unisonInMiddle', 'error', refs(p)) : violation('weakBeatUnison', 'remark', refs(p), { tonal: 1 })));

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
 * An interrupted syncopation (the bar then follows species 2) is tolerated once (a remark); it is a suggestion when a
 * suspension was possible (the held note would be a suspension of an accepted form and the line steps down to a consonance),
 * and interrupting more than once is a suggestion: it should be rare.
 */
export const interruptedSyncopation: Rule = (exercise) => {
  const cantus = cantusFirmusOf(exercise).events;
  const { found, chances } = interruptions(exercise);
  const allowed = 1;
  const result = found.flatMap((it): Violation[] => {
    const events = exercise.voices[it.voiceIndex]?.events ?? [];
    const held = events[it.weak];
    const struck = events[it.weak + 1];
    const cf = cantus[it.bar + 1];
    const where: NoteRef[] = [it.weak, it.weak + 1].map((eventIndex) => ({ voiceIndex: it.voiceIndex, eventIndex }));
    if (held?.kind !== 'note' || struck?.kind !== 'note' || cf?.kind !== 'note') return [];
    const above = counterpointSide(exercise) === 'upper';
    const interval = above ? intervalBetween(cf.pitch, held.pitch) : intervalBetween(held.pitch, cf.pitch);
    const forms = above ? [2, 4, 7] : [2, 4];
    const stepDown = intervalBetween(held.pitch, struck.pitch).number === 2 && directionBetween(held.pitch, struck.pitch) === 'descending';
    const resolution = above ? intervalBetween(cf.pitch, struck.pitch) : intervalBetween(struck.pitch, cf.pitch);
    const possible = !isConsonance(interval) && forms.includes(simpleNumber(interval)) && !(above && interval.number === 2) && stepDown && isConsonance(resolution);
    return [violation(possible ? 'missedSuspension' : 'interruptedSyncopation', possible ? 'suggestion' : 'remark', where, { bar: it.bar + 1 })];
  });
  if (found.length > allowed) {
    const weakRefs: NoteRef[] = found.map((it) => ({ voiceIndex: it.voiceIndex, eventIndex: it.weak }));
    result.push(violation('unsyncopatedShare', 'suggestion', weakRefs, { count: found.length, total: chances }));
  }
  return result;
};

// ---------------------------------------------------------------- the rule lists

/** All tonal species 4 rules (two voices), errors first. */
export const tonalSpecies4Rules: readonly Rule[] = [
  openingRest,
  tonalSyncopation,
  tonalWeakHalfDissonance,
  tonalOpening,
  closingInterval,
  tonalCadence,
  tonalPerfectMotion,
  antiparallelPerfects,
  unisonOctaveExchange,
  perfectsOnWeakHalves,
  tonalUnisonInMiddle4,
  duboisCrossing,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  duboisRepeatedNote,
  voiceOverlap,
  interruptedSyncopation,
  noFinalSuspension,
  tonalMultipleClimax,
  perfectInMiddleOn((exercise, point) => !isDownbeat(exercise, point)),
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  crossRelation,
  voiceSpacing,
  ...duboisLineRules,
];

/** Rules whose findings on a beginning never disappear by adding notes (the solver judges the last note only when the next exists). */
export const tonalSpecies4Prefix: readonly Rule[] = [
  openingRest,
  tonalSyncopation,
  tonalWeakHalfDissonance,
  tonalOpening,
  tonalPerfectMotion,
  antiparallelPerfects,
  unisonOctaveExchange,
  perfectsOnWeakHalves,
  tonalUnisonInMiddle4,
  duboisCrossing,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  duboisRepeatedNote,
  voiceOverlap,
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  crossRelation,
  voiceSpacing,
  ...duboisLinePrefix,
];
