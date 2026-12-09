/**
 * Second species, two voices, tonal setting (Salzer & Schachter with the owner's decisions:
 * docs/tonal-species-rules-sheet.md section C, docs/tonal-counterpoint-design.md sections 3.2 and 11).
 * The melodic, crossing, overlap and minor rules are those of tonal first species (the pair rules look at
 * every sounding point, so they judge the two minims of a bar as neighbours).
 */
import { comparePitch, directionBetween, midi, intervalBetween, motionBetween, simpleNumber, type Exercise } from '../../core';
import { counterpointIndices, isStep, melodicLine, perfectKind, type HarmonicPoint, type PlacedNote } from '../analysis';
import { pairs, runs, violation } from '../helpers';
import { counterpointSide, downbeatDissonance, isDownbeat, points, refs, species2Rhythm, weakBeatDissonance } from '../species2';
import { closingInterval, repeatedNote, voiceSpacing } from '../species1';
import type { Rule } from '../types';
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

/** The same interval on more than this many consecutive downbeats is a suggestion. */
export const MAX_SAME_DOWNBEAT = 3;

function downbeats(exercise: Exercise): HarmonicPoint[] {
  return points(exercise).filter((p) => isDownbeat(exercise, p));
}

/**
 * A unison in the middle: on a downbeat it is an error. On the weak beat it is accepted (a remark) only when
 * it is approached and left by step in opposite directions (S&S), an error otherwise.
 */
export const tonalUnisonInMiddle: Rule = (exercise) => {
  const side = counterpointSide(exercise);
  return points(exercise)
    .slice(1, -1)
    .filter((p) => p.interval.number === 1)
    .flatMap((p) => {
      if (isDownbeat(exercise, p)) return [violation('unisonInMiddle', 'error', refs(p))];
      const { ref, note } = p[side];
      const events = exercise.voices[ref.voiceIndex]?.events ?? [];
      const previous = events[ref.eventIndex - 1];
      const next = events[ref.eventIndex + 1];
      if (previous?.kind !== 'note' || next?.kind !== 'note') return []; // not judged until the next note exists
      const byStep = isStep(intervalBetween(previous.pitch, note.pitch)) && isStep(intervalBetween(note.pitch, next.pitch));
      const opposite = directionBetween(previous.pitch, note.pitch) !== directionBetween(note.pitch, next.pitch);
      return byStep && opposite ? [violation('weakBeatUnison', 'remark', refs(p))] : [violation('unisonInMiddle', 'error', refs(p), { weak: 1 })];
    });
};

/**
 * The same perfect interval on consecutive downbeats in similar motion: avoided. It is accepted when the
 * second one is reached by contrary motion from the weak beat, or by steps all in one direction.
 */
export const downbeatPerfects: Rule = (exercise) => {
  const all = points(exercise);
  const side = counterpointSide(exercise);
  return pairs(all.filter((p) => isDownbeat(exercise, p))).flatMap(([first, second]) => {
    const kind = perfectKind(second.interval);
    if (kind === undefined || perfectKind(first.interval) !== kind) return [];
    if (motionBetween(first.upper.note.pitch, second.upper.note.pitch, first.lower.note.pitch, second.lower.note.pitch) !== 'similarMotion') return [];
    const between = all.slice(all.indexOf(first), all.indexOf(second) + 1);
    const weak = between.at(-2);
    if (weak && motionBetween(weak.upper.note.pitch, second.upper.note.pitch, weak.lower.note.pitch, second.lower.note.pitch) === 'contraryMotion') return [];
    const line = between.map((p) => p[side].note.pitch);
    const steps = pairs(line).map(([a, b]) => [intervalBetween(a, b).number === 2, directionBetween(a, b)] as const);
    const oneWay = steps.every(([step, direction]) => step && direction === steps[0]![1]);
    return oneWay ? [] : [violation('downbeatPerfects', 'suggestion', refs(first, second), { fifth: kind === 'fifth' ? 1 : 0 })];
  });
};

/** The octave (or fifth) on the downbeat reached by contrary motion with a leap of the upper voice from the weak beat. */
function battuta(kind: 'unisonOrOctave' | 'fifth'): Rule {
  return (exercise) => {
    const all = points(exercise);
    return pairs(all).flatMap(([previous, current]) => {
      if (!isDownbeat(exercise, current) || perfectKind(current.interval) !== kind || current.interval.number === 1) return [];
      if (motionBetween(previous.upper.note.pitch, current.upper.note.pitch, previous.lower.note.pitch, current.lower.note.pitch) !== 'contraryMotion') return [];
      return intervalBetween(previous.upper.note.pitch, current.upper.note.pitch).number >= 3
        ? [violation(kind === 'fifth' ? 'quintaBattuta' : 'ottavaBattuta', kind === 'fifth' ? 'remark' : 'suggestion', refs(previous, current))]
        : [];
    });
  };
}
export const ottavaBattuta: Rule = battuta('unisonOrOctave');
export const quintaBattuta: Rule = battuta('fifth');

