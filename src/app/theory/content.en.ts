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
