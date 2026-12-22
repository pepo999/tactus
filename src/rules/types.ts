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
  | 'openingRest'
  | 'separatedFifths'
  | 'separatedOctaves'
  | 'compoundOutline'
  | 'penultimateTie'
  | 'dottedMinim'
  | 'sequence'
  | 'figureReturns'
  | 'impliedSixFour'
  | 'chordSuccession'
  | 'augmentedOutline'
  | 'arpeggio'
  | 'octaveReturn'
  | 'lineRange'
  | 'repeatedFigure'
  | 'tritoneRelation'
  | 'minorSecondClash'
  | 'unisonByClash'
  | 'chordsInBar'
  | 'unisonNeighbour'
  | 'sixthAcrossBar'
  | 'shortPreparation'
  | 'noFinalSuspension'
  | 'doubleRepetition'
  | 'parallelImperfects'
  | 'speciesStart'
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
  | 'perfectsAcrossLigature'
  | 'minorSixthDown'
  | 'perfectsAcrossBar'
  | 'weakBeatUnison'
  // cantus firmus errors
  | 'cantusStart'
  | 'cantusEnding'
  | 'nonDiatonic'
  | 'cantusRange'
  // tonal species 1
  | 'tonalOpening'
  | 'tonalCadence'
  | 'antiparallelPerfects'
  | 'unisonOctaveExchange'
  | 'crossedPerfects'
  | 'voiceOverlap'
  | 'minorAlterations'
  | 'simultaneousLeaps'
  | 'perfectInMiddle'
  | 'sixthLeaps'
  | 'tendencyToneLeap'
  | 'crossRelation'
  // tonal species 2
  | 'downbeatPerfects'
  | 'ottavaBattuta'
  | 'quintaBattuta'
  | 'thirdLeapAcrossBar'
  | 'noSubsidiaryClimax'
  // tonal species 3
  | 'neighborOnThirdBeat'
  | 'skippedPassingTone'
  | 'perfectDownbeatRun'
  | 'unbalancedLeap'
  | 'climaxBeat'
  | 'fifthLeaps'
  // tonal species 4
  | 'unusualSuspension'
  | 'suspensionRun'
  | 'consonantSyncopations'
  | 'interruptedSyncopation'
  | 'unsyncopatedShare'
  | 'perfectsByLeap'
  // tonal first species, three and four voices
  | 'multiOpening'
  | 'multiClosing'
  | 'multiCadence'
  | 'chordDoubling'
  | 'incompleteChords'
  | 'outerSpacing'
  | 'upperSpacing'
  | 'middleVoiceLow'
  // tonal species 2-5, three and four voices
  | 'restOpening'
  // tonal cantus firmus
  | 'cantusPenultimateLeap'
  | 'tonalNonDiatonic'
  | 'cantusRangeTenth'
  | 'climaxOnLeadingTone'
  | 'leapsInRow'
  | 'cantusLeapCount'
  | 'largeLeaps'
  | 'outlinedDissonance'
  | 'longRun'
  | 'fewDirectionChanges'
  | 'dominantTone'
  | 'melodicSequence'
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
  | 'eighthStep'
  | 'eighthLeapIn'
  | 'lateResolution'
  | 'delayedSuspension'
  | 'manyQuavers'
  | 'valueRun'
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
  | 'harmonyRepeatedOverBar'
  | 'harmonyUnison'
  | 'allSimilar'
  | 'falseTritone'
  | 'weakSuccession'
  | 'doubledDiminishedFifth'
  | 'seventhApproach'
  | 'falseRelation'
  | 'chromaticDoubling'
  | 'chromaticResolution'
  | 'chromaticApproach'
  | 'modulationUnresolved'
  | 'modulationConfirm'
  | 'modulationExit'
  | 'keySuccession'
  | 'alteredResolution'
  | 'alteredDoubling'
  | 'alteredPosition'
  | 'pedal'
  | 'seventhPreparation'
  | 'seventhToRoot'
  | 'fourThree'
  | 'outerSyncope'
  | 'ninthPosition'
  | 'ninthApproach'
  | 'ninthInversion'
  | 'ninthCadence'
  | 'escapeTone'
  | 'ornamentAgainstThird'
  | 'suspensionWeakBeat'
  | 'suspensionVague'
  // harmony with decorations (Fioriture; see harmonyOrnaments.ts)
  | 'unexplainedNote'
  | 'suspensionPreparation'
  | 'suspensionResolution'
  | 'suspensionDoubledResolution'
  | 'suspensionShortPreparation'
  | 'accentedDoubledResolution'
  | 'retardation'
  | 'appoggiatura'
  | 'anticipationByLeap'
  | 'unaccentedAppoggiatura'
  | 'minorPassingSpelling'
  | 'clashingOrnaments'
  | 'busyBeat'
  | 'leadingToneTransferred'
  // canon
  | 'canonStructure'
  | 'canonLeaderStart'
  | 'canonRest'
  | 'canonAlteration';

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
