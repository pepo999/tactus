/**
 * English explanations for violations: the same shape as `messages.it.ts` (the Italian ones, the first language).
 */
import type { Quality } from '../core';
import type { RuleId, Violation } from './types';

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

/** The leaps of the Armonia rule `harmonyLeap`. */
const HARMONY_LEAPS: Readonly<Record<string, string>> = {
  wide: 'more than an octave',
  seventh: 'a seventh',
  majorSixth: 'a major sixth',
  tritone: 'a tritone',
  diminishedFifth: 'a diminished fifth',
  diminishedFourth: 'a diminished fourth',
  augmentedFifth: 'an augmented fifth',
  augmentedSecond: 'an augmented second',
  altered: 'an augmented or diminished interval to the altered note',
};

/** What is wrong with a six-four chord (the Armonia rule `sixFour`). */
const SIX_FOUR: Readonly<Record<string, (v: Violation) => string>> = {
  degree: (v) => (v.severity === 'remark' ? 'a six-four on an unusual degree, in passing on a weak beat: here it is tolerated.' : 'the six-four chord is only used on degrees I, IV and V.'),
  series: () => 'two six-four chords in a row are not allowed.',
  preparation: () => 'the fourth of the six-four is not prepared: one of the two notes that make it must already be in the previous chord, in the same voice (not needed for the tonic six-four on a strong beat).',
  bass: () => 'the bass of a six-four must come and go by step, or stay.',
  direct: () => 'the fourth between the outer voices is reached by similar motion.',
  fall: () => 'in the cadence the fourth above the bass must fall by step to the leading tone.',
  sixth: (v) => `from the seventh chord of the second degree in first inversion, ${voiceName(v.params.voice)} falls on the fourth of the six-four: the effect is flat. Use the plain sixth chord (without the seventh) or another layout.`,
  resolution: () => 'the fourth of the six-four is not resolved: one of the two notes that make it must stay or move by a semitone.',
};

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

const NOTE_NAMES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

/** The name of a note passed by a rule as "step,alter". */
function noteOf(param: string | number | undefined): string {
  const [step = 0, alter = 0] = String(param).split(',').map(Number);
  return `${NOTE_NAMES[step] ?? ''}${alter > 0 ? '♯' : alter < 0 ? '♭' : ''}`;
}

