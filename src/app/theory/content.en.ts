/**
 * The rules of each species in English: the same shape and the same names as `content.italian.ts` (the first language). The text
 * follows the decisions recorded in CLAUDE.md, which in turn follow Fux's Gradus ad Parnassum.
 */
import type { Species } from '../../core';
import type { SpeciesTheory, TheoryLabels, TheorySection } from './content.italian';

export const THEORY_LABELS: TheoryLabels = {
  help: 'Theory',
  rules: 'Rules',
  examples: 'Examples',
  scoreHeading: 'How the score is given',
  twoVoices: 'Two voices.',
  moreVoices: 'Three and four voices, first species only.',
  close: 'Back to the exercise',
  fux: 'Example by Fux',
  generated: 'Example built by the program',
  building: 'Building the example…',
  noExample: 'The program did not find an example.',
  pupilMistake: 'The pupil’s mistake, marked in red: ',
  pupilTritone: 'the tritone leap (“mi contra fa”) from the sixth to the seventh note. ',
  wrongExample: 'Deliberately wrong example, the error is in red:',
};

/** The three kinds of finding and the score, the same for every species. */
export const SCORE_RULES: readonly string[] = [
  'Errors are violations of the rules: each error takes away 38 points.',
  'Suggestions are matters of style: each takes away 4 points. The same suggestion repeated within one bar is paid once.',
  'Remarks say what Fux thought of a choice he accepts (for example two fifths saved by a leap): they do not change the score.',
  'If thirds and sixths are less than half of the intervals, or contrary motion is less than 40%, up to 15 points each are lost, in proportion.',
  'The exercise is passed with at least 60 points out of 100: one error alone still passes, one error plus one suggestion does not.',
];

const MELODIC_ERRORS = 'Forbidden melodic leaps: augmented and diminished, sevenths, larger than an octave, the major sixth and the descending minor sixth.';

const OPENING_CLOSING: readonly string[] = [
  'You begin with a perfect consonance: unison, fifth or octave (the fifth is not allowed if the counterpoint is below the cantus firmus).',
  'You end with the octave or the unison, with both voices on the final.',
  'Cadence: the last-but-one note makes a major sixth that opens onto the octave, or a minor third that closes onto the unison, with both voices moving by step in contrary motion. The leading tone is raised, except in the Phrygian mode.',
];

const PARALLELS: readonly string[] = [
  'No parallel fifths or octaves (or unisons), and none reached by similar motion (“hidden” fifths and octaves).',
  'The octave is not reached by a leap of the counterpoint from a wider interval in contrary motion.',
  'The unison is neither reached nor left by a leap of the counterpoint, and is not used in the middle of the exercise.',
];

const SPECIES1_SUGGESTIONS =
  'Suggestions: repeated notes; more than three thirds or sixths in a row; a leap not recovered by step in the opposite direction; two leaps in a row in the same direction; an outlined tritone; more than one climax; voices more than a tenth apart; crossed voices.';

const SPECIES2_SUGGESTIONS =
  'Suggestions: the same as in first species, with thirds and sixths counted only on the strong beats; after a leap of a fourth or more it is enough to change direction (by step or by leap), because Fux leaps within the bar all the time.';

export const THEORY_IT: Readonly<Record<Species, SpeciesTheory>> = {
  1: {
    title: 'First species',
    summary: 'Note against note: one semibreve of counterpoint for every semibreve of the cantus firmus.',
    sections: [
      { heading: 'Intervals', items: ['Only consonances: unison, third, fifth, sixth, octave. In two voices the fourth is a dissonance.'] },
      { heading: 'Beginning, ending and cadence', items: OPENING_CLOSING },
      { heading: 'Motion between the voices', items: PARALLELS },
      { heading: 'Melody', items: [MELODIC_ERRORS, SPECIES1_SUGGESTIONS] },
      {
        heading: 'What Fux leaves to the composer’s choice',
        items: ['The “octava battuta” (from the tenth to the octave by step in contrary motion) is not flagged.'],
      },
    ],
  },
  2: {
    title: 'Second species',
    summary:
      'Two minims of counterpoint against every semibreve of the cantus firmus. The first is on the strong beat, the second on the weak. You may begin with a minim rest; the last bar is a semibreve.',
    sections: [
      {
        heading: 'Dissonance',
        items: [
          'On the strong beat only consonances.',
          'On the weak beat a dissonance is allowed only as a passing note: reached and left by step in the same direction. Neighbour notes are errors.',
        ],
      },
      {
        heading: 'Cadence',
        items: [
          'The last-but-one bar begins with a fifth (or with a sixth where the diatonic fifth is not perfect: “mi contra fa”).',
          'The cadence of first species falls on the weak beat of the last-but-one bar.',
        ],
      },
      {
        heading: 'Motion between the voices',
        items: [
          'Two fifths or octaves on consecutive strong beats in similar motion are an error, even with a note between them.',
          'Remark: Fux allows them if there is a leap of a fourth or more between the two (p. 58).',
          'A unison on a strong beat in the middle: error. On a weak beat it is only a remark (Fux uses it in his examples).',
          'The rules of first species also apply to the beginning, the ending, parallel or hidden motion between neighbouring notes and melodic leaps.',
        ],
      },
      { heading: 'Melody', items: [MELODIC_ERRORS, SPECIES2_SUGGESTIONS] },
    ],
  },
  3: {
    title: 'Third species',
    summary:
      'Four crotchets of counterpoint against every semibreve of the cantus firmus; you may begin with a crotchet rest; the last bar is a semibreve.',
    sections: [
      {
        heading: 'Dissonance',
        items: [
          'On the first crotchet only consonances.',
          'On the second and the fourth a dissonance is allowed only as a passing note (reached and left by step in the same direction).',
          'The third may be dissonant only if it is a passing note between a consonant second and a consonant fourth (Fux’s “diminutio saltus tertiae”).',
          'Neighbour notes and dissonances reached or left by a leap are errors.',
          'Allowed exception, the cambiata (Fux pp. 64-65): a dissonant second crotchet reached by a step down may leap a third down to a consonant third crotchet.',
        ],
      },
      {
        heading: 'As in second species',
        items: [
          'Cadence, rules on the unison, melodic leaps (with the recovery of the larger leap) and thirds and sixths counted on the strong beats.',
          'Two exceptions, because Fux’s examples (pp. 66-67) do otherwise: there is no rule on the first crotchet of the last-but-one bar (Fux begins with a third), and fifths or octaves on consecutive strong beats are only a remark.',
        ],
      },
      { heading: 'Melody', items: [MELODIC_ERRORS, SPECIES2_SUGGESTIONS] },
    ],
  },
  4: {
    title: 'Fourth species',
    summary:
      'Syncopation: two minims against every semibreve; the second minim is tied over to the strong beat of the next bar, where possible. You may begin with a minim rest; the last bar is a semibreve, not tied.',
    sections: [
      {
        heading: 'The tie',
        items: [
          'The strong beat may be dissonant only if the note is tied from the previous bar and has its preparation (a consonance on the weak beat before).',
          'The tied dissonance is a second, a fourth or a seventh (with their compounds) and is resolved by a step down onto a consonance: never up, never by a leap.',
          'The weak beat of a bar that prepares or resolves a tie is consonant; in a bar without a tie the minims are free as in second species (passing notes only).',
        ],
      },
      {
        heading: 'Motion between the voices',
        items: [
          'Fifths, octaves or unisons on consecutive weak beats in similar motion are an error (“retardatione sublata”: take away the tie and they would be parallel; this is how Fux forbids the ties 1-2 and 8-9). A remark if there is a leap of a fourth or more between the two.',
          'The unison on the weak beat (the 2-1 resolution) is only a remark.',
          'For the rest the beginning, ending, cadence (the weak beat of the last-but-one bar is the sixth or the third), motion, unison and leaps of second species apply.',
        ],
      },
      {
        heading: 'Suggestions',
        items: [
          'A tied seventh with the counterpoint below the cantus firmus: Fux leaves it out “on the authority of the classics” (p. 72).',
          'A missed tie: the weak beat held over the next note of the cantus firmus would be a consonance (not a unison), but the counterpoint changes note: “no occasion is to be passed over” (p. 74).',
          'The other suggestions of second species, without counting runs of thirds and sixths (the 7-6 chain is the species itself).',
        ],
      },
    ],
  },
  5: {
    title: 'Fifth species',
    summary:
      'Florid counterpoint: Fux says that nothing new is needed “except the concinnity of the melody”. The rules of species 2-4 apply, according to the place in the bar.',
    sections: [
      {
        heading: 'Rhythm of the bar',
        items: [
          'A bar is a semibreve, two minims, a minim and two crotchets, two crotchets and a minim, or four crotchets.',
          'The second or the fourth crotchet may be divided into two quavers.',
          'The first note may be preceded by a minim or crotchet rest.',
          'A note does not cross the barline, except with a tie from a minim on the weak half to the minim that opens the next bar (never in the last). The last bar is a semibreve.',
        ],
      },
      {
        heading: 'Dissonance',
        items: [
          'On the strong beat fourth species applies: only a tied and prepared dissonance, resolved by a step down.',
          'Elsewhere a dissonance is only a passing note, by step in one direction between two consonances; neighbour notes and leaps are errors. The cambiata of third species is allowed.',
          'A note tied over the barline is consonant.',
        ],
      },
      {
        heading: 'Motion between the voices',
        items: [
          'Fifths and octaves on consecutive strong beats: an error if there are fewer than three notes between them, a remark otherwise (Fux does it in second species against third).',
        ],
      },
      {
        heading: 'Suggestions',
        items: [
          'Two crotchets at the start of a bar with no tie after them: Fux warns that “the singing seems to limp” (p. 80).',
          'The same bar figure for more than three bars in a row.',
          'The melodic suggestions of second species.',
        ],
      },
      {
        heading: 'Warning',
        items: ['Fux’s examples for this species are hard to read and the rules were not compared with them: here the program’s own test cases apply.'],
      },
    ],
  },
};

