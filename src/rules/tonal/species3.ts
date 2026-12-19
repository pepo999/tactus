/**
 * Third species, two voices, tonal setting (Dubois: docs/dubois-rules-sheet.md). Four crotchets against each cantus
 * firmus note, the last bar one semibreve. The opening, cadence, crossing and minor rules are those of tonal species 1
 * and 2; what is specific here is the dissonance on the crotchets 2-4 and the melody of a line in crotchets.
 */
import { comparePitch, directionBetween, intervalBetween, midi, motionBetween, type Exercise, type Pitch } from '../../core';
import { counterpointIndices, isConsonance, melodicLine, type HarmonicPoint, type PlacedNote } from '../analysis';
import { intervalParams, runs, violation } from '../helpers';
import { counterpointSide, downbeatDissonance, isDownbeat, points, refs } from '../species2';
import { species3Rhythm } from '../species3';
import { closingInterval } from '../species1';
import type { NoteRef, Rule, Violation } from '../types';
import {
  duboisCrossing,
  duboisLinePrefix,
  duboisLineRules,
  duboisRepeatedNote,
  openingRest,
  separatedPerfects,
  thirdAcrossBar,
  tritoneRelation,
  unisonByClash,
  unisonNeighbour,
  chordsInBar, duboisVoiceSpacing, impliedSixFour } from './dubois';
import {
  antiparallelPerfects,
  crossRelation,
  perfectInMiddleOn,
  tonalCadence,
  tonalConsecutiveLeaps,
  tonalForbiddenLeap,
  tonalLeapNotRecovered,
  tonalLeapsInRow,
  tonalNonDiatonicLine,
  tonalOpening,
  tonalPerfectMotion,
  unisonOctaveExchange,
  voiceOverlap,
} from './species1';
import { tonalConsecutiveImperfectPoints } from './species2';

/** A neighbour or passing note is a step: a note this close to the high point is part of its decoration. */
const DECORATION_SEMITONES = 4;

const CROTCHETS = 4;

function beatOf(point: HarmonicPoint, side: 'upper' | 'lower'): number {
  return point[side].ref.eventIndex % CROTCHETS;
}

function counterpointLines(exercise: Exercise): PlacedNote[][] {
  return counterpointIndices(exercise).flatMap((index) => {
    const voice = exercise.voices[index];
    return voice ? [melodicLine(voice, index)] : [];
  });
}

const isStepBetween = (a: Pitch, b: Pitch): boolean => intervalBetween(a, b).number === 2;

// ---------------------------------------------------------------- dissonance on the crotchets 2-4

/**
 * A dissonance on crotchet 2, 3 or 4 is a passing note (step, same direction) or a neighbour note (step away and back),
 * between two consonances. Anything else is an error.
 */
export const tonalWeakBeatDissonance3: Rule = (exercise) => {
  const side = counterpointSide(exercise);
  const all = points(exercise);
  return all.flatMap((point, k): Violation[] => {
    const { ref, note } = point[side];
    const beat = beatOf(point, side);
    if (beat === 0 || isConsonance(point.interval)) return [];
    const events = exercise.voices[ref.voiceIndex]?.events ?? [];
    const at = (offset: number): Pitch | undefined => {
      const event = events[ref.eventIndex + offset];
      return event?.kind === 'note' ? event.pitch : undefined;
    };
    const params = { tonal: 1, species: 3, beat: beat + 1, ...intervalParams(point.interval) };
    const fail = (reason: string): Violation[] => [violation('weakBeatDissonance', 'error', refs(point), { reason, ...params })];

    const before = at(-1);
    const after = at(1);
    if (!before || !after || !isStepBetween(before, note.pitch) || !isStepBetween(note.pitch, after)) return fail('leap');
    const previous = all[k - 1];
    const next = all[k + 1];
    if (previous && next && isConsonance(previous.interval) && isConsonance(next.interval)) return [];
    return fillsFourth(all, k, at) ? [] : fail('adjacent');
  });
};

// ---------------------------------------------------------------- perfect intervals

export function motionOf(a: HarmonicPoint, b: HarmonicPoint) {
  return motionBetween(a.upper.note.pitch, b.upper.note.pitch, a.lower.note.pitch, b.lower.note.pitch);
}

/**
 * Two dissonant crotchets in a row are allowed when they fill a fourth by step in one direction between two consonances
 * (Dubois writes it five times; rule-check.md, S3-1). `at` gives the pitch `offset` notes from the point `k`.
 */
export function fillsFourth(all: readonly HarmonicPoint[], k: number, at: (offset: number) => Pitch | undefined): boolean {
  const consonant = (i: number) => {
    const point = all[i];
    return point !== undefined && isConsonance(point.interval);
  };
  return [k, k - 1].some((first) => {
    const second = first + 1;
    if (consonant(first) || consonant(second) || !consonant(first - 1) || !consonant(second + 1)) return false;
    const line = [-1, 0, 1, 2].map((step) => at(first - k + step));
    if (line.some((pitch) => pitch === undefined)) return false;
    const moves = line.slice(1).map((pitch, i) => [line[i] as Pitch, pitch as Pitch] as const);
    return (
      moves.every(([from, to]) => isStepBetween(from, to)) &&
      new Set(moves.map(([from, to]) => directionBetween(from, to))).size === 1
    );
  });
}

