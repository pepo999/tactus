/**
 * English explanations for violations: the same shape as `messages.it.ts` (the Italian ones, the first language).
 */
import type { Quality } from '../core';
import type { RuleId, Violation } from './types';

const where = (v: Violation): string => {
  const place = Number(v.params.beat) > 0 ? `Bar ${v.params.bar}, beat ${v.params.beat}` : `Bar ${v.params.bar}`;
  return v.params.half === 2 ? `${place}, second quaver` : place;
};

const NUMBER_NAMES: Record<number, string> = {
  1: 'unison',
  2: 'second',
  3: 'third',
  4: 'fourth',
  5: 'fifth',
  6: 'sixth',
  7: 'seventh',
  8: 'octave',
  9: 'ninth',
  10: 'tenth',
  11: 'eleventh',
  12: 'twelfth',
  13: 'thirteenth',
  14: 'fourteenth',
  15: 'fifteenth',
};

const QUALITY_NAMES: Record<Quality, string> = {
  doublyDiminished: 'doubly diminished',
  diminished: 'diminished',
  minor: 'minor',
  perfect: 'perfect',
  major: 'major',
  augmented: 'augmented',
  doublyAugmented: 'doubly augmented',
};

/** "perfect fifth", "major sixth", "augmented unison". */
export function intervalNameEn(quality: Quality, number: number): string {
  return `${QUALITY_NAMES[quality]} ${NUMBER_NAMES[number] ?? `interval of ${number}`}`;
}

function intervalOf(violation: Violation): string {
  const { quality, number } = violation.params;
  return typeof quality === 'string' && typeof number === 'number' ? intervalNameEn(quality as Quality, number) : 'interval';
}