/** First species in three and four voices (Fux, pp. 81-88). */
export const THEORY_MULTI_IT: SpeciesTheory = {
  title: 'First species in three and four voices',
  summary:
    'Note against note in every voice. One voice sings the cantus firmus (it can be any voice): the others are written against it. Fux is less strict than in two voices, but the check remains that of first species for every pair of voices.',
  sections: [
    {
      heading: 'Intervals',
      items: [
        'Every voice must be consonant with the lowest voice: against the bass the fourth is a dissonance.',
        'Between two upper voices the interval is consonant or a perfect fourth (supported by the bass).',
      ],
    },
    {
      heading: 'Beginning, ending and cadence',
      items: [
        'You begin with a perfect consonance between the outer voices (no fifth if the bass is a voice of the counterpoint).',
        'The last chord has the final in the bass: the outer voices are at the octave or the unison, the others at the unison, the octave or the fifth (the third is omitted).',
        'Cadence: the bass and at least one upper voice make sixth → octave or third → unison, by step in contrary motion.',
      ],
    },
    {
      heading: 'Motion between the voices',
      items: ['No parallel fifths, octaves or unisons between any two voices.', MELODIC_ERRORS],
    },
    {
      heading: 'Suggestions',
      items: [
        'A fifth or octave reached by similar motion between any two voices (Fux allows it when it cannot be avoided, p. 87).',
        'A chord with no third or no fifth over the bass, except the first and the last: Fux wants “the triad wherever nothing prevents it” (p. 82); a sixth in place of the fifth avoids parallels.',
        'A unison in the middle of the exercise; neighbouring voices more than a twelfth apart; crossed voices.',
        'The melodic suggestions of first species, for every voice.',
      ],
    },
    {
      heading: 'Remarks',
      items: ['In the last move towards a correct cadence, perfect-to-perfect motion with the bass is accepted by Fux “because it cannot be otherwise” (p. 86): no penalty.'],
    },
    {
      heading: 'Score',
      items: ['The proportion of thirds and sixths and that of contrary motion are counted between the outer voices.'],
    },
  ],
};

const MULTI_HARMONY_RULES: readonly string[] = [
  'In every bar the voices form a chord: the rules of first species in more voices apply (consonance with the bass, perfect fourth allowed between two upper voices, beginning, ending and cadence).',
  'No parallel fifths, octaves or unisons between any two voices.',
  MELODIC_ERRORS,
];

const MULTI_COMMON_SUGGESTIONS =
  'A fifth or octave by similar motion between two voices (Fux allows it where it cannot be avoided), a unison in the middle of the exercise, the third in the last chord, chords with no third or no fifth over the bass, crossed or too distant voices.';

const MULTI_SCORE: readonly string[] = ['The proportion of thirds and sixths and that of contrary motion are counted between the outer voices.'];

const MULTI_PERFECT_REMARK = 'In the last move towards a correct cadence, perfect-to-perfect motion with the bass is accepted “because it cannot be otherwise” (p. 86).';

/** Second species in three and four voices: Fux's model, one voice in minims over the others in semibreves. */
export const THEORY_MULTI_SPECIES2_IT: SpeciesTheory = {
  title: 'Second species in three and four voices',
  summary:
    'As Fux does (pp. 94-100), only one voice, the active voice, sings two minims for every note of the cantus firmus; the other voices stay in semibreves, in first species. You can choose which voice is the active one. The full rules of second species apply to the active voice against the outer voices; with the other voices the harmony is checked.',
  sections: [
    {
      heading: 'The active voice',
      items: [
        'The strong beat (first minim) must be consonant with all the other voices; against the bass the fourth is a dissonance.',
        'The weak beat may be dissonant only as a passing note (reached and left by step, in the same direction).',
        'In the last-but-one bar the weak beat makes the cadence note (sixth or third over the cantus firmus); a tie from the weak beat of the third-last bar into the last-but-one is allowed (Fux, p. 96), judged as a syncopation.',
        'You may begin with a minim rest.',
      ],
    },
    { heading: 'Harmony between the voices', items: MULTI_HARMONY_RULES },
    {
      heading: 'Suggestions',
      items: [
        MULTI_COMMON_SUGGESTIONS,
        'The third in the last chord: Fux excuses it “by necessity” (p. 96), but it is better avoided.',
        'The melodic suggestions of second species for the active voice.',
      ],
    },
    {
      heading: 'Remarks',
      items: ['Two fifths or two octaves on strong beats saved by a leap of a third in the active voice (Fux, p. 94, only with more than two voices).', MULTI_PERFECT_REMARK],
    },
    { heading: 'Score', items: MULTI_SCORE },
  ],
};

/** Third species in three and four voices: Fux's model, one voice in crotchets over the others in semibreves. */
export const THEORY_MULTI_SPECIES3_IT: SpeciesTheory = {
  title: 'Third species in three and four voices',
  summary:
    'As Fux does (pp. 100-110), only one voice, the active voice, sings four crotchets for every note of the cantus firmus; the other voices stay in semibreves, in first species. You can choose which voice is the active one. The rules of third species apply to the active voice against the outer voices; with the other voices the harmony is checked.',
  sections: [
    {
      heading: 'The active voice',
      items: [
        'The first crotchet (strong beat) must be consonant with all the other voices; against the bass the fourth is a dissonance.',
        'On the second and the fourth crotchet a dissonance is allowed only as a passing note (by step in the same direction); the third crotchet is dissonant only if it is a passing note between two consonances (“diminutio saltus tertiae”).',
        'The cambiata: a dissonant second crotchet reached by a step down may leap a third down to a consonant third crotchet (Fux, pp. 64-65).',
        'In the last-but-one bar the last crotchet makes the cadence note (sixth or third over the cantus firmus). You may begin with a crotchet rest.',
      ],
    },
    { heading: 'Harmony between the voices', items: MULTI_HARMONY_RULES },
    {
      heading: 'Suggestions',
      items: [
        MULTI_COMMON_SUGGESTIONS,
        'The third in the last chord: Fux excuses it “by necessity”, but it is better avoided.',
        'The melodic suggestions of third species for the active voice.',
      ],
    },
    {
      heading: 'Remarks',
      items: ['Fifths or octaves on the strong beats of neighbouring bars, with three notes between them: Fux does it in his examples, it is only a remark.', MULTI_PERFECT_REMARK],
    },
    { heading: 'Score', items: MULTI_SCORE },
  ],
};

/** Fourth species in three and four voices: Fux's model, one voice in syncopes over the others in semibreves. */
export const THEORY_MULTI_SPECIES4_IT: SpeciesTheory = {
  title: 'Fourth species in three and four voices',
  summary:
    'As Fux does (pp. 110-125), only one voice, the active voice, syncopates: the second minim of every bar is tied to the first of the next; the other voices stay in semibreves, in first species. You can choose which voice is the active one. The rules of fourth species apply to the active voice against the outer voices; with the other voices the harmony is checked.',
  sections: [
    {
      heading: 'The active voice',
      items: [
        'The tied note on the strong beat may be dissonant: a second, a fourth or a seventh (and their compounds) against the voice that clashes, and it must fall by step onto a consonance (never rise, never leap).',
        'The note that prepares the tie (the second minim of the bar before) and the one that resolves it must be consonant.',
        'Where the tie is not possible, the bar is filled with minims as in second species (passing notes only).',
        'In the last-but-one bar the second minim makes the cadence note (sixth or third over the cantus firmus); the last bar is a semibreve, not tied. You may begin with a minim rest.',
      ],
    },
    {
      heading: 'Harmony between the voices',
      items: [
        'In every bar the chord is made by the note struck on the weak beat, the tie taken away (“retardatione sublata”): the rules of first species in more voices apply (consonance with the bass, perfect fourth allowed between two upper voices, beginning, ending and cadence).',
        'No parallel fifths, octaves or unisons between any two voices, even with the ties taken away.',
        MELODIC_ERRORS,
      ],
    },
    {
      heading: 'Suggestions',
      items: [
        'A missed tie, when the held note would have been consonant and another is struck (“no occasion is to be passed over”, p. 74).',
        'A seventh in a tie with the counterpoint below the cantus firmus (Fux omits it “on the authority of the classics”, p. 72).',
        MULTI_COMMON_SUGGESTIONS,
        'The melodic suggestions of second species for the active voice.',
      ],
    },
    {
      heading: 'Remarks',
      items: ['The 2-1 move on the weak beat (unison) and two fifths or octaves saved by a leap of a fourth or more.', MULTI_PERFECT_REMARK],
    },
    { heading: 'Score', items: MULTI_SCORE },
  ],
};

