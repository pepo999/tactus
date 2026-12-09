/**
 * Third species, two voices, tonal setting (Salzer & Schachter with the owner's decisions:
 * docs/tonal-species-rules-sheet.md section D). Four crotchets against each cantus firmus note, the last bar one
 * semibreve. The opening, cadence, melodic, crossing and minor rules are those of tonal species 1 and 2; what is
 * specific here is the treatment of the dissonance on the crotchets 2-4, the perfect intervals at a distance and the
 * melodic shape of a line with more notes.
 */
import { comparePitch, directionBetween, intervalBetween, midi, motionBetween, type Exercise, type Pitch } from '../../core';
import { counterpointIndices, isConsonance, isLeap, melodicLine, perfectKind, type HarmonicPoint, type PlacedNote } from '../analysis';
import { intervalParams, runs, violation } from '../helpers';
import { counterpointSide, downbeatDissonance, isDownbeat, points, refs } from '../species2';
import { species3Rhythm } from '../species3';
import { closingInterval, repeatedNote, voiceSpacing } from '../species1';
import type { NoteRef, Rule, RuleId, Violation } from '../types';
import {
  antiparallelPerfects,
  crossRelation,
  perfectInMiddleOn,
  simultaneousLeaps,
  tendencyToneLeap,
  tonalCadence,
  tonalConsecutiveLeaps,
  tonalForbiddenLeap,
  tonalLeapNotRecovered,
  tonalLeapsInRow,
  tonalNonDiatonicLine,
  tonalOpening,
  tonalVoiceCrossing,
  unisonOctaveExchange,
  voiceOverlap,
} from './species1';
import { noSubsidiaryClimax, ottavaBattuta, quintaBattuta, sameDownbeatInterval } from './species2';

/** Leaps of a fifth or more: sparingly (more than this many is a suggestion). */
export const MAX_FIFTH_LEAPS = 2;
/** The same perfect interval on this many consecutive downbeats or more is a suggestion. */
export const MAX_PERFECT_DOWNBEATS = 2;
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
 * A dissonance on crotchet 2, 3 or 4 is allowed only as one of these (the notes before and after it are consonant):
 * a passing note (step, same direction); a neighbour note (step away and back; on crotchet 3 only as a suggestion);
 * a double neighbour (the two neighbours of the note on the downbeat, which comes back on crotchet 4); a cambiata
 * (a step to the dissonance, a leap of a third on in the same direction to a consonance, then a step the other way),
 * on crotchet 2 or 4; a skipped passing note (a leap of a third into it, then a step on: a remark). Anything else is an error.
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
    // while the line is being written the second note after this one may not exist yet: the solver waits for it
    const waiting = at(2) === undefined && at(1) !== undefined;
    const where: NoteRef[] = waiting ? [...refs(point), { voiceIndex: ref.voiceIndex, eventIndex: ref.eventIndex + 1 }] : refs(point);
    const params = { species: 3, beat: beat + 1, ...intervalParams(point.interval) };
    const fail = (reason: string): Violation[] => [violation('weakBeatDissonance', 'error', where, { reason, ...params })];

    const before = at(-1);
    const after = at(1);
    if (!before || !after) return fail('leap');
    const here = note.pitch;
    const before2 = all[k - 1];
    const after2 = all[k + 1];
    const around = before2 !== undefined && after2 !== undefined && isConsonance(before2.interval) && isConsonance(after2.interval);
    const toStep = isStepBetween(before, here);
    const fromStep = isStepBetween(here, after);
    const came = directionBetween(before, here);
    const went = directionBetween(here, after);

    // double neighbour: a, one neighbour, the neighbour on the other side, a again
    if (beat === 1) {
      const end = at(2);
      if (end && comparePitch(end, before) === 0 && isStepBetween(before, here) && isStepBetween(before, after) && came !== directionBetween(before, after)) return [];
    }
    if (beat === 2) {
      const start = at(-2);
      if (start && comparePitch(start, after) === 0 && isStepBetween(start, before) && isStepBetween(start, here) && directionBetween(start, before) !== directionBetween(start, here)) return [];
    }
    if (!around) return fail('adjacent');
    if (toStep && fromStep && came === went) return [];
    if (toStep && fromStep) {
      return beat === 2 ? [violation('neighborOnThirdBeat', 'suggestion', refs(point))] : [];
    }
    if (toStep && came === went && intervalBetween(here, after).number === 3 && (beat === 1 || beat === 3)) {
      const then = at(2);
      const next = all[k + 2];
      if (then && next && isStepBetween(after, then) && directionBetween(after, then) !== went && isConsonance(next.interval)) return [];
    }
    if (intervalBetween(before, here).number === 3 && fromStep && came === went) {
      return [violation('skippedPassingTone', 'remark', refs(point))];
    }
    return fail('leap');
  });
};

// ---------------------------------------------------------------- perfect intervals