/** The counterpoint note of the point is reached by a leap (a third or more) from the note before it. */
export function reachedByLeap(exercise: Exercise, point: HarmonicPoint): boolean {
  const { ref, note } = point[counterpointSide(exercise)];
  const previous = exercise.voices[ref.voiceIndex]?.events[ref.eventIndex - 1];
  return previous?.kind === 'note' && intervalBetween(previous.pitch, note.pitch).number > 2;
}

/** A unison in the middle: an error on the first crotchet; on crotchets 2-4 it is tolerated (a remark). */
export const tonalUnisonInMiddle3: Rule = (exercise) =>
  points(exercise)
    .slice(1, -1)
    .filter((p) => p.interval.number === 1)
    .map((p) => (isDownbeat(exercise, p) ? violation('unisonInMiddle', 'error', refs(p)) : violation('weakBeatUnison', 'remark', refs(p), { tonal: 1 })));

// ---------------------------------------------------------------- the line

/** The minor sixth is only used inside a bar. */
export const sixthAcrossBar: Rule = (exercise) =>
  counterpointIndices(exercise).flatMap((voiceIndex) => {
    const events = exercise.voices[voiceIndex]?.events ?? [];
    return events.flatMap((event, index): Violation[] => {
      const next = events[index + 1];
      if (event.kind !== 'note' || next?.kind !== 'note' || index % CROTCHETS !== CROTCHETS - 1) return [];
      if (intervalBetween(event.pitch, next.pitch).number !== 6 || comparePitch(event.pitch, next.pitch) === 0) return [];
      const where: NoteRef[] = [index, index + 1].map((eventIndex) => ({ voiceIndex, eventIndex }));
      return [violation('sixthAcrossBar', 'error', where)];
    });
  });

/**
 * One high point, reached once (the final note is left out). Two occurrences that are only a decoration of
 * each other (a neighbour note between them, at most two notes between) count as one. Dubois is silent: a suggestion.
 */
export const tonalMultipleClimax3: Rule = (exercise) =>
  counterpointLines(exercise).flatMap((full) => {
    const line = full.slice(0, -1);
    if (line.length === 0) return [];
    const top = Math.max(...line.map(({ note }) => midi(note.pitch)));
    const groups: number[][] = [];
    line.forEach((placed, i) => {
      if (midi(placed.note.pitch) !== top) return;
      const group = groups.at(-1);
      const last = group?.at(-1);
      const decorated = last !== undefined && i - last <= 3 && line.slice(last + 1, i).every((n) => top - midi(n.note.pitch) <= DECORATION_SEMITONES);
      if (group && decorated) group.push(i);
      else groups.push([i]);
    });
    return groups.length > 1 ? [violation('multipleClimax', 'suggestion', groups.map((g) => (line[g[0] as number] as PlacedNote).ref), { count: groups.length })] : [];
  });

// ---------------------------------------------------------------- the rule sets

/** All tonal species 3 rules (two voices), errors first. */
export const tonalSpecies3Rules: readonly Rule[] = [
  openingRest,
  downbeatDissonance,
  tonalWeakBeatDissonance3,
  tonalOpening,
  closingInterval,
  tonalCadence,
  tonalPerfectMotion,
  antiparallelPerfects,
  chordsInBar,
  separatedPerfects,
  unisonOctaveExchange,
  tonalUnisonInMiddle3,
  unisonNeighbour,
  duboisCrossing,
  tritoneRelation,
  tonalForbiddenLeap,
  sixthAcrossBar,
  tonalNonDiatonicLine,
  duboisRepeatedNote,
  voiceOverlap,
  unisonByClash,
  tonalConsecutiveImperfectPoints,
  thirdAcrossBar,
  tonalMultipleClimax3,
  perfectInMiddleOn(isDownbeat),
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  crossRelation,
  duboisVoiceSpacing,
  impliedSixFour,
  ...duboisLineRules,
];

export { species3Rhythm as tonalSpecies3Rhythm };

/**
 * Rules whose findings on a beginning never disappear by adding notes (the dissonance rule waits for the notes it
 * needs after the last one, see the solver). Not here: the cadence, the closing interval, the high point and the
 * share of perfect intervals.
 */
export const tonalSpecies3Prefix: readonly Rule[] = [
  openingRest,
  downbeatDissonance,
  tonalWeakBeatDissonance3,
  tonalOpening,
  tonalPerfectMotion,
  antiparallelPerfects,
  chordsInBar,
  separatedPerfects,
  unisonOctaveExchange,
  unisonNeighbour,
  duboisCrossing,
  tritoneRelation,
  tonalForbiddenLeap,
  sixthAcrossBar,
  tonalNonDiatonicLine,
  duboisRepeatedNote,
  voiceOverlap,
  unisonByClash,
  tonalConsecutiveImperfectPoints,
  thirdAcrossBar,
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  crossRelation,
  duboisVoiceSpacing,
  ...duboisLinePrefix,
];