/** Fifth species in three and four voices: Fux's model, one voice in florid counterpoint over the others in semibreves. */
export const THEORY_MULTI_SPECIES5_IT: SpeciesTheory = {
  title: 'Fifth species in three and four voices',
  summary:
    'As Fux does (pp. 125-136), only one voice, the active voice, sings in a florid way (semibreve, minims, crotchets, quavers and ties); the other voices stay in semibreves, in first species. You can choose which voice is the active one and, as in two voices, you choose the note values. The rules apply to the active voice against the outer voices; with the other voices the harmony is checked.',
  sections: [
    {
      heading: 'The rhythm of the active voice',
      items: [
        'Every bar is a semibreve, two minims, a minim and two crotchets, two crotchets and a minim, or four crotchets; the second and the fourth crotchet may be two quavers.',
        'A note does not cross the barline, except with a tie from a minim on the weak half to the minim that opens the next bar (never towards the last bar). You may begin with a minim or crotchet rest. The last bar is a semibreve.',
      ],
    },
    {
      heading: 'Dissonances of the active voice',
      items: [
        'The strong beat is consonant with all the other voices, except for a tied dissonance (second, fourth or seventh) that falls by step onto a consonance.',
        'Elsewhere a dissonance is only a passing note between two consonances (the cambiata too); a note tied into the next bar is always consonant.',
      ],
    },
    {
      heading: 'Harmony between the voices',
      items: [
        'In every bar the chord is made by the first note struck (in the last-but-one bar by the last note, the cadence): the rules of first species in more voices apply (consonance with the bass, perfect fourth allowed between two upper voices, beginning, ending and cadence).',
        'No parallel fifths, octaves or unisons between any two voices.',
        MELODIC_ERRORS,
      ],
    },
    {
      heading: 'Suggestions',
      items: [
        'Two crotchets at the start of the bar with no tie after them (“the singing seems to limp”, p. 80); the same figure for more than three bars in a row.',
        MULTI_COMMON_SUGGESTIONS,
        'The melodic suggestions of second species for the active voice.',
      ],
    },
    {
      heading: 'Remarks',
      items: ['Fifths or octaves on the strong beats of neighbouring bars, with at least three notes between them.', MULTI_PERFECT_REMARK],
    },
    { heading: 'Score', items: MULTI_SCORE },
  ],
};

/** Harmony: four voices, one chord per bar. The rules are the usual textbook ones; those on which textbooks differ are suggestions. */
export const THEORY_HARMONY_IT: SpeciesTheory = {
  title: 'Four-voice harmony',
  summary:
    'One voice (soprano, alto, tenor or bass) is given; you write the other three, with one chord for every beat of the bar, in 4/4 or 3/4. Every chord is a chord of the key (major or minor), recognised from the notes. The rules shared by all textbooks are errors; where textbooks differ, the rule is a suggestion or a remark.',
  sections: [
    {
      heading: 'Chords',
      items: [
        'The notes of every beat must form a chord of the key: the triads of the degrees, the dominant seventh (V7). The minor key uses the raised sixth and seventh (V, vii°, IV).',
        'The third is never omitted. The root is preferably doubled; a doubled third in a major chord is a suggestion.',
        'The leading tone is not doubled (in the dominant chord and in vii°); the seventh of the chord is not doubled.',
        'Inversions are allowed (6, 6/4); the 6/4 is accepted as a cadential one (I 6/4 before V, on a strong beat) and, on a weak beat, as a passing or neighbour chord (the bass moves by step or stays); otherwise it is a suggestion.',
      ],
    },
    {
      heading: 'Movement between the chords',
      items: [
        'No parallel fifths or octaves between any two voices.',
        'The leading tone rises to the tonic going from V (or vii°) to I; in an inner voice it may fall to the fifth (a remark).',
        'The seventh falls by step in the next chord.',
        'The written voices make no unsingable leaps: beyond the octave, a seventh, a tritone, or an augmented second (sixth–seventh in the minor).',
      ],
    },
    {
      heading: 'Bars and beats',
      items: [
        'One chord is written for every beat: in 4/4 the first and third beats are strong, in 3/4 only the first. The exercise may begin with an upbeat (an incomplete bar, counted as 0; the first full bar is bar 1).',
        'A long note of the given melody (a minim, for example) lasts two beats: the chord may change while the note stays. A seventh that is held in the same seventh chord does not have to resolve yet.',
        'The melodies of chorales and songs are simplified: the note sounding on each beat is kept.',
      ],
    },
    {
      heading: 'Cadence',
      items: ['The last chord is the tonic, preceded by the dominant; the tonic in root position (otherwise it is a suggestion). The last bar is a single chord.'],
    },
    {
      heading: 'Suggestions',
      items: [
        'Fifths and octaves in contrary motion; a fifth or octave between the outer voices by similar motion with a leap of the soprano.',
        'Crossed voices, or voices that go past the previous note of the neighbouring voice; upper voices more than an octave apart; wide leaps in the inner voices; voices outside their range.',
        'The root in the bass of the diminished seventh-degree chord.',
        'The same chord on the last beat of a bar and on the first beat of the next (not after an upbeat): it sounds like one chord held over the bar line.',
      ],
    },
    {
      heading: 'Score',
      items: ['As in counterpoint (error −38, suggestion −4); contrary motion between the outer voices below 40% costs up to −15. Imperfect consonances do not count.'],
    },
  ],
};

/** Harmony with decorations: what a voice may do inside a beat and how the checker reads it. */
export const THEORY_HARMONY_ORNAMENTS_IT: SpeciesTheory = {
  title: 'Harmony with decorations',
  summary:
    'With decorations the chord of every beat is still the skeleton of the exercise: quavers and ties embellish it and never change it. The checker reads the chords first, then judges every note that is not part of them.',
  sections: [
    {
      heading: 'The idea',
      items: [
        'There is always one chord on every beat, as in plain harmony. Decorations are extra notes inside the beat: they are not chords and do not change their number.',
        'A plain answer is also correct here; the checker mentions it in a remark and takes no points off.',
      ],
    },
    {
      heading: 'What a voice can do in a beat',
      items: [
        'Hold a crotchet.',
        'Split it into two quavers (the second is the “afterbeat” of the beat).',
        'Tie its last note into the next beat, to hold it longer or to make a suspension. There are no rests and no semiquavers. The last bar is a single chord and is not split.',
        'All three written voices may be decorated, the bass included; the given melody stays as it is.',
      ],
    },
    {
      heading: 'How the chord of a beat is read',
      items: [
        'The chord is the one formed by the notes sounding at the start of the beat.',
        'If one of those notes is a suspension or an appoggiatura (a non-chord tone on the beat), the note it resolves to is read in its place. The reading with the fewest replacements wins.',
        'If no reading gives a chord of the key, the chord is not recognised (an error, as in plain harmony).',
      ],
    },
    {
      heading: 'Passing and neighbour tones',
      items: [
        'Passing tone: on the second quaver, it joins by step, in the same direction, two notes a third apart.',
        'Neighbour tone: it leaves a chord note by step and comes back to the same note.',
        'In the minor key, between the fifth and the tonic you rise through the raised sixth and seventh and fall through the natural ones; the opposite is a suggestion.',
        'Non-chord tones must belong to the key: a chromatic note is an unexplained note (an error).',
      ],
    },
    {
      heading: 'Anticipation and escape tone',
      items: [
        'Anticipation: the quaver anticipates the note of the next beat, which belongs to the next chord; it is reached by step (by leap it is a suggestion).',
        'Escape tone: it leaves the chord by step and leaps in the opposite direction to a note of the next chord.',
      ],
    },
    {
      heading: 'Suspension',
      items: [
        'A suspension has three moments: the preparation (the note belongs to the previous chord), the dissonance (the note is tied over the beat where the chord changes) and the resolution (it falls by step, in the same voice, on the second half of the beat or on the next beat with the same chord).',
        'The usual forms are 4-3, 7-6, 9-8 and, in the bass, 2-3. A suspension that is not prepared, or does not fall by step, is an error.',
        'The note of resolution must not sound in another voice together with the suspension (except a ninth over the bass): it is an error.',
        'A suspension with a short preparation is a suggestion. The upward suspension of the leading tone (retardation) is accepted with a remark.',
      ],
    },
    {
      heading: 'Appoggiatura and accented passing tone',
      items: [
        'The appoggiatura (a non-chord tone on the beat, reached by leap and left by step) is accepted with a remark: some textbooks avoid it in four-part harmony.',
        'The accented passing tone (reached and left by step) is accepted without comment.',
      ],
    },
    {
      heading: 'Fifths and octaves',
      items: [
        'Decorations neither make nor cure parallel fifths and octaves: they are an error between any two voices also from a beat to its quaver, or from the quaver to the next beat.',
        'A suspension does not save fifths: the chord read on the skeleton is the one of the resolution.',
      ],
    },
    {
      heading: 'Leading tone and seventh',
      items: [
        'The leading tone and the seventh resolve from the last chord note the voice sounds in the beat: if the leading tone goes to another note of the same chord without resolving, you get a remark.',
        'A held seventh that becomes a suspension resolves at its resolution.',
      ],
    },
    {
      heading: 'Suggestions',
      items: [
        'Two non-chord tones that clash (a second, seventh, ninth or tritone); all three written voices with a quaver on the same beat (“busy beat”).',
        'A wide leap in an inner voice; crossed voices or voices out of their range also on the quavers.',
      ],
    },
    {
      heading: 'Score',
      items: ['As in plain harmony (error −38, suggestion −4). Contrary motion is counted on the skeleton (one note per beat), so decorations neither help nor hurt it.'],
    },
  ],
};

