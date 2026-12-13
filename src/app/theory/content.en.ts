/**
 * The rules of each species in English: the same shape and the same names as `content.italian.ts` (the first language). The text
 * follows the decisions recorded in CLAUDE.md, which in turn follow Fux's Gradus ad Parnassum.
 */
import type { Species } from '../../core';
import type { SpeciesTheory, TheoryLabels } from './content.italian';

export const THEORY_LABELS: TheoryLabels = {
  help: 'Theory',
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
  'Suggestions are matters of style: each takes away 4 points.',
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
  title: 'Tonal counterpoint · first species in three and four voices',
  summary:
    'Note against note in every voice, in a major or minor key. One voice sings the cantus firmus (any voice); every chord is a consonant triad. The two-voice rules hold for every pair of voices, plus those for chords.',
  sections: [
    {
      heading: 'Chords',
      items: [
        'Every voice is consonant with the bass (a fourth above the bass is a dissonance). Between two upper voices: a consonance, a perfect fourth (a first-inversion chord) or a tritone, but only in the diminished 6 chord. Seconds and sevenths between upper voices are errors.',
        'No second inversion (6/4) and no diminished or augmented triad in root position.',
        'The leading tone is never doubled; a tripled note only in the first and the last chord. Doubling the bass is preferred (a doubled fifth is a suggestion); more than two incomplete chords in a row are a suggestion.',
      ],
    },
    {
      heading: 'Beginning, end and cadence',
      items: [
        'Begin on the tonic chord with the tonic in the bass; only the tonic is doubled, and the top voice may start on the third.',
        'The last chord is the tonic chord with the tonic in the bass: the outer voices on an octave or unison, the third may be missing.',
        'Cadence: the next-to-last chord is a complete dominant (root position or first inversion) or the leading-tone chord in first inversion. The leading tone rises to the tonic by step; the second degree in the outer voices falls to it. The dominant in root position (the bass leaps to the tonic) is a remark.',
      ],
    },
    {
      heading: 'Motion between the voices',
      items: [
        'Errors: parallel or "antiparallel" fifths and octaves between any two voices; hidden fifths and octaves between the outer voices (except in the final cadence); crossing and overlap of neighbouring voices.',
        'A hidden fifth or octave between an inner and an outer voice is accepted when the other outer voice moves in contrary motion (and, if the top voice is involved, it moves by step); otherwise it is an error in three voices and a suggestion in four.',
        'A unison in the middle is an error in three voices and a suggestion in four.',
        'In the middle the outer voices stay at least a fifth apart, and never more than two octaves.',
      ],
    },
    {
      heading: 'Melody of every voice',
      items: [
        'As in two voices: no augmented or diminished leaps, sevenths or leaps beyond an octave; no notes outside the key; in minor the raised sixth and seventh go up.',
        'Suggestions: repeated notes, too many leaps of a sixth or more, a leap not followed by a change of direction, consecutive leaps, a repeated high point, neighbouring upper voices more than an octave apart, too many parallel thirds or sixths, too many perfect intervals between the outer voices, cross relation.',
      ],
    },
    {
      heading: 'Score',
      items: ['The shares of thirds and sixths and of contrary motion are counted between the outer voices.'],
    },
  ],
};

