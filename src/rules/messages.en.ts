/**
 * English explanations for violations: the same shape as `messages.it.ts` (the Italian ones, the first language).
 */
import type { Quality } from '../core';
import type { RuleId, Violation } from './types';

const where = (v: Violation): string => (Number(v.params.beat) > 0 ? `Bar ${v.params.bar}, beat ${v.params.beat}` : `Bar ${v.params.bar}`);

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
    v.params.reason === 'bass'
      ? `${capitalize(intervalOf(v))} against the bass: every voice must be consonant with the lowest voice (the fourth is a dissonance).`
      : v.params.reason === 'upper'
      ? `${capitalize(intervalOf(v))} between two upper voices: consonances and the perfect fourth (supported by the bass) are allowed.`
      : v.params.reason === 'notTied'
      ? `${capitalize(intervalOf(v))} on the strong beat: in fourth species a dissonance is allowed only if the note is tied from the previous bar (syncopation) and then resolved.`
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
  parallelFifths: () => 'Parallel fifths: two consecutive fifths in similar motion.',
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
    `${capitalize(intervalOf(v))} leap${v.params.direction === 'descending' ? ' downwards' : ''} not allowed. Forbidden are augmented and diminished leaps, sevenths, leaps larger than an octave, the major sixth and the descending minor sixth.`,
  species2Rhythm: () =>
    'In second species every note of the cantus firmus has two minims of counterpoint (the first may be a minim rest); the last bar has a semibreve. No ties.',
  species3Rhythm: () =>
    'In third species every note of the cantus firmus has four crotchets of counterpoint (the first may be a crotchet rest); the last bar has a semibreve. No ties.',
  species4Rhythm: () =>
    'In fourth species every note of the cantus firmus has two minims of counterpoint (the first may be a minim rest); the second minim may be tied to the first of the next bar. The last bar has a semibreve, not tied.',
  species5Rhythm: (v) =>
    v.params.reason === 'tie'
      ? 'In fifth species only a minim on the weak half of the bar may be tied to the minim that begins the next bar (never in the last bar).'
      : v.params.reason === 'quaver'
      ? 'The two quavers may replace only the second or the fourth crotchet of the bar.'
      : 'In fifth species every bar is a semibreve, two minims, a minim and two crotchets (in either order) or four crotchets (the second and the fourth may become two quavers); the first bar may begin with a rest; the last bar is a semibreve.',
  limpingCrotchets: () =>
    'Two crotchets at the start of a bar with no tie right after them make the line limp (Fux, p. 80, as advice): better to tie the following minim to the next bar, or to use two more crotchets.',
  monotonousRhythm: () =>
    'The same rhythmic figure for more than three bars in a row: fifth species lives on the variety of its figures (Fux, p. 76).',
  incompleteTriad: (v) =>
    `A chord with no third or no fifth over the bass${v.params.sixth === 1 ? ' (there is a sixth)' : ''}: with more voices the full triad is used wherever nothing prevents it (Fux, p. 82). A sixth in place of the fifth is allowed to avoid parallel fifths or octaves.`,
  syncopation: (v) =>
    v.params.reason === 'type'
      ? `Dissonance of a ${intervalOf(v)} on a tied note: the dissonances of a tie are the second, the fourth and the seventh (and their octaves).`
      : `The dissonance of a tie (${intervalOf(v)}) must be resolved by stepping down to the next consonance (never up, never by a leap).`,
  syncopatedSeventhBelow: () =>
    'A seventh in a tie with the counterpoint below the cantus firmus: Fux leaves it out on the authority of the classics (p. 72). A second, a fourth or a ninth is better.',
  missedLigature: () => 'A tie was possible here: Fux recommends that no chance to tie is let pass (p. 74).',
  weakBeatDissonance: (v) =>
    v.params.reason === 'ligature'
      ? `Dissonance (${intervalOf(v)}) on the weak beat of a bar with a tie: the minim that prepares or resolves a syncopation is always consonant.`
      : v.params.reason === 'thirdBeat'
      ? `Dissonance (${intervalOf(v)}) on the third beat: it must be consonant, unless it is a passing note between consonant second and fourth beats (diminution of the leap of a third).`
      : v.params.reason === 'neighbor'
      ? `Dissonance (${intervalOf(v)}) on the weak beat reached and left by step in opposite directions (neighbour note): Fux allows only the passing note.`
      : `Dissonance (${intervalOf(v)}) on the weak beat: it is allowed only as a passing note, reached and left by step in the same direction. If it is reached by a leap, the note must be consonant.`,
  penultimateBar: (v) =>
    v.params.diminishedFifth === 1
      ? 'In the last-but-one bar the fifth would be diminished (mi contra fa): a sixth is used in its place.'
      : 'The last-but-one bar begins with a fifth (then a major sixth with the counterpoint above, a minor third with the counterpoint below).',
  perfectsSavedByLeap: (v) =>
    `Two ${v.params.fifth === 1 ? 'fifths' : 'octaves'} on consecutive ${v.params.weak === 1 ? 'weak' : 'strong'} beats, but the leap of a fourth or more on the weak beat makes the first one forgotten: Fux allows it (p. 58). No penalty.`,
  perfectsAcrossBar: (v) =>
    `Two ${v.params.fifth === 1 ? 'fifths' : 'octaves'} on consecutive bars, with at least three notes between them: Fux uses them in his third species examples (p. 66). No penalty.`,
  weakBeatUnison: () =>
    'Unison on the weak beat in the middle of the exercise: it is not an error (Fux uses it in his examples), but the unison is more natural at the beginning and at the end. No penalty.',
  cantusStart: () => 'The cantus firmus begins on the finalis (the tonic).',
  cantusEnding: () => 'The cantus firmus ends on the finalis, reached by step from above (2-1) or with the leading tone from below (7-1, a semitone).',
  nonDiatonic: () => 'A note foreign to the mode or key: in the cantus firmus only the raised leading tone before the final note is allowed.',
  cantusRange: () => 'The range of the cantus firmus is wider than an octave.',
  tooManyLeaps: () => 'Too many leaps: a cantus firmus moves mostly by step (no more than a third of the moves as leaps).',
  repeatedNote: (v) =>
    v.severity === 'error'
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
  voiceCrossing: () => 'The voices cross: better to avoid it.',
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
  finalInversion: () => 'The final chord is inverted: the final tonic is usually in root position.',
};

export function messageEn(violation: Violation): string {
  if (violation.params.cadence === 1) {
    return 'In the last move of the cadence Fux allows perfect-to-perfect motion with the bass, because otherwise it cannot be done (p. 86). No penalty.';
  }
  return MESSAGES[violation.ruleId](violation);
}