/** Tonal first species in three and four voices (the rules are in `rules/tonal/multivoice.ts`). */
export const THEORY_TONAL_MULTI_IT: SpeciesTheory = {
  title: 'Tonal counterpoint · 1st species in three and four voices',
  summary:
    'Note against note in every voice, in a major or minor key. One voice sings the cantus firmus (any voice); every chord is consonant. The reference is Théodore Dubois, Treatise on Counterpoint and Fugue.',
  sections: [
    {
      heading: 'Chords',
      items: [
        'Every voice is consonant with the bass (a fourth over the bass is a dissonance). Between two upper voices: a consonance, a perfect fourth (a sixth chord) or a tritone, but only in the diminished sixth chord. Seconds and sevenths between upper voices are errors.',
        'The leading tone may be doubled. A note tripled in the middle and a doubled fifth are suggestions. A chord may be incomplete.',
        'Two voices repeating their note together, and more than two chords in a row with two upper voices moving in thirds or sixths with the bass, are suggestions.',
      ],
    },
    {
      heading: 'Beginning, end and cadence',
      items: [
        'Begin on the tonic chord with the tonic in the bass; the other voices are a unison, third, fifth or octave over it.',
        'The last chord is the tonic chord, with the tonic in the bass and only notes of the chord.',
        'Cadence: the penultimate bar is a complete dominant chord (root position or first inversion) or the leading-tone chord in first inversion. A leading tone that does not rise to the tonic, or a second degree of an outer voice that does not fall, is a suggestion. The dominant in root position (the bass leaps to the tonic) is a remark.',
      ],
    },
    {
      heading: 'Motion between the voices',
      items: [
        'Errors: parallel fifths and octaves, or by contrary motion, between any two voices; hidden fifths and octaves between the outer voices.',
        'Between the other voices a hidden fifth or octave is accepted if one of the two moves by step, otherwise it is a suggestion.',
        'A unison in the middle is an error (with four voices, between tenor and bass it is only a suggestion).',
        'Neighbouring voices that cross: an error in the first and last bar; elsewhere a remark, a suggestion if the crossing lasts more than a bar. Overlap is a suggestion.',
        'Error: the false tritone between the outer voices (the bass falls from the 5th to the 4th degree while the leading tone above does not rise to the tonic, or, in major, from the 4th to the 3rd with the leading tone above).',
        'The outer voices are no more than two octaves apart and neighbouring upper voices no more than an octave (suggestions).',
      ],
    },
    {
      heading: 'The melody of each voice',
      items: [
        'Allowed: seconds, thirds, perfect fourth and fifth, minor sixth and octave; every other leap (the major sixth too) is an error. Notes outside the key are errors; in minor the raised sixth and seventh go up.',
        'A note may be heard twice in a row, not three times.',
        'Suggestions: a leap of a fourth or more not followed by a change of direction, consecutive leaps, a repeated high point, the same small figure repeated, a line beyond an eleventh, an augmented fourth or fifth outlined in one direction, too many parallel thirds or sixths, too many perfect consonances between the outer voices, chromatic false relation.',
      ],
    },
    {
      heading: 'Score',
      items: ['The share of thirds and sixths and that of contrary motion are counted between the outer voices.'],
    },
  ],
};

/** The chords, motion and melody that species 2 to 5 share in three and four voices. */
const MULTI_CHORDS_IT = 'The chords follow the rules of the first species: consonant with the bass, the leading tone may be doubled, a tripled note or a doubled fifth are suggestions.';
const MULTI_MOTION_IT = [
  'Errors: parallel fifths and octaves, or by contrary motion, between the species voice and another; hidden fifths and octaves between the outer voices. With an inner voice a hidden fifth or octave is accepted if one of the two voices moves by step, otherwise it is a suggestion.',
  'Neighbouring voices do not cross in the first and last bar (error); elsewhere a crossing is a remark, a suggestion if it lasts more than a bar.',
];
const MULTI_LINE_IT = 'The melody follows the two-voice rules: leaps only up to the fifth, the minor sixth and the octave; no repeated minims or crotchets; suggestions for leaps not recovered, consecutive leaps, a repeated high point, repeated figures and a range beyond an eleventh.';
const MULTI_SCORE_IT = { heading: 'Score', items: ['The share of thirds and sixths and that of contrary motion are counted between the outer voices.'] };

/** Tonal second species in three and four voices (the rules are in `rules/tonal/multiSpecies.ts`). */
export const THEORY_TONAL_MULTI_SPECIES2_IT: SpeciesTheory = {
  title: 'Tonal counterpoint · 2nd species in three and four voices',
  summary:
    'One voice (your choice, never the cantus firmus) moves in minims, two for each bar of the cantus firmus; the others are in semibreves. The rules of the second species hold between the voice in minims and each of the others, plus those of the chords.',
  sections: [
    {
      heading: 'Beginning, chords and cadence',
      items: [
        'The voice in minims begins with a minim rest. When it is not the bass, its first note is a unison, fifth or octave with the bass.',
        MULTI_CHORDS_IT,
        'The note looked at is the one on the first beat of each bar (in the penultimate bar the second minim, which makes the cadence).',
      ],
    },
    {
      heading: 'Dissonance',
      items: [
        'The first beat is consonant with every voice (between two upper voices a perfect fourth counts too).',
        'The second minim is consonant or a passing note, by step in one direction, right against both other voices.',
      ],
    },
    {
      heading: 'Motion between the voices',
      items: [
        ...MULTI_MOTION_IT,
        'Two fifths or octaves less than two minims apart are errors (for a fifth a passing note or contrary motion on the weak beat is enough).',
        'A unison in the middle on the first beat is an error; on the weak beat it is a remark if it is reached and left by step in opposite directions.',
      ],
    },
    { heading: 'Melody', items: [MULTI_LINE_IT, 'A minim may be repeated only when going into the last bar.'] },
    MULTI_SCORE_IT,
  ],
};

/** Tonal third species in three and four voices (the rules are in `rules/tonal/multiSpecies.ts`, the species part in `rules/tonal/species3.ts`). */
export const THEORY_TONAL_MULTI_SPECIES3_IT: SpeciesTheory = {
  title: 'Tonal counterpoint · 3rd species in three and four voices',
  summary:
    'One voice (your choice, never the cantus firmus) moves in crotchets, four for each bar of the cantus firmus; the others are in semibreves. The rules of the third species hold between the voice in crotchets and each of the others, plus those of the chords.',
  sections: [
    {
      heading: 'Beginning, chords and cadence',
      items: [
        'The voice in crotchets begins with a crotchet rest.',
        MULTI_CHORDS_IT,
        'The note looked at is the one on the first beat of each bar (in the penultimate bar the fourth crotchet, which makes the cadence).',
      ],
    },
    {
      heading: 'Dissonance',
      items: [
        'The first beat is consonant with every voice.',
        'The other crotchets may be dissonant only as passing or neighbour notes, by step, between two consonances, and must be right against both other voices.',
      ],
    },
    {
      heading: 'Motion between the voices',
      items: [
        ...MULTI_MOTION_IT,
        'Two fifths or octaves need four crotchets between them; with fewer they are accepted only if the second is not on a first beat and is a passing or neighbour note or comes by contrary motion.',
      ],
    },
    {
      heading: 'Chords in a bar',
      items: [
        'The first bar sounds one chord only.',
        'Elsewhere a bar of four crotchets may hold two, only if they take two crotchets each; the penultimate bar holds one.',
        'What counts is the note on the first beat and the consonances reached or left by leap: passing and neighbour notes do not.',
      ],
    },
    { heading: 'Melody', items: [MULTI_LINE_IT, 'A minor sixth does not cross the barline (error); a third across it that goes on the same way is a suggestion.'] },
    MULTI_SCORE_IT,
  ],
};

/** Tonal fourth species in three and four voices (the rules are in `rules/tonal/multiSpecies.ts`, the species part in `rules/tonal/species4.ts`). */
export const THEORY_TONAL_MULTI_SPECIES4_IT: SpeciesTheory = {
  title: 'Tonal counterpoint · 4th species in three and four voices',
  summary:
    'One voice (your choice, never the cantus firmus) is syncopated: the second minim of each bar is tied to the first of the next, never into the last; the others are in semibreves. The rules of the fourth species hold between the syncopated voice and each of the others, plus those of the chords.',
  sections: [
    {
      heading: 'Beginning, chords and cadence',
      items: [
        'The syncopated voice begins with a minim rest.',
        MULTI_CHORDS_IT,
        'The chord of each bar is made by the note the syncopated voice strikes on the weak half (the first sounding note in bar 1).',
      ],
    },
    {
      heading: 'Syncopation and dissonance',
      items: [
        'The weak half is consonant with every voice. The note held on the strong beat is consonant or a suspension: a second, fourth or seventh, prepared and resolved by a step down onto a consonance, right against the other voices too.',
        'Forms: 4-3, 7-6 and 9-8 with the suspended voice above; 2-3 and 9-10 below; 4-5 below is a suggestion; 2-1 above and 7-8 below are errors.',
        'Interrupting the syncopation once is a remark; more often, or when a suspension was possible, it is a suggestion.',
      ],
    },
    {
      heading: 'Motion between the voices',
      items: [
        ...MULTI_MOTION_IT,
        'Fifths and octaves on the weak halves of neighbouring bars are errors (a fifth by contrary motion is a remark). A unison in the middle on the strong beat is always an error.',
      ],
    },
    { heading: 'Melody', items: [MULTI_LINE_IT] },
    MULTI_SCORE_IT,
  ],
};

/** Tonal fifth species in three and four voices (the rules are in `rules/tonal/multiSpecies.ts`, the species part in `rules/tonal/species5.ts`). */
export const THEORY_TONAL_MULTI_SPECIES5_IT: SpeciesTheory = {
  title: 'Tonal counterpoint · 5th species in three and four voices',
  summary:
    'One voice (your choice, never the cantus firmus) is florid: you choose the values (minims, crotchets, pairs of quavers, ties) as in the two-voice 5th species; the others are in semibreves.',
  sections: [
    {
      heading: 'Beginning, chords and cadence',
      items: [
        'The best start is a rest (a minim or a crotchet); starting on a note is a suggestion.',
        MULTI_CHORDS_IT,
        'The chord of each bar is made by the first note the florid voice strikes; in the penultimate bar by the last one, the cadence.',
      ],
    },
    {
      heading: 'Dissonance',
      items: [
        'Every dissonance must be right against ALL the other voices: on the strong beat only a suspension prepared by a minim and resolved by a step down on the second half; the resolution may be decorated.',
        'Elsewhere only passing or neighbour notes, by step, between two consonances (a minim only as a passing note).',
      ],
    },
    {
      heading: 'Motion between the voices',
      items: [...MULTI_MOTION_IT, 'Fifths and octaves at a distance as in the third species; with a dissonant suspension between them they are still parallel.'],
    },
    {
      heading: 'Chords in a bar',
      items: [
        'The first bar sounds one chord only.',
        'Elsewhere a bar of four crotchets may hold two, only if they take two crotchets each; the penultimate bar holds one.',
        'What counts is the note on the first beat and the consonances reached or left by leap: passing and neighbour notes do not.',
      ],
    },
    { heading: 'Melody', items: [MULTI_LINE_IT, 'Quavers come in pairs by step. More than two bars with the same values or the same figure is a suggestion.'] },
    MULTI_SCORE_IT,
  ],
};