export function motionOf(a: HarmonicPoint, b: HarmonicPoint) {
  return motionBetween(a.upper.note.pitch, b.upper.note.pitch, a.lower.note.pitch, b.lower.note.pitch);
}

/** The counterpoint note of the point is reached by a leap (a third or more) from the note before it. */
export function reachedByLeap(exercise: Exercise, point: HarmonicPoint): boolean {
  const { ref, note } = point[counterpointSide(exercise)];
  const previous = exercise.voices[ref.voiceIndex]?.events[ref.eventIndex - 1];
  return previous?.kind === 'note' && intervalBetween(previous.pitch, note.pitch).number > 2;
}

/**
 * Fifths and octaves (unisons) in similar motion, by the number of notes between them: next to each other, or with one
 * note between, an error; with two notes between an error only if one of the two is emphasised by a leap; with three
 * (downbeat to downbeat) allowed (see `downbeatPerfectRun`); two afterbeats are free, except next to each other. A
 * perfect interval reached in similar motion (hidden) is an error on a downbeat, a suggestion on an afterbeat; the
 * cadence into the final octave is exempt.
 */
export const tonalSpecies3Perfects: Rule = (exercise) => {
  const all = points(exercise);
  const found: Violation[] = [];
  const idOf = (kind: 'fifth' | 'unisonOrOctave', hidden: boolean): RuleId =>
    kind === 'fifth' ? (hidden ? 'hiddenFifths' : 'parallelFifths') : hidden ? 'hiddenOctaves' : 'parallelOctaves';
  for (let j = 1; j < all.length; j++) {
    const current = all[j] as HarmonicPoint;
    const kind = perfectKind(current.interval);
    if (kind === undefined) continue;
    for (let gap = 1; gap <= 3 && gap <= j; gap++) {
      const earlier = all[j - gap] as HarmonicPoint;
      if (perfectKind(earlier.interval) !== kind || motionOf(earlier, current) !== 'similarMotion') continue;
      const downbeats = isDownbeat(exercise, earlier) || isDownbeat(exercise, current);
      const where = refs(earlier, current);
      const params = { distance: gap - 1 };
      if (gap === 1) found.push(violation(idOf(kind, false), 'error', where, params));
      else if (gap === 2) found.push(violation(idOf(kind, false), downbeats ? 'error' : 'suggestion', where, params));
      else if (downbeats && (reachedByLeap(exercise, earlier) || reachedByLeap(exercise, current))) found.push(violation(idOf(kind, false), 'error', where, params));
    }
    const previous = all[j - 1] as HarmonicPoint;
    if (perfectKind(previous.interval) === kind || motionOf(previous, current) !== 'similarMotion') continue;
    const final = j === all.length - 1;
    if (final && kind === 'unisonOrOctave') {
      const stepUpper = isStepBetween(previous.upper.note.pitch, current.upper.note.pitch);
      const stepLower = isStepBetween(previous.lower.note.pitch, current.lower.note.pitch);
      if (stepUpper || stepLower) continue;
    }
    found.push(violation(idOf(kind, true), isDownbeat(exercise, current) ? 'error' : 'suggestion', refs(previous, current)));
  }
  return found;
};

/** The same perfect interval on three or more consecutive downbeats, or on two in similar motion with a leap into the second: a suggestion. */
export const perfectDownbeatRun: Rule = (exercise) => {
  const downbeats = points(exercise).filter((p) => isDownbeat(exercise, p));
  const found: Violation[] = [];
  for (const run of runs(downbeats, (a, b) => perfectKind(a.interval) !== undefined && perfectKind(a.interval) === perfectKind(b.interval))) {
    if (run.length > MAX_PERFECT_DOWNBEATS && perfectKind((run[0] as HarmonicPoint).interval) !== undefined) {
      found.push(violation('perfectDownbeatRun', 'suggestion', refs(...run), { count: run.length }));
    }
  }
  for (let i = 1; i < downbeats.length; i++) {
    const a = downbeats[i - 1] as HarmonicPoint;
    const b = downbeats[i] as HarmonicPoint;
    if (perfectKind(b.interval) !== undefined && perfectKind(a.interval) === perfectKind(b.interval) && motionOf(a, b) === 'similarMotion' && reachedByLeap(exercise, b)) {
      found.push(violation('downbeatPerfects', 'suggestion', refs(a, b), { fifth: perfectKind(b.interval) === 'fifth' ? 1 : 0 }));
    }
  }
  return found;
};

/** A unison in the middle: an error on a downbeat; on crotchets 2-4 it is fine (a remark). */
export const tonalUnisonInMiddle3: Rule = (exercise) =>
  points(exercise)
    .slice(1, -1)
    .filter((p) => p.interval.number === 1)
    .map((p) => (isDownbeat(exercise, p) ? violation('unisonInMiddle', 'error', refs(p)) : violation('weakBeatUnison', 'remark', refs(p))));

// ---------------------------------------------------------------- the line