/** The same interval number (thirds, sixths...) on more than three consecutive downbeats. */
export const sameDownbeatInterval: Rule = (exercise) =>
  runs(downbeats(exercise), (a, b) => simpleNumber(a.interval) === simpleNumber(b.interval))
    .filter((run) => run.length > MAX_SAME_DOWNBEAT)
    .map((run) => violation('sameDownbeatInterval', 'suggestion', refs(...run), { count: run.length, number: simpleNumber((run[0] as HarmonicPoint).interval) }));

/** A leap of a third from the weak beat over the bar line that goes on in the same direction (a passing motion with a note left out, unbalanced across the bar). */
export const thirdLeapAcrossBar: Rule = (exercise) => {
  const side = counterpointSide(exercise);
  const all = points(exercise);
  return all.flatMap((current, index) => {
    const previous = all[index - 1];
    const next = all[index + 1];
    if (!previous || !next || !isDownbeat(exercise, current)) return [];
    const a = previous[side].note.pitch;
    const b = current[side].note.pitch;
    const c = next[side].note.pitch;
    if (intervalBetween(a, b).number !== 3) return [];
    return directionBetween(b, c) === directionBetween(a, b) ? [violation('thirdLeapAcrossBar', 'suggestion', refs(previous, current, next))] : [];
  });
};

/** The weak-beat dissonance of species 2, worded for the tonal setting (neighbour notes come with species 3). */
export const tonalWeakBeatDissonance: Rule = (exercise) =>
  weakBeatDissonance(exercise).map((v) => ({ ...v, params: { ...v.params, tonal: 1 } }));

/**
 * The line should have a subsidiary climax besides the main one (S&S: "at least one subsidiary high point before or
 * after the main climax", species 2; in species 3 one or two, high or low): a local peak (or, in the lower voice,
 * a local valley) that is not the main climax. A suggestion when there is none.
 */
export const noSubsidiaryClimax: Rule = (exercise) =>
  counterpointIndices(exercise).flatMap((voiceIndex) => {
    const voice = exercise.voices[voiceIndex];
    if (!voice) return [];
    const line: PlacedNote[] = [];
    for (const placed of melodicLine(voice, voiceIndex)) {
      const previous = line.at(-1);
      if (!previous || midi(previous.note.pitch) !== midi(placed.note.pitch)) line.push(placed);
    }
    if (line.length < 5) return [];
    const heights = line.map(({ note }) => midi(note.pitch));
    const top = Math.max(...heights);
    const below = voiceIndex === 1;
    const subsidiary = line.filter((_, i) => {
      if (i === 0 || i === line.length - 1) return false;
      const h = heights[i] as number;
      const before = heights[i - 1] as number;
      const after = heights[i + 1] as number;
      const peak = h > before && h > after && h < top;
      const valley = h < before && h < after;
      return peak || (below && valley);
    });
    return subsidiary.length === 0 ? [violation('noSubsidiaryClimax', 'suggestion', line.filter((_, i) => heights[i] === top).map((n) => n.ref))] : [];
  });

/** All tonal species 2 rules (two voices), errors first. */
export const tonalSpecies2Rules: readonly Rule[] = [
  downbeatDissonance,
  tonalWeakBeatDissonance,
  tonalOpening,
  closingInterval,
  tonalCadence,
  tonalPerfectMotion,
  antiparallelPerfects,
  unisonOctaveExchange,
  tonalUnisonInMiddle,
  tonalVoiceCrossing,
  voiceOverlap,
  tonalForbiddenLeap,
  tonalMultipleClimax,
  tonalNonDiatonicLine,
  repeatedNote,
  sameDownbeatInterval,
  downbeatPerfects,
  ottavaBattuta,
  quintaBattuta,
  simultaneousLeaps,
  perfectInMiddleOn(isDownbeat),
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  sixthLeaps,
  tendencyToneLeap,
  crossRelation,
  thirdLeapAcrossBar,
  noSubsidiaryClimax,
  voiceSpacing,
];

export { species2Rhythm as tonalSpecies2Rhythm };

/**
 * Rules whose findings on a beginning never disappear by adding notes (the weak-beat rule and the
 * weak unison are judged without the last note, see the solver). Not here: the cadence, the closing interval,
 * the high point and the share of perfect intervals.
 */
export const tonalSpecies2Prefix: readonly Rule[] = [
  downbeatDissonance,
  tonalWeakBeatDissonance,
  tonalOpening,
  tonalPerfectMotion,
  antiparallelPerfects,
  unisonOctaveExchange,
  tonalUnisonInMiddle,
  tonalVoiceCrossing,
  voiceOverlap,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  repeatedNote,
  sameDownbeatInterval,
  downbeatPerfects,
  ottavaBattuta,
  simultaneousLeaps,
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  sixthLeaps,
  tendencyToneLeap,
  crossRelation,
  thirdLeapAcrossBar,
  voiceSpacing,
];