/**
 * The rules of the tonal counterpoint (major and minor keys), species 1 to 5 in two voices. The text follows `rules/tonal/` and
 * the rule sheet `docs/dubois-rules-sheet.md`; it says only what the correction really does.
 */
export const THEORY_TONAL_IT: Readonly<Record<1 | 2 | 3 | 4 | 5, SpeciesTheory>> = {
  1: {
    title: 'Tonal counterpoint · 1st species',
    summary: 'One note against one note, in a major or minor key. The reference is Théodore Dubois, Treatise on Counterpoint and Fugue.',
    sections: [
      {
        heading: 'Errors',
        items: [
          'Consonances only: thirds, sixths, fifths, octaves and unisons. The fourth is a dissonance.',
          'Begin on a unison, fifth or octave, above or below the cantus firmus.',
          'End on the tonic, at the unison or the octave.',
          'Cadence: the leading tone and the second degree go together to the tonic by step (penultimate major sixth with the cantus below, minor third with the cantus above). Also allowed: a fifth over the second degree of the cantus, with the counterpoint above, and the bass from the dominant to the tonic.',
          'No parallel or hidden fifths or octaves: do not reach a perfect interval by similar motion.',
          'No two fifths or octaves in a row by contrary motion either.',
          'Do not go from a unison to an octave or back.',
          'A unison only in the first and last bar.',
          'The voices do not cross in the first and last bar.',
          'No tritone false relation: the bass from the 5th to the 4th degree while the leading tone above does not rise (in major also from the 4th to the 3rd with the leading tone above).',
          'Leaps allowed: up to the perfect fifth, the minor sixth and the octave. Every other leap is an error, the major sixth too.',
          'No chromatic notes (except a short chromatic lower neighbour).',
          'In minor the leading tone rises to the tonic, the raised sixth goes to the leading tone and the natural seventh does not rise to the tonic.',
          'A note may be heard twice in a row, not three times.',
        ],
      },
      {
        heading: 'Suggestions',
        items: [
          'No more than three thirds or sixths in a row.',
          'Few perfect consonances in the middle (about one in four).',
          'Avoid overlap: a voice passing the note the other has just left.',
          'A crossing of the voices should not last more than a bar.',
          'Voices no further apart than a tenth.',
          'Avoid a chromatic false relation between the voices.',
          'After a leap of a fourth or more, change direction.',
          'Avoid two consecutive leaps in the same direction.',
          'No more than two leaps in a row.',
          'One highest point only.',
          'Better not to outline a seventh or ninth with two leaps in one direction.',
          'Avoid an augmented fourth or fifth outlined in one direction.',
          'The line no wider than an eleventh.',
          'Do not repeat the same figure at once.',
        ],
      },
      {
        heading: 'Remarks',
        items: [
          'A brief crossing of the voices in the middle is tolerated.',
        ],
      },
    ],
  },
  2: {
    title: 'Tonal counterpoint · 2nd species',
    summary: 'Two minims against every note of the cantus firmus. The first species rules apply, plus those of the weak beat.',
    sections: [
      {
        heading: 'Errors',
        items: [
          'Begin with a minim rest; two minims to a bar, the last bar is a semibreve.',
          'The first beat is consonant.',
          'The second beat is consonant, or a passing note (by step in the same direction).',
          'Two fifths (or two octaves) need two minims between them; a fifth needs only one when the second, on the weak beat, is a passing note or comes by contrary motion.',
          'No seventh or ninth outlined by two leaps in one direction in short values (a suggestion between semibreves).',
          'Begin on a unison, fifth or octave, above or below the cantus firmus.',
          'End on the tonic, at the unison or the octave.',
          'Cadence: the leading tone and the second degree go together to the tonic by step (penultimate major sixth with the cantus below, minor third with the cantus above). Also allowed: a fifth over the second degree of the cantus, with the counterpoint above, and the bass from the dominant to the tonic.',
          'No parallel or hidden fifths or octaves: do not reach a perfect interval by similar motion.',
          'No two fifths or octaves in a row by contrary motion either.',
          'Do not go from a unison to an octave or back.',
          'In the middle, no unison on a first beat.',
          'The voices do not cross in the first and last bar.',
          'No tritone false relation: the bass from the 5th to the 4th degree while the leading tone above does not rise (in major also from the 4th to the 3rd with the leading tone above).',
          'Leaps allowed: up to the perfect fifth, the minor sixth and the octave. Every other leap is an error, the major sixth too.',
          'No chromatic notes (except a short chromatic lower neighbour).',
          'In minor the leading tone rises to the tonic, the raised sixth goes to the leading tone and the natural seventh does not rise to the tonic.',
          'Minims and crotchets are never repeated.',
        ],
      },
      {
        heading: 'Suggestions',
        items: [
          'Avoid a dissonant minim a semitone from the other voice.',
          'Not the same interval (third or sixth) on more than three first beats in a row.',
          'Few perfect consonances in the middle (about one in four).',
          'Avoid overlap: a voice passing the note the other has just left.',
          'A crossing of the voices should not last more than a bar.',
          'Voices no further apart than a tenth.',
          'Avoid a chromatic false relation between the voices.',
          'After a leap of a fourth or more, change direction.',
          'Avoid two consecutive leaps in the same direction.',
          'No more than two leaps in a row.',
          'One highest point only.',
          'Avoid an augmented fourth or fifth outlined in one direction.',
          'The line no wider than an eleventh.',
          'Do not repeat the same figure at once.',
        ],
      },
      {
        heading: 'Remarks',
        items: [
          'A unison off the first beat is tolerated.',
          'A brief crossing of the voices in the middle is tolerated.',
        ],
      },
    ],
  },
  3: {
    title: 'Tonal counterpoint · 3rd species',
    summary: 'Four crotchets against every note of the cantus firmus.',
    sections: [
      {
        heading: 'Errors',
        items: [
          'Begin with a crotchet rest; four crotchets to a bar, the last bar is a semibreve.',
          'The first beat is consonant.',
          'Crotchets 2, 3 and 4 may be dissonant only as passing or neighbour notes, by step and between two consonances.',
          'A unison is not ornamented with a neighbour note.',
          'One chord only in the first bar and in a penultimate bar of crotchets; elsewhere at most two, of two crotchets each (the first beat and consonances reached or left by leap count).',
          'The minor sixth only within a bar, not over the barline.',
          'Two fifths (or octaves) need four crotchets between them, unless the second is not on a first beat and is a passing or neighbour note or comes by contrary motion (not with both in the second half of the bar).',
          'No seventh or ninth outlined by two leaps in one direction in short values (a suggestion between semibreves).',
          'Begin on a unison, fifth or octave, above or below the cantus firmus.',
          'End on the tonic, at the unison or the octave.',
          'Cadence: the leading tone and the second degree go together to the tonic by step (penultimate major sixth with the cantus below, minor third with the cantus above). Also allowed: a fifth over the second degree of the cantus, with the counterpoint above, and the bass from the dominant to the tonic.',
          'No parallel or hidden fifths or octaves: do not reach a perfect interval by similar motion.',
          'No two fifths or octaves in a row by contrary motion either.',
          'Do not go from a unison to an octave or back.',
          'In the middle, no unison on a first beat.',
          'The voices do not cross in the first and last bar.',
          'No tritone false relation: the bass from the 5th to the 4th degree while the leading tone above does not rise (in major also from the 4th to the 3rd with the leading tone above).',
          'Leaps allowed: up to the perfect fifth, the minor sixth and the octave. Every other leap is an error, the major sixth too.',
          'No chromatic notes (except a short chromatic lower neighbour).',
          'In minor the leading tone rises to the tonic, the raised sixth goes to the leading tone and the natural seventh does not rise to the tonic.',
          'Minims and crotchets are never repeated.',
        ],
      },
      {
        heading: 'Suggestions',
        items: [
          'Avoid reaching a unison from a minor second.',
          'Avoid a third over the barline that goes on in the same direction.',
          'One highest point only (repeating it as a decoration is allowed).',
          'Not the same interval (third or sixth) on more than three first beats in a row.',
          'Few perfect consonances in the middle (about one in four).',
          'Avoid overlap: a voice passing the note the other has just left.',
          'A crossing of the voices should not last more than a bar.',
          'Voices no further apart than a tenth.',
          'Avoid a chromatic false relation between the voices.',
          'After a leap of a fourth or more, change direction.',
          'Avoid two consecutive leaps in the same direction.',
          'No more than two leaps in a row.',
          'Avoid an augmented fourth or fifth outlined in one direction.',
          'The line no wider than an eleventh.',
          'Do not repeat the same figure at once.',
        ],
      },
      {
        heading: 'Remarks',
        items: [
          'A unison off the first beat is tolerated.',
          'A brief crossing of the voices in the middle is tolerated.',
        ],
      },
    ],
  },
  4: {
    title: 'Tonal counterpoint · 4th species',
    summary: 'Syncopation: the second minim of each bar is tied to the first of the next. The held note may be dissonant (a suspension) if it is prepared and resolved.',
    sections: [
      {
        heading: 'Errors',
        items: [
          'Begin with a minim rest; the second minim is tied into the next bar, never into the last one, which is a semibreve.',
          'A dissonant first beat must be a suspension: a tied note, prepared by a consonance and resolved by a step down onto a consonance.',
          'Suspensions allowed: above 4-3, 7-6, 9-8; below 2-3 and 9-10. Not 2-1 above or 7-8 below.',
          'The second beat is consonant; where the syncopation is interrupted it may be a passing note.',
          'No fifths or octaves on the second beats of neighbouring bars.',
          'No seventh or ninth outlined by two leaps in one direction in short values (a suggestion between semibreves).',
          'Begin on a unison, fifth or octave, above or below the cantus firmus.',
          'End on the tonic, at the unison or the octave.',
          'Cadence: the leading tone and the second degree go together to the tonic by step (penultimate major sixth with the cantus below, minor third with the cantus above). Also allowed: a fifth over the second degree of the cantus, with the counterpoint above, and the bass from the dominant to the tonic.',
          'No parallel or hidden fifths or octaves: do not reach a perfect interval by similar motion.',
          'No two fifths or octaves in a row by contrary motion either.',
          'Do not go from a unison to an octave or back.',
          'In the middle, no unison on a first beat.',
          'The voices do not cross in the first and last bar.',
          'Leaps allowed: up to the perfect fifth, the minor sixth and the octave. Every other leap is an error, the major sixth too.',
          'No chromatic notes (except a short chromatic lower neighbour).',
          'In minor the leading tone rises to the tonic, the raised sixth goes to the leading tone and the natural seventh does not rise to the tonic.',
          'Minims and crotchets are never repeated.',
        ],
      },
      {
        heading: 'Suggestions',
        items: [
          'The 4-5 suspension below is to be used with reserve.',
          'Where a suspension is possible, do not interrupt the syncopation.',
          'Interrupt the syncopation once at most.',
          'Look for a dissonant suspension leading into the cadence.',
          'Few perfect consonances in the middle (about one in four).',
          'Avoid overlap: a voice passing the note the other has just left.',
          'A crossing of the voices should not last more than a bar.',
          'Voices no further apart than a tenth.',
          'Avoid a chromatic false relation between the voices.',
          'After a leap of a fourth or more, change direction.',
          'Avoid two consecutive leaps in the same direction.',
          'No more than two leaps in a row.',
          'One highest point only.',
          'Avoid an augmented fourth or fifth outlined in one direction.',
          'The line no wider than an eleventh.',
          'Do not repeat the same figure at once.',
        ],
      },
      {
        heading: 'Remarks',
        items: [
          'A syncopation interrupted once, where no suspension was possible.',
          'Octaves on the first beats of neighbouring bars: allowed but weak (fifths are free).',
          'Fifths on the second beats of neighbouring bars by contrary motion: tolerated.',
          'A unison off the first beat is tolerated.',
          'A brief crossing of the voices in the middle is tolerated.',
        ],
      },
    ],
  },
  5: {
    title: 'Tonal counterpoint · 5th species',
    summary: 'Florid counterpoint: minims, crotchets, quavers and ties. Each value follows the rules of its species.',
    sections: [
      {
        heading: 'Errors',
        items: [
          'Each bar is: two minims; a minim and two crotchets; two crotchets and a minim; four crotchets; or one of these with a single pair of quavers in place of the second or fourth crotchet. A semibreve only in the last bar.',
          'A dissonant first beat must be a suspension (second, fourth or seventh; not 2-1 above or 7-8 below), prepared by at least a minim and resolved by a step down, also after a consonant decorating crotchet.',
          'The resolution falls on the second half of the bar (third crotchet), not on the second crotchet.',
          'Off the first beat: a dissonant minim only as a passing note; crotchets and quavers only as passing or neighbour notes, by step and between consonances. A note tied forward is consonant.',
          'The two quavers of a pair move by step.',
          'One chord only in the first bar and in a penultimate bar of crotchets; elsewhere at most two, of two crotchets each (the first beat and consonances reached or left by leap count).',
          'A unison is not ornamented with a neighbour note.',
          'Fifths and octaves at a distance follow the rules of the earlier species: far enough apart, or the second one saved by contrary motion or by step on a weak beat.',
          'A dissonant suspension in between does not save two fifths or two octaves.',
          'No seventh or ninth outlined by two leaps in one direction in short values (a suggestion between semibreves).',
          'Begin on a unison, fifth or octave, above or below the cantus firmus.',
          'End on the tonic, at the unison or the octave.',
          'Cadence: the leading tone and the second degree go together to the tonic by step (penultimate major sixth with the cantus below, minor third with the cantus above). Also allowed: a fifth over the second degree of the cantus, with the counterpoint above, and the bass from the dominant to the tonic.',
          'No parallel or hidden fifths or octaves: do not reach a perfect interval by similar motion.',
          'No two fifths or octaves in a row by contrary motion either.',
          'Do not go from a unison to an octave or back.',
          'In the middle, no unison on a first beat.',
          'The voices do not cross in the first and last bar.',
          'No tritone false relation: the bass from the 5th to the 4th degree while the leading tone above does not rise (in major also from the 4th to the 3rd with the leading tone above).',
          'Leaps allowed: up to the perfect fifth, the minor sixth and the octave. Every other leap is an error, the major sixth too.',
          'No chromatic notes (except a short chromatic lower neighbour).',
          'In minor the leading tone rises to the tonic, the raised sixth goes to the leading tone and the natural seventh does not rise to the tonic.',
          'Minims and crotchets are never repeated.',
        ],
      },
      {
        heading: 'Suggestions',
        items: [
          'Better to begin with a minim or crotchet rest.',
          'The 4-5 suspension below is to be used with reserve.',
          'Better not to leave quavers by leap.',
          'Look for a dissonant suspension leading into the cadence.',
          'Two crotchets followed by an untied minim make the line limp.',
          'No more than two bars in a row of the same note values.',
          'Not the same rhythmic figure for more than two bars.',
          'Avoid a dissonant minim a semitone from the other voice.',
          'Avoid reaching a unison from a minor second.',
          'Avoid a third over the barline that goes on in the same direction.',
          'One highest point only (repeating it as a decoration is allowed).',
          'Not the same interval (third or sixth) on more than three first beats in a row.',
          'Few perfect consonances in the middle (about one in four).',
          'Avoid overlap: a voice passing the note the other has just left.',
          'A crossing of the voices should not last more than a bar.',
          'Voices no further apart than a tenth.',
          'Avoid a chromatic false relation between the voices.',
          'After a leap of a fourth or more, change direction.',
          'Avoid two consecutive leaps in the same direction.',
          'No more than two leaps in a row.',
          'Avoid an augmented fourth or fifth outlined in one direction.',
          'The line no wider than an eleventh.',
          'Do not repeat the same figure at once.',
        ],
      },
      {
        heading: 'Remarks',
        items: [
          'A unison off the first beat is tolerated.',
          'A brief crossing of the voices in the middle is tolerated.',
        ],
      },
    ],
  },
};