/**
 * One high point, reached once (the final note is left out). Two occurrences that are only a decoration of
 * each other (a neighbour note between them, at most two notes between) count as one.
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
    return groups.length > 1 ? [violation('multipleClimax', 'error', groups.map((g) => (line[g[0] as number] as PlacedNote).ref), { count: groups.length })] : [];
  });

/** The high point is best on a strong crotchet (1 or 3); for a lower voice a low point there will do too. A remark. */
export const climaxBeat: Rule = (exercise) =>
  counterpointLines(exercise).flatMap((line) => {
    if (line.length < 3) return [];
    const heights = line.map(({ note }) => midi(note.pitch));
    const strong = (placed: PlacedNote) => placed.ref.eventIndex % CROTCHETS === 0 || placed.ref.eventIndex % CROTCHETS === 2;
    const top = Math.max(...heights);
    const bottom = Math.min(...heights);
    const at = (h: number) => line.filter((_, i) => heights[i] === h);
    const lowerVoice = exercise.voices[1]?.role === 'counterpoint';
    const topOk = at(top).some(strong);
    const bottomOk = lowerVoice && at(bottom).some(strong);
    return topOk || bottomOk ? [] : [violation('climaxBeat', 'remark', at(top).map((n) => n.ref))];
  });

/** Leaps of a fifth or more used sparingly (a leap and the octave count the same). */
export const fifthLeaps: Rule = (exercise) =>
  counterpointLines(exercise).flatMap((line) => {
    const large = line.slice(1).flatMap((to, i) => (intervalBetween((line[i] as PlacedNote).note.pitch, to.note.pitch).number >= 5 ? [[line[i] as PlacedNote, to] as const] : []));
    return large.length > MAX_FIFTH_LEAPS
      ? [violation('fifthLeaps', 'suggestion', large.slice(MAX_FIFTH_LEAPS).flatMap(([a, b]) => [a.ref, b.ref]), { count: large.length })]
      : [];
  });

/** A leap that goes on in the direction of three or more stepwise notes: the line is unbalanced. */
export const unbalancedLeap: Rule = (exercise) =>
  counterpointLines(exercise).flatMap((line) =>
    line.slice(0, -3).flatMap((first, i) => {
      const [second, third, fourth] = [line[i + 1], line[i + 2], line[i + 3]] as PlacedNote[];
      if (!second || !third || !fourth) return [];
      const steps = isStepBetween(first.note.pitch, second.note.pitch) && isStepBetween(second.note.pitch, third.note.pitch);
      const direction = directionBetween(first.note.pitch, second.note.pitch);
      const run = steps && direction === directionBetween(second.note.pitch, third.note.pitch);
      const leap = isLeap(intervalBetween(third.note.pitch, fourth.note.pitch)) && directionBetween(third.note.pitch, fourth.note.pitch) === direction;
      return run && leap ? [violation('unbalancedLeap', 'suggestion', [first.ref, second.ref, third.ref, fourth.ref])] : [];
    }),
  );

// ---------------------------------------------------------------- the rule sets

/** All tonal species 3 rules (two voices), errors first. */
export const tonalSpecies3Rules: readonly Rule[] = [
  downbeatDissonance,
  tonalWeakBeatDissonance3,
  tonalOpening,
  closingInterval,
  tonalCadence,
  tonalSpecies3Perfects,
  antiparallelPerfects,
  unisonOctaveExchange,
  tonalUnisonInMiddle3,
  tonalVoiceCrossing,
  voiceOverlap,
  tonalForbiddenLeap,
  tonalMultipleClimax3,
  tonalNonDiatonicLine,
  repeatedNote,
  sameDownbeatInterval,
  perfectDownbeatRun,
  ottavaBattuta,
  quintaBattuta,
  simultaneousLeaps,
  perfectInMiddleOn(isDownbeat),
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  fifthLeaps,
  unbalancedLeap,
  tendencyToneLeap,
  crossRelation,
  noSubsidiaryClimax,
  climaxBeat,
  voiceSpacing,
];

export { species3Rhythm as tonalSpecies3Rhythm };

/**
 * Rules whose findings on a beginning never disappear by adding notes (the dissonance rule waits for the notes it
 * needs after the last one, see the solver). Not here: the cadence, the closing interval, the high point and the
 * share of perfect intervals.
 */
export const tonalSpecies3Prefix: readonly Rule[] = [
  downbeatDissonance,
  tonalWeakBeatDissonance3,
  tonalOpening,
  tonalSpecies3Perfects,
  antiparallelPerfects,
  unisonOctaveExchange,
  tonalVoiceCrossing,
  voiceOverlap,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  repeatedNote,
  sameDownbeatInterval,
  perfectDownbeatRun,
  ottavaBattuta,
  simultaneousLeaps,
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  fifthLeaps,
  unbalancedLeap,
  tendencyToneLeap,
  crossRelation,
  voiceSpacing,
];