const MESSAGES: Record<RuleId, (violation: Violation) => string> = {
  species1Rhythm: (v) =>
    v.params.reason === 'noteCount'
      ? 'In first species the counterpoint has one note for every note of the cantus firmus.'
      : 'In first species every note of the counterpoint has the same length as the note of the cantus firmus, with no rests or ties.',
  dissonance: (v) =>
    v.params.reason === 'tritone'
      ? `${capitalize(intervalOf(v))}: both voices strike a tritone together, which then resolves by step. Tolerated in imitation; a consonance is better.`
      :
    v.params.reason === 'together'
      ? `${capitalize(intervalOf(v))}: both voices strike a dissonance together. When both move at the same moment the sound must be a consonance.`
      : v.params.reason === 'downbeat'
      ? `${capitalize(intervalOf(v))} on the strong beat: one voice strikes a dissonant note against the other. Here a dissonance is allowed only as a suspension: the held note was consonant when it was struck and then steps down onto a consonance.`
      : v.params.reason === 'bass'
      ? `${capitalize(intervalOf(v))} against the bass: every voice must be consonant with the lowest voice (the fourth is a dissonance).`
      : v.params.reason === 'upper'
      ? v.params.tonal === 1
        ? `${capitalize(intervalOf(v))} between two upper voices: consonances, the perfect fourth (a first-inversion chord) and, only in the diminished 6 chord, the tritone are allowed. Seconds and sevenths between upper voices are not.`
        : `${capitalize(intervalOf(v))} between two upper voices: consonances, the fourth and the diminished fifth are allowed (the bass supports them). Seconds and sevenths are not.`
      : v.params.reason === 'notTied'
      ? v.params.species === 5
        ? `${capitalize(intervalOf(v))} on the strong beat: in fifth species a dissonance is allowed only on a note tied from the previous bar (a suspension), prepared by a consonance and then resolved.`
        : `${capitalize(intervalOf(v))} on the strong beat: in fourth species a dissonance is allowed only if the note is tied from the previous bar (syncopation) and then resolved.`
      : `${capitalize(intervalOf(v))}: this is a dissonance. In first species only consonances are allowed (unison, third, fifth, sixth, octave). In two voices the fourth is a dissonance.`,
  openingInterval: (v) =>
    v.params.multi === 1
      ? 'The first chord is on the finalis: the finalis in the bass, the other voices at the unison, octave, third or fifth.'
      :
    v.params.reason === 'fifthBelow'
      ? 'With the counterpoint below the cantus firmus you begin on the unison or the octave, not on the fifth: a fifth below would suggest another mode.'
      : `You begin with a perfect consonance (unison, fifth or octave), not with ${articled(intervalOf(v))}.`,
  closingInterval: (v) =>
    v.severity === 'suggestion' && v.params.number !== undefined && v.params.reason === 'notOctave'
      ? 'A third in the last chord: the octave or the fifth is better. Fux accepts the major third where the fifth would make parallel fifths.'
      :
    v.params.reason === 'third'
      ? 'The canon closes on a third above the tonic: tolerated; the unison and the octave are more conclusive.'
      :
    v.params.reason === 'notTonic'
      ? 'Both voices must end on the finalis (the tonic).'
      : `You end on the unison or the octave, not on ${articled(intervalOf(v))}.`,
  cadence: (v) =>
    v.params.multi === 1
      ? 'Cadence: in the last-but-one bar two voices must make a major sixth that opens to the octave, or a minor third that closes to the unison, by step in contrary motion (raised leading tone, except in the Phrygian mode); the bass may be one of them or go from the 5th degree to the finalis.'
      :
    'Cadence: the last-but-one note must make a major sixth that opens to the octave, or a minor third that closes to the unison, with both voices moving by step in contrary motion (raised leading tone, except in the Phrygian mode).',
  parallelFifths: (v) =>
    v.severity === 'remark'
      ? 'Fifths on consecutive weak beats, but by contrary motion: tolerated. No penalty.'
      : 'Parallel fifths: two consecutive fifths in similar motion.',
  parallelOctaves: () => 'Parallel octaves: two consecutive octaves (or unisons) in similar motion.',
  hiddenFifths: (v) => v.params.downbeats === 1 ? 'Hidden fifth between two strong beats: the note on the weak beat is not enough to cover the similar motion, a leap of a fourth or more is needed.' : v.params.inner === 1 ? 'Hidden fifth with an inner voice: when a fifth is reached by similar motion, one of the two voices should move by step.' : 'Hidden fifth: you must not reach a fifth by similar motion, but by contrary or oblique motion.',
  hiddenOctaves: (v) => v.params.downbeats === 1 ? 'Hidden octave between two strong beats: the note on the weak beat is not enough to cover the similar motion, a leap of a fourth or more is needed.' : v.params.inner === 1 ? 'Hidden octave with an inner voice: when an octave is reached by similar motion, one of the two voices should move by step.' : 'Hidden octave: you must not reach an octave by similar motion, but by contrary or oblique motion.',
  leapIntoOctave: () => 'You must not reach the octave by a leap from a wider consonance in contrary motion: the voices "fall" into it.',
  unisonByLeap: (v) =>
    v.params.reached === 1
      ? 'You must not reach the unison by a leap of the counterpoint: the unison is reached by step.'
      : 'You must not leave the unison by a leap of the counterpoint: it is left by step.',
  unisonInMiddle: (v) =>
    v.params.canon === 1
      ? 'A unison in the middle of the canon: tolerated off the first beat, better avoided on it.'
      : v.severity === 'error'
      ? 'A unison in the middle of the exercise: on the first beat it is allowed only at the beginning and at the end.'
      : 'A unison in the middle of the exercise: better kept for the beginning and the end.',
  forbiddenLeap: (v) =>
    v.params.tonal === 1
      ? v.severity === 'error'
        ? `The leap of ${articled(intervalOf(v))} is not allowed. Only major and minor seconds and thirds, perfect fourth and fifth, minor sixth and octave are used; never augmented or diminished intervals.`
        : v.params.quality === 'diminished'
        ? `A leap of ${articled(intervalOf(v))} in the follower: it comes from the tonal answer. Better alter the note or change the leader.`
        : 'A major sixth: tolerated in imitation, but better avoided.'
      : `${capitalize(intervalOf(v))} leap${v.params.direction === 'descending' ? ' downwards' : ''} not allowed. Forbidden are augmented and diminished leaps, sevenths, leaps larger than an octave and the major sixth.`,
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
        : v.params.reason === 'quaver'
        ? 'The two quavers may only take the place of the second or the fourth crotchet of the bar.'
        : 'In fifth species every bar but the last is two minims, a minim and two crotchets, two crotchets and a minim, or four crotchets (the second and the fourth may become two quavers); a semibreve only in the last bar (with three and four voices also elsewhere, if another voice moves); the first bar may begin with a rest.'
      : v.params.reason === 'tie'
      ? 'In fifth species only a minim on the weak half of the bar may be tied to the minim or crotchet that begins the next bar (never in the last bar).'
      : v.params.reason === 'quaver'
      ? 'The two quavers may replace only the second or the fourth crotchet of the bar.'
      : 'In fifth species every bar is a semibreve, two minims, a minim and two crotchets (in either order) or four crotchets (the second and the fourth may become two quavers); the first bar may begin with a rest; the last bar is a semibreve.',
  limpingCrotchets: () =>
    'Two crotchets at the start of a bar with no tie right after them make the line limp (Fux, p. 80, as advice): better to tie the following minim to the next bar, or to use two more crotchets.',
  eighthStep: (v) =>
    v.params.reason === 'leave' ? 'After a pair of quavers it is better to go on by step, without a leap.' : 'The two quavers of a pair must move by step.',
  eighthLeapIn: () => 'A leap into the first quaver of a pair is allowed only very occasionally: better to reach it by step.',
  lateResolution: (v) =>
    v.params.repeated
      ? 'Little-used resolution: the resolution note touched on the second crotchet and struck again on the second half of the bar.'
      : 'A suspension resolves on the second half of the bar (decorated if need be): touching the resolution on the second crotchet and then leaving it shortens the suspension.',
  manyQuavers: (v) => `${v.params.count} quavers in the bar: as far as possible no more than two; four only split two and two.`,
  delayedSuspension: () => 'Accepted exception: the syncopated minor seventh above the bass resolves only on the next bar, decorated above it.',
  valueRun: (v) =>
    v.params.reason === 'mixture'
      ? `Too many bars in a single value (${v.params.count} of ${v.params.total}): fifth species is a mixture of the earlier species, not just one of them.`
      : `The same prevailing note value from bar ${v.params.from} to bar ${v.params.to} (more than two in a row): in fifth species a mixture of values should prevail. It is better to change value in the middle of a bar (for example a minim and two crotchets), not from one bar to the next.`,
  monotonousRhythm: (v) =>
    v.params.allowed === 2
      ? 'The same rhythmic figure for more than two bars in a row: fifth species does not use the same figures for more than two bars.'
      : 'The same rhythmic figure for more than three bars in a row: fifth species lives on the variety of its figures (Fux, p. 76).',
  incompleteTriad: (v) =>
    `A chord with no third or no fifth over the bass: with more voices the full triad is used wherever nothing prevents it (Fux, p. 82). A sixth may stand in place of the fifth.`,
  syncopation: (v) =>
    v.params.reason === 'decorated'
      ? `Suspension (${intervalOf(v)}) resolved later, with other notes between: tolerated in imitation.`
      :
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
      ? `Dissonance (${intervalOf(v)}): dissonant crotchets and quavers are passing or neighbour notes between two consonances, reached and left by step; so is a minim on the weak half.`
      : v.params.species === 5
      ? v.params.reason === 'ligature'
        ? `Dissonance (${intervalOf(v)}) on a note tied to the next bar: the note that prepares a suspension is always consonant.`
        : v.params.reason === 'adjacent'
        ? `Dissonance (${intervalOf(v)}) next to another dissonance: a passing or neighbour note must stand between two consonances.`
        : `Dissonance (${intervalOf(v)}) of a minim on the weak half: it must be a passing or neighbour note between two consonances.`
      : v.params.reason === 'lowerNeighbor'
      ? `Dissonance (${intervalOf(v)}) as a lower neighbour note: Fux writes it only rarely, a passing note is better.`
      : v.params.reason === 'ligature'
      ? `Dissonance (${intervalOf(v)}) on the weak beat of a bar with a tie: the minim that prepares or resolves a syncopation is always consonant.`
      : v.params.reason === 'thirdBeat'
      ? `Dissonance (${intervalOf(v)}) on the third beat: it must be consonant, unless it is a passing note between consonant second and fourth beats (diminution of the leap of a third).`
      : v.params.reason === 'neighbor'
      ? v.params.tonal === 1
        ? `Dissonance (${intervalOf(v)}) on the weak beat reached and left by step in opposite directions (neighbour note): in second species only the passing note is allowed, the neighbour note comes with third species.`
        : `Dissonance (${intervalOf(v)}) on the weak beat reached and left by step in opposite directions (neighbour note): Fux allows only the passing note.`
      : v.params.tonal === 1
      ? `Dissonance (${intervalOf(v)}) on the weak beat: it is allowed only as a passing or neighbour note, reached and left by step. If it is reached or left by a leap, the note must be consonant.`
      : `Dissonance (${intervalOf(v)}) on the weak beat: it is allowed only as a passing note, reached and left by step in the same direction. If it is reached by a leap, the note must be consonant.${v.params.cambiata === 1 ? ' The cambiata is the exception: a step down to the dissonance, then a leap of a third down to a consonance.' : ''}`,
  penultimateBar: (v) =>
    v.params.diminishedFifth === 1
      ? 'In the last-but-one bar the fifth would be diminished (mi contra fa): a sixth is used in its place.'
      : 'The last-but-one bar begins with a fifth (then a major sixth with the counterpoint above, a minor third with the counterpoint below).',
  perfectsSavedByLeap: (v) =>
    `Two ${v.params.fifth === 1 ? 'fifths' : 'octaves'} on consecutive ${v.params.weak === 1 ? 'weak' : 'strong'} beats, but ${v.params.third === 1 ? 'the leap of a third between them separates them: with more voices Fux allows it (p. 94)' : 'the leap of a fourth or more on the weak beat makes the first one forgotten: Fux allows it (p. 58)'}. No penalty.`,
  perfectsAcrossLigature: (v) =>
    `Two ${v.params.fifth === 1 ? 'fifths' : 'octaves'} on consecutive weak beats with a syncopation between them: the tied note softens them, and Fux has them in the examples. No penalty.`,
  minorSixthDown: () => 'A leap of a minor sixth down: it is usually avoided (the minor sixth is a leap to take upwards), but Fux uses it in the examples. No penalty.',
  perfectsAcrossBar: (v) =>
    `Two ${v.params.fifth === 1 ? 'fifths' : 'octaves'} on consecutive bars, with at least three notes between them: Fux uses them in the third species examples (p. 66). No penalty.`,
  weakBeatUnison: (v) =>
    v.params.tonal === 1
      ? 'Unison off the first beat in the middle of the exercise: tolerated. No penalty.'
      : 'Unison on the weak beat in the middle of the exercise: it is not an error (Fux uses it in the examples), but the unison is more natural at the beginning and at the end. No penalty.',
  cantusStart: () => 'The cantus firmus begins on the finalis (the tonic).',
  cantusEnding: () => 'The cantus firmus ends on the finalis, reached by step from above (2-1) or with the leading tone from below (7-1, a semitone).',
  nonDiatonic: () => 'A note foreign to the mode or key: in the cantus firmus only the raised leading tone before the final note is allowed.',
  tonalOpening: () => 'Begin with a perfect consonance: a unison, fifth or octave.',
  tonalCadence: () => 'Cadence: the next-to-last bar has the dominant harmony: leading tone and second degree, one in each voice, both moving by step to the tonic (or the lower voice leaps from the dominant to the tonic, under the second degree falling to the tonic).',
  crossedPerfects: (v) =>
    `The voices cross and the outer notes give the impression of consecutive ${v.params.kind === 5 ? 'fifths' : 'octaves'}: the highest and the lowest notes heard make ${v.params.kind === 5 ? 'a fifth' : 'an octave'} twice in similar motion, even though they are not the same voices.`,
  antiparallelPerfects: () => "'Antiparallel' fifths, octaves or unisons: the same perfect interval by contrary motion in another size (for example a fifth then a twelfth) counts as parallel.",
  unisonOctaveExchange: () => "A unison followed by an octave (or the reverse): it is like repeating the same interval, and is not allowed.",
  voiceOverlap: () => "A voice moves beyond the note the other voice has just left (overlap): the voices must stay distinct.",
  minorAlterations: (v) =>
    v.params.degree === 6
      ? 'In minor, the raised sixth had better go up to the raised seventh.'
      : 'In minor, the seventh that rises to the tonic had better be raised.',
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
      ? 'In the bass the second degree should fall to the tonic by step.'
      : v.params.reason === 'incomplete' && v.params.syncope
      ? 'Cadence on a syncope with an incomplete next-to-last chord: the syncope excuses it, but a complete chord (dominant or leading-tone chord) is better.'
      : v.params.reason === 'incomplete'
      ? 'Cadence: the next-to-last chord is complete (three different notes), a dominant or a leading-tone chord.'
      : 'Cadence: the next-to-last chord is the dominant (root position or first inversion) or the leading-tone chord in first inversion, with the leading tone and the second degree.',
  chordDoubling: (v) =>
    v.params.reason === 'leadingTone'
      ? 'The leading tone is never doubled.'
      : v.params.reason === 'suspendedBass'
      ? 'A syncope delaying the doubled bass of the 6 chord on the 3rd or the 7th degree (major key): a weak effect, to be used with reserve.'
      : v.params.reason === 'tripled'
      ? 'Tripled note: better only in the first and the last chord.'
      : 'Doubled fifth: the bass (or the third) is the preferred doubling; the fifth only at the beginning and at the end.',
  incompleteChords: (v) => `${v.params.count} incomplete chords in a row: they are allowed, but not many.`,
  outerSpacing: () => 'The outer voices are more than a seventeenth apart: the harmony is too open.',
  middleVoiceLow: () => 'With the outer voices an octave or more apart, the middle voice is better placed closer to the top than to the bottom.',
  upperSpacing: () => 'Neighbouring upper voices are often more than an octave apart (or far too wide, beyond a thirteenth): the harmony is too open.',
  crossRelation: () => "Cross relation: a note and its chromatic alteration appear in different voices on neighbouring notes. It can sound fine, but it implies chromaticism, which is not suited to the exercise.",
  downbeatPerfects: () => "Fifths or octaves on consecutive downbeats in similar motion: better avoided, unless the second is reached by contrary motion or by steps all in one direction.",
  ottavaBattuta: () => "Octave on the downbeat reached by contrary motion with a leap of the upper voice from the weak beat (ottava battuta): better avoided.",
  quintaBattuta: () => "Fifth on the downbeat reached by contrary motion with a leap of the upper voice (quinta battuta): less serious than the ottava battuta. No penalty.",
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
  interruptedSyncopation: () => 'The syncopation is interrupted in this bar, which follows the rules of second species: do it only rarely, when there is no other way.',
  unsyncopatedShare: (v) => `The syncopation is interrupted in ${v.params.count} bars out of ${v.params.total}: more than half, so this is no longer a fourth-species counterpoint.`,
  perfectsByLeap: () => 'Perfect intervals reached by a leap in more than two consecutive bars: better avoided.',
  cantusPenultimateLeap: () => "The next-to-last note of the cantus firmus is not reached by a leap larger than a third: the ending would be cut off from the rest.",
  tonalNonDiatonic: (v) =>
    v.params.cantus === 1
      ? "A note foreign to the key: in minor the raised leading tone is allowed only just before the final note, and the raised sixth only in the 6-7-1 progression."
      : "A note foreign to the key: strict counterpoint uses no chromatic notes. In minor the raised sixth and seventh are used too; in crotchets a chromatic lower neighbour note is allowed (D C♯ D).",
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
    v.params.canon === 1
      ? v.severity === 'remark'
        ? 'The note that forms the suspension is repeated instead of tied: allowed in imitation, to prolong the canon.'
        : 'Repeated note: tolerated in imitation, but better avoided.'
      :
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
      ? 'After a leap it is better to change direction.'
      : 'After a leap it is better to continue by step in the opposite direction.',
  consecutiveLeaps: () => 'Two consecutive leaps in the same direction: better to alternate leaps and steps.',
  outlinedTritone: () => 'The melodic line outlines a tritone (mi contra fa): better to avoid it.',
  multipleClimax: () => 'The highest note is reached more than once: the line is more beautiful with a single climax.',
  voiceSpacing: (v) => `The voices are more than a ${v.params.limit === 17 ? 'seventeenth' : v.params.limit === 12 ? 'twelfth' : 'tenth'} apart.`,
  voiceCrossing: (v) =>
    v.params.tonal === 1
      ? v.severity === 'error'
        ? 'The voices must not cross in the first or the last bar.'
        : v.severity === 'remark'
        ? 'The voices cross briefly: this is tolerated. No penalty.'
        : 'The voices stay crossed for more than a bar: a crossing should be brief.'
      : (v.severity === 'error' ? 'The voices must not cross.' : v.severity === 'remark' ? 'The voices cross: Fux allows it, and recommends it when it helps the melody. No penalty.' : 'The voices cross: better to avoid it.'),
  // harmony
  unknownChord: (v) => `the notes do not make a chord of the key  or to a related one. The chords used are the triads of the degrees, the seventh chords and the dominant ninth. A seventh chord may only leave out its fifth.`,
  missingThird: (v) => `the chord has no third, which gives it its major or minor character.`,
  leadingToneDoubled: (v) => `the leading tone is doubled; it should rise to the tonic in two voices, and that would give parallel octaves.`,
  seventhDoubled: (v) => `the dissonance of the chord (seventh or ninth) is doubled: only allowed when it also belongs to the next chord and stays in one of the two voices.`,
  harmonyParallel: (v) =>
    v.params.kind === 'diminishedFifth'
      ? `between ${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)} a perfect fifth is followed by a diminished one: with two consonant chords only alto and tenor may do it, with a seventh chord never the outer voices.`
      : v.params.kind === 'afterDiminished'
        ? `between ${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)} the diminished fifth of the diminished seventh chord is followed by a perfect one: ${v.severity === 'remark' ? 'between alto and tenor it is tolerated, but better avoided.' : 'it is only tolerated between alto and tenor.'}`
      : v.params.reason === 'augmentedSixth'
        ? `fifths between ${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)} after the augmented sixth chord: ${v.severity === 'remark' ? 'they are tolerated, best between tenor and bass.' : 'they are only tolerated when the soprano takes no part in them.'}`
      : v.params.suspended === 1
        ? `fifths between ${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)} separated by a suspension: here they are tolerated.`
        : `parallel ${v.params.kind === 'fifth' ? 'fifths' : 'octaves'} between ${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)}.`,
  harmonyLeap: (v) =>
    v.params.reason === 'twoLeaps'
      ? `${voiceName(v.params.voice)} covers a seventh or a ninth with two leaps in the same direction: one of the two moves must be a step, or the middle note longer.`
      : v.params.reason === 'tritoneInTwo'
        ? `${voiceName(v.params.voice)} covers an augmented fourth in two moves: better to go on by step in the same direction.`
        : `${voiceName(v.params.voice)} leaps ${HARMONY_LEAPS[String(v.params.reason)] ?? 'awkwardly'}${v.severity === 'remark' ? ': here it is tolerated.' : ', which is not allowed.'}`,
  leadingToneResolution: (v) => `the leading tone (${voiceName(v.params.voice)}) must rise to the tonic when the next chord contains the tonic.`,
  seventhResolution: (v) =>
    v.params.reason === 'melts'
      ? `the ${v.params.ninth === 1 ? 'ninth' : 'seventh'} (${voiceName(v.params.voice)}) disappears into a simpler chord on the same degree: a licence, tolerated.`
      : v.params.reason === 'rises'
        ? `the seventh (${voiceName(v.params.voice)}) rises by step: here it is tolerated, because the bass goes from the second degree to the tonic chord in first inversion.`
      : v.params.reason === 'doubled'
        ? `the note on which the ${v.params.ninth === 1 ? 'ninth' : 'seventh'} (${voiceName(v.params.voice)}) falls is reached by ${voiceName(v.params.voice2)} going down too: ${v.severity === 'remark' ? 'with the ninth chord without its root it is tolerated in difficult passages.' : 'it must not be doubled by similar motion.'}`
        : `the ${v.params.ninth === 1 ? 'ninth' : 'seventh'} (${voiceName(v.params.voice)}) must fall by step in the next chord, or stay if it belongs to it.`,
  harmonyCadence: (v) =>
    v.params.reason === 'final'
      ? 'The exercise must end on the tonic chord.'
      : 'The final tonic chord must be preceded by the dominant (V, V7 or V9), or by IV if the perfect cadence has already been made (plagal cadence).',
  leadingToneFrustrated: (v) => `the leading tone in an inner voice (${voiceName(v.params.voice)}) does not rise to the tonic, which is in the voice above: in the major succession V-VI it is tolerated.`,
  contraryPerfect: (v) =>
    v.severity === 'remark'
      ? `${v.params.kind === 'fifth' ? 'fifths' : 'octaves'} in contrary motion between ${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)}, separated by other notes: here they are tolerated.`
      : `consecutive ${v.params.kind === 'fifth' ? 'fifths' : 'octaves'} in contrary motion between ${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)}: they are not allowed.`,
  hiddenPerfect: (v) => {
    const name = v.params.kind === 'fifth' ? 'a fifth' : 'an octave';
    if (v.params.suspension === 1) return `the resolution of the suspension reaches ${name} by similar motion between ${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)}.`;
    if (v.params.suspended === 1) return `${name} by similar motion between ${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)}, softened by the suspension: here it is tolerated.`;
    return `${name} reached by similar motion between ${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)}${v.severity === 'remark' ? ': here it is tolerated.' : ': better contrary motion, or the upper voice by step.'}`;
  },
  harmonyCrossing: (v) => `${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)} cross: every voice stays in its place.`,
  harmonyOverlap: (v) => `one voice of ${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)} goes past the note the other has just left: no penalty, but the line is harder to follow.`,
  harmonySpacing: (v) => `${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)} are more than an octave apart: only tenor and bass may be.`,
  outOfRange: (v) => `the note of ${voiceName(v.params.voice)} is outside the range of the voice.`,
  doubledThird: (v) => `the third of a major chord is doubled: it is good if it is a good degree of the scale (I, IV, V) or between the soprano and an inner voice; otherwise double the root or the fifth.`,
  sixFour: (v) => SIX_FOUR[String(v.params.reason)]?.(v) ?? 'a badly led six-four chord.',
  diminishedRoot: (v) => `the seventh-degree chord is in root position: it is only used in first inversion.`,
  innerLeap: (v) => `${voiceName(v.params.voice)} leaps more than a fifth; inner voices should move gently.`,
  harmonyRepeatedOverBar: (v) => `a new chord on a weak beat is repeated on the next strong beat: the harmony seems to stand still. Change the chord, or bring it in earlier.`,
  doubledDiminishedFifth: (v) => `the diminished fifth of the chord on the minor second degree is doubled: double the root or the third.`,
  harmonyUnison: (v) => `${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)} sing the same note: the harmony becomes poorer. A unison is good between tenor and bass, or in passing on a weak beat.`,
  allSimilar: (v) => `all four voices move in the same direction: let at least one go the other way, or stay.`,
  falseTritone: (v) => `V-IV in root position with the leading tone in the soprano: the tritone is heard between the outer voices.`,
  weakSuccession: (v) =>
    v.params.reason === 'second'
      ? `in the minor key the second-degree chord in root position is only good before V or IV.`
      : `the third degree in root position is weak here: better not to reach it by step in the bass, nor after the tonic on a strong beat.`,
  falseRelation: (v) => `false relation: the same note appears natural and altered in two different voices (${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)}). ${v.severity === 'remark' ? 'Here it is softened, because the new note is in the bass.' : 'One single voice must make the chromatic semitone.'}`,
  chromaticDoubling: (v) => `the note that moves by a chromatic semitone (${voiceName(v.params.voice)}) is doubled by ${voiceName(v.params.voice2)}: better avoided, or move the two voices in contrary motion.`,
  chromaticResolution: (v) => `after a falling chromatic semitone ${voiceName(v.params.voice)} must go on down by step or stay.`,
  chromaticApproach: (v) => `the chromatic semitone in ${voiceName(v.params.voice)} is better prepared from the opposite side: from the note above when it falls, from the note below when it rises.`,
  modulationUnresolved: () => 'this chord is foreign to the key and does not lead into a related one: the dominant of another key must go to its tonic chord (or to another dominant). Check the accidentals.',
  modulationConfirm: (v) =>
    v.params.reason === 'opening'
      ? 'the exercise begins with a chord of another key: establish the key first with some of its chords.'
      : 'the move to another key is not confirmed: let the dominant chord of the new key be heard before leaving it.',
  modulationExit: () => 'the minor key is left from its second degree: it is nearly always harsh. Better leave it from another degree.',
  keySuccession: (v) => `these two chords, from two different keys, do not follow each other well${v.severity === 'error' ? '' : ' (the inversion softens them, but it is better avoided)'}: avoid going from the second or fourth degree to the third of the new key, two minor chords a rising tone apart, and a major chord followed by a minor one a semitone below.`,
  alteredResolution: (v) =>
    v.severity === 'remark'
      ? 'the bass of the augmented sixth chord leaves the altered note by a leap: it is allowed, but it usually falls by step.'
      : `the altered note in ${voiceName(v.params.voice)} must ${v.params.reason === 'raised' ? 'rise' : 'fall'} by step; it may also stay or move by a chromatic semitone, but not leap.`,
  alteredDoubling: (v) =>
    v.params.reason === 'before'
      ? 'the note that is about to be altered is doubled: better avoided.'
      : 'the altered note is doubled: better double another note of the chord.',
  alteredPosition: (v) =>
    v.params.reason === 'bass'
      ? 'the augmented fifth is in the bass on a strong beat: it is harsh. Better another inversion, or a weak beat.'
      : v.params.reason === 'tenth'
        ? `between ${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)} there is a diminished tenth: it is good if the same voice has the unaltered note first. Better still, turn the two notes round, so that they make an augmented sixth.`
        : `between ${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)} there is a diminished third${v.severity === 'remark' ? ': it is tolerated, because the altered note comes from the same note unaltered.' : ', to be avoided: place the two notes an augmented sixth apart.'}`,
  pedal: (v) =>
    v.params.reason === 'held'
      ? 'the bass holds a pedal foreign to this chord: the voice just above is the real bass.'
      : v.params.reason === 'heldUpper'
        ? `${voiceName(v.params.voice)} holds a pedal foreign to this chord: it may be so for two chords in a row at most.`
        : v.params.reason === 'upper'
          ? `the pedal in ${voiceName(v.params.voice)} is foreign to more than two chords in a row: only the bass may do it.`
          : v.params.reason === 'long'
            ? 'the pedal stays foreign to the chords for long: come back now and then to a chord that contains the held note.'
            : v.params.reason === 'bass'
              ? 'over the pedal the tenor is the real bass and leaps often: better move it mostly by step.'
              : v.params.reason === 'friction'
                ? `${voiceName(v.params.voice)} is a semitone from the pedal: it must move away from it by step.`
                : 'the pedal ends on a chord it is foreign to: it must end on a chord that contains the held note, or move by step when the next chord contains it.',
  seventhPreparation: (v) => `the seventh in ${voiceName(v.params.voice)} is not prepared: on every degree but the dominant the same note must already be in the previous chord, in the same voice.`,
  seventhToRoot: (v) => `the seventh in ${voiceName(v.params.voice)} rises to the root of the same chord: it is harsh. Better let it fall to another note of the chord.`,
  fourThree: (v) => `seventh chord in second inversion (4/3): the fourth over the bass is not prepared. ${v.severity === 'error' ? 'The two chords must have at least one note in common.' : 'It is better if the root or the bass is already in the previous chord, in the same voice.'}`,
  outerSyncope: () => 'soprano and bass both stay still when the seventh chord arrives on the strong beat: the effect is flat. Move one of the two voices (it is only tolerated with the second inversion).',
  ninthPosition: (v) =>
    v.params.reason === 'bass'
      ? 'the major ninth is in the bass without preparation: the same note must already be in the bass in the previous chord.'
      : v.params.reason === 'leading'
        ? `the major ninth (${voiceName(v.params.voice)}) is too close to the leading tone: it must be at least a seventh above it.`
        : `the ninth (${voiceName(v.params.voice)}) is too close to the root: it must be at least a ninth above it.`,
  ninthApproach: (v) =>
    v.params.reason === 'octave'
      ? `${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)} go from an octave to a ninth: only allowed when the root stays still.`
      : `${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)} reach the ninth by similar motion: only allowed in root position, when the upper voice moves by step.`,
  ninthInversion: () => 'inverted ninth chord with its root: it is harsh, unless the root is already in the previous chord and stays in the next one, in the same voice.',
  ninthCadence: () => 'the dominant ninth is not usually placed just before the final chord: resolve it earlier, going to V7.',
  seventhApproach: (v) => `${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)} arrive at the seventh of the dominant by similar motion: one of the two notes must already be there, or arrive by contrary motion.`,
  suspensionWeakBeat: (v) => `the suspension in ${voiceName(v.params.voice)} falls on a weak beat: it ${v.severity === 'error' ? 'must' : 'had better'} be on a strong one (in 3/4 also on the second).`,
  suspensionVague: (v) => `the suspension in ${voiceName(v.params.voice)} makes no second, seventh or ninth with any note of the chord: it sounds vague.`,
  escapeTone: (v) => `escape tone in ${voiceName(v.params.voice)}: a licence, to be used with care.`,
  ornamentAgainstThird: (v) => `the non-chord tone of ${voiceName(v.params.voice)} clashes at a semitone with the third of the chord in another voice.`,
  // harmony with decorations
  unexplainedNote: (v) =>
    v.params.reason === 'chromatic'
      ? `a note of ${voiceName(v.params.voice)} is chromatic; at this level the notes outside the chord must belong to the key.`
      : `a note of ${voiceName(v.params.voice)} is neither a chord tone nor an accepted non-chord tone (passing tone, neighbour tone, suspension, appoggiatura, anticipation, escape tone).`,
  suspensionPreparation: (v) => `the suspension in ${voiceName(v.params.voice)} is not prepared: the note must belong to the chord on which it begins, and then be tied.`,
  suspensionResolution: (v) => `the suspension in ${voiceName(v.params.voice)} must resolve by step downwards.`,
  suspensionDoubledResolution: (v) => `the note on which the suspension in ${voiceName(v.params.voice)} resolves already sounds in another voice, too near or against the major third of the chord: it must be at least an octave (a ninth) below.`,
  suspensionShortPreparation: (v) => `the preparation of the suspension in ${voiceName(v.params.voice)} is shorter than the suspension: it must last at least as long.`,
  accentedDoubledResolution: (v) => `the non-chord tone of ${voiceName(v.params.voice)} resolves on a note that already sounds in another voice, too near or against the major third of the chord.`,
  retardation: (v) => `rising suspension of the leading tone in ${voiceName(v.params.voice)} (it rises to the tonic): accepted, but less common than the falling suspension.`,
  appoggiatura: (v) => `appoggiatura in ${voiceName(v.params.voice)}: tolerated, but it is not prepared as a suspension is.`,
  anticipationByLeap: (v) => `anticipation in ${voiceName(v.params.voice)} reached by leap; it is usually reached by step.`,
  unaccentedAppoggiatura: (v) => `unaccented appoggiatura in ${voiceName(v.params.voice)} (a leap to the non-chord tone, then a step); passing or neighbour tones are preferable.`,
  minorPassingSpelling: (v) => `in the minor key a passing tone rises with the raised sixth and seventh and falls with the natural ones.`,
  clashingOrnaments: (v) => `two non-chord tones together (${voiceName(v.params.voice)} and ${voiceName(v.params.voice2)}) make a dissonance with each other; better to move them a third or a sixth apart.`,
  busyBeat: (v) => `all three written voices have a quaver on the same beat; better to share the decorations between the voices.`,
  leadingToneTransferred: (v) => `the leading tone of ${voiceName(v.params.voice)} moves to another tone of the same chord before resolving: accepted, another voice carries the resolution.`,
  canonStructure: (v) =>
    v.params.reason === 'return'
      ? 'In an infinite canon every voice, its round finished, starts again from its beginning: here it does not.'
      : v.params.reason === 'layout'
      ? 'The canon setup is not valid (bars, entry or coda).'
      : v.params.reason === 'rhythm'
      ? 'A voice is not on the eighth-note grid, or it is not as long as the piece.'
      : v.params.reason === 'cadenceRest'
      ? 'At the end of the penultimate bar, where the cadence is made, every voice must sing: here there is a rest (in the follower it comes from a rest of the leader).'
      : v.params.reason === 'leaderRhythm'
      ? 'The rhythm of this bar of the leader is not one of those allowed.'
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
      : 'The rhythm of this free bar is not one of those allowed.',
  canonRest: (v) =>
    v.params.reason === 'silence'
      ? 'All the voices are silent together: once the canon has begun at least one voice must sing.'
      : v.params.reason === 'opening'
      ? 'The leader begins too late: its opening rest lasts at most a bar.'
      : 'The rest is too long: a voice must not be silent for more than two and a half bars.',
  canonLeaderStart: () => 'The leader must begin on the 1st, 3rd or 5th degree of the scale.',
  canonAlteration: (v) => `The answer is altered here (${v.params.from} instead of ${v.params.to}): your own choice, no penalty.`,
  openingRest: () => 'The counterpoint opens with a rest (a minim or crotchet rest, by the species).',
  separatedFifths: (v) => v.params?.suspension ? 'Fifths hidden by the suspension: with the syncope removed, the fifth on the struck first beat and the resolution of the suspension in the next bar are two fifths in a row.' : v.params?.diminished ? 'A diminished fifth followed by a perfect fifth is saved by the notes between them, but the perfect fifth must not fall on the first beat of the bar.' : 'Fifths too close: two minims (four crotchets) must lie between two fifths, unless the second is a passing note or comes by contrary motion on a weak beat.',
  separatedOctaves: (v) =>
    v.params?.suspension
      ? 'Octaves hidden by the suspension: with the syncope removed, the octave on the struck first beat and the resolution of the suspension in the next bar are two octaves in a row.'
      : v.severity === 'remark'
      ? 'Octaves on consecutive strong beats: allowed, but weak. No penalty.'
      : 'Octaves too close: two minims (four crotchets) must lie between two octaves.',
  tritoneRelation: (v) =>
    v.params.reason === 'fourthToThird'
      ? 'False tritone relation: as the bass falls from the 4th to the 3rd degree, the upper voice moves to the leading tone.'
      : 'False tritone relation: from V to IV (the bass falls from the 5th to the 4th degree) the leading tone in the upper voice must rise to the tonic.',
  sequence: () => 'The same formula comes three times running, moved by the same interval each time: a sequence, which is not allowed.',
  figureReturns: () => 'The same figure (the same moves and rhythm) comes three times in five bars: vary the line.',
  impliedSixFour: (v) =>
    `A sixth without its third on the ${v.params.degree === 2 ? '2nd' : '5th'} degree (${noteOf(v.params.low)}–${noteOf(v.params.high)}): the ${noteOf(v.params.carried)} heard just before stays in the ear and, with ${noteOf(v.params.low)} in the bass, makes it sound like a six-four chord.`,
  chordSuccession: (v) =>
    v.params.reason === 'fourFiveFour' ? 'The succession IV - V - IV is not allowed.' : 'Avoid the IV chord after the V chord.',
  dottedMinim: () =>
    'A dotted minim inside the bar: not used in two parts, to be avoided over voices in semibreves; it is good when another voice moves.',
  penultimateTie: () =>
    'A tie into the penultimate bar: an exception Dubois allows with the cantus firmus in the bass. The suspension must be prepared by a consonance and resolve by a step down.',
  compoundOutline: (v) => `Two leaps in the same direction outline a ${v.params.number === 7 ? 'seventh' : 'ninth'}: ${v.severity === 'error' ? 'not allowed' : 'tolerated in semibreves, but better avoided'}.`,
  augmentedOutline: (v) => `The line outlines an augmented ${v.params.number === 4 ? 'fourth' : 'fifth'} in one direction: better to avoid it, or to go on by step.`,
  octaveReturn: () => 'An octave leap in crotchets that comes straight back to the same note: use it very sparingly.',
  arpeggio: () => 'Four or more notes by successive leaps arpeggiate the same chord: arpeggiated figures are not allowed.',
  lineRange: () => 'The line has a range of more than an eleventh.',
  repeatedFigure: () => 'The same small figure repeated at once: better to vary it.',
  minorSecondClash: () => 'A passing or neighbour minim a minor second from a note of another voice: a harsh clash, better avoided (a ninth apart is fine).',
  chordsInBar: (v) =>
    v.params.reason === 'first'
      ? 'Two chords in the first bar: the opening bar must sound only one.'
      : v.params.reason === 'penultimate'
        ? 'Two chords in the penultimate bar: it must hold only one, the one that leads to the end.'
        : 'Two chords in the bar: they must take two crotchets each.',
  unisonByClash: () => 'A unison reached from a minor second: not allowed.',
  unisonNeighbour: () => 'A unison is not ornamented with a neighbour note.',
  sixthAcrossBar: () => 'The minor sixth is used only inside a bar, not across the barline.',
  shortPreparation: () => 'A suspension is prepared by a note of at least a minim.',
  noFinalSuspension: () => 'When the cantus firmus is on the 2nd degree, the next-to-last bar must have the dissonant suspension that leads into the cadence.',
  doubleRepetition: () => 'Two voices repeat their note at the same moment: not allowed, only one may repeat it.',
  parallelImperfects: (v) => `The two upper voices move together in thirds or sixths for ${v.params.count} chords: no more than two in a row.`,
  speciesStart: (v) =>
    v.params.reason === 'third'
      ? 'When the voice in species is the bass, the voice just above it should begin on the tonic; with four voices the third is tolerated when it is hard to do otherwise.'
      : v.params.reason === 'tonic'
      ? 'When the voice in species is the bass, the voice just above it begins on the tonic.'
      : 'The voice in species begins on a unison, fifth or octave with the bass.',
  finalInversion: () => 'The final chord is inverted: the final tonic is usually in root position.',
};

export function messageEn(violation: Violation): string {
  if (violation.params.cadence === 1) {
    return 'In the last move of the cadence Fux allows perfect-to-perfect motion with the bass, because otherwise it cannot be done (p. 86). No penalty.';
  }
  return capitalize(MESSAGES[violation.ruleId](violation));
}