/** Tonal second species in three and four voices (the rules are in `rules/tonal/multiSpecies.ts`). */
export const THEORY_TONAL_MULTI_SPECIES2_IT: SpeciesTheory = {
  title: 'Tonal counterpoint · species 2 in three and four voices',
  summary:
    'One voice (your choice, never the cantus firmus) moves in minims, two for every cantus firmus note; the other voices are in semibreves, in first species. The cantus firmus can be in any voice. The two-voice rules of second species hold between the voice in minims and each of the others, plus those for chords.',
  sections: [
    {
      heading: 'Chords',
      items: [
        'The note with which the voice in minims enters the chord of each bar (the downbeat; in the next-to-last bar the second minim, which makes the cadence; after an opening rest the second minim) forms a consonant chord with the other voices: the chord rules of first species hold (complete or nearly complete triads, the leading tone never doubled, spacing of the voices).',
        'If the downbeat sounds an incomplete chord the second minim may complete it, but it must have a clear melodic function.',
      ],
    },
    {
      heading: 'Beginning, end and cadence',
      items: [
        'Begin on the tonic chord with the tonic in the bass; the voice in minims may begin with a minim rest.',
        'After a rest the first sonority has only the other voices and must be stable: a unison, an octave, a fifth or a third/tenth over the lowest sounding voice. A sixth or a fourth over it is not stable enough (an error).',
        'Cadence: the leading tone is in the voice in minims (on the second minim) or in a voice in semibreves, always in a complete consonant chord; so the leading tone cannot be a passing note in the cadence. As in first species the leading tone rises to the tonic by step and the second degree of the outer voices falls.',
      ],
    },
    {
      heading: 'Dissonance',
      items: [
        'The downbeat is consonant with every other voice (between two upper voices a perfect fourth is a consonance too; a tritone only in the diminished 6 chord).',
        'The second minim is consonant, or a passing note: reached and left by step in the same direction, between two consonances. It must be right against both other voices. Neighbour notes are learnt in third species.',
      ],
    },
    {
      heading: 'Motion between the voices',
      items: [
        'Errors: parallel or "antiparallel" fifths and octaves on neighbouring beats between the voice in minims and another voice; hidden fifths and octaves between the outer voices; a unison on the downbeat.',
        'A hidden fifth or octave with an inner voice is a suggestion. The same perfect interval on two downbeats in a row is a suggestion, and only a remark when the voice in minims is an inner voice (more tolerable than in two voices).',
        'A unison on the second minim is a remark when it is approached and left by step in opposite directions; otherwise an error in three voices and a suggestion in four.',
        'Ottava battuta: suggestion; quinta battuta: remark.',
      ],
    },
    {
      heading: 'Melody',
      items: [
        'As in two voices in second species: no augmented or diminished leaps, sevenths or leaps beyond an octave; no notes outside the key; in minor the raised sixth and seventh go up.',
        'Suggestions: repeated notes, too many leaps of a sixth or more, a leap not followed by a change of direction, consecutive leaps, no subsidiary high point. A repeated high point is an error in the top voice; in an inner voice or the bass it is only a remark.',
      ],
    },
    {
      heading: 'Score',
      items: ['The shares of thirds and sixths and of contrary motion are counted between the outer voices.'],
    },
  ],
};

/** Tonal third species in three and four voices (the rules are in `rules/tonal/multiSpecies.ts`, the species part in `rules/tonal/species3.ts`). */
export const THEORY_TONAL_MULTI_SPECIES3_IT: SpeciesTheory = {
  title: 'Tonal counterpoint · species 3 in three and four voices',
  summary:
    'One voice (your choice, never the cantus firmus) moves in crotchets, four for every cantus firmus note; the other voices are in semibreves, in first species. The cantus firmus can be in any voice. The two-voice rules of third species hold between the voice in crotchets and each of the others, plus those for chords.',
  sections: [
    {
      heading: 'Chords',
      items: [
        'The note with which the voice in crotchets enters the chord of each bar (the downbeat; in the next-to-last bar the fourth crotchet, which makes the cadence; after an opening rest the second crotchet) forms a consonant chord with the other voices: the chord rules of first species hold (complete or nearly complete triads, the leading tone never doubled, spacing of the voices).',
      ],
    },
    {
      heading: 'Beginning, end and cadence',
      items: [
        'Begin on the tonic chord with the tonic in the bass; the voice in crotchets may begin with a crotchet rest.',
        'After a rest the first sonority has only the other voices and must be stable: a unison, an octave, a fifth or a third/tenth over the lowest sounding voice. A sixth or a fourth over it is not stable enough (an error).',
        'Cadence as in second species: the leading tone is in the voice in crotchets (on the fourth crotchet) or in a voice in semibreves, always in a complete consonant chord.',
      ],
    },
    {
      heading: 'Dissonance',
      items: [
        'The downbeat is consonant with every other voice (between two upper voices a perfect fourth is a consonance too; a tritone only in the diminished 6 chord).',
        'On the second, third and fourth crotchet a dissonance is allowed only as a passing note, a neighbour note (a suggestion on the third crotchet), a double neighbour or a cambiata; a skipped passing note is a remark. Consonances come before and after the dissonance.',
        'The dissonance must be right against both other voices.',
      ],
    },
    {
      heading: 'Motion between the voices',
      items: [
        'Errors: parallel or "antiparallel" fifths and octaves between the voice in crotchets and another voice on neighbouring notes, or two notes apart when one of them is reached by a leap on a downbeat; hidden fifths and octaves on a downbeat between the outer voices; a unison on the downbeat.',
        'A hidden fifth or octave with an inner voice is a suggestion. The same perfect interval on more than two downbeats in a row is a suggestion.',
        'A unison on the second, third or fourth beat is a remark.',
      ],
    },
    {
      heading: 'Melody',
      items: [
        'As in two voices in third species: no augmented or diminished leaps, no sevenths or leaps beyond an octave; no notes foreign to the key; in minor the raised sixth and seventh rise.',
        'Suggestions: repeated notes, more than two leaps of a fifth or more, a leap not followed by a change of direction, consecutive leaps, an unbalanced line (a leap that goes on after three notes by step), a missing secondary high point. A repeated high point is an error in the top voice; in an inner voice or the bass it is only a remark.',
      ],
    },
    {
      heading: 'Score',
      items: ['The share of thirds and sixths and of contrary motion are counted between the outer voices.'],
    },
  ],
};

