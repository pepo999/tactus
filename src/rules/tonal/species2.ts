/**
 * Second species, two voices, tonal setting (Dubois: docs/dubois-rules-sheet.md). The melodic, crossing, overlap and
 * minor rules are those of tonal first species (the pair rules look at every sounding point, so they judge the two
 * minims of a bar as neighbours).
 */
import { simpleNumber, type Exercise } from '../../core';
import type { HarmonicPoint } from '../analysis';
import { runs, violation } from '../helpers';
import { counterpointSide, downbeatDissonance, isDownbeat, points, refs, species2Rhythm, subdividedRhythm, weakBeatDissonanceWith } from '../species2';
import { tonalSyncopation } from './species4';
import { closingInterval } from '../species1';
import type { Rule, Violation } from '../types';
import {
  duboisCrossing,
  duboisLinePrefix,
  duboisLineRules,
  duboisRepeatedNote,
  minorSecondClash,
  openingRest,
  separatedPerfects,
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

/** The same interval on more than this many consecutive downbeats is a suggestion. */
export const MAX_SAME_DOWNBEAT = 3;

function downbeats(exercise: Exercise): HarmonicPoint[] {
  return points(exercise).filter((p) => isDownbeat(exercise, p));
}

/** A unison in the middle: an error on a downbeat, tolerated on the weak beat (a remark). */
export const tonalUnisonInMiddle: Rule = (exercise) =>
  points(exercise)
    .slice(1, -1)
    .filter((p) => p.interval.number === 1)
    .map((p) => (isDownbeat(exercise, p) ? violation('unisonInMiddle', 'error', refs(p)) : violation('weakBeatUnison', 'remark', refs(p), { tonal: 1 })));

/**
 * More than three thirds or sixths in a row, counted on every point where a note starts (the intervals really heard one after
 * the other), as in the first species ("Si asterrà", rule 4). Dubois means it beyond the first species: in the fourth he says the
 * syncopes "often force" more than three (rule 7, so that species leaves it out), and in three voices he sends back to "la stessa
 * specie a due parti" (rule 10). It was missing from species 2, 3 and 5 (severity audit, rule-check.md). Counted on the downbeats
 * only, his own examples break it (seven downbeat thirds in a row in his second species), so a third or sixth heard between them
 * breaks the run. An error in species 2 and 3; a suggestion in the fifth, where one of his examples has four in a row.
 */
export const tonalConsecutiveImperfectWith =
  (severity: Violation['severity']): Rule =>
  (exercise) =>
    runs(points(exercise), (a, b) => simpleNumber(a.interval) === simpleNumber(b.interval))
      .filter((run) => run.length > 3 && run[0] !== undefined && [3, 6].includes(simpleNumber(run[0].interval)))
      .map((run) => violation('consecutiveImperfect', severity, refs(...run), { number: simpleNumber((run[0] as HarmonicPoint).interval), count: run.length }));

/** More than three thirds or sixths in a row in species 2 and 3: an error. */
export const tonalConsecutiveImperfectPoints: Rule = tonalConsecutiveImperfectWith('error');

/** The weak-beat dissonance of species 2: in the tonal setting a neighbour note is allowed too (rule-check.md, S2-1). */
export const tonalWeakBeatDissonance: Rule = (exercise) =>
  weakBeatDissonanceWith({ neighbours: true })(exercise).map((v) => ({ ...v, params: { ...v.params, tonal: 1 } }));

// ---------------------------------------------------------------- the tie into the penultimate bar

/**
 * Dubois allows, exceptionally, the weak half of the third-last bar tied into the penultimate bar, with the cantus firmus in the
 * bass (the counterpoint above; rule-check.md, S2-5). Any other tie is a rhythm error.
 */
export const tonalSpecies2Rhythm: Rule = (exercise) =>
  counterpointSide(exercise) === 'upper'
    ? subdividedRhythm('species2Rhythm', 2, (index, bars) => index === (bars - 3) * 2 + 1)(exercise)
    : species2Rhythm(exercise);

/** Whether a finding's counterpoint note is the second half of a tie. */
function onTiedNote(exercise: Exercise, v: Violation): boolean {
  const index = exercise.voices.findIndex((voice) => voice.role === 'counterpoint');
  const note = v.notes.find((n) => n.voiceIndex === index);
  const before = note && exercise.voices[index]?.events[note.eventIndex - 1];
  return before?.kind === 'note' && before.tiedToNext;
}

/** The downbeat: consonant, except the tied note of the penultimate bar, which is judged as a fourth-species suspension. */
export const tonalDownbeat2: Rule = (exercise) => [
  ...downbeatDissonance(exercise).filter((v) => !onTiedNote(exercise, v)),
  ...tonalSyncopation(exercise).filter((v) => onTiedNote(exercise, v)),
];

/** The tie into the penultimate bar is an exception: a remark. */
export const penultimateTie: Rule = (exercise) =>
  exercise.voices.flatMap((voice, voiceIndex) =>
    voice.role !== 'counterpoint'
      ? []
      : voice.events.flatMap((event, eventIndex) =>
          event.kind === 'note' && event.tiedToNext
            ? [violation('penultimateTie', 'remark', [{ voiceIndex, eventIndex }, { voiceIndex, eventIndex: eventIndex + 1 }])]
            : [],
        ),
  );

/** All tonal species 2 rules (two voices), errors first. */
export const tonalSpecies2Rules: readonly Rule[] = [
  openingRest,
  tonalDownbeat2,
  tonalWeakBeatDissonance,
  tonalOpening,
  closingInterval,
  tonalCadence,
  tonalPerfectMotion,
  antiparallelPerfects,
  separatedPerfects,
  unisonOctaveExchange,
  tonalUnisonInMiddle,
  duboisCrossing,
  tritoneRelation,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  duboisRepeatedNote,
  voiceOverlap,
  minorSecondClash,
  tonalConsecutiveImperfectPoints,
  tonalMultipleClimax,
  perfectInMiddleOn(isDownbeat),
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  crossRelation,
  duboisVoiceSpacing,
  impliedSixFour,
  penultimateTie,
  ...duboisLineRules,
];

/**
 * Rules whose findings on a beginning never disappear by adding notes (the weak-beat rule and the
 * weak unison are judged without the last note, see the solver). Not here: the cadence, the closing interval,
 * the high point and the share of perfect intervals.
 */
export const tonalSpecies2Prefix: readonly Rule[] = [
  openingRest,
  downbeatDissonance,
  tonalWeakBeatDissonance,
  tonalOpening,
  tonalPerfectMotion,
  antiparallelPerfects,
  separatedPerfects,
  unisonOctaveExchange,
  tonalUnisonInMiddle,
  duboisCrossing,
  tritoneRelation,
  tonalForbiddenLeap,
  tonalNonDiatonicLine,
  duboisRepeatedNote,
  voiceOverlap,
  minorSecondClash,
  tonalConsecutiveImperfectPoints,
  tonalLeapNotRecovered,
  tonalConsecutiveLeaps,
  tonalLeapsInRow,
  crossRelation,
  duboisVoiceSpacing,
  ...duboisLinePrefix,
];