/** The rules of the canon, by topic (the full page; the examples built by the solver are under it, see `canonTheoryScreen`). */
export const THEORY_CANON_IT: SpeciesTheory = {
  title: 'Canon',
  summary:
    'The canon is hard and comes after the five species, so it is explained here step by step. You write a melody, the leader; the follower imitates it by itself, after a delay and at an interval, and appears on the other staff while you write. You write the leader, the free parts of both voices and, if you wish, change the accidentals of the follower; then you press “Check”. The check looks at the faithful copy and, above all, at the counterpoint between the two voices. Under the explanation there are some example canons: for each family one correct and one with a deliberate mistake, marked in red.',
  sections: [
    {
      heading: 'What a canon is',
      items: [
        'A canon is a melody imitated by a second voice, note for note, while the first goes on. The first voice is the leader, the second the follower.',
        'The difficulty is that the two voices sing the same melody out of step: every note you write in the leader must go with the notes the follower is singing at that moment, which were written earlier. So choose each note with two things in mind: the melody, and what the follower will sound against it.',
        'The canon lasts 8 to 14 bars. The last bar is a semibreve in both voices and the canon ends on an octave or a unison on the tonic.',
        'The values are those of florid counterpoint: minims, crotchets, pairs of quavers and ties, as in tonal fifth species. The follower has the same values as the leader, except in augmentation and diminution.',
      ],
    },
    {
      heading: 'The three-voice canon',
      items: [
        'In the menu, under “Three voices”, the “Canon” button opens the three-voice canon: the leader and two followers that imitate it, one after the other. “First answer’s interval” and “First answer enters” are for the first follower, “Second answer’s interval” and “Second answer enters” for the second; entries are always on whole bars, and the second comes after the first.',
        'You write as in the two-voice canon: only the leader (and the free parts); the two followers appear on their own staves. Accidentals are changed on each follower. The voices are ordered by height, from the top down, by the intervals you chose. The free coda can last 1 to 4 bars.',
        'Besides the exact copy and the rules of every pair of voices, the check looks at the chords the three voices make on every bar once all have entered: chords consonant with the bass, tripled notes and doubled fifths (suggestions), outer voices no more than two octaves apart, cadence and ending on the tonic. With three voices a unison in the middle is an error, and a fourth between two upper voices is allowed when the bass supports them. A hidden fifth or octave that is not between the outer voices is accepted if one of the two voices moves by step, otherwise it is a suggestion.',
        'Every setup that makes sense can be chosen, but not every one is comfortable: if one turns out too hard, change the intervals or the entries. There is no solution to show: write, listen and press “Check”.',
      ],
    },
    {
      heading: 'The canon over a cantus firmus',
      items: [
        'In the three-voice canon (menu “Three voices”, “Canon” button) the “Cantus firmus” setting set to “Yes” puts a given cantus firmus in place of the second follower: the leader and one follower sing over it, three voices in all. You write only the leader (and the free parts); the follower appears by itself and the cantus firmus cannot be changed.',
        '“Cantus firmus sung by” gives it to the soprano, alto, tenor or bass (the starting choice); “New cantus firmus” prepares another. The types of canon are the same as with two voices.',
        'Start from the cantus firmus: every note of the leader has to agree with the note of the cantus firmus sounding with it, and also with the one the follower will meet a bar later (or after the distance chosen). So look ahead before writing.',
        'The check looks at every pair of voices and, once all have entered, at the chords the three voices make on every bar. The melody of the cantus firmus itself is not judged.',
        'In the penultimate bar the three voices must make a dominant chord. With the cantus firmus in the bass on the second degree it is the sixth chord on the seventh degree (in C: D, F, B): the two upper voices make a tritone with each other, which is allowed here.',
      ],
    },
    {
      heading: 'Three voices in imitation over a cantus firmus',
      items: [
        'In the four-voice canon (menu “Four voices”, “Canon” button) the “Cantus firmus” setting set to “Yes” puts a given cantus firmus in place of the third follower: the leader and two followers sing over it, four voices in all. As in the three-voice canon over a cantus firmus, you write only the leader (and the free parts); the two followers appear by themselves, the cantus firmus cannot be changed and “New cantus firmus” prepares another.',
        'Each follower has its own interval, its own entry (a bar after the previous one, or more) and, if you like, its own inversion. The starting point is one follower a fifth above after a bar and one an octave above after two, with the cantus firmus in the bass.',
        'The check is the one of the other canons with more voices: every pair of voices, then the chords of each bar once all four have entered. In the penultimate bar the chord is a dominant (with the cantus firmus in the bass on the second degree, the sixth chord on the seventh degree). There is no solution to show: write, listen and press “Correggi”.',
      ],
    },
    {
      heading: 'Two voices in imitation and a free voice over a cantus firmus',
      items: [
        'In the four-voice canon, with “Cantus firmus” on “Yes”, the “Free voice” setting on “Yes” puts a free voice in place of the second follower: the leader and one follower imitate, the cantus firmus is given, and the fourth voice you write yourself from start to finish, imitating nothing. The setting only says whether it lies above or below the voices in imitation.',
        'The free voice is judged like any other melody (leaps, florid rhythm, a semibreve in the last bar) and has to agree with all the other voices on every note. The chords of each bar are checked from the moment the follower has entered.',
        'It is usually easiest to write it after the leader: it can fill the gaps in the harmony, move in contrary motion to the voices in imitation and prepare the cadence. With “Free voice” on “No” the second follower comes back.',
      ],
    },
    {
      heading: 'The four-voice canon',
      items: [
        'Under “Four voices” the “Canon” button opens the four-voice canon: the leader and three followers, each entering after the previous one. You write only the leader (and the free parts); the three followers appear on their own staves.',
        'The starting point is a canon at the unison with the entries one bar apart, the easiest to build; the interval, the entry and the inversion of every follower can be changed, knowing that many combinations are very hard.',
        'The check is that of the three-voice canon with four voices: every pair of voices, then the chords on every bar once all have entered. With four voices a unison in the middle between tenor and bass is only a suggestion. There is no solution to show: write, listen and press “Check”.',
      ],
    },
    {
      heading: 'How to use the screen, step by step',
      items: [
        '1. At the top there is “Canon settings” (tap it to open). To begin you can leave what is there: similar motion, the follower an octave below, tonal, entry after 1 bar, 10 bars, 1 bar of coda. Every setting is explained in the next section.',
        '2. Below are the two staves: on the leader’s staff the dashed circles are the empty cells. Choose the value (semibreve, minim, crotchet, quaver) in the row of values and tap the staff at the line or space you want: the note goes in the nearest cell, spelled as the key requires, and a short sound plays. The “Tie” button ties the last note of a bar to the first of the next where that is allowed.',
        '3. Look at the follower’s staff: its first bar (or bars) is a rest, the wait for the entry; then, for every note you write in the leader, the matching note of the follower appears. Where the leader is not written yet the follower stays a dashed circle. You cannot write or clear the imitated notes of the follower: they always follow the leader.',
        '4. To change a note: tap it to select it (the cursor appears) and use the up and down arrows, the sharp, natural and flat buttons, “Clear”. “Undo” and “Redo” (the two curved arrows) go back and forward one step, also after a change of settings; there is no confirmation, undo is your safety net.',
        '5. To listen: “Listen to all” plays both voices, “Listen to the leader” only the leader; the speed is set in the tempo box, with the unit (semibreve, minim, crotchet) next to it. Empty cells are silent, so you can listen to a half-written canon.',
        '6. The dashed vertical lines on the sheet mark where the leader stops being imitated, where the follower enters and where the follower stops imitating: after those marks you write the notes yourself (see “The free parts”).',
        '7. When a note of the follower is not right (an interval the tonal answer made augmented, a tritone) you can alter it: tap the follower’s note and press sharp, natural or flat (see “The accidentals of the follower”).',
        '8. Write the leader’s free part (the last bars, after the end-of-imitation mark) and the follower’s, the coda included, until every cell is filled. While one is empty, “Check” is off.',
        '9. Press “Check”: the score out of 100, whether the exercise is passed and the list of messages appear, each with its bar; the notes involved are coloured. Any edit clears the result, and you can check as often as you like. Your work is saved by itself and is there when you come back.',
      ],
    },
    {
      heading: 'The settings, one by one',
      items: [
        'Type of canon (two voices only): “Similar motion”, “Contrary motion”, “Retrograde”, “Augmentation”, “Diminution”, “Counter-time”, in growing order of difficulty. The other settings shown depend on the type. The number of voices is chosen on the counterpoint menu. Changing the key clears the sheet and starts again (with “Undo” you get it back); the other settings keep the leader’s bars that still fit and clear the others.',
        'Interval of the follower: the pitch at which the follower imitates, from the unison to the seventh, above or below the leader. A canon at the octave is the easiest to hear; at the unison or the second the voices cross all the time (the crossing is then only a remark). With inversion this setting becomes “The follower is above / below the leader”.',
        'Type of answer: “Tonal” moves every note by the same number of scale degrees, so the intervals may change kind (a perfect fourth may become augmented) and the follower stays in the key; “Real” moves every note by the same number of semitones, the intervals stay identical but the follower may leave the key and accidentals are needed. At the octave the two answers are the same. With three or four voices the choice applies to every answer. Choosing a value may move the other settings as much as needed for the canon to be possible.',
        'Contrary motion (inversion): the follower turns the leader’s movements upside down: where the leader rises three degrees the follower falls three degrees. The turning is around an axis: on the 1st degree the tonic answers with the tonic (fourth and fifth swap); on the 3rd the tonic answers with the mediant (in major it is the exact mirror of the scale); on the 5th the tonic answers with the dominant (the third stays still, the most used scheme). If the leader has an accidental its inversion is altered too.',
        'Retrograde: the follower sings each stretch of the leader backwards, from its last note to its first, and the stretches stay in order. “The retrograde goes” chooses the length of a stretch: one bar or a two-bar phrase. The follower enters on a whole bar, after the first stretch, so it always takes up something already heard; no note or tie of the leader may pass from one stretch into the next. It can be combined with contrary motion.',
        'Counter-time: the follower enters after an odd number of crotchets (one, three, five…), so what falls on a strong beat in the leader falls on a weak one in the follower, and the other way round. The notes that then straddle a beat are written as tied crotchets. The imitated part of the leader ends inside a beat pair, on a crotchet.',
        'Augmentation and diminution: in augmentation the follower’s notes last twice as long, so the leader is imitated only in its first part; in diminution they last half as long: the follower runs twice as fast and could reach a note the leader has not sung yet, so the delay must be at least half the length of the canon (coda excluded) and quavers are not possible in the leader.',
        'Entry of the follower: the delay, in half bars (half a bar, 1 bar, 1½ bars…). With half a bar the follower enters on the weak beat: the two voices move at different times, held notes and suspensions appear and have to be checked. The delay cannot exceed the leader’s imitated part, and the imitated part must last at least three bars.',
        'Bars: the total length, 8 to 14 bars.',
        'Free coda: the final bars (1 to 4) that are not imitated in any voice: they are there to close with the cadence.',
        'Key: major or minor and the tonic.',
      ],
    },
    {
      heading: 'Why a leader note may have no answer',
      items: [
        'The follower shows only the notes whose leader exists: if you write out of order you will see the follower in patches. That is normal.',
        'In a canon by contrary motion the follower appears only once the leader’s first note is there, because the axis starts from it.',
        'If a leader note would give an answer with a double sharp or double flat (with a real answer, for instance), that note stays without an answer and a line under the sheet says so; the rest of the follower appears all the same. Change the note, the type of answer, the interval or the key, and the answer comes back.',
        'In a diminution a quaver of the leader would give an answer too short, off the quaver grid: here too the note stays without an answer and a line says so.',
        '“Check” stays off while a note has no answer or a cell is empty.',
      ],
    },
    {
      heading: 'The free parts',
      items: [
        'The last part of the leader has no note to imitate, because the follower no longer has time to take it up: in a simple canon it is as long as the delay. The follower also has a free stretch at the end (sometimes half a bar or more, with augmentation). On top there is the coda: 1 to 4 final bars, free in every voice.',
        'You write the free parts yourself, with the values of florid counterpoint, and the rules of counterpoint apply. They are there to bring the voices to the cadence.',
        'The program does not let you write a value that crosses one of these marks; a rhythm of the free parts that cannot be completed in an allowed way is a structure error.',
        'The cadence: the penultimate sonority has the leading tone (raised in minor) in one voice and the 2nd degree in the other, both going to the final tonic, by step. With only one bar of coda the follower reaches the penultimate bar still imitating: as a rule its last imitated note must be the 2nd degree or the leading tone, and the other voice supplies the other note. If you cannot manage it, change the leader note that this answer corresponds to.',
      ],
    },
    {
      heading: 'The accidentals of the follower',
      items: [
        'Tap a note of the follower and use sharp, natural or flat. It serves to correct an interval the tonal answer made augmented or diminished, or a false relation.',
        'Every accidental you change is a remark (“the answer is altered here”): no penalty, in any number. After that the note is judged like any other: an accidental that takes it out of the key is an error (except the raised 6th and 7th in minor, if they rise as they should).',
        'The accidental stays while you write other leader notes. If the leader note this answer corresponds to changes, or a setting changes the pitch of that note, the accidental is cleared: the note goes back to what the program works out.',
        'The pitches (and lengths) of the imitated notes cannot be changed: only the accidental.',
        'In minor the tonal answer does not copy the leader’s raised notes (6th and 7th): it answers with the natural notes, then raises by itself the 7th degree that rises to the tonic and the 6th that rises to a raised 7th.',
      ],
    },
    {
      heading: 'What “Check” looks at: errors, suggestions, remarks',
      items: [
        'Error: breaks a rule; each takes away 38 points. Suggestion: a matter of style; each takes away 4 points (the same one repeated within a bar is paid once). Remark: tells you how things stand (for example an accidental of yours, a unison left by step) and does not change the score.',
        'Structure (error): first of all the program checks that the rhythms are those of florid counterpoint, that no note crosses an end-of-imitation mark, that the leader has no rests. If the structure is wrong it looks at nothing else.',
        'Start (error): the leader begins on the 1st, 3rd or 5th degree of the scale.',
        'Dissonances (errors): two notes that begin together must be consonant (the fourth is a dissonance). On the strong beat, though, one voice may hold a dissonant note while the other strikes: it is a suspension, allowed if the note was consonant when it was struck, is a second, fourth or seventh and resolves by a step down onto a consonance; 4-5 below is a suggestion, 2-1 above and 7-8 with the held voice below are errors. Off the strong beat a dissonance struck against a held note is allowed only as a passing or neighbour note (the minim only as a passing note; the quaver by step in and out) and must have consonances on both sides.',
        'Fifths and octaves (errors): parallel or by contrary motion, hidden (reached by similar motion: an error on the strong beat, a suggestion elsewhere), from a unison to an octave or the reverse. The same fifths or octaves on consecutive strong beats with few notes between them are errors or suggestions depending on how many notes lie between and whether one is reached by a leap; with three or more notes between they are free. The final octave of the cadence is the exception.',
        'Movement between the voices: the voices do not cross in the first and last bar (error); elsewhere a crossing is a remark, a suggestion if it lasts more than a bar (in canons at the unison and the second it stays a remark). Error: the false tritone between the outer voices (the bass from the 5th to the 4th degree while the leading tone above does not rise; in major from the 4th to the 3rd with the leading tone above). Suggestions: overlap, chromatic false relation, voices too far apart, more than three thirds or sixths of the same kind in a row, too many perfect consonances in the middle. A unison in the middle is an error if both voices strike it together on the strong beat; if one holds it, it is free on the strong beat, and off the strong beat it is a remark if the moving voice leaves it by step, an error otherwise.',
        'Melodies: they apply to the leader and to the free parts, and also to the follower when it creates a flaw the leader did not have. Errors: forbidden leaps (augmented, diminished, sevenths, beyond an octave; the minor sixth is allowed), notes outside the scale, in minor a raised 7th that does not go to the tonic or a raised 6th that does not go to the raised 7th, repeated short notes or a semibreve heard three times. Suggestions: a leap of a major sixth (imitation is freer), a leap not recovered by a change of direction, consecutive leaps, more than one high point; in the florid level also the rules of quavers and note values of the fifth species.',
        'A flaw of the leader that the follower repeats is reported once, on the leader, with the two notes coloured together: one penalty only.',
        'Cadence (error): leading tone and 2nd degree going by step to the tonic; the V-I form is a remark. Ending (error): finish on an octave or a unison on the tonic.',
      ],
    },
    {
      heading: 'How to fix the most common mistakes',
      items: [
        'Dissonance between two notes struck together: in a canon the new note of the leader sounds against an old note of the follower. As you write, look at what the follower is singing at that moment and choose a third, a sixth, a fifth or an octave for the supporting points; join the other notes by step, as passing notes.',
        'Dissonance on the strong beat with held notes: check that the held note was consonant when it was struck, that it is a second, fourth or seventh and that the other voice steps down onto a consonance; if that is not possible, change the note or the value.',
        'Parallel fifths or octaves between leader and follower: change one of the two notes, usually the second, so that the interval becomes a third or a sixth.',
        'The cadence: look at the penultimate bar; one voice must have the leading tone and the other the 2nd degree, then both go to the tonic by step. If the follower’s imitated note is already one of the two, put the other in the leader; otherwise change the leader note that determines it. In minor raise the leading tone with the ♯ button.',
        'In minor, raised 6th and 7th: use the raised 7th only to rise to the tonic and the raised 6th only to rise to the raised 7th; elsewhere use the natural notes. In the tonal answer the program does it by itself where needed.',
        'A message about the follower that the leader does not have (for example an augmented fourth) comes from the transposition: alter it (see above) or change the leader at that point.',
        'Too many suggestions: they often come from a leader with too many leaps or repeated notes; a more singable leader, by step and with few unrecovered leaps, gives fewer suggestions in the follower too.',
        'Structure error: check that every bar is a fifth-species figure and that no note or tie crosses the dashed marks.',
      ],
    },
    {
      heading: 'The score',
      items: [
        'Each error takes away 38 points, each suggestion 4 (the same one repeated within a bar is paid once); remarks do not change the score.',
        'If thirds and sixths are less than half of the intervals between the voices, or contrary motion is under 40%, up to 15 points each are lost, in proportion. Only the points where both voices sound are counted.',
        'The exercise is passed with at least 60 points out of 100: one error alone still passes, one error plus one suggestion does not.',
      ],
    },
  ],
};

