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
import { closingInterval } from '../species1';
import { species4Rhythm, weakHalfDissonanceWith } from '../species4';
import type { NoteRef, Rule, Violation } from '../types';
import {
  duboisCrossing,
  duboisLinePrefix,
  duboisLineRules,
  duboisRepeatedNote,
  minorSecondClash,
  noFinalSuspension,
  openingRest,
  tritoneRelation, duboisVoiceSpacing, impliedSixFour } from './dubois';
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
  weakHalfDissonanceWith({ neighbours: true })(exercise).map((v) => ({ ...v, params: { ...v.params, tonal: 1 } }));

// ---------------------------------------------------------------- perfect intervals

/**
 * Fifths and octaves on consecutive weak halves: forbidden (with the tie removed they are next to each other); fifths by
 * contrary motion are tolerated (a remark). Dubois' licence: syncopes in the lower voice that make a sixth on the downbeat
 * (5-6, 5-6) give "the sense of two chords" and the fifths vanish, so no finding. When the downbeat between them is struck (the
 * syncopation is interrupted) it is a chord of its own and the two are not consecutive (rule 10: "not separated by a foreign
 * chord"; Dubois' example D, bars 1-2). On consecutive strong halves they are allowed, octaves being weaker (a remark).
 */
export const perfectsOnWeakHalves: Rule = (exercise) => {
  const all = points(exercise);
  const consecutive = (select: (p: HarmonicPoint) => boolean) =>
    pairs(all.filter(select)).filter(([a, b]) => {
      const kind = perfectKind(b.interval);
      return kind !== undefined && perfectKind(a.interval) === kind && all.indexOf(b) - all.indexOf(a) === 2;
    });
  const lower = counterpointSide(exercise) === 'lower';
  const weak = consecutive((p) => !isDownbeat(exercise, p)).flatMap(([previous, current]): Violation[] => {
    const kind = perfectKind(current.interval);
    const moved = motionBetween(previous.upper.note.pitch, current.upper.note.pitch, previous.lower.note.pitch, current.lower.note.pitch);
    const between = all[all.indexOf(current) - 1];
    // a downbeat struck between them (an interrupted syncopation) is a chord of its own: the two are not consecutive (rule 10)
    if (between === undefined || !tiedIn(exercise, between)) return [];
    const fiveSix = lower && kind === 'fifth' && simpleNumber(between.interval) === 6;
    if (fiveSix) return [];
    const id = kind === 'fifth' ? 'parallelFifths' : 'parallelOctaves';
    return [violation(id, kind === 'fifth' && moved === 'contraryMotion' ? 'remark' : 'error', refs(previous, current), { weak: 1 })];
  });
  const strong = consecutive((p) => isDownbeat(exercise, p))
    .filter(([, current]) => perfectKind(current.interval) === 'unisonOrOctave')
    .map(([previous, current]) => violation('separatedOctaves', 'remark', refs(previous, current)));
  return [...weak, ...strong];
};

/**
 * Dubois' rule 10: remove the syncopes to see whether fifths and octaves are hidden. After an interrupted syncopation (a
 * downbeat struck, not tied), a suspension in the next bar stands for its resolution: if the struck downbeat and the resolution
 * make the same perfect interval by similar motion, the two are consecutive fifths or octaves once the syncope is removed.
 */
export const perfectsBehindSuspension: Rule = (exercise) => {
  const all = points(exercise);
  return all.flatMap((suspension, index): Violation[] => {
    if (!isDownbeat(exercise, suspension) || !tiedIn(exercise, suspension) || isConsonance(suspension.interval)) return [];
    const resolution = all[index + 1];
    const kind = resolution && perfectKind(resolution.interval);
    if (!resolution || kind === undefined) return [];
    // the struck downbeat of the previous bar (two points back: the downbeat, then the weak half that prepares the tie)
    const struck = all[index - 2];
    if (!struck || !isDownbeat(exercise, struck) || tiedIn(exercise, struck) || perfectKind(struck.interval) !== kind) return [];
    const moved = motionBetween(struck.upper.note.pitch, resolution.upper.note.pitch, struck.lower.note.pitch, resolution.lower.note.pitch);
    if (moved !== 'similarMotion') return [];
    return [violation(kind === 'fifth' ? 'separatedFifths' : 'separatedOctaves', 'error', refs(struck, suspension, resolution), { suspension: 1 })];
  });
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
 * Dubois interrupts the syncopation "only rarely" and "after exhausting every other means" (at most 2 of 12 bars in his examples):
 * missing more than half of the ties is no longer the fourth species but the second (owner's decision, 2026-12-19: an error).
 */
const MAX_INTERRUPTED_SHARE = 1 / 2;

/**
 * Every interrupted syncopation (the bar then follows species 2) is a suggestion, so each one costs (owner's decision,
 * 2026-12-19; it was a remark); interrupting more than half of the ties is an error. Whether a suspension was "possible" is not
 * judged: Dubois' examples interrupt where one was (rule-check.md, S4-2).
 */
export const interruptedSyncopation: Rule = (exercise) => {
  const { found, chances } = interruptions(exercise);
  const result = found.map((it): Violation => {
    const where: NoteRef[] = [it.weak, it.weak + 1].map((eventIndex) => ({ voiceIndex: it.voiceIndex, eventIndex }));
    return violation('interruptedSyncopation', 'suggestion', where, { bar: it.bar + 1 });
  });
  if (found.length > 1 && found.length / chances > MAX_INTERRUPTED_SHARE) {
    const weakRefs: NoteRef[] = found.map((it) => ({ voiceIndex: it.voiceIndex, eventIndex: it.weak }));
    result.push(violation('unsyncopatedShare', 'error', weakRefs, { count: found.length, total: chances }));
  }
  return result;
};

/** The highest share of consonant ties in Dubois' examples (his D): beyond it the consonant ones prevail (rule-check.md, S4-1). */
const MAX_CONSONANT_SHARE = 0.6;

/** Dubois prefers dissonant syncopes: a suggestion when more than that share of the ties (from three on) are consonant. */
export const consonantSyncopations: Rule = (exercise) => {
  const all = points(exercise);
  const ties = all.filter((point) => isDownbeat(exercise, point) && tiedIn(exercise, point));
  const consonant = ties.filter((point) => isConsonance(point.interval));
  return ties.length >= 3 && consonant.length / ties.length > MAX_CONSONANT_SHARE
    ? [violation('consonantSyncopations', 'suggestion', refs(...consonant), { count: consonant.length, total: ties.length })]
    : [];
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
  perfectsBehindSuspension,
  tonalUnisonInMiddle4,
  duboisCrossing,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  duboisRepeatedNote,
  voiceOverlap,
  interruptedSyncopation,
  consonantSyncopations,
  noFinalSuspension,
  tonalMultipleClimax,
  perfectInMiddleOn((exercise, point) => !isDownbeat(exercise, point)),
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  crossRelation,
  minorSecondClash,
  duboisVoiceSpacing,
  impliedSixFour,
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
  perfectsBehindSuspension,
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
  duboisVoiceSpacing,
  ...duboisLinePrefix,
];
