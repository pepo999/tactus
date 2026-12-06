import type { Exercise } from '../core';

/**
 * - error: a hard rule violation;
 * - suggestion: a stylistic issue (costs score points);
 * - remark: neither wrong nor plain correct, something Fux accepts or comments on
 *   (e.g. two fifths saved by a leap): shown to the user to learn, no score change.
 */
export type Severity = 'error' | 'suggestion' | 'remark';

export type RuleId =
  // errors
  | 'species1Rhythm'
  | 'dissonance'
  | 'openingInterval'
  | 'closingInterval'
  | 'cadence'
  | 'parallelFifths'
  | 'parallelOctaves'
  | 'hiddenFifths'
  | 'hiddenOctaves'
  | 'leapIntoOctave'
  | 'unisonByLeap'
  | 'unisonInMiddle'
  | 'forbiddenLeap'
  | 'repeatedNote'
  // second species
  | 'species2Rhythm'
  | 'weakBeatDissonance'
  | 'penultimateBar'
  // third species
  | 'species3Rhythm'
  // fourth species
  | 'species4Rhythm'
  | 'syncopation'
  // fifth species
  | 'species5Rhythm'
  // remarks (no score change)
  | 'perfectsSavedByLeap'
  | 'perfectsAcrossBar'
  | 'weakBeatUnison'
  // cantus firmus errors
  | 'cantusStart'
  | 'cantusEnding'
  | 'nonDiatonic'
  | 'cantusRange'
  // suggestions
  | 'tooManyLeaps'
  | 'consecutiveImperfect'
  | 'leapNotRecovered'
  | 'consecutiveLeaps'
  | 'outlinedTritone'
  | 'multipleClimax'
  | 'voiceSpacing'
  | 'voiceCrossing'
  | 'missedLigature'
  | 'incompleteTriad'
  | 'limpingCrotchets'
  | 'monotonousRhythm'
  | 'syncopatedSeventhBelow'
  // harmony (four voices, one chord per bar; see harmony.ts)
  | 'unknownChord'
  | 'missingThird'
  | 'leadingToneDoubled'
  | 'seventhDoubled'
  | 'harmonyParallel'
  | 'harmonyLeap'
  | 'leadingToneResolution'
  | 'seventhResolution'
  | 'harmonyCadence'
  | 'leadingToneFrustrated'
  | 'contraryPerfect'
  | 'hiddenPerfect'
  | 'harmonyCrossing'
  | 'harmonyOverlap'
  | 'harmonySpacing'
  | 'outOfRange'
  | 'doubledThird'
  | 'sixFour'
  | 'diminishedRoot'
  | 'innerLeap'
  | 'finalInversion'
  | 'harmonyRepeatedOverBar';

/** A note in the exercise: the event at `eventIndex` in the voice at `voiceIndex`. */
export interface NoteRef {
  readonly voiceIndex: number;
  readonly eventIndex: number;
}

/**
 * One problem found in an exercise.
 * `notes` says where it is; the explanation (why) is produced from `ruleId`
 * and `params` by a message catalog (see messages.it.ts), so rules stay free
 * of UI text and can be translated.
 */
export interface Violation {
  readonly ruleId: RuleId;
  readonly severity: Severity;
  readonly notes: readonly NoteRef[];
  readonly params: Readonly<Record<string, string | number>>;
}

/** A rule is a pure function from an exercise to the violations it finds. */
export type Rule = (exercise: Exercise) => Violation[];
