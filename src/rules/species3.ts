/**
 * Third species, two voices (Fux): four crotchets against each cantus firmus
 * semibreve (Latin first edition, pp. 63-66). Beat 1 is the downbeat; what is
 * specific to third species is the treatment of dissonance on beats 2-4.
 * Everything else is shared with second species (see species2.ts).
 * Which findings are errors, suggestions or remarks was decided by the project
 * owner (see CLAUDE.md).
 */
import { directionBetween, intervalBetween, type Exercise } from '../core';
import { isConsonance, type HarmonicPoint } from './analysis';
import { intervalParams, violation } from './helpers';
import {
  consecutiveImperfectDownbeats,
  counterpointSide,
  downbeatDissonance,
  isDownbeat,
  leapNotRecoveredSpecies2,
  perfectsOnDownbeats,
  points,
  refs,
  subdividedRhythm,
  unisonInMiddleSpecies2,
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
import type { Rule } from './types';

export const species3Rhythm: Rule = subdividedRhythm('species3Rhythm', 4);

/** Position in the bar of every harmonic point: 0 for the downbeat, 1-3 for the other crotchets. */
function beatsOf(exercise: Exercise, all: readonly HarmonicPoint[]): number[] {
  const beats: number[] = [];
  all.forEach((point, index) => {
    // after an opening rest the first point is the second crotchet
    beats.push(isDownbeat(exercise, point) ? 0 : (beats[index - 1] ?? 0) + 1);
  });
  return beats;
}

/**
 * Dissonance on beats 2-4 (Fux, pp. 63-65):
 * - beats 2 and 4 may be dissonant as passing notes: reached and left by step in
 *   the same direction (beat 4 only because the next downbeat is consonant);
 * - beat 3 is consonant, except a passing note that fills a leap of a third
 *   between a consonant beat 2 and a consonant beat 4 ("diminutio saltus tertiae");
 * - the cambiata: a dissonant beat 2 reached by step down may leap a third down
 *   to a consonant beat 3.
 * A lower neighbour note on beat 2 or 4 is a suggestion: Fux names only the passing note, but writes it twice in more voices and once
 * in florid counterpoint. Other neighbour notes and dissonances reached or left by other leaps are errors.
 */
export const weakBeatDissonanceSpecies3: Rule = (exercise) => {
  const side = counterpointSide(exercise);
  const all = points(exercise);
  const beats = beatsOf(exercise, all);
  return all.flatMap((point, index) => {
    const beat = beats[index] ?? 0;
    if (beat === 0 || isConsonance(point.interval)) return [];
    const { ref, note } = point[side];
    const events = exercise.voices[ref.voiceIndex]?.events ?? [];
    const previous = events[ref.eventIndex - 1];
    const next = events[ref.eventIndex + 1];
    const params = { beat: beat + 1, cambiata: 1, ...intervalParams(point.interval) };
    const fail = (reason: string) => [violation('weakBeatDissonance', 'error', refs(point), { reason, ...params })];
    if (previous?.kind !== 'note' || next?.kind !== 'note') return fail('leap');

    const toStep = intervalBetween(previous.pitch, note.pitch).number === 2;
    const fromStep = intervalBetween(note.pitch, next.pitch).number === 2;
    const comingDown = directionBetween(previous.pitch, note.pitch) === 'descending';
    const nextPoint = all[index + 1];

    if (beat === 1 && toStep && comingDown) {
      const cambiata =
        intervalBetween(note.pitch, next.pitch).number === 3 &&
        directionBetween(note.pitch, next.pitch) === 'descending' &&
        nextPoint !== undefined &&
        isConsonance(nextPoint.interval);
      if (cambiata) return [];
    }
    if (!toStep || !fromStep) return fail('leap');
    if (directionBetween(previous.pitch, note.pitch) !== directionBetween(note.pitch, next.pitch)) {
      return comingDown && beat !== 2 ? [violation('weakBeatDissonance', 'suggestion', refs(point), { reason: 'lowerNeighbor', ...params })] : fail('neighbor');
    }
    if (beat === 2) {
      const before = all[index - 1];
      const filled = before !== undefined && nextPoint !== undefined && isConsonance(before.interval) && isConsonance(nextPoint.interval);
      return filled ? [] : fail('thirdBeat');
    }
    return [];
  });
};

/**
 * Two fifths or octaves on consecutive downbeats with three notes between them:
 * Fux's own first example does it (p. 66, bars 3-4: octaves), so it is no error
 * here, only a remark. (Second species: error unless saved by a leap, see species2.ts.)
 */
export const perfectsAcrossBar: Rule = (exercise) =>
  perfectsOnDownbeats(exercise).map((found) =>
    found.severity === 'error'
      ? violation('perfectsAcrossBar', 'remark', found.notes, { fifth: found.ruleId === 'parallelFifths' ? 1 : 0 })
      : found,
  );

/**
 * All species 3 rules, errors first. Unlike second species there is no rule for the
 * first crotchet of the penultimate bar: Fux's own example starts it on a third.
 */
export const species3Rules: readonly Rule[] = [
  downbeatDissonance,
  weakBeatDissonanceSpecies3,
  openingInterval,
  closingInterval,
  cadence,
  perfectBySimilarMotion,
  perfectsAcrossBar,
  unisonInMiddleSpecies2,
  forbiddenLeap,
  repeatedNote,
  consecutiveImperfectDownbeats,
  leapNotRecoveredSpecies2,
  consecutiveLeaps,
  outlinedTritone,
  multipleClimax,
  voiceSpacing,
  voiceCrossing,
];