/** Tonal fourth species in three and four voices (the rules are in `rules/tonal/multiSpecies.ts`, the species part in `rules/tonal/species4.ts`). */
export const THEORY_TONAL_MULTI_SPECIES4_IT: SpeciesTheory = {
  title: 'Tonal counterpoint · species 4 in three and four voices',
  summary:
    'One voice (your choice, never the cantus firmus) syncopates: two minims for every cantus firmus note, the second tied to the first of the next bar, never into the last bar; the other voices are in semibreves, in first species. The cantus firmus can be in any voice. The two-voice rules of fourth species hold between the syncopated voice and each of the others, plus those for chords.',
  sections: [
    {
      heading: 'Chords',
      items: [
        'The chord of each bar is made by the note the syncopated voice strikes on the weak half (the first note that sounds in the first bar; in the next-to-last bar the weak half is the cadence). The chord rules of first species hold: complete or nearly complete triads, the leading tone never doubled, spacing of the voices.',
        'The voice may open with a minim rest: the first sonority has only the other voices and must be stable (unison, octave, fifth, third/tenth over the lowest voice; a sixth or a fourth over the lowest voice is an error).',
      ],
    },
    {
      heading: 'Syncopation and dissonance',
      items: [
        'The second half of the syncopated voice is consonant with every other voice. The tied note on the strong beat may be consonant or a suspension: a second, a fourth or a seventh, prepared (the note was consonant) and resolved by a step down onto a consonance, which must be right against the other voice as well.',
        'The good forms are 7-6 and 4-3 in the upper voice, 2-3 and 9-10 in the lower one; 9-8 (2-1) above and 4-5 below are a suggestion, 7-8 below is an error. The same suspension form on more than three bars in a row is a suggestion.',
        'A consonant syncopation is another possibility, but more than two thirds of the ties is a suggestion. Where the syncopation is interrupted the bar follows second species: a remark, a suggestion if a suspension was possible.',
      ],
    },
    {
      heading: 'Motion between the voices',
      items: [
        'Errors: parallel fifths and octaves between the syncopated voice and another voice on the weak halves of neighbouring bars, even with a dissonant suspension between them; hidden fifths and octaves between the outer voices; a unison on the strong beat that is not the tied note.',
        'A hidden fifth or octave with an inner voice is a suggestion. A unison on the weak half is a remark when it is approached and left by step in opposite directions.',
      ],
    },
    {
      heading: 'Melody',
      items: [
        'As in two voices: no augmented or diminished leaps, no leaps of a seventh or more than an octave; no notes outside the key; in minor the raised sixth and seventh rise.',
        'Suggestions: repeated notes, too many leaps of a sixth or more, a leap not followed by a change of direction, consecutive leaps, no secondary high point. A repeated high point is an error in the top voice; in an inner voice or the bass it is only a remark.',
      ],
    },
    {
      heading: 'Score',
      items: ['The share of thirds and sixths and the share of contrary motion are counted between the outer voices.'],
    },
  ],
};

/** Tonal fifth species in three and four voices (the rules are in `rules/tonal/multiSpecies.ts`, the species part in `rules/tonal/species5.ts`). */
export const THEORY_TONAL_MULTI_SPECIES5_IT: SpeciesTheory = {
  title: 'Tonal counterpoint · species 5 in three and four voices',
  summary:
    'One voice (your choice, never the cantus firmus) is florid: you choose the note values (minims, crotchets, paired quavers, ties) as in two-voice fifth species; the other voices are in semibreves, in first species. The cantus firmus can be in any voice. The two-voice rules of fifth species hold between the florid voice and each of the others, plus those for chords.',
  sections: [
    {
      heading: 'Chords',
      items: [
        'The chord of each bar is made by the first note the florid voice strikes (not the end of a tie); in the next-to-last bar it is the last note, the cadence. The chord rules of first species hold: complete or nearly complete triads, the leading tone never doubled, spacing of the voices.',
        'The voice may open with a minim or crotchet rest: the first sonority has only the other voices and must be stable (a sixth or a fourth over the lowest voice is an error). The best openings are a minim rest and a minim, or a crotchet rest and three crotchets; starting with a note is allowed too.',
      ],
    },
    {
      heading: 'Dissonance',
      items: [
        'Every dissonance must be right against ALL the other voices, not only against the cantus firmus: on the strong beat only a prepared suspension resolved by a step down (2-3, 4-3, 7-6, 9-10), consonant with the other voice too; the resolution may be decorated, but the decorating note and the resolution must be consonant with both voices.',
        'Elsewhere a dissonance is a passing note, a neighbour note on the second or fourth crotchet, the cambiata, or a quaver by step between two consonances. A perfect fourth between two upper voices is a consonance.',
      ],
    },
    {
      heading: 'Motion between the voices',
      items: [
        'Errors: parallel fifths and octaves between the florid voice and another voice, also on neighbouring strong beats or with a suspension between them; hidden fifths and octaves between the outer voices; a unison on the strong beat that is not the tied note.',
        'A hidden fifth or octave with an inner voice is a suggestion, as is a unison between middle voices with four voices. A unison on a weak beat is a remark when it is approached and left by step in opposite directions.',
      ],
    },
    {
      heading: 'Melody',
      items: [
        'As in two voices: no augmented or diminished leaps, no leaps of a seventh or more than an octave; no notes outside the key; in minor the raised sixth and seventh rise. Quavers move by step.',
        'Suggestions: repeated notes, too many leaps of a sixth or more, a leap not followed by a change of direction, consecutive leaps, more than two and a half bars of the same prevailing value, the same bar figure on more than three bars. A repeated high point is an error in the top voice; in an inner voice or the bass it is only a remark.',
      ],
    },
    {
      heading: 'Score',
      items: ['The share of thirds and sixths and the share of contrary motion are counted between the outer voices.'],
    },
  ],
};