/** The names of the families of canons shown with the examples on the theory page (same order as `CANON_FAMILIES`). */
export const THEORY_CANON_FAMILIES: readonly string[] = [
  'Simple canon (at the fifth above, tonal)',
  'By contrary motion (axis 1, the follower below)',
  'Retrograde, bar by bar (a fifth below)',
  'By augmentation (at the octave below)',
  'By diminution (at the octave below)',
  'Counter-time (a fifth above, entering after three crotchets)',
  'Over a cantus firmus (the follower a fourth below, cantus firmus in the bass)',
];

/** Mixed species (tonal, three or four voices): text only, no solver examples. */
/** The key changes of the tonal exercises (the setting "Modulation"), added to the tonal species pages and to the mixed species page. */
export const THEORY_MODULATION: TheorySection = {
  heading: 'Modulation',
  items: [
    'With "Modulation: Yes" the cantus firmus leaves the home key once for a neighbouring key, and then returns: the excursion lasts three to five bars and never touches the first two or the last three, so the exercise is at least ten bars long.',
    'In major the neighbouring keys are the dominant, the subdominant and the relative minor; in minor, the relative major and the dominant minor. The setting is off at first and "New cantus firmus" does not change it.',
    'Above the staff the name of the new key appears where it changes. A note that belongs to the new key is not an error in the bars of the excursion; in the bar of the change the notes of both keys are accepted (the pivot).',
    'Accidentals are written as always with the ♯ ♮ ♭ buttons; the last bar always returns to the home key, with the ordinary cadence.',
  ],
};