/** Adds the indefinite article: "a perfect fifth", "an augmented unison". */
function articled(name: string): string {
  return /^[aeiou]/.test(name) ? `an ${name}` : `a ${name}`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const VOICE_NAMES = ['the soprano', 'the alto', 'the tenor', 'the bass'];
function voiceName(index: string | number | undefined): string {
  return VOICE_NAMES[Number(index)] ?? 'a voice';
}

const MESSAGES: Record<RuleId, (violation: Violation) => string> = {
  species1Rhythm: (v) =>
    v.params.reason === 'noteCount'
      ? 'In first species the counterpoint has one note for every note of the cantus firmus.'
      : 'In first species every note of the counterpoint has the same length as the note of the cantus firmus, with no rests or ties.',
  dissonance: (v) =>
    v.params.reason === 'together'
      ? `${capitalize(intervalOf(v))}: both voices strike a dissonance together. When both move at the same moment the sound must be a consonance.`
      : v.params.reason === 'downbeat'
      ? `${capitalize(intervalOf(v))} on the strong beat: one voice strikes a dissonant note against the other. Here a dissonance is allowed only as a suspension: the held note was consonant when it was struck and then steps down onto a consonance.`
      : v.params.reason === 'bass'
      ? `${capitalize(intervalOf(v))} against the bass: every voice must be consonant with the lowest voice (the fourth is a dissonance).`
      : v.params.reason === 'upper'
      ? v.params.tonal === 1
        ? `${capitalize(intervalOf(v))} between two upper voices: consonances, the perfect fourth (a first-inversion chord) and, only in the diminished 6 chord, the tritone are allowed. Seconds and sevenths between upper voices are not.`
        : `${capitalize(intervalOf(v))} between two upper voices: consonances and the perfect fourth (supported by the bass) are allowed.`
      : v.params.reason === 'notTied'
      ? v.params.species === 5
        ? `${capitalize(intervalOf(v))} on the strong beat: in fifth species a dissonance is allowed only on a note tied from the previous bar (a suspension), prepared by a consonance and then resolved.`
        : `${capitalize(intervalOf(v))} on the strong beat: in fourth species a dissonance is allowed only if the note is tied from the previous bar (syncopation) and then resolved.`
      : `${capitalize(intervalOf(v))}: this is a dissonance. In first species only consonances are allowed (unison, third, fifth, sixth, octave). In two voices the fourth is a dissonance.`,
  openingInterval: (v) =>
    v.params.reason === 'fifthBelow'
      ? 'With the counterpoint below the cantus firmus you begin on the unison or the octave, not on the fifth: a fifth below would suggest another mode.'
      : `You begin with a perfect consonance (unison, fifth or octave), not with ${articled(intervalOf(v))}.`,
  closingInterval: (v) =>
    v.params.reason === 'notTonic'
      ? 'Both voices must end on the finalis (the tonic).'
      : `You end on the unison or the octave, not on ${articled(intervalOf(v))}.`,
  cadence: () =>
    'Cadence: the last-but-one note must make a major sixth that opens to the octave, or a minor third that closes to the unison, with both voices moving by step in contrary motion (raised leading tone, except in the Phrygian mode).',
  parallelFifths: (v) =>
    v.severity === 'remark'
      ? 'Fifths on consecutive weak beats, but by contrary motion: tolerated. No penalty.'
      : 'Parallel fifths: two consecutive fifths in similar motion.',
  parallelOctaves: () => 'Parallel octaves: two consecutive octaves (or unisons) in similar motion.',
  hiddenFifths: () => 'Hidden fifth: you must not reach a fifth by similar motion, but by contrary or oblique motion.',
  hiddenOctaves: () => 'Hidden octave: you must not reach an octave by similar motion, but by contrary or oblique motion.',
  leapIntoOctave: () => 'You must not reach the octave by a leap from a wider consonance in contrary motion: the voices "fall" into it.',
  unisonByLeap: (v) =>
    v.params.reached === 1
      ? 'You must not reach the unison by a leap of the counterpoint: the unison is reached by step.'
      : 'You must not leave the unison by a leap of the counterpoint: it is left by step.',
  unisonInMiddle: () => 'The unison is allowed only at the beginning and at the end.',
  forbiddenLeap: (v) =>
    v.params.tonal === 1
      ? v.severity === 'error'
        ? `The leap of ${articled(intervalOf(v))} is not allowed. The intervals used are seconds, thirds, perfect fourth and fifth, minor sixth and octave.`
        : 'A major sixth: tolerated in imitation, but better avoided.'
      : `${capitalize(intervalOf(v))} leap${v.params.direction === 'descending' ? ' downwards' : ''} not allowed. Forbidden are augmented and diminished leaps, sevenths, leaps larger than an octave, the major sixth and the descending minor sixth.`,
  species2Rhythm: () =>
    'In second species every note of the cantus firmus has two minims of counterpoint (the first may be a minim rest); the last bar has a semibreve. No ties.',
  species3Rhythm: () =>
    'In third species every note of the cantus firmus has four crotchets of counterpoint (the first may be a crotchet rest); the last bar has a semibreve. No ties.',
  species4Rhythm: () =>
    'In fourth species every note of the cantus firmus has two minims of counterpoint (the first may be a minim rest); the second minim may be tied to the first of the next bar. The last bar has a semibreve, not tied.',
  species5Rhythm: (v) =>
    v.params.tonal === 1
      ? v.params.reason === 'tie'
        ? 'In fifth species only a minim on the weak half may be tied to the minim (or crotchet) that begins the next bar, or the fourth crotchet to the crotchet that begins the next bar; never in the last bar.'
        : v.params.reason === 'halfTie'
        ? 'Two crotchets followed by a minim are allowed only if the minim is tied over the barline.'
        : v.params.reason === 'quaver'
        ? 'Only one pair of quavers per bar, in place of the second or the fourth crotchet.'
        : 'In fifth species every bar but the last is two minims, a minim and two crotchets, two crotchets and a tied minim, or four crotchets (with one pair of quavers in place of the second or the fourth crotchet); a semibreve only in the last bar; the first bar may begin with a rest.'
      : v.params.reason === 'tie'
      ? 'In fifth species only a minim on the weak half of the bar may be tied to the minim that begins the next bar (never in the last bar).'
      : v.params.reason === 'quaver'
      ? 'The two quavers may replace only the second or the fourth crotchet of the bar.'
      : 'In fifth species every bar is a semibreve, two minims, a minim and two crotchets (in either order) or four crotchets (the second and the fourth may become two quavers); the first bar may begin with a rest; the last bar is a semibreve.',
  limpingCrotchets: () =>
    'Two crotchets at the start of a bar with no tie right after them make the line limp (Fux, p. 80, as advice): better to tie the following minim to the next bar, or to use two more crotchets.',
  eighthStep: (v) =>
    v.params.reason === 'leave' ? 'After a quaver the line goes on by step: no leap from a quaver.' : 'The two quavers of a pair are reached by step.',
  eighthLeapIn: () => 'A leap into the first quaver of a pair is allowed only very occasionally: better to reach it by step.',
  lateResolution: () => 'A suspension resolves on the second half of the bar (decorated if need be), not on the second crotchet.',
  valueRun: (v) => `More than two bars with the same prevailing note value (${v.params.count} bars): in fifth species a mixture of values should prevail; the prevailing value should change in the middle of a bar, not at the barline.`,
  monotonousRhythm: (v) =>
    v.params.allowed === 2
      ? 'The same rhythmic figure for more than two bars in a row: better to vary the figures.'
      : 'The same rhythmic figure for more than three bars in a row: fifth species lives on the variety of its figures (Fux, p. 76).',
  incompleteTriad: (v) =>
    `A chord with no third or no fifth over the bass${v.params.sixth === 1 ? ' (there is a sixth)' : ''}: with more voices the full triad is used wherever nothing prevents it (Fux, p. 82). A sixth in place of the fifth is allowed to avoid parallel fifths or octaves.`,
  syncopation: (v) =>
    v.params.reason === 'type' && v.params.number === 2
      ? 'The 2-1 suspension is not used: above the cantus the good forms are 4-3, 7-6 and 9-8.'
      : v.params.canon === 1
      ? v.params.reason === 'type'
        ? `Dissonant suspension of ${intervalOf(v)}: the suspension dissonances are the second, the fourth and the seventh (and their octaves).`
        : v.params.reason === 'seventhBelow'
        ? `A 7-8 suspension with the held voice below (${intervalOf(v)}) is excluded; with the held voice below use 2-3, 9-10 and 4-5.`
        : `The suspension (${intervalOf(v)}) must resolve by the held voice stepping down onto a consonance (never up, never by leap).`
      : v.params.reason === 'type'
      ? `Dissonance of a ${intervalOf(v)} on a tied note: the dissonances of a tie are the second, the fourth and the seventh (and their octaves).`
      : v.params.reason === 'seventhBelow'
      ? `A 7-8 suspension with the counterpoint below the cantus firmus (${intervalOf(v)}) is excluded; below the cantus use 2-3 and 9-10.`
      : `The dissonance of a tie (${intervalOf(v)}) must be resolved by stepping down to the next consonance (never up, never by a leap).`,
  syncopatedSeventhBelow: () =>
    'A seventh in a tie with the counterpoint below the cantus firmus: Fux leaves it out on the authority of the classics (p. 72). A second, a fourth or a ninth is better.',
  missedLigature: () => 'A tie was possible here: Fux recommends that no chance to tie is let pass (p. 74).',
  weakBeatDissonance: (v) =>
    v.params.tonal === 1 && v.params.species === 3
      ? `Dissonance (${intervalOf(v)}) on crotchet ${v.params.beat}: it is allowed only between two consonances, as a passing or neighbour note, reached and left by step.`
      : v.params.tonal === 1 && v.params.species === 5 && (v.params.reason === 'leap' || v.params.reason === 'adjacent')
      ? `Dissonance (${intervalOf(v)}): dissonant crotchets and quavers are passing or neighbour notes between two consonances, reached and left by step; a minim on the weak half only passing.`
      : v.params.species === 5
      ? v.params.reason === 'ligature'
        ? `Dissonance (${intervalOf(v)}) on a note tied to the next bar: the note that prepares a suspension is always consonant.`
        : v.params.reason === 'adjacent'
        ? `Dissonance (${intervalOf(v)}) next to another dissonance: a passing or neighbour note must stand between two consonances.`
        : v.params.reason === 'neighbor'
        ? `Dissonance (${intervalOf(v)}) of a minim on the weak half, reached and left in opposite directions: on a minim only the passing note is allowed.`
        : v.params.reason === 'thirdBeat'
        ? `Dissonance (${intervalOf(v)}) of a minim on the weak half: it must be a passing note between two consonances.`
        : `Dissonance (${intervalOf(v)}) reached or left by a leap: quavers move by step; crotchets are allowed only as passing notes, neighbour notes, double neighbours or a cambiata; a minim on the weak half only as a passing note.`
      : v.params.species === 3
      ? `Dissonance (${intervalOf(v)}) on crotchet ${v.params.beat}: in third species it is allowed only between two consonances, as a passing note, a neighbour note (on the second or fourth crotchet), a double neighbour or a cambiata; it is not reached or left by a leap, except in the cambiata.`
      : v.params.reason === 'ligature'
      ? `Dissonance (${intervalOf(v)}) on the weak beat of a bar with a tie: the minim that prepares or resolves a syncopation is always consonant.`
      : v.params.reason === 'thirdBeat'
      ? `Dissonance (${intervalOf(v)}) on the third beat: it must be consonant, unless it is a passing note between consonant second and fourth beats (diminution of the leap of a third).`
      : v.params.reason === 'neighbor'
      ? v.params.tonal === 1
        ? `Dissonance (${intervalOf(v)}) on the weak beat reached and left by step in opposite directions (neighbour note): in second species only the passing note is allowed, the neighbour note comes with third species.`
        : `Dissonance (${intervalOf(v)}) on the weak beat reached and left by step in opposite directions (neighbour note): Fux allows only the passing note.`
      : `Dissonance (${intervalOf(v)}) on the weak beat: it is allowed only as a passing note, reached and left by step in the same direction. If it is reached by a leap, the note must be consonant.`,
  penultimateBar: (v) =>
    v.params.diminishedFifth === 1
      ? 'In the last-but-one bar the fifth would be diminished (mi contra fa): a sixth is used in its place.'
      : 'The last-but-one bar begins with a fifth (then a major sixth with the counterpoint above, a minor third with the counterpoint below).',
  perfectsSavedByLeap: (v) =>
    `Two ${v.params.fifth === 1 ? 'fifths' : 'octaves'} on consecutive ${v.params.weak === 1 ? 'weak' : 'strong'} beats, but the leap of a fourth or more on the weak beat makes the first one forgotten: Fux allows it (p. 58). No penalty.`,
  perfectsAcrossBar: (v) =>
    `Two ${v.params.fifth === 1 ? 'fifths' : 'octaves'} on consecutive bars, with at least three notes between them: Fux uses them in his third species examples (p. 66). No penalty.`,
  weakBeatUnison: (v) =>
    v.params.tonal === 1
      ? 'Unison off the first beat in the middle of the exercise: tolerated. No penalty.'
      : 'Unison on the weak beat in the middle of the exercise: it is not an error (Fux uses it in his examples), but the unison is more natural at the beginning and at the end. No penalty.',
  cantusStart: () => 'The cantus firmus begins on the finalis (the tonic).',
  cantusEnding: () => 'The cantus firmus ends on the finalis, reached by step from above (2-1) or with the leading tone from below (7-1, a semitone).',
  nonDiatonic: () => 'A note foreign to the mode or key: in the cantus firmus only the raised leading tone before the final note is allowed.',
  tonalOpening: () => 'Begin with a perfect consonance: a unison, fifth or octave.',
  tonalCadence: () => 'Cadence: the next-to-last bar has the dominant harmony: leading tone and second degree, one in each voice, going to the tonic (or a fifth over the second degree, with the counterpoint above).',
  antiparallelPerfects: () => "'Antiparallel' fifths, octaves or unisons: the same perfect interval by contrary motion in another size (for example a fifth then a twelfth) counts as parallel.",
  unisonOctaveExchange: () => "A unison followed by an octave (or the reverse): it is like repeating the same interval, better avoided.",
  voiceOverlap: () => "A voice moves beyond the note the other voice has just left (overlap): the voices must stay distinct.",
  minorAlterations: () => "In minor the raised sixth and seventh go up (the seventh to the tonic, the sixth to the raised seventh); the natural seventh does not go up to the tonic.",
  simultaneousLeaps: () => "Both voices leap together: at least one of them should move by step, above all in similar motion.",
  perfectInMiddle: () => "Too many perfect intervals in the middle of the exercise: thirds and sixths should predominate.",
  sixthLeaps: () => "Too many leaps of a sixth or more: they are changes of register, to be used sparingly.",
  tendencyToneLeap: () => "A leap away from the leading tone or the raised sixth: these notes need to resolve at once.",
  multiOpening: (v) =>
    v.params.reason === 'bassNotTonic'
      ? 'Begin with the tonic in the bass.'
      : v.params.reason === 'notTonicChord'
      ? 'The first chord is the tonic chord (tonic, third and fifth).'
      : 'In the first chord only the tonic may be doubled: the other notes appear once.',
  restOpening: () => 'The part in species opens with a rest, so the first sonority has only the other voices: it must be stable (a unison, an octave, a fifth or a third/tenth over the lowest sounding voice; a sixth or a fourth over it is not stable enough).',
  multiClosing: (v) =>
    v.params.reason === 'notTonic'
      ? 'The last chord has the tonic in the bass.'
      : v.params.reason === 'notTriad'
      ? 'The last chord is the tonic chord: every voice is a note of the tonic triad (the third may be missing).'
      : `The outer voices end on a unison or an octave, not on ${articled(intervalOf(v))}.`,
  multiCadence: (v) =>
    v.params.reason === 'dominantLeap'
      ? 'Cadence with the dominant in root position: the bass leaps to the tonic. It is acceptable, but the bass moving by step is preferred (the first inversion of the dominant, or the leading-tone chord).'
      : v.params.reason === 'leadingTone'
      ? 'The leading tone should rise to the tonic by step.'
      : v.params.reason === 'secondDegree'
      ? 'In the outer voices the second degree should fall to the tonic by step.'
      : v.params.reason === 'incomplete'
      ? 'Cadence: the next-to-last chord is complete (three different notes), a dominant or a leading-tone chord.'
      : 'Cadence: the next-to-last chord is the dominant (root position or first inversion) or the leading-tone chord in first inversion, with the leading tone and the second degree.',
  chordDoubling: (v) =>
    v.params.reason === 'leadingTone'
      ? 'The leading tone is never doubled.'
      : v.params.reason === 'tripled'
      ? 'Tripled note: better only in the first and the last chord.'
      : 'Doubled fifth: the bass (or the third) is the preferred doubling; the fifth only at the beginning and at the end.',
  incompleteChords: (v) => `${v.params.count} incomplete chords in a row: they are allowed, but not many.`,
  outerSpacing: (v) =>
    v.params.reason === 'close'
      ? `The outer voices are a ${intervalOf(v)} apart: in the middle they stay at least a fifth apart.`
      : v.severity === 'error'
      ? `The outer voices are a ${intervalOf(v)} apart: better not beyond two octaves.`
      : `The outer voices are a ${intervalOf(v)} apart: better to stay within a thirteenth.`,
  middleVoiceLow: () => 'With the outer voices an octave or more apart, the middle voice is better placed closer to the top than to the bottom.',
  upperSpacing: (v) => `Two neighbouring upper voices are a ${intervalOf(v)} apart: better to stay within an octave.`,
  crossRelation: () => "Cross relation: a note and its chromatic alteration appear in different voices on neighbouring notes. It can sound fine, but it implies chromaticism, which is not suited to the exercise.",
  downbeatPerfects: () => "Fifths or octaves on consecutive downbeats in similar motion: better avoided, unless the second is reached by contrary motion or by steps all in one direction.",
  ottavaBattuta: () => "Octave on the downbeat reached by contrary motion with a leap of the upper voice from the weak beat (ottava battuta): better avoided.",
  quintaBattuta: () => "Fifth on the downbeat reached by contrary motion with a leap of the upper voice (quinta battuta): less serious than the ottava battuta. No penalty.",
  sameDownbeatInterval: () => "The same interval on the downbeat for more than three bars in a row: better to vary it.",
  neighborOnThirdBeat: () => "Neighbour note on the third beat: allowed, but sparingly; it usually sits on the second or fourth beat.",
  skippedPassingTone: () => "Skipped passing note: the dissonance is reached by a leap of a third and the line goes on by step in the same direction. An accepted variant. No penalty.",
  perfectDownbeatRun: () => "The same perfect interval (fifth or octave) on the downbeat for more than two bars in a row: better to vary it.",
  unbalancedLeap: () => "A leap that goes on in the direction of three or more stepwise notes: the line is unbalanced. Better to change direction after the stepwise motion.",
  climaxBeat: () => "The high point falls on a weak beat: it is better on a strong one (the first or third crotchet). No penalty.",
  fifthLeaps: () => "Too many leaps of a fifth or more: in third species they must be used even more sparingly.",
  thirdLeapAcrossBar: () => "A leap of a third from the weak beat to the next downbeat that goes on in the same direction: the line stays unbalanced across the bar line.",
  noSubsidiaryClimax: () =>
    'There is no subsidiary high point: besides the main climax the line should have at least one, before or after it, that does not repeat the same note.',
  unusualSuspension: (v) => `Suspension ${v.params.form}: to be used with reserve; the best forms are 4-3, 7-6 and 9-8 above, 2-3 and 9-10 below.`,
  suspensionRun: (v) =>
    v.params.fourthBelow === 1
      ? 'The 4-5 suspension with the counterpoint below is not repeated in a series: it is allowed only occasionally.'
      : 'The same suspension form for more than three bars in a row: better to vary it.',
  consonantSyncopations: () => 'Too many consonant syncopations: they are allowed, but they should not prevail over the dissonant suspensions, which are the heart of fourth species.',
  interruptedSyncopation: () => 'The syncopation is interrupted in this bar, which follows the rules of second species: once is tolerated. No penalty.',
  missedSuspension: () => 'A dissonant suspension was possible here (the held note would have been a suspension resolved by a step down): better not to interrupt the syncopation.',
  unsyncopatedShare: (v) => `The syncopation is interrupted in ${v.params.count} bars out of ${v.params.total}: it should be interrupted only rarely.`,
  perfectsByLeap: () => 'Perfect intervals reached by a leap in more than two consecutive bars: better avoided.',
  cantusPenultimateLeap: () => "The next-to-last note of the cantus firmus is not reached by a leap larger than a third: the ending would be cut off from the rest.",
  tonalNonDiatonic: () => "A note foreign to the key: in minor the raised leading tone is allowed only just before the final note, and the raised sixth only in the 6-7-1 progression (a short chromatic lower neighbour note is allowed too).",
  cantusRangeTenth: () => "The range of the cantus firmus is wider than a tenth.",
  climaxOnLeadingTone: () => "The high point must not be the leading tone: the ear expects the tonic.",
  leapsInRow: () => "More than two leaps in a row, even with a change of direction: the line loses continuity.",
  cantusLeapCount: () => "A cantus firmus usually has two to four leaps: some for variety, not too many for continuity.",
  largeLeaps: () => "More than two leaps larger than a fourth: large leaps interrupt the continuity of the line.",
  outlinedDissonance: () => "The first and last notes of a motion in one direction form a dissonance (tritone, seventh...): a tension the cantus firmus does not resolve.",
  longRun: () => "Too many steps in the same direction: beyond five the motion is one-sided and the ending sounds abrupt.",
  fewDirectionChanges: () => "The line changes direction too few times: it needs several deflections from the main direction.",
  dominantTone: () => "One note comes back too often and dominates the line.",
  melodicSequence: () => "A group of three notes returns, unchanged or as a sequence: repetition and sequences break up a cantus firmus.",
  cantusRange: () => 'The range of the cantus firmus is wider than an octave.',
  tooManyLeaps: () => 'Too many leaps: a cantus firmus moves mostly by step (no more than a third of the moves as leaps).',
  repeatedNote: (v) =>
    v.params.tonal === 1
      ? 'Repeated note: minims and crotchets are never repeated; a semibreve may be repeated only once.'
      : v.severity === 'error'
      ? 'Notes are not repeated in the cantus firmus.'
      : typeof v.params.count === 'number' && v.params.count >= 3
      ? `The same note repeated ${v.params.count} times in a row: the counterpoint stands still, better to avoid it.`
      : 'Repeated note: better to avoid it, the counterpoint loses movement.',
  consecutiveImperfect: (v) =>
    `${v.params.count} consecutive ${v.params.number === 3 ? 'thirds' : 'sixths'}: the voices lose their independence. No more than three in a row.`,
  leapNotRecovered: (v) =>
    v.params.relaxed === 1
      ? `After the leap of a ${intervalOf(v)} it is better to change direction.`
      : `After the leap of a ${intervalOf(v)} it is better to continue by step in the opposite direction.`,
  consecutiveLeaps: () => 'Two consecutive leaps in the same direction: better to alternate leaps and steps.',
  outlinedTritone: () => 'The melodic line outlines a tritone (mi contra fa): better to avoid it.',
  multipleClimax: () => 'The highest note is reached more than once: the line is more beautiful with a single climax.',
  voiceSpacing: (v) => `The voices are a ${intervalOf(v)} apart: better to stay within a tenth.`,
  voiceCrossing: (v) =>
    v.params.tonal === 1
      ? v.severity === 'error'
        ? 'The voices must not cross in the first or the last bar.'
        : v.severity === 'remark'
        ? 'The voices cross briefly: this is tolerated. No penalty.'
        : 'The voices stay crossed for more than a bar: a crossing should be brief.'
      : (v.severity === 'error' ? 'The voices must not cross.' : 'The voices cross: better to avoid it.'),
  // harmony
  unknownChord: (v) => `${where(v)}: the notes do not make a chord of the key (the chords used are the main degrees and the dominant seventh).`,
  missingThird: (v) => `${where(v)}: the chord has no third, which gives it its major or minor character.`,
  leadingToneDoubled: (v) => `${where(v)}: the leading tone is doubled; it should rise to the tonic in two voices, and that would give parallel octaves.`,
  seventhDoubled: (v) => `${where(v)}: the seventh of the chord is doubled; it is a dissonance and should be used only once.`,
  harmonyParallel: (v) => `${where(v)}: parallel ${v.params.kind === 'fifth' ? 'fifths' : 'octaves'} between ${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)}.`,
  harmonyLeap: (v) =>
    `${where(v)}: ${voiceName(v.params.voice)} makes an unsingable leap (${
      v.params.reason === 'wide' ? 'wider than an octave' : v.params.reason === 'seventh' ? 'a seventh' : v.params.reason === 'tritone' ? 'a tritone' : 'an augmented second'
    }).`,
  leadingToneResolution: (v) => `${where(v)}: the leading tone (${voiceName(v.params.voice)}) must rise to the tonic going from the dominant to the tonic.`,
  seventhResolution: (v) => `${where(v)}: the seventh (${voiceName(v.params.voice)}) must fall by step in the next chord.`,
  harmonyCadence: (v) =>
    v.params.reason === 'final'
      ? 'The exercise must end on the tonic chord.'
      : 'The final tonic chord must be preceded by the dominant (V or V7): it is the perfect cadence.',
  leadingToneFrustrated: (v) => `${where(v)}: the leading tone in an inner voice (${voiceName(v.params.voice)}) falls to the fifth of the tonic: Bach does it often, here it is accepted.`,
  contraryPerfect: (v) => `${where(v)}: ${v.params.kind === 'fifth' ? 'fifths' : 'octaves'} in contrary motion between ${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)}: some treatises forbid them.`,
  hiddenPerfect: (v) => `${where(v)}: hidden ${v.params.kind === 'fifth' ? 'fifth' : 'octave'} between the outer voices (similar motion with a leap of the soprano).`,
  harmonyCrossing: (v) => `${where(v)}: ${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)} cross.`,
  harmonyOverlap: (v) => `${where(v)}: ${voiceName(v.params.voice)} goes past the previous note of the neighbouring voice.`,
  harmonySpacing: (v) => `${where(v)}: ${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)} are more than an octave apart.`,
  outOfRange: (v) => `${where(v)}: the note of ${voiceName(v.params.voice)} is outside the range of the voice.`,
  doubledThird: (v) => `${where(v)}: the third of a major chord is doubled; better to double the root.`,
  sixFour: (v) => `${where(v)}: a six-four chord outside the cadence (tonic six-four before the dominant).`,
  diminishedRoot: (v) => `${where(v)}: a diminished chord in root position; it is usually used in first inversion.`,
  innerLeap: (v) => `${where(v)}: ${voiceName(v.params.voice)} leaps more than a fifth; inner voices should move gently.`,
  harmonyRepeatedOverBar: (v) => `${where(v)}: the same chord on the last beat and on the downbeat of the bar: it sounds like one chord held over the bar line. Change the chord or the position of the notes.`,
  // harmony with decorations
  unexplainedNote: (v) =>
    v.params.reason === 'chromatic'
      ? `${where(v)}: a note of ${voiceName(v.params.voice)} is chromatic; at this level the notes outside the chord must belong to the key.`
      : v.params.reason === 'delayed'
      ? `${where(v)}: the suspension of ${voiceName(v.params.voice)} resolves onto a different chord; it must resolve over the same chord, on the next beat.`
      : `${where(v)}: a note of ${voiceName(v.params.voice)} is neither a chord tone nor an accepted non-chord tone (passing tone, neighbour tone, suspension, appoggiatura, anticipation, escape tone).`,
  suspensionPreparation: (v) => `${where(v)}: the suspension in ${voiceName(v.params.voice)} is not prepared: the note must be a tone of the previous chord and then tied.`,
  suspensionResolution: (v) => `${where(v)}: the suspension in ${voiceName(v.params.voice)} must resolve by step downwards.`,
  suspensionDoubledResolution: (v) => `${where(v)}: the resolution note of the suspension in ${voiceName(v.params.voice)} already sounds in another voice; avoid doubling it (only a ninth over the bass is an exception).`,
  suspensionShortPreparation: (v) => `${where(v)}: the preparation of the suspension in ${voiceName(v.params.voice)} is shorter than the dissonance; better to make it at least as long.`,
  accentedDoubledResolution: (v) => `${where(v)}: the non-chord tone of ${voiceName(v.params.voice)} resolves to a note that already sounds in another voice; better to avoid it.`,
  retardation: (v) => `${where(v)}: rising suspension of the leading tone in ${voiceName(v.params.voice)} (it rises to the tonic): accepted, but less common than the falling suspension.`,
  appoggiatura: (v) => `${where(v)}: appoggiatura in ${voiceName(v.params.voice)}: accepted; some textbooks avoid it in four-part exercises.`,
  anticipationByLeap: (v) => `${where(v)}: anticipation in ${voiceName(v.params.voice)} reached by leap; it is usually reached by step.`,
  unaccentedAppoggiatura: (v) => `${where(v)}: unaccented appoggiatura in ${voiceName(v.params.voice)} (a leap to the non-chord tone, then a step); passing or neighbour tones are preferable.`,
  minorPassingSpelling: (v) => `${where(v)}: in the minor key a passing tone rises with the raised sixth and seventh and falls with the natural ones.`,
  clashingOrnaments: (v) => `${where(v)}: two non-chord tones together (${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)}) make a dissonance with each other; better to move them a third or a sixth apart.`,
  busyBeat: (v) => `${where(v)}: all three written voices have a quaver on the same beat; better to share the decorations between the voices.`,
  leadingToneTransferred: (v) => `${where(v)}: the leading tone of ${voiceName(v.params.voice)} moves to another tone of the same chord before resolving: accepted, another voice carries the resolution.`,
  noOrnaments: () => 'No decorations used: the answer is correct as it is, the decorations level was not used.',
  canonStructure: (v) =>
    v.params.reason === 'layout'
      ? 'The canon setup is not valid (bars, entry or coda).'
      : v.params.reason === 'rhythm'
      ? 'A voice is not on the eighth-note grid, or it is not as long as the piece.'
      : v.params.reason === 'leaderRest'
      ? 'The leader has no rests: the only rest of the canon is the wait for the follower.'
      : v.params.reason === 'leaderRhythm'
      ? 'The leader’s rhythm does not fit the chosen level (semibreves, or the florid figures).'
      : v.params.reason === 'boundary'
      ? 'A leader note crosses the point where the imitated part ends: the note or tie must end there.'
      : v.params.reason === 'stretch'
      ? 'In a retrograde canon each stretch of the leader (one or two bars) is sung backwards: no note or tie may pass from one stretch into the next.'
      : v.params.reason === 'quaverInDiminution'
      ? 'With diminution the leader cannot have quavers or values that do not halve: the answer would fall off the grid.'
      : v.params.reason === 'unrepresentable'
      ? 'This note cannot be imitated at this interval (it would need a double sharp or flat).'
      : v.params.reason === 'follower'
      ? 'The follower is not a faithful copy of the leader (different pitch, length or place).'
      : 'The rhythm of the free parts does not fit the chosen level.',
  canonLeaderStart: () => 'The leader must begin on the 1st, 3rd or 5th degree of the scale.',
  canonAlteration: (v) => `The answer is altered here (${v.params.from} instead of ${v.params.to}): your own choice, no penalty.`,
  openingRest: () => 'The counterpoint opens with a rest (a minim or crotchet rest, by the species).',
  separatedFifths: () => 'Fifths too close: two minims (four crotchets) must lie between two fifths, unless the second is a passing note or comes by contrary motion on a weak beat.',
  separatedOctaves: (v) =>
    v.severity === 'remark'
      ? 'Octaves on consecutive strong beats: allowed, but weak. No penalty.'
      : 'Octaves too close: two minims (four crotchets) must lie between two octaves.',
  tritoneRelation: () => 'False tritone relation between the outer voices, with the leading tone not resolving or following the fourth degree of the bass: it sounds harsh.',
  compoundOutline: (v) => `Two leaps in the same direction outline a ${v.params.number === 7 ? 'seventh' : 'ninth'}: to be avoided, above all in short values.`,
  augmentedOutline: (v) => `The line outlines an augmented ${v.params.number === 4 ? 'fourth' : 'fifth'} in one direction: better to avoid it, or to go on by step.`,
  lineRange: () => 'The line has a range of more than an eleventh.',
  repeatedFigure: () => 'The same small figure repeated at once: better to vary it.',
  minorSecondClash: () => 'A minim passing note a minor second from the other voice: a harsh clash, better avoided.',
  chordsInBar: (v) =>
    v.params.reason === 'first'
      ? 'Two chords in the first bar: the opening bar must sound only one.'
      : v.params.reason === 'penultimate'
        ? 'Two chords in the penultimate bar: it must hold only one, the one that leads to the end.'
        : 'Two chords in the bar: they must take two crotchets each.',
  unisonByClash: () => 'A unison reached from a minor second: better avoided.',
  unisonNeighbour: () => 'A unison is not ornamented with a neighbour note.',
  sixthAcrossBar: () => 'The minor sixth is used only inside a bar, not across the barline.',
  shortPreparation: () => 'A suspension is prepared by a note of at least a minim.',
  noFinalSuspension: () => 'A dissonant suspension leading into the cadence was possible in the next-to-last bar.',
  doubleRepetition: () => 'Two voices repeat their note at the same moment: better that only one does.',
  parallelImperfects: (v) => `The two upper voices move together in thirds or sixths for ${v.params.count} chords: no more than two in a row.`,
  speciesStart: () => 'The voice in species begins on a unison, fifth or octave with the bass.',
  finalInversion: () => 'The final chord is inverted: the final tonic is usually in root position.',
};

export function messageEn(violation: Violation): string {
  if (violation.params.cadence === 1) {
    return 'In the last move of the cadence Fux allows perfect-to-perfect motion with the bass, because otherwise it cannot be done (p. 86). No penalty.';
  }
  return MESSAGES[violation.ruleId](violation);
}