/**
 * The rules of the tonal counterpoint (major and minor keys, eighteenth-century style), species 1 to 5 in two voices. The text
 * follows `rules/tonal/` and the rule sheet in `docs/`; it says only what the correction really does.
 */
export const THEORY_TONAL_IT: Readonly<Record<1 | 2 | 3 | 4 | 5, SpeciesTheory>> = {
  1: {
    title: 'Tonal counterpoint · species 1',
    summary: 'Note against note, in a major or minor key.',
    sections: [
      {
        heading: 'Opening and ending',
        items: [
          'Open with an octave or fifth above the cantus firmus, an octave or unison below. A unison above only if the cantus firmus first descends.',
          'End on a unison or octave, with the leading tone and the second degree both moving to the tonic: the counterpoint reaches the tonic by step.',
        ],
      },
      {
        heading: 'Consonances and motion',
        items: [
          'Consonances only: thirds, sixths, fifths, octaves and unisons; the fourth is a dissonance.',
          'Errors: parallel fifths and octaves, hidden ones too (similar motion into a perfect interval) except the final octave; voice crossing and overlap; a unison in the middle.',
          'Suggestions: too many perfect consonances in the middle, more than two repeated notes, leaps of a sixth or more from the third on, a leap of a fourth or more not followed by a change of direction, both voices leaping at once.',
          'In minor the raised sixth and seventh go up; the natural seventh does not go up to the tonic.',
        ],
      },
    ],
  },
  2: {
    title: 'Tonal counterpoint · species 2',
    summary: 'Two minims against each note of the cantus firmus, in a major or minor key. The rules of species 1 apply to every sounding note, plus those of the weak beat.',
    sections: [
      {
        heading: 'Strong and weak beat',
        items: [
          'The first note of the bar is always consonant.',
          'The second (weak beat) may be dissonant only as a passing note, by step in one direction; neighbour notes come with species 3.',
          'A unison on the weak beat is a remark when it is approached and left by step in opposite directions, otherwise an error; on the strong beat it is always an error.',
          'The first bar may start with a minim rest.',
        ],
      },
      {
        heading: 'Fifths and octaves',
        items: [
          'As in species 1, counting both notes of every bar.',
          'Fifths or octaves on consecutive downbeats in similar motion are an error, unless the second is reached by contrary motion from the weak beat or by steps all in one direction.',
          'The “battuta” octave (and fifth, with a leap of the upper voice from the weak beat) is a suggestion.',
        ],
      },
      {
        heading: 'The line',
        items: [
          'The same interval (a third, say) on more than three downbeats in a row is a suggestion.',
          'A leap of a third across the bar line that goes on in the same direction is a suggestion.',
          'Besides the highest point the line should have a subsidiary high point (in the lower voice, a low point): if there is none, it is a suggestion.',
          'Opening and ending as in species 1; the penultimate bar leads to the cadence.',
        ],
      },
    ],
  },
  3: {
    title: 'Tonal counterpoint · species 3',
    summary: 'Four crotchets against each note of the cantus firmus, in a major or minor key. The rules of second species hold; what changes is the treatment of dissonance on crotchets 2-4 and the distance between perfect intervals.',
    sections: [
      {
        heading: 'The first crotchet and the dissonances',
        items: [
          'The first crotchet of the bar is always consonant; a unison on the downbeat only at the beginning and at the end.',
          'The other three may be dissonant only between two consonances and only in these ways: a passing note (by step in the same direction); a neighbour note, upper or lower, on the second or fourth crotchet (on the third it is a suggestion); a double neighbour (the note of the downbeat, its two neighbours, then the first note again); a cambiata (a step to the dissonance, a leap of a third on in the same direction to a consonance, then a step the other way).',
          'A skipped passing note (a leap of a third into the dissonance, then a step on in the same direction) is a remark, with no penalty.',
          'Any other dissonance, for example one reached by a leap, is an error. A unison on crotchets 2-4 is a remark.',
        ],
      },
      {
        heading: 'Fifths and octaves',
        items: [
          'Fifths or octaves in similar motion on neighbouring notes, or with one note between them: error.',
          'With two notes between: an error if one of the two is emphasised by a leap. With three notes between (downbeat to downbeat): allowed, but more than two bars in a row is a suggestion.',
          'Fifths and octaves between two weak crotchets are free. A perfect interval reached in similar motion on a downbeat is an error (the final octave is the exception).',
        ],
      },
      {
        heading: 'The line',
        items: [
          'Leaps of a fifth or more: sparingly (a suggestion if there are more than two); a leap of a fourth or more needs a change of direction after it.',
          'A leap that goes on in the direction of three stepwise notes is unbalanced (a suggestion).',
          'The high point once only (a neighbour note decorating it does not repeat it); better on a strong crotchet (a remark). One or two subsidiary points, high or low.',
          'The first bar may begin with a crotchet rest; the last bar is a semibreve; opening and cadence as in first species.',
        ],
      },
    ],
  },
  4: {
    title: 'Tonal counterpoint · species 4',
    summary: 'Syncopation: two minims against each cantus firmus note, the second tied to the first of the next bar, in a major or minor key. The tie may be dissonant (a suspension) if it is prepared and resolved.',
    sections: [
      {
        heading: 'The suspension',
        items: [
          'The second sound of each bar (the weak half) is always consonant; the first sound is consonant, or a tie dissonance: the note tied from the previous bar, which was consonant, and resolved by a step down to a consonance (never upward: an error).',
          'With the counterpoint above the best forms are 7-6 and 4-3; 9-8 and 2-1 are allowed rarely and with a melodic reason (a suggestion).',
          'With the counterpoint below the best forms are 2-3 and 9-10; 4-5 is occasional and never in a series (a suggestion); 7-8 is excluded (an error).',
          'More than three suspensions of the same form in a row are a suggestion. A dissonance on the strong beat that is not tied is an error.',
        ],
      },
      {
        heading: 'Consonant ties and interrupted syncopation',
        items: [
          'The tied note may also be consonant, whichever way the line goes on; but consonant ties should not prevail over the dissonant ones (a suggestion).',
          'When a tie is not possible the syncopation is interrupted: the bar follows the rules of second species. Interrupting is a remark, with no penalty; it is a suggestion if a suspension was possible, or if more than a third of the bars are left without a tie.',
          'There is never a tie into the last bar, which is a semibreve; the first bar may begin with a minim rest.',
        ],
      },
      {
        heading: 'Fifths, octaves and unisons',
        items: [
          'As in second species, but between the weak halves: two fifths or octaves in similar motion separated only by a dissonant suspension are parallel (an error); with a consonant tie between them they are allowed.',
          'Perfect intervals reached by a leap in more than two consecutive bars: a suggestion.',
          'A unison on the strong beat is allowed only if it is the tied note that the cantus firmus reaches; the unison of resolution (2-1) is a suggestion.',
        ],
      },
      {
        heading: 'The line',
        items: [
          'Opening and ending as in first species; the weak-half note of the penultimate bar makes the cadence (leading tone and second degree, then the tonic).',
          'The melodic rules are those of the earlier species: leaps sparingly, one high point and a subsidiary one.',
        ],
      },
    ],
  },
  5: {
    title: 'Tonal counterpoint · species 5',
    summary: 'Florid counterpoint: minims, crotchets, quavers and ties mixed, in a major or minor key. Every value follows the rules of its species; the quavers are the new thing.',
    sections: [
      {
        heading: 'The rhythm',
        items: [
          'Every bar but the last is: two minims; a minim and two crotchets; two crotchets and a minim tied over the barline; four crotchets; or one of these with a single pair of quavers in place of the second or the fourth crotchet. A minim on the second crotchet is not allowed.',
          'The semibreve only in the last bar. The first bar may begin with a minim or crotchet rest.',
          'A minim on the weak half may be tied to the minim (or crotchet) that begins the next bar, or the fourth crotchet to the crotchet that begins the next bar; never in the last bar.',
          'Suggestions: more than two and a half bars with the same prevailing value (quavers do not count as a change of value); the same rhythmic figure for more than three bars in a row.',
        ],
      },
      {
        heading: 'Dissonance by note value',
        items: [
          'The first beat is consonant, except for a suspension: a dissonance tied from the previous bar (a second, fourth or seventh), prepared by a consonance and resolved by a step down on the second half of the bar. The forms are those of fourth species; the suspension may be shortened to a crotchet.',
          'The resolution may be decorated: a consonant crotchet between the suspension and its resolution, or quavers after the resolution. Resolving already on the second crotchet is not recommended (suggestion).',
          'A minim on the weak half is dissonant only as a passing note. Crotchets follow third species: passing note, neighbour note, double neighbour, cambiata.',
          'Quavers always come in pairs, by step; after a quaver the line goes on by step. A quaver may be dissonant but never reached by a leap. A leap into the first quaver of a pair is a suggestion.',
        ],
      },
      {
        heading: 'Fifths, octaves and unisons',
        items: [
          'Fifths or octaves in similar motion on neighbouring sounds: error. From downbeat to downbeat with a single minim between: an error for octaves; for fifths a suggestion, an error if one is emphasised by a leap. With three sounds between they are allowed.',
          'A perfect interval, a dissonant suspension and the same perfect interval in similar motion are parallel (error).',
          'A unison on the first beat only if it is the tied note that the cantus firmus reaches; elsewhere it is a remark if the line goes on by step, an error otherwise.',
        ],
      },
      {
        heading: 'The line',
        items: [
          'Opening and ending as in first species; the last note before the semibreve makes the cadence (leading tone and second degree, then the tonic by step).',
          'The melodic rules are those of the earlier species: leaps sparingly, a single high point and a subsidiary one.',
        ],
      },
    ],
  },
};