/** The modulation setting of the canon. */
export const THEORY_MODULATION_CANON: TheorySection = {
  heading: 'Modulation in the canon',
  items: [
    'With "Modulation: Yes" the leader and the free voices may use the notes of the keys neighbouring the home key (the scale of the dominant, subdominant or relative, with the raised sixth and seventh of a minor one) without being marked as errors of key.',
    'The answers follow the leader as always: the answer to an altered note carries the alteration. The canon writes no key names above the staff: accidentals are put with the ♯ ♮ ♭ buttons.',
    'Only the melodic check is widened: the chords are still judged in the home key, so a modulation that makes the chords sound wrong may still draw findings.',
  ],
};

export const THEORY_MIXED_IT: SpeciesTheory = {
  title: 'Mixed species',
  summary: 'Each voice you write has its own species (first, second, third, fourth or fifth) over or under a cantus firmus; two voices move, and at least one of them is florid (fifth species), as in the mixtures Dubois describes. Write the voices yourself and press "Check"; "Show solution" writes one.',
  sections: [
    {
      heading: 'How to use it',
      items: [
        'For each voice you write, choose its species. Two voices move and one of the two is florid; the others stay in semibreves (first species). If you pick a combination that is not among these, the program changes another voice to keep to them.',
        'Each voice has the rhythm of its own species: in the second, third and fourth species the voice opens with a rest that the program writes for you; in the fifth you choose the note values.',
        'Changing the species of a voice writes the exercise again: the cantus firmus stays, the notes of that voice do not.',
      ],
    },
    {
      heading: 'How it is checked',
      items: [
        'Each moving voice is judged against the voices that do not move (the cantus firmus and the voices in semibreves) by the rules of its own species, and its line by the melodic rules of that species.',
        'Two moving voices are judged against each other as two florid lines: a dissonance struck by both is an error; on the downbeat a dissonance must be a prepared, resolved suspension; elsewhere only a passing or neighbour note.',
        'The chords of each bar (with every moving voice reduced to its chord note) are judged as in the first-species exercises in more voices; with the third or fifth species the rule about the chords inside the bar applies too.',
        'These rules are a proposal to be reviewed: Dubois gives few new rules for mixtures, and the program applies those of the single species together.',
      ],
    },
  ],
};