/** The rules of the canon, by topic (the full page; the examples built by the solver are under it, see `canonTheoryScreen`). */
export const THEORY_CANON_IT: SpeciesTheory = {
  title: 'Canon',
  summary:
    'The canon is hard and comes after the five species, so it is explained here step by step. You write a melody, the leader; the follower imitates it by itself, after a delay and at an interval, and appears on the other staff while you write. You write the leader, the free parts of both voices and, if you wish, change the accidentals of the follower; then you press “Check”. The check looks at the faithful copy and, above all, at the counterpoint between the two voices. Under the explanation there are canons built by the program: for each family one correct and one with a deliberate mistake, marked in red.',
  sections: [
    {
      heading: 'What a canon is',
      items: [
        'A canon is a melody imitated by a second voice, note for note, while the first goes on. The first voice is the leader, the second the follower.',
        'The difficulty is that the two voices sing the same melody out of step: every note you write in the leader must go with the notes the follower is singing at that moment, which were written earlier. So choose each note with two things in mind: the melody, and what the follower will sound against it.',
        'The canon lasts 8 to 14 bars. The last bar is a semibreve in both voices and the canon ends on an octave or a unison on the tonic.',
        'Two levels of note values: semibreves (one note per bar) or florid (minims, crotchets, pairs of quavers and ties, as in tonal fifth species). The follower has the same values as the leader, except in augmentation and diminution.',
      ],
    },
    {
      heading: 'The three-voice canon',
      items: [
        'In the menu, under “Three voices”, the “Canon” button opens the three-voice canon: the leader and two followers that imitate it, one after the other. “First answer’s interval” and “First answer enters” are for the first follower, “Second answer’s interval” and “Second answer enters” for the second; entries are always on whole bars, and the second comes after the first.',
        'You write as in the two-voice canon: only the leader (and the free parts); the two followers appear on their own staves. Accidentals are changed on each follower. The voices are ordered by height, from the top down, by the intervals you chose. For now the three-voice canon is in semibreves with tonal answers; the free coda can last 1 to 4 bars.',
        'Besides the exact copy and the rules of every pair of voices, the check looks at the chords the three voices make on every bar once all have entered: a complete chord where possible, no doubled leading tone, outer voices no more than two octaves apart, a final cadence on the tonic. With three voices a unison in the middle is an error, and a fourth between two upper voices is allowed when the bass supports them. Hidden fifths and octaves between an inner and an outer voice are accepted when the other outer voice moves in contrary motion.',
        'Not every setup is solvable: the app offers three that it was able to build (in C major); in other keys, minor especially, it is up to you to find a leader that works. There is no solution to show: write, listen and press “Check”.',
      ],
    },
    {
      heading: 'The four-voice canon',
      items: [
        'Under “Four voices” the “Canon” button opens the four-voice canon: the leader and three followers, each entering after the previous one. “Voices” in the settings switches between two, three and four. You write only the leader (and the free parts); the three followers appear on their own staves.',
        'The app offers three kinds of setup, the ones the generator was able to build reliably: rounds at the unison with the entries one bar apart or two bars apart, and one with inversions (the first follower at the unison after one bar, the second inverted below after two bars, the third inverted above after three). They were measured in major keys (C, G, F); in minor keys and the others it is up to you to find a leader that works.',
        'The check is that of the three-voice canon with four voices: every pair of voices, then the chords on every bar once all have entered. With four voices a unison in the middle is only a suggestion and a complete chord is not always possible, so incomplete chords are tolerated, but not more than two in a row. There is no solution to show: write, listen and press “Check”.',
      ],
    },
    {
      heading: 'How to use the screen, step by step',
      items: [
        '1. At the top there is “Canon settings” (tap it to open). To begin you can leave what is there: semibreves, the follower an octave below, tonal, entry after 1 bar, 10 bars, 1 bar of coda. Every setting is explained in the next section.',
        '2. Below are the two staves: on the leader’s staff the dashed circles are the empty cells, one per bar. Tap the staff at the line or space you want: the note goes in the nearest cell, spelled as the key requires, and a short sound plays. In the florid level first choose the value (semibreve, minim, crotchet, quaver) in the row of values, then tap; the “Tie” button ties the last note of a bar to the first of the next where that is allowed.',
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
        'Values: “Semibreves” (one note per bar, the simplest level) or “Florid” (mixed values). Changing the values or the key clears the sheet and starts again (with “Undo” you get it back); the other settings keep the leader’s bars that still fit and clear the others.',
        'Interval of the follower: the pitch at which the follower imitates, from the unison to the seventh, above or below the leader. A canon at the octave is the easiest to hear; at the unison or the second the voices cross all the time (the crossing is then only a remark). With inversion this setting becomes “The follower is above / below the leader”.',
        'Type of answer: “Tonal” moves every note by the same number of scale degrees, so the intervals may change kind (a perfect fourth may become augmented) and the follower stays in the key; “Real” moves every note by the same number of semitones, the intervals stay identical but the follower may leave the key and accidentals are needed. At the octave the two answers are the same. Not every combination is offered: the list shows only those the program can solve well, and choosing a value may move the other settings to the nearest combination offered.',
        'Contrary motion (inversion): the follower turns the leader’s movements upside down: where the leader rises three degrees the follower falls three degrees. The turning is around an axis: on the 1st degree the tonic answers with the tonic (fourth and fifth swap); on the 3rd the tonic answers with the mediant (in major it is the exact mirror of the scale); on the 5th the tonic answers with the dominant (the third stays still, the most used scheme). If the leader has an accidental its inversion is altered too. Inversion is offered with the tonal answer and, as a rule, with a delay of one bar.',
        'Retrograde (crab): the follower plays the leader backwards, from the last imitated note to the first, each with its own length. That is why the follower stays empty until the leader’s imitated part is completely written. With “together with the leader” (zero delay, retrograde only) the two voices start together: the classic crab canon. It can be combined with an interval and with inversion; in retrograde, with only one bar of coda few settings are offered, because the cadence is often out of reach.',
        'Note values of the follower: “Normal”; “Augmentation”, the follower’s notes last twice as long (a semibreve becomes two tied semibreves), so the leader is imitated only in its first part; “Diminution”, the notes last half as long: the follower runs twice as fast and could reach a note the leader has not sung yet, so the delay must be at least half the length of the canon (coda excluded) and quavers are not possible in the leader.',
        'Entry of the follower: the delay, in half bars (0, half a bar, 1 bar, 1½ bars…). With half a bar the follower enters on the weak beat: the two voices move at different times, held notes and suspensions appear and have to be checked. The delay cannot exceed the leader’s imitated part, and the imitated part must last at least three bars: settings that do not allow that are not offered.',
        'Bars: the total length, 8 to 14 bars.',
        'Free coda: the final bars (1 or 2) that are not imitated in either voice: they are there to close with the cadence.',
        'Key: major or minor and the tonic. The program was tested mostly on C major, A minor, G major and D minor: in other keys some combinations may be more awkward.',
      ],
    },
    {
      heading: 'Why a leader note may have no answer',
      items: [
        'The follower shows only the notes whose leader exists: if you write out of order you will see the follower in patches. That is normal.',
        'In a canon by contrary motion the follower appears only once the leader’s first note is there, because the axis starts from it. In retrograde, only when the whole imitated part is written.',
        'If a leader note would give an answer with a double sharp or double flat (with a real answer, for instance), that note stays without an answer and a line under the sheet says so; the rest of the follower appears all the same. Change the note, the type of answer, the interval or the key, and the answer comes back.',
        'In a diminution a quaver of the leader would give an answer too short, off the quaver grid: here too the note stays without an answer and a line says so.',
        '“Check” stays off while a note has no answer or a cell is empty.',
      ],
    },
    {
      heading: 'The free parts',
      items: [
        'The last part of the leader has no note to imitate, because the follower no longer has time to take it up: in a simple canon it is as long as the delay. The follower also has a free stretch at the end (sometimes half a bar or more, with augmentation). On top there is the coda: 1 to 2 final bars, free in both voices.',
        'You write the free parts yourself, with the values allowed for the level, and the rules of counterpoint apply. They are there to bring the two voices to the cadence.',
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
        'Error: breaks a rule; each takes away 38 points. Suggestion: a matter of style; each takes away 4 points. Remark: tells you how things stand (for example an accidental of yours, a unison left by step) and does not change the score.',
        'Structure (error): first of all the program checks that the rhythms are those of the level, that no note crosses an end-of-imitation mark, that the leader has no rests. If the structure is wrong it looks at nothing else.',
        'Start (error): the leader begins on the 1st, 3rd or 5th degree of the scale.',
        'Dissonances (errors): two notes that begin together must be consonant (the fourth is a dissonance). On the strong beat, though, one voice may hold a dissonant note while the other strikes: it is a suspension, allowed if the note was consonant when it was struck, is a second, fourth or seventh and resolves by a step down onto a consonance; the unusual forms (9-8 and 2-1 above, 4-5 below) are suggestions, the 7-8 with the held voice below is an error. Off the strong beat a dissonance struck against a held note is allowed only as a passing note (the minim only on the weak beat; the crotchet also as a neighbour or a cambiata; the quaver by step in and out) and must have consonances on both sides.',
        'Fifths and octaves (errors): parallel or by contrary motion, hidden (reached by similar motion: an error on the strong beat, a suggestion elsewhere), from a unison to an octave or the reverse. The same fifths or octaves on consecutive strong beats with few notes between them are errors or suggestions depending on how many notes lie between and whether one is reached by a leap; with three or more notes between they are free. The final octave of the cadence is the exception.',
        'Movement between the voices (suggestions, except where said): voice crossing, counted once per stretch (in canons at the unison and the second it is a remark); overlap; simultaneous leaps in both voices; chromatic false relation; voices more than a tenth apart; more than three thirds or sixths of the same kind in a row; too many perfect consonances in the middle. A unison in the middle is an error if both voices strike it together on the strong beat; if one holds it, it is free on the strong beat, and off the strong beat it is a remark if the moving voice leaves it by step, an error otherwise.',
        'Melodies: they apply to the leader and to the free parts, and also to the follower when it creates a flaw the leader did not have. Errors: forbidden leaps (augmented, diminished, sevenths, beyond an octave; the sixth is allowed), notes outside the scale, in minor a raised 7th that does not go to the tonic or a raised 6th that does not go to the raised 7th, more than one high point. Suggestions: repeated notes, a leap not recovered by a change of direction, consecutive leaps, more than two leaps of a sixth or more, a leap away from the leading tone; in the florid level also the rules of quavers and note values of the fifth species.',
        'A flaw of the leader that the follower repeats is reported once, on the leader, with the two notes coloured together: one penalty only.',
        'Cadence (error): leading tone and 2nd degree going by step to the tonic; the V-I form is a remark. Ending (error): finish on an octave or a unison on the tonic.',
      ],
    },
    {
      heading: 'How to fix the most common mistakes',
      items: [
        'Dissonance between two notes struck together: in a canon the new note of the leader sounds against an old note of the follower. With a delay of one bar in semibreves, every pair of neighbouring leader notes, the second against the first moved by the canon’s interval, must be a consonance. Example: follower an octave below after one bar: a leader move by step gives a second or a seventh (error); thirds and sixths work, and so does a rising fifth; a falling fifth gives a fourth (error). Change the note that causes the trouble, usually with a leap of a third.',
        'Dissonance on the strong beat with held notes (augmentation, half a bar of delay, florid): check that the held note was consonant when it was struck, that it is a second, fourth or seventh and that the other voice steps down onto a consonance; if that is not possible, change the note or the value.',
        'Parallel fifths or octaves between leader and follower: change one of the two notes, usually the second, so that the interval becomes a third or a sixth.',
        'The cadence: look at the penultimate bar; one voice must have the leading tone and the other the 2nd degree, then both go to the tonic by step. If the follower’s imitated note is already one of the two, put the other in the leader; otherwise change the leader note that determines it. In minor raise the leading tone with the ♯ button.',
        'In minor, raised 6th and 7th: use the raised 7th only to rise to the tonic and the raised 6th only to rise to the raised 7th; elsewhere use the natural notes. In the tonal answer the program does it by itself where needed.',
        'A message about the follower that the leader does not have (for example an augmented fourth) comes from the transposition: alter it (see above) or change the leader at that point.',
        'Too many suggestions: they often come from a leader with too many leaps or repeated notes; a more singable leader, by step and with few unrecovered leaps, gives fewer suggestions in the follower too.',
        'Structure error: check that every bar is in the values of the level (a semibreve in the semibreve level, a fifth-species figure in the florid one) and that no note or tie crosses the dashed marks.',
      ],
    },
    {
      heading: 'The score',
      items: [
        'Each error takes away 38 points, each suggestion 4; remarks do not change the score.',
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
  'Retrograde (at the octave below)',
  'By augmentation (at the octave below)',
  'By diminution (at the octave below)',
];
