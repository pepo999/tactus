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
  'Remarks say what Fux thought of an accepted choice (for example two fifths saved by a leap): they do not change the score.',
  'If thirds and sixths are less than half of the intervals, or contrary and oblique motion together are less than 40%, up to 15 points each are lost, in proportion.',
  'The exercise is passed with at least 60 points out of 100: one error alone still passes, one error plus one suggestion does not.',
];

const MELODIC_ERRORS = 'Forbidden melodic leaps: augmented and diminished, sevenths, larger than an octave, the major sixth and the descending minor sixth.';

export const THEORY_IT: Readonly<Record<Species, SpeciesTheory>> = {
  1: {
    title: 'First species',
    summary: 'Note against note: one semibreve of counterpoint for every semibreve of the cantus firmus.',
    sections: [
      {
        heading: 'Shape of the exercise',
        items: [
          'The counterpoint has one semibreve for each note of the cantus firmus.',
        ],
      },
      {
        heading: 'Errors',
        items: [],
        groups: [
          {
            heading: 'Dissonances',
            items: [
              'The two voices must always be consonant: third, sixth, fifth, octave or unison. The fourth is a dissonance.',
            ],
          },
          {
            heading: 'Beginning, end and cadence',
            items: [
              'The first note must form a unison, fifth or octave with the cantus firmus; the fifth is not allowed with the counterpoint below.',
              'The last bar must have the final in both voices, at the unison or the octave.',
              'At the cadence a major sixth must open onto the octave, or a minor third close onto the unison, the voices moving by step in contrary motion.',
            ],
          },
          {
            heading: 'Motion between the voices',
            items: [
              'The voices must not reach a fifth or an octave by moving in the same direction.',
              'The octave must not be reached by a leap of the counterpoint closing in from a wider interval in contrary motion.',
              'The unison must not be reached or left by a leap of the counterpoint.',
              'The voices must form a unison only in the first or last bar.',
            ],
          },
          {
            heading: 'Melody',
            items: [
              'There must be no augmented or diminished leaps, sevenths, leaps beyond the octave or major sixths.',
            ],
          },
        ],
      },
      {
        heading: 'Suggestions',
        items: [
          'Do not repeat the same note.',
          'Do not have more than three thirds or sixths in a row.',
          'After a leap of a fourth or more, come back by step.',
          'Do not make two leaps in a row in the same direction (two thirds are allowed).',
          'Do not run through a tritone in one direction.',
          'Touch the highest note only once.',
          'Do not take the voices more than a tenth apart.',
        ],
      },
      {
        heading: 'Remarks',
        items: [
          'A leap of a minor sixth down, which Fux uses rarely, is tolerated.',
          'Crossing voices are tolerated: Fux recommends them when they help the melody.',
          'The "ottava battuta" (from the tenth to the octave by step in contrary motion) is tolerated.',
        ],
      },
    ],
  },
  2: {
    title: 'Second species',
    summary:
      'Two minims of counterpoint against every semibreve of the cantus firmus. The first is on the strong beat, the second on the weak. You may begin with a minim rest; the last bar is a semibreve.',
    sections: [
      {
        heading: 'Shape of the exercise',
        items: [
          'The counterpoint may begin with a minim rest.',
          'Each bar has two minims; the last has a semibreve.',
        ],
      },
      {
        heading: 'Errors',
        items: [],
        groups: [
          {
            heading: 'Dissonances',
            items: [
              'On the first beat the two voices must be consonant.',
              'On the second beat a dissonance is allowed only as a passing note: the voice must reach it and leave it by step, in the same direction.',
            ],
          },
          {
            heading: 'Beginning, end and cadence',
            items: [
              'The first note must form a unison, fifth or octave with the cantus firmus; the fifth is not allowed with the counterpoint below.',
              'The last bar must have the final in both voices, at the unison or the octave.',
              'The penultimate bar must begin with a fifth, or with a sixth where the fifth of the scale is not perfect.',
              'The cadence must fall on the second beat of the penultimate bar.',
              'At the cadence a major sixth must open onto the octave, or a minor third close onto the unison, the voices moving by step in contrary motion.',
            ],
          },
          {
            heading: 'Motion between the voices',
            items: [
              'The voices must not reach a fifth or an octave by moving in the same direction.',
              'There must be no two fifths or octaves by similar motion on the first beats of neighbouring bars, unless a leap of a fourth or more separates them.',
              'From one first beat to the next a fifth or an octave must not be reached by similar motion, unless there is a leap of a fourth or more between.',
              'Except at the beginning and end, there must be no unison on a first beat.',
            ],
          },
          {
            heading: 'Melody',
            items: [
              'There must be no augmented or diminished leaps, sevenths, leaps beyond the octave or major sixths.',
            ],
          },
        ],
      },
      {
        heading: 'Suggestions',
        items: [
          'Do not have the same interval (third or sixth) on more than three first beats in a row.',
          'Do not repeat the same note.',
          'Change direction after a leap of a fourth or more.',
          'Do not make two leaps in a row in the same direction (two thirds are allowed).',
          'Do not run through a tritone in one direction.',
          'Touch the highest note only once.',
          'Do not take the voices more than a tenth apart.',
        ],
      },
      {
        heading: 'Remarks',
        items: [
          'A leap of a minor sixth down, which Fux uses rarely, is tolerated.',
          'Crossing voices are tolerated: Fux recommends them when they help the melody.',
          'Two fifths or octaves on first beats separated by a leap of a fourth or more are tolerated (Fux, p. 58).',
          'A unison on the second beat is tolerated.',
        ],
      },
    ],
  },
  3: {
    title: 'Third species',
    summary:
      'Four crotchets of counterpoint against every semibreve of the cantus firmus; you may begin with a crotchet rest; the last bar is a semibreve.',
    sections: [
      {
        heading: 'Shape of the exercise',
        items: [
          'The counterpoint may begin with a crotchet rest.',
          'Each bar has four crotchets; the last has a semibreve.',
        ],
      },
      {
        heading: 'Errors',
        items: [],
        groups: [
          {
            heading: 'Dissonances',
            items: [
              'On the first beat the two voices must be consonant.',
              'On the second and fourth crotchet a dissonance is allowed only as a passing note, by step in one direction; the cambiata is the exception (after a step down, a leap of a third down onto a consonance).',
              'The third crotchet may be dissonant only as a passing note between two consonances.',
            ],
          },
          {
            heading: 'Beginning, end and cadence',
            items: [
              'The first note must form a unison, fifth or octave with the cantus firmus; the fifth is not allowed with the counterpoint below.',
              'The last bar must have the final in both voices, at the unison or the octave.',
              'The cadence must fall on the last crotchet of the penultimate bar.',
              'At the cadence a major sixth must open onto the octave, or a minor third close onto the unison, the voices moving by step in contrary motion.',
            ],
          },
          {
            heading: 'Motion between the voices',
            items: [
              'The voices must not reach a fifth or an octave by moving in the same direction.',
              'Except at the beginning and end, there must be no unison on a first beat.',
            ],
          },
          {
            heading: 'Melody',
            items: [
              'There must be no augmented or diminished leaps, sevenths, leaps beyond the octave or major sixths.',
            ],
          },
        ],
      },
      {
        heading: 'Suggestions',
        items: [
          'Do not have the same interval (third or sixth) on more than three first beats in a row.',
          'Do not repeat the same note.',
          'Avoid a dissonant lower neighbour note on the second or fourth crotchet: Fux writes it rarely.',
          'Change direction after a leap of a fourth or more.',
          'Do not make two leaps in a row in the same direction (two thirds are allowed).',
          'Do not run through a tritone in one direction.',
          'Touch the highest note only once.',
          'Do not take the voices more than a tenth apart.',
        ],
      },
      {
        heading: 'Remarks',
        items: [
          'A leap of a minor sixth down, which Fux uses rarely, is tolerated.',
          'Crossing voices are tolerated: Fux recommends them when they help the melody.',
          'Fifths or octaves on the first beats of two neighbouring bars are tolerated.',
          'A unison off the first beat is tolerated.',
        ],
      },
    ],
  },
  4: {
    title: 'Fourth species',
    summary:
      'Syncopation: two minims against every semibreve; the second minim is tied over to the strong beat of the next bar, where possible. You may begin with a minim rest; the last bar is a semibreve, not tied.',
    sections: [
      {
        heading: 'Shape of the exercise',
        items: [
          'The counterpoint may begin with a minim rest.',
          'Each bar has two minims, and the second is tied into the next bar.',
          'The last bar has a semibreve, which nothing is tied into.',
        ],
      },
      {
        heading: 'Errors',
        items: [],
        groups: [
          {
            heading: 'Dissonances',
            items: [
              'On the first beat a dissonance must be a suspension of a second, fourth or seventh, tied from the previous bar and resolved by falling a step onto a consonance.',
              'The second beat must be consonant; only where the syncopation is interrupted may it be a passing note.',
            ],
          },
          {
            heading: 'Beginning, end and cadence',
            items: [
              'The first note must form a unison, fifth or octave with the cantus firmus; the fifth is not allowed with the counterpoint below.',
              'The last bar must have the final in both voices, at the unison or the octave.',
              'The cadence must fall on the second beat of the penultimate bar.',
              'At the cadence a major sixth must open onto the octave, or a minor third close onto the unison, the voices moving by step in contrary motion.',
              'When the cantus firmus falls from the 2nd degree to the final, the penultimate bar must have the dissonant suspension that leads into the cadence (7-6 above, 2-3 below), if the tied note can be prepared.',
            ],
          },
          {
            heading: 'Motion between the voices',
            items: [
              'The voices must not reach a fifth or an octave by moving in the same direction.',
              'There must be no two octaves or unisons by similar motion on the second beats of neighbouring bars if the tied note between them is dissonant (9-8 and 2-1 suspensions in a row).',
              'Except at the beginning and end, there must be no unison on a first beat.',
            ],
          },
          {
            heading: 'Melody',
            items: [
              'There must be no augmented or diminished leaps, sevenths, leaps beyond the octave or major sixths.',
            ],
          },
        ],
      },
      {
        heading: 'Suggestions',
        items: [
          'Avoid the suspension of a seventh with the counterpoint below.',
          'Tie whenever the held note would be consonant.',
          'Do not repeat the same note.',
          'Change direction after a leap of a fourth or more.',
          'Do not make two leaps in a row in the same direction (two thirds are allowed).',
          'Do not run through a tritone in one direction.',
          'Touch the highest note only once.',
          'Do not take the voices more than a tenth apart.',
        ],
      },
      {
        heading: 'Remarks',
        items: [
          'Two fifths by similar motion on the second beats of neighbouring bars with a tie between them are tolerated, and so are two octaves if the tied note is consonant.',
          'A leap of a minor sixth down, which Fux uses rarely, is tolerated.',
          'Crossing voices are tolerated: Fux recommends them when they help the melody.',
          'Two fifths or octaves on second beats separated by a leap of a fourth or more are tolerated.',
          'A unison on the second beat is tolerated.',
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
        heading: 'Shape of the exercise',
        items: [
          'The counterpoint may begin with a minim or crotchet rest.',
          'Each bar has a semibreve; two minims; a minim and two crotchets; two crotchets and a minim; or four crotchets.',
          'The second or fourth crotchet may be split into two quavers.',
          'A tie crosses the barline only from a minim on the second beat to the next minim or crotchet, never into the last bar.',
          'The last bar is a semibreve.',
        ],
      },
      {
        heading: 'Errors',
        items: [],
        groups: [
          {
            heading: 'Dissonances',
            items: [
              'On the first beat a dissonance must be a suspension of a second, fourth or seventh, tied from the previous bar and resolved by falling a step onto a consonance.',
              'Off the first beat a dissonance is allowed only as a passing note between two consonances, in the cambiata or as a lower neighbour quaver; a note tied forward must be consonant.',
              'If the tied note is a crotchet, the suspension may also resolve after a consonant crotchet, on the middle of the bar.',
            ],
          },
          {
            heading: 'Beginning, end and cadence',
            items: [
              'The first note must form a unison, fifth or octave with the cantus firmus; the fifth is not allowed with the counterpoint below.',
              'The last bar must have the final in both voices, at the unison or the octave.',
              'At the cadence a major sixth must open onto the octave, or a minor third close onto the unison, the voices moving by step in contrary motion.',
            ],
          },
          {
            heading: 'Motion between the voices',
            items: [
              'The voices must not reach a fifth or an octave by moving in the same direction.',
              'There must be no two fifths or octaves by similar motion on the first beats of neighbouring bars with fewer than three notes between them (if the second is not tied), nor two octaves between the notes preparing neighbouring ties if the tied note is dissonant.',
              'Except at the beginning and end, there must be no unison on a first beat.',
            ],
          },
          {
            heading: 'Melody',
            items: [
              'There must be no augmented or diminished leaps, sevenths, leaps beyond the octave or major sixths.',
            ],
          },
        ],
      },
      {
        heading: 'Suggestions',
        items: [
          'Avoid the suspension of a seventh with the counterpoint below.',
          'Do not follow two crotchets with an untied minim: the line limps.',
          'Do not repeat the same bar figure for more than three bars.',
          'Do not repeat the same note.',
          'Prepare the cadence with the dissonant suspension in the penultimate bar (7-6 above, 2-3 below), as in all of Fux’s examples.',
          'Avoid a dissonant lower neighbour note on the second or fourth crotchet: Fux writes it rarely.',
          'Change direction after a leap of a fourth or more.',
          'Do not make two leaps in a row in the same direction (two thirds are allowed).',
          'Do not run through a tritone in one direction.',
          'Touch the highest note only once.',
          'Do not take the voices more than a tenth apart.',
        ],
      },
      {
        heading: 'Remarks',
        items: [
          'Two fifths by similar motion on the second beats of neighbouring bars with a tie between them are tolerated, and so are two octaves if the tied note is consonant.',
          'A leap of a minor sixth down, which Fux uses rarely, is tolerated.',
          'Crossing voices are tolerated: Fux recommends them when they help the melody.',
          'Two fifths or octaves on first beats separated by a leap of a fourth or more are tolerated (Fux, p. 58).',
          'Fifths or octaves on the first beats of two neighbouring bars are tolerated with at least three notes between them.',
          'A unison off the first beat is tolerated.',
        ],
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
      heading: 'Shape of the exercise',
      items: [
        'Each voice has one semibreve for each note of the cantus firmus.',
      ],
    },
    {
      heading: 'Errors',
      items: [],
        groups: [
          {
            heading: 'Chords',
            items: [
              'Every voice must be consonant with the bass; against the bass the fourth is a dissonance.',
              'Between two upper voices the fourth and the diminished fifth are allowed too, because consonances are counted from the bass.',
              'The first chord must have the final in the bass and, in the other voices, a unison, third, fifth or octave.',
              'The last chord must have the final in the bass; the top voice must be at the octave or unison, the others at the unison, fifth or octave; there must be no minor third.',
              'At the cadence two voices must go from a major sixth to the octave, or a minor third to the unison, by step in contrary motion; the bass may be one of them or go from the 5th degree to the final.',
            ],
          },
          {
            heading: 'Motion between the voices',
            items: [
              'No two voices may move in parallel fifths, octaves or unisons.',
            ],
          },
          {
            heading: 'Melody',
            items: [
              'There must be no augmented or diminished leaps, sevenths, leaps beyond the octave or major sixths.',
            ],
          },
      ],
    },
    {
      heading: 'Suggestions',
      items: [
        'Avoid reaching a fifth or an octave by similar motion.',
        'Give every inner chord its third and fifth (or sixth) over the bass.',
        'Do not take two neighbouring voices more than a twelfth apart.',
        'Avoid the unison in the middle of the exercise.',
        'Avoid the major third in the last chord.',
        'Do not repeat the same note.',
        'After a leap of a fourth or more, come back by step.',
        'Do not make two leaps in a row in the same direction (two thirds are allowed).',
        'Do not run through a tritone in one direction.',
        'Touch the highest note only once.',
      ],
    },
    {
      heading: 'Remarks',
      items: [
        'The voices in semibreves below the top one may repeat notes, leap and touch their highest note more than once.',
        'A leap of a minor sixth down, which Fux uses rarely, is tolerated.',
        'Crossing voices are tolerated: Fux recommends them when they help the melody.',
        'Perfect-to-perfect motion with the bass in the last move of a correct cadence is tolerated (Fux, p. 86).',
      ],
    },
    { heading: 'Score', items: ['The shares of thirds and sixths and of contrary motion are counted between the outer voices.'] },
  ],
};

const MULTI_HARMONY_RULES: readonly string[] = [
  'In every bar the voices form a chord: the rules of first species in more voices apply (consonance with the bass, perfect fourth allowed between two upper voices, beginning, ending and cadence).',
  'No parallel fifths, octaves or unisons between any two voices.',
  MELODIC_ERRORS,
];

const MULTI_COMMON_SUGGESTIONS =
  'A fifth or octave by similar motion between two voices (Fux allows it where it cannot be avoided), a unison in the middle of the exercise, the third in the last chord, chords with no third or no fifth over the bass, crossed or too distant voices.';

const MULTI_PERFECT_REMARK = 'In the last move towards a correct cadence, perfect-to-perfect motion with the bass is accepted “because it cannot be otherwise” (p. 86).';

/** Second species in three and four voices: Fux's model, one voice in minims over the others in semibreves. */
export const THEORY_MULTI_SPECIES2_IT: SpeciesTheory = {
  title: 'Second species in three and four voices',
  summary:
    'As Fux does (pp. 94-100), only one voice, the active voice, sings two minims for every note of the cantus firmus; the other voices stay in semibreves, in first species. You can choose which voice is the active one. The full rules of second species apply to the active voice against the outer voices; with the other voices the harmony is checked.',
  sections: [
    {
      heading: 'Shape of the exercise',
      items: [
        'Only one voice follows the species; the others are in semibreves.',
        'The species voice may begin with a minim rest.',
        'Each bar has two minims; the last has a semibreve.',
        'A tie is possible only from the third-last into the penultimate bar, whose first beat may then be a suspension.',
        'The chord of each bar is judged on the note of the first beat, in the penultimate bar on the cadence note.',
      ],
    },
    {
      heading: 'Errors',
      items: [],
        groups: [
          {
            heading: 'Dissonances',
            items: [
              'On the first beat the species voice must be consonant with all the others (between two upper voices the fourth and the diminished fifth count too).',
              'On the second beat a dissonance is allowed only as a passing note: the voice must reach it and leave it by step, in the same direction.',
            ],
          },
          {
            heading: 'Chords',
            items: [
              'Every voice must be consonant with the bass; against the bass the fourth is a dissonance.',
              'Between two upper voices the fourth and the diminished fifth are allowed too, because consonances are counted from the bass.',
              'The first chord must have the final in the bass and, in the other voices, a unison, third, fifth or octave.',
              'The last chord must have the final in the bass; the top voice must be at the octave or unison, the others at the unison, fifth or octave; there must be no minor third.',
              'At the cadence two voices must go from a major sixth to the octave, or a minor third to the unison, by step in contrary motion; the bass may be one of them or go from the 5th degree to the final.',
            ],
          },
          {
            heading: 'Motion between the voices',
            items: [
              'No two voices may move in parallel fifths, octaves or unisons.',
              'There must be no two fifths or octaves by similar motion on the first beats of neighbouring bars, unless a leap of a fourth or more separates them.',
            ],
          },
          {
            heading: 'Melody',
            items: [
              'There must be no augmented or diminished leaps, sevenths, leaps beyond the octave or major sixths.',
            ],
          },
      ],
    },
    {
      heading: 'Suggestions',
      items: [
        'Avoid reaching a fifth or an octave by similar motion.',
        'Give every inner chord its third and fifth (or sixth) over the bass. All the notes the species voice sings in the bar count.',
        'Do not take two neighbouring voices more than a twelfth apart.',
        'Avoid the unison in the middle of the exercise.',
        'Avoid the major third in the last chord.',
        'Do not repeat the same note.',
        'Change direction after a leap of a fourth or more.',
        'Do not make two leaps in a row in the same direction (two thirds are allowed).',
        'Do not run through a tritone in one direction.',
        'Touch the highest note only once.',
      ],
    },
    {
      heading: 'Remarks',
      items: [
        'The voices in semibreves below the top one may repeat notes, leap and touch their highest note more than once.',
        'A leap of a minor sixth down, which Fux uses rarely, is tolerated.',
        'Crossing voices are tolerated: Fux recommends them when they help the melody.',
        'Two fifths or octaves on first beats separated by a leap of a fourth or more are tolerated (Fux, p. 58).',
        'Saving two fifths or octaves on first beats with a leap of a third is tolerated (Fux, p. 94).',
        'A unison on the second beat is tolerated.',
        'Perfect-to-perfect motion with the bass in the last move of a correct cadence is tolerated (Fux, p. 86).',
      ],
    },
    { heading: 'Score', items: ['The shares of thirds and sixths and of contrary motion are counted between the outer voices.'] },
  ],
};

/** Third species in three and four voices: Fux's model, one voice in crotchets over the others in semibreves. */
export const THEORY_MULTI_SPECIES3_IT: SpeciesTheory = {
  title: 'Third species in three and four voices',
  summary:
    'As Fux does (pp. 100-110), only one voice, the active voice, sings four crotchets for every note of the cantus firmus; the other voices stay in semibreves, in first species. You can choose which voice is the active one. The rules of third species apply to the active voice against the outer voices; with the other voices the harmony is checked.',
  sections: [
    {
      heading: 'Shape of the exercise',
      items: [
        'Only one voice follows the species; the others are in semibreves.',
        'The species voice may begin with a crotchet rest.',
        'Each bar has four crotchets; the last has a semibreve.',
        'The chord of each bar is judged on the note of the first beat, in the penultimate bar on the cadence note.',
      ],
    },
    {
      heading: 'Errors',
      items: [],
        groups: [
          {
            heading: 'Dissonances',
            items: [
              'On the first beat the species voice must be consonant with all the others (between two upper voices the fourth and the diminished fifth count too).',
              'On the second and fourth crotchet a dissonance is allowed only as a passing note, by step in one direction; the cambiata is the exception (after a step down, a leap of a third down onto a consonance).',
              'The third crotchet may be dissonant only as a passing note between two consonances.',
            ],
          },
          {
            heading: 'Chords',
            items: [
              'Every voice must be consonant with the bass; against the bass the fourth is a dissonance.',
              'Between two upper voices the fourth and the diminished fifth are allowed too, because consonances are counted from the bass.',
              'The first chord must have the final in the bass and, in the other voices, a unison, third, fifth or octave.',
              'The last chord must have the final in the bass; the top voice must be at the octave or unison, the others at the unison, fifth or octave; there must be no minor third.',
              'At the cadence two voices must go from a major sixth to the octave, or a minor third to the unison, by step in contrary motion; the bass may be one of them or go from the 5th degree to the final.',
            ],
          },
          {
            heading: 'Motion between the voices',
            items: [
              'No two voices may move in parallel fifths, octaves or unisons.',
            ],
          },
          {
            heading: 'Melody',
            items: [
              'There must be no augmented or diminished leaps, sevenths, leaps beyond the octave or major sixths.',
            ],
          },
      ],
    },
    {
      heading: 'Suggestions',
      items: [
        'Avoid reaching a fifth or an octave by similar motion.',
        'Give every inner chord its third and fifth (or sixth) over the bass. All the notes the species voice sings in the bar count.',
        'Do not take two neighbouring voices more than a twelfth apart.',
        'Avoid the unison in the middle of the exercise.',
        'Avoid the major third in the last chord.',
        'Do not repeat the same note.',
        'Avoid a dissonant lower neighbour note on the second or fourth crotchet: Fux writes it rarely.',
        'Change direction after a leap of a fourth or more.',
        'Do not make two leaps in a row in the same direction (two thirds are allowed).',
        'Do not run through a tritone in one direction.',
        'Touch the highest note only once.',
      ],
    },
    {
      heading: 'Remarks',
      items: [
        'The voices in semibreves below the top one may repeat notes, leap and touch their highest note more than once.',
        'A leap of a minor sixth down, which Fux uses rarely, is tolerated.',
        'Crossing voices are tolerated: Fux recommends them when they help the melody.',
        'Fifths or octaves on the first beats of two neighbouring bars are tolerated.',
        'A unison off the first beat is tolerated.',
        'Perfect-to-perfect motion with the bass in the last move of a correct cadence is tolerated (Fux, p. 86).',
      ],
    },
    { heading: 'Score', items: ['The shares of thirds and sixths and of contrary motion are counted between the outer voices.'] },
  ],
};

/** Fourth species in three and four voices: Fux's model, one voice in syncopes over the others in semibreves. */
export const THEORY_MULTI_SPECIES4_IT: SpeciesTheory = {
  title: 'Fourth species in three and four voices',
  summary:
    'As Fux does (pp. 110-125), only one voice, the active voice, syncopates: the second minim of every bar is tied to the first of the next; the other voices stay in semibreves, in first species. You can choose which voice is the active one. The rules of fourth species apply to the active voice against the outer voices; with the other voices the harmony is checked.',
  sections: [
    {
      heading: 'Shape of the exercise',
      items: [
        'Only one voice follows the species; the others are in semibreves.',
        'The species voice may begin with a minim rest.',
        'Each bar has two minims, and the second is tied into the next bar.',
        'The last bar has a semibreve, which nothing is tied into.',
        'The chord of each bar is judged on the note struck on the second beat (in the first bar on the first note).',
      ],
    },
    {
      heading: 'Errors',
      items: [],
        groups: [
          {
            heading: 'Dissonances',
            items: [
              'On the first beat a dissonance must be a suspension of a second, fourth or seventh, tied from the previous bar and resolved by falling a step onto a consonance.',
              'The second beat must be consonant; only where the syncopation is interrupted may it be a passing note.',
              'The note that prepares a tie may be dissonant with the bass if the bass stays on its note.',
            ],
          },
          {
            heading: 'Chords',
            items: [
              'Every voice must be consonant with the bass; against the bass the fourth is a dissonance.',
              'Between two upper voices the fourth and the diminished fifth are allowed too, because consonances are counted from the bass.',
              'The first chord must have the final in the bass and, in the other voices, a unison, third, fifth or octave.',
              'The last chord must have the final in the bass; the top voice must be at the octave or unison, the others at the unison, fifth or octave; there must be no minor third.',
              'At the cadence two voices must go from a major sixth to the octave, or a minor third to the unison, by step in contrary motion; the bass may be one of them or go from the 5th degree to the final.',
            ],
          },
          {
            heading: 'Motion between the voices',
            items: [
              'No two voices may move in parallel fifths, octaves or unisons.',
              'There must be no two octaves or unisons by similar motion on the second beats of neighbouring bars if the tied note between them is dissonant (9-8 and 2-1 suspensions in a row).',
            ],
          },
          {
            heading: 'Melody',
            items: [
              'There must be no augmented or diminished leaps, sevenths, leaps beyond the octave or major sixths.',
            ],
          },
      ],
    },
    {
      heading: 'Suggestions',
      items: [
        'Avoid reaching a fifth or an octave by similar motion.',
        'Do not take two neighbouring voices more than a twelfth apart.',
        'Avoid the unison in the middle of the exercise.',
        'Avoid the major third in the last chord.',
        'Avoid the suspension of a seventh with the counterpoint below.',
        'Tie whenever the held note would be consonant.',
        'Do not repeat the same note.',
        'Change direction after a leap of a fourth or more.',
        'Do not make two leaps in a row in the same direction (two thirds are allowed).',
        'Do not run through a tritone in one direction.',
        'Touch the highest note only once.',
      ],
    },
    {
      heading: 'Remarks',
      items: [
        'The voices in semibreves below the top one may repeat notes, leap and touch their highest note more than once.',
        'A chord with no third or no fifth is tolerated: with the ties it is not always possible to have them.',
        'Two fifths by similar motion on the second beats of neighbouring bars with a tie between them are tolerated, and so are two octaves if the tied note is consonant.',
        'A leap of a minor sixth down, which Fux uses rarely, is tolerated.',
        'Crossing voices are tolerated: Fux recommends them when they help the melody.',
        'Two fifths or octaves on second beats separated by a leap of a fourth or more are tolerated.',
        'A unison on the second beat is tolerated.',
        'Perfect-to-perfect motion with the bass in the last move of a correct cadence is tolerated (Fux, p. 86).',
      ],
    },
    { heading: 'Score', items: ['The shares of thirds and sixths and of contrary motion are counted between the outer voices.'] },
  ],
};

/** Fifth species in three and four voices: Fux's model, one voice in florid counterpoint over the others in semibreves. */
export const THEORY_MULTI_SPECIES5_IT: SpeciesTheory = {
  title: 'Fifth species in three and four voices',
  summary:
    'As Fux does (pp. 125-136), only one voice, the active voice, sings in a florid way (semibreve, minims, crotchets, quavers and ties); the other voices stay in semibreves, in first species. You can choose which voice is the active one and, as in two voices, you choose the note values. The rules apply to the active voice against the outer voices; with the other voices the harmony is checked.',
  sections: [
    {
      heading: 'Shape of the exercise',
      items: [
        'Only one voice follows the species; the others are in semibreves.',
        'The species voice may begin with a minim or crotchet rest.',
        'Each bar has a semibreve; two minims; a minim and two crotchets; two crotchets and a minim; or four crotchets.',
        'The second or fourth crotchet may be split into two quavers.',
        'A tie crosses the barline only from a minim on the second beat to the next minim or crotchet, never into the last bar.',
        'The last bar is a semibreve.',
        'The chord of each bar is judged on the first note struck, in the penultimate bar on the last.',
      ],
    },
    {
      heading: 'Errors',
      items: [],
        groups: [
          {
            heading: 'Dissonances',
            items: [
              'On the first beat a dissonance must be a suspension of a second, fourth or seventh, tied from the previous bar and resolved by falling a step onto a consonance.',
              'Off the first beat a dissonance is allowed only as a passing note between two consonances, in the cambiata or as a lower neighbour quaver; a note tied forward must be consonant.',
              'If the tied note is a crotchet, the suspension may also resolve after a consonant crotchet, on the middle of the bar.',
            ],
          },
          {
            heading: 'Chords',
            items: [
              'Every voice must be consonant with the bass; against the bass the fourth is a dissonance.',
              'Between two upper voices the fourth and the diminished fifth are allowed too, because consonances are counted from the bass.',
              'The first chord must have the final in the bass and, in the other voices, a unison, third, fifth or octave.',
              'The last chord must have the final in the bass; the top voice must be at the octave or unison, the others at the unison, fifth or octave; there must be no minor third.',
              'At the cadence two voices must go from a major sixth to the octave, or a minor third to the unison, by step in contrary motion; the bass may be one of them or go from the 5th degree to the final.',
            ],
          },
          {
            heading: 'Motion between the voices',
            items: [
              'No two voices may move in parallel fifths, octaves or unisons.',
              'There must be no two fifths or octaves by similar motion on the first beats of neighbouring bars with fewer than three notes between them (if the second is not tied), nor two octaves between the notes preparing neighbouring ties if the tied note is dissonant.',
            ],
          },
          {
            heading: 'Melody',
            items: [
              'There must be no augmented or diminished leaps, sevenths, leaps beyond the octave or major sixths.',
            ],
          },
      ],
    },
    {
      heading: 'Suggestions',
      items: [
        'Avoid reaching a fifth or an octave by similar motion.',
        'Give every inner chord its third and fifth (or sixth) over the bass. All the notes the species voice sings in the bar count.',
        'Do not take two neighbouring voices more than a twelfth apart.',
        'Avoid the unison in the middle of the exercise.',
        'Avoid the major third in the last chord.',
        'Avoid the suspension of a seventh with the counterpoint below.',
        'Do not follow two crotchets with an untied minim: the line limps.',
        'Do not repeat the same bar figure for more than three bars.',
        'Do not repeat the same note.',
        'Avoid a dissonant lower neighbour note on the second or fourth crotchet: Fux writes it rarely.',
        'Change direction after a leap of a fourth or more.',
        'Do not make two leaps in a row in the same direction (two thirds are allowed).',
        'Do not run through a tritone in one direction.',
        'Touch the highest note only once.',
      ],
    },
    {
      heading: 'Remarks',
      items: [
        'The voices in semibreves below the top one may repeat notes, leap and touch their highest note more than once.',
        'Two fifths by similar motion on the second beats of neighbouring bars with a tie between them are tolerated, and so are two octaves if the tied note is consonant.',
        'A leap of a minor sixth down, which Fux uses rarely, is tolerated.',
        'Crossing voices are tolerated: Fux recommends them when they help the melody.',
        'Two fifths or octaves on first beats separated by a leap of a fourth or more are tolerated (Fux, p. 58).',
        'Fifths or octaves on the first beats of two neighbouring bars are tolerated with at least three notes between them.',
        'A unison off the first beat is tolerated.',
        'Perfect-to-perfect motion with the bass in the last move of a correct cadence is tolerated (Fux, p. 86).',
      ],
    },
    { heading: 'Score', items: ['The shares of thirds and sixths and of contrary motion are counted between the outer voices.'] },
  ],
};

/* The rules of Armonia (after Dubois' treatise on harmony), without the decorations. */
const HARMONY_SHAPE: readonly string[] = [
  'One voice (the melody) is given; you write the other three.',
  'One chord is written for every beat: in 4/4 the first and third beats are strong, in 3/4 only the first.',
  'A written note may last one or more beats of the bar: crotchet, minim, dotted minim and, in 4/4, semibreve. The chord may change while the note stays.',
  'The exercise may begin with an upbeat: an incomplete bar, counted as 0; the first full bar is bar 1.',
  'The melodies of chorales and songs are simplified: the note sounding on each beat is kept.',
  'The last bar is a single chord.',
];
const HARMONY_ERRORS: readonly { heading: string; items: readonly string[] }[] = [
  {
    heading: 'Chords',
    items: [
      'The notes of every beat must form a chord of the key: a triad of one of the degrees, a seventh chord or the dominant ninth, of the home key or of a related one (see above). The minor key uses the raised sixth and seventh (V, vii°, IV).',
      'The third of the chord must not be missing.',
      'The leading tone must not be doubled (in the dominant and seventh-degree chords).',
      'The seventh-degree triad (vii°) must not be in root position: only its first inversion is allowed.',
      'The voices must not cross.',
      'Soprano and alto, and alto and tenor, must not be more than an octave apart.',
    ],
  },
  {
    heading: 'Beginning, end and cadence',
    items: [
      'The last chord must be the tonic, preceded by the dominant; by IV only if the perfect cadence has already been made (plagal cadence).',
    ],
  },
  {
    heading: 'Motion between the voices',
    items: [
      'No two voices may move in consecutive fifths, octaves or unisons, neither in similar nor in contrary motion.',
      'A perfect fifth must not be followed by a diminished one, except between alto and tenor; with a seventh chord other voices may do it too, never the outer ones.',
      'A fifth must not be reached by similar motion. It is allowed if the upper voice moves by step (between the outer voices, by a semitone, or by a tone on I and V), if one of the two notes was already in the previous chord (not between the outer voices), or if the chord reached is a first inversion.',
      'An octave between the outer voices must not be reached by similar motion, except when the soprano moves by a semitone on a good degree; between other voices it is allowed if the upper one moves by step.',
      'The leading tone must rise to the tonic when the next chord contains the tonic.',
      'In the succession V-IV in root position the leading tone must not be in the soprano.',
    ],
  },
  {
    heading: 'Moves to other keys',
    items: [
      'The dominant of another key must go to its tonic chord, to a chord that contains that tonic, or to another dominant; a foreign chord that leads nowhere is an error.',
      'The leading tone of the new key must rise to its tonic.',
      'The chromatic semitone must be sung by one single voice: the same note, natural and altered, must not pass from one voice to another (false relation).',
      'After a falling chromatic semitone the voice must go on down by step or stay.',
      'Between two different keys these must not follow each other: the second or fourth degree of one key and the third of the other; two minor chords, the second a tone higher; a major chord and a minor one a semitone lower.',
    ],
  },
  {
    heading: 'Altered chords and pedal',
    items: [
      'The altered note must not leap: the raised one rises by step, the lowered one falls, or it stays or moves by a chromatic semitone.',
      'The altered note must not be reached by an augmented or diminished interval.',
      'Between the altered note and the leading tone (lowered fifth) or the seventh (raised fifth) there must not be a diminished third: use the augmented sixth.',
      'The fifths between the augmented sixth chord and the dominant chord must not involve the soprano.',
      'A pedal must end on a chord that contains the held note; it may end on another only if the next chord contains it and the voice moves by step.',
      'In an upper or inner voice, a pedal must not be foreign to more than two chords in a row.',
      'A voice a semitone from the pedal must move away from it by step.',
    ],
  },
  {
    heading: 'Sevenths and ninths',
    items: [
      'The seventh on a degree other than the dominant must be prepared: the same note in the previous chord, in the same voice. So the exercise cannot begin with one of these chords.',
      'The seventh and the ninth must fall by step in the next chord, or stay if they belong to it; the note on which they fall must not be doubled by similar motion.',
      'The seventh and the ninth must not be doubled, unless they belong to the next chord and stay in one of the two voices.',
      'A seventh chord may only leave out its fifth.',
      'The dominant seventh must not be reached by similar motion together with the root, when neither of the two notes was already there.',
      'The ninth must be at least a ninth above the root. The major ninth must also be at least a seventh above the leading tone; it may be in the bass only without the root and if it is prepared.',
      'The ninth and the root must not come from an octave (unless the root stays), nor be reached by similar motion; similar motion is only allowed in root position, when the upper voice moves by step.',
      'In the second inversion of a seventh chord (4/3) with a perfect fourth over the bass, the two chords must have at least one note in common.',
      'Soprano and bass must not both stay still when a seventh chord that needs preparation arrives on a strong beat, except with the second inversion.',
      'From the second-degree seventh in first inversion to the tonic six-four, the root of the first chord must not fall on the fourth of the second.',
      'The diminished fifth of the diminished seventh must not be followed by a perfect fifth, except between alto and tenor.',
    ],
  },
  {
    heading: 'Six-four chord',
    items: [
      'The six-four chord must be on degree I, IV or V.',
      'The fourth must be prepared: one of the two notes that make it must already be in the previous chord, in the same voice. This is not needed for the tonic six-four on a strong beat.',
      'The fourth must be resolved: one of the two notes must stay or move by a semitone; in the cadence it falls to the leading tone.',
      'The bass must come and go by step, or stay (not needed at the attack of the cadence).',
      'Two six-four chords must not follow each other.',
    ],
  },
  {
    heading: 'Melody',
    items: [
      'The written voices must not leap beyond the octave, by a seventh, a major sixth, a tritone, or an augmented or diminished interval.',
      'Two leaps in the same direction must not add up to a seventh or a ninth, unless the middle note is longer.',
    ],
  },
];
const HARMONY_SUGGESTIONS: readonly string[] = [
  'Do not double the third of a major chord, except when it is a good degree (I, IV, V) or between the soprano and an inner voice.',
  'Do not double the fifth of the second-degree chord in the minor key, and use that chord in root position only before V or IV.',
  'Avoid the third degree in root position reached by step in the bass, or after the tonic on a strong beat.',
  'Avoid moving all four voices in the same direction.',
  'Avoid a unison between voices, except between tenor and bass or in passing on a weak beat.',
  'Do not repeat on a strong beat a chord that has just arrived on the weak beat before.',
  'End with the tonic in root position.',
  'Stay within the range of each voice: soprano C4–A5, alto G3–D5, tenor C3–A4, bass F2–D4.',
  'Avoid leaps of more than a fifth in the alto and tenor.',
  'After an augmented fourth covered in two moves, go on by step in the same direction.',
  'Avoid doubling the altered note, or the same note when it is about to be altered.',
  'Prepare the diminished tenth of a chord with a raised fifth, letting the altered note come from the same note unaltered.',
  'Avoid the raised fifth in the bass on a strong beat.',
  'Come back now and then, during a pedal, to a chord that contains the held note, and move the tenor, the real bass, mostly by step.',
  'Begin with some chords of the home key before going to another one.',
  'Confirm the new key with its dominant chord before leaving it.',
  'Avoid doubling the note that moves by a chromatic semitone; if it is doubled, move the two voices in contrary motion.',
  'Prepare the chromatic semitone from the opposite side: from the note above when it falls, from the note below when it rises.',
  'Avoid leaving a minor key from its second degree.',
  'Avoid, in first inversion too, the successions between two keys listed among the errors.',
  'Prepare the perfect fourth in the second inversion of a seventh chord (4/3): the root or the bass already in the previous chord, in the same voice.',
  'Use the inversions of the ninth chord with its root only when the root is already in the previous chord and stays in the next one.',
  'Avoid the dominant ninth just before the final chord: resolve it earlier into V7.',
  'When the seventh moves inside the same chord, avoid letting it rise to the root.',
];
const HARMONY_REMARKS: readonly string[] = [
  'It is tolerated, in the major V-VI, that the leading tone of an inner voice does not rise, if the tonic is in the voice above.',
  'A leap of a diminished fifth down to the leading tone, or one that then closes by step, is tolerated; in the minor key, also a falling diminished fourth in the outer voices and a rising augmented second in the inner ones.',
  'An octave reached by similar motion is tolerated in some cases: between the outer voices if the soprano falls by a tone, between others if the lower voice rises by step.',
  'The false relation is tolerated when the new note is in the bass.',
  'The fifths between the augmented sixth chord and the dominant chord are tolerated if the soprano takes no part in them; the best are between tenor and bass.',
  'The leap of the bass that leaves the lowered note of the augmented sixth chord is tolerated.',
  'The diminished third with the lowered fifth is tolerated, if the same voice comes from the unaltered note.',
  'The first chord foreign to a pedal is pointed out, at no cost.',
  'The seventh or the ninth that disappears when the dominant chord becomes a simpler one is tolerated (V9–V7, V7–V).',
  'The dominant seventh that rises by step is tolerated when the bass goes from the second degree to the tonic chord in first inversion (V4/3–I6).',
  'With the ninth chord without its root, doubling by similar motion the note on which the ninth falls is tolerated.',
  'Between alto and tenor, the diminished fifth of the diminished seventh followed by a perfect fifth is tolerated.',
  'A six-four on another degree is tolerated, in passing on a weak beat.',
  'It is tolerated that a voice goes past the note the neighbouring voice has just left.',
];
const HARMONY_SCORE = 'As in counterpoint (error −38, suggestion −4); contrary motion between the outer voices below 40% costs up to −15. Imperfect consonances do not count.';

/** Harmony: four voices, one chord per beat, with decorations inside the beats if the user writes them. */
export const THEORY_HARMONY_IT: SpeciesTheory = {
  title: 'Four-voice harmony',
  summary:
    'One voice (soprano, alto, tenor or bass) is given; you write the other three, with one chord for every beat of the bar, in 4/4 or 3/4. Every chord is a chord of the key (major or minor), recognised from the notes. If you like, you can add decorations: passing tones, suspensions and so on. The rules are those of Théodore Dubois’ treatise on harmony.',
  sections: [
    {
      heading: 'The chords: which ones you can use',
      items: [
        'Triads: three notes piled up in thirds (root, third and fifth) on a degree of the scale. In four voices one note is doubled, usually the root.',
        'Dominant seventh (V7): the triad of the fifth degree plus a seventh. In C major: G B D F.',
        'Dominant ninth (V9): V7 plus a ninth, major in the major key (G B D F A) and minor in the minor key. It has five notes: in four voices the fifth (the D) is left out.',
        'Ninth without its root, on the leading tone: B D F A in major (viiø7), B D F A♭ in minor (vii°7, the diminished seventh). It is used much more than the complete ninth.',
        'Sevenths on the other degrees. In major: ii7, iii7, vi7, I7 and IV7. In minor: iiø7, iv7 and VI7. The most common is the one on the second degree, before the dominant.',
        'The major key may borrow the chords with the lowered sixth degree from the minor key of the same name: iiø7, vii°7 and V♭9. The minor key does not borrow from the major.',
        'Any chord may have a note other than the root in the bass (an inversion). The figures after the degree show it: 6 and 6/4 for triads; 7, 6/5, 4/3 and 4/2 for sevenths.',
        'The roman numerals appear below the staff after “Check” and with the solution. The “I–V” button above the sheet shows them while you write too: a chord gets its numeral when all four voices are written. A capital means a major third, a small letter a minor third; “/V” means “in the key of the fifth degree”; “ped.” that the chord stands on a pedal; “?” that the four notes make no recognised chord. A numeral may change when you write the chords next to it, because they also tell the key.',
      ],
    },
    {
      heading: 'Going to another key',
      items: [
        'The given melody stays in its key, but the chords may go for a while to a related key, that is one whose signature differs by one accidental at most. From C major: G, F, A minor, D minor, E minor. From A minor: C, G, F, E minor, D minor.',
        'There is nothing to set: just write the accidentals. The app recognises the key from the chords.',
        'How to do it: first establish the home key; then a chord with the characteristic note of the new key; then its tonic chord. The characteristic note is nearly always the leading tone. Example from C to G: C, then D F♯ A, then G.',
        'The same move may last only two chords: the dominant of another degree and that degree, then back home. It is the most useful case: E G♯ B D before A minor, A C♯ E G before D minor, D F♯ A C before G.',
        'In the analysis, after the stroke there is the home degree the chord leans on: V7/V is the dominant seventh of the fifth degree, V7/vi that of the sixth. In C major: D F♯ A C and E G♯ B D.',
        'Chromatic note: when G becomes G♯, one single voice must sing that semitone. If the G is in one voice and the G♯ arrives in another, a false relation is heard.',
        'Two dominant sevenths may follow each other, even from different keys: the notes that usually have to move may then stay or move by a chromatic semitone; the leading tone may also rise by a tone.',
        'The exercise always ends in the home key, with its cadence. Changing key too often makes the listener lose the home key: better few times and to the point.',
      ],
    },
    {
      heading: 'Dissonant chords: how to treat them',
      items: [
        'The seventh and the ninth are dissonances: they ask to move. There is one basic rule: in the next chord they fall by step, in the same voice. Example: in V7 of C, the F falls to E.',
        'They may also stay, if they belong to the next chord: they will resolve later.',
        'On the dominant (V7, V9, viiø7, vii°7) the dissonance is free: it may be struck without preparation.',
        'On every other degree the seventh must be prepared: the same note must already be in the previous chord, in the same voice. In three steps: the note is consonant, it stays while the chord changes under it, then it falls.',
        'Example in C major: the C of the I chord stays over ii7 (D F A C), then falls to the B of the V chord.',
        'In the most natural resolution the root rises a fourth or falls a fifth: ii7–V, vi7–ii, I7–IV, V7–I. Other chords are allowed if the dissonance moves as described above.',
      ],
    },
    {
      heading: 'Altered chords',
      items: [
        'An altered chord is a chord with a major third whose fifth is raised or lowered by a semitone. If another note changes, the result is only a chord you already know, perhaps from another key.',
        'Raised fifth, sign +: above all V and I of the major key, also with the seventh or the ninth. In C: V+ is G B D♯, I+ is C E G♯, V+7 is G B D♯ F. IV+ is used too and, in minor, III+. The sign vii+ stands for V+7 or V+9 without the root.',
        'Lowered fifth, sign ♭5: only on the dominant, with the seventh or the ninth (rarely without). It is nearly always the dominant of the dominant: in C, the chord of D with an A♭ (D F♯ A♭ C).',
        'The augmented sixth chord is just that, with the lowered note in the bass. In C the bass has A♭ and another voice has F♯: the two notes open, one downwards and one upwards, onto the octave G–G. It works in the same way in major and in minor.',
        'In the analysis it is written 6+, and it has three forms: 6+ (A♭ C F♯, with the C doubled); 6+(4), with the root (A♭ C D F♯); 6+(5), with the ninth (A♭ C E♭ F♯). After the stroke there is the degree it leans on: 6+/V.',
        'Where it goes: to the V chord, or first to I6/4 and then to V. It is not a change of key: it stays in the home key.',
        'The altered note tends to go on in the same direction: the raised one rises by step, the lowered one falls. It may also stay or go back to the unaltered note; it must not leap. The simplest way to use it is to let it come from the same note unaltered: D, D♯, E.',
        'Mind the distance: D♯ and F, or F♯ and A♭, close together make a diminished third, which is harsh. With the two notes turned round you get an augmented sixth, the best layout.',
      ],
    },
    {
      heading: 'The pedal',
      items: [
        'A pedal is a note held while the chords change, even when it does not belong to them. It can only be the tonic or the dominant, and it is nearly always in the bass.',
        'There is nothing to set: the app recognises it when a voice holds (or repeats) the tonic or the dominant for at least three beats.',
        'When the held note is foreign to the chord, the chord is read from the other three voices. If the pedal is in the bass, the real bass is then the tenor: it is best moved by step. In the analysis these chords have the sign (ped.).',
        'Example in C major: the bass holds the C while the other voices do I – V7 – I. On V7 (G B F) the C is foreign, but it is allowed.',
        'Now and then the harmony comes back to a chord that contains the held note, and on such a chord the pedal ends.',
        'An upper or inner voice may hold a pedal too, but it may be foreign to two chords in a row at most.',
      ],
    },
    {
      heading: 'Decorations: the idea',
      items: [
        'Decorations are optional: one note per beat in every voice is already a complete answer.',
        'There is always one chord on every beat. Decorations are non-chord tones that embellish it: they are not chords and do not change their number.',
        'The correction recognises a decorated answer by itself: one that has quavers or suspensions. In an answer with neither, every note must belong to the chord.',
        'The second quaver is the “afterbeat” of the beat.',
      ],
    },
    {
      heading: 'Decorations: how the chord is read',
      items: [
        'The chord is the one formed by the notes sounding at the start of the beat.',
        'If one of those notes is a suspension or an appoggiatura (a non-chord tone on the beat), the note it resolves to is read in its place. The reading with the fewest replacements wins.',
      ],
    },
    {
      heading: 'Decorations: which they are',
      items: [
        'Passing tone: it joins by step, in the same direction, two notes a third apart. It may fall on the second quaver or on the beat. On the second quaver it may also be chromatic, between two notes a tone apart: C, C♯, D.',
        'Neighbour tone: it leaves a chord note by step and comes back to the same note.',
        'Anticipation: the second quaver anticipates the note of the next beat.',
        'Escape tone: it leaves the chord by step and leaps in the opposite direction to a note of the next chord.',
        'Suspension: a note of the previous chord is tied over the beat where the chord changes and then resolves, usually downwards (4-3, 7-6, 9-8 and, in the bass, 2-3).',
        'Appoggiatura: a non-chord tone on the beat, reached by leap and left by step.',
      ],
    },
  ],
  rules: [
    {
      heading: 'Shape of the exercise',
      items: [
        ...HARMONY_SHAPE,
        'A written voice may also split a beat into two quavers, use a dotted crotchet followed by a quaver, and tie a note over the bar line. There are no rests and no semiquavers, and the last bar is not split.',
        'All three written voices may be decorated, the bass included; the given melody stays as it is.',
      ],
    },
    {
      heading: 'Errors',
      items: [],
      groups: [
        ...HARMONY_ERRORS,
        {
          heading: 'Decorations',
          items: [
            'Every non-chord tone must be one of the decorations described on this page, and belong to the key (except the chromatic passing tone).',
            'A suspension must be prepared: the note must belong to the chord on which it begins, and last at least as long as the suspension.',
            'A suspension that resolves on the next beat must fall on a strong beat (in 3/4 also on the second).',
            'A suspension must resolve by step, in the same voice, over the same chord or another that contains the note of resolution.',
            'The note on which a suspension or an appoggiatura resolves must not sound in another voice less than an octave (a ninth) below, nor against the major third of the chord.',
            'The resolution of a suspension must not reach a fifth or an octave by similar motion.',
            'Quavers must not create consecutive fifths or octaves, and do not cure those from one beat to the next.',
          ],
        },
      ],
    },
    {
      heading: 'Suggestions',
      items: [
        ...HARMONY_SUGGESTIONS,
        'Choose suspensions that make a second, seventh or ninth with a note of the chord.',
        'Prefer strong beats also for a suspension that resolves on the second quaver.',
        'Reach an anticipation by step.',
        'Avoid the escape tone, and the appoggiatura on the second quaver.',
        'In the minor key, pass through the raised sixth and seventh going up and the natural ones going down.',
        'Avoid two non-chord tones that clash (a second, seventh, ninth or tritone), and a non-chord tone a semitone from the third of the chord.',
        'Avoid a quaver in all three written voices on the same beat.',
      ],
    },
    {
      heading: 'Remarks',
      items: [
        ...HARMONY_REMARKS,
        'Two fifths separated by a suspension are tolerated, and two fifths or octaves in contrary motion if both voices have a quaver in between.',
        'The appoggiatura is tolerated.',
        'The retardation of the leading tone, resolving up to the tonic, is tolerated.',
        'It is tolerated that the leading tone moves to another note of the same chord without resolving.',
      ],
    },
    {
      heading: 'Score',
      items: [
        HARMONY_SCORE,
        'Contrary motion is counted on the skeleton (one note per beat), so decorations neither help nor hurt it.',
      ],
    },
  ],
};

/** The dotted-minim suggestion: on the florid pages, not on the mixed-species page (where it is good). */
export const DOTTED_MINIM_IT = 'Avoid the dotted minim inside the bar when the other voices are in semibreves: Dubois avoids it in two parts.';

/** Tonal first species in three and four voices (the rules are in `rules/tonal/multivoice.ts`). */
export const THEORY_TONAL_MULTI_IT: SpeciesTheory = {
  title: 'Tonal counterpoint · 1st species in three and four voices',
  summary:
    'Note against note in every voice, in a major or minor key. One voice sings the cantus firmus (any voice); every chord is consonant. The reference is Théodore Dubois, Treatise on Counterpoint and Fugue.',
  sections: [
    {
      heading: 'Shape of the exercise',
      items: [
        'Each voice has one semibreve for each note of the cantus firmus.',
      ],
    },
    {
      heading: 'Errors',
      items: [],
        groups: [
          {
            heading: 'Chords',
            items: [
              'The succession IV - V - IV is not allowed.',
              'Every voice must be consonant with the bass; against the bass the fourth is a dissonance.',
              'Two upper voices must be consonant or a perfect fourth apart; the tritone is allowed only in the diminished sixth chord.',
              'The first chord must be the tonic chord, with the tonic in the bass.',
              'The last chord must be the tonic chord, with the tonic in the bass and only notes of the chord.',
              'The penultimate bar must be a complete dominant chord (root position or first inversion) or the leading-tone chord in first inversion.',
            ],
          },
          {
            heading: 'Motion between the voices',
            items: [
              'No two voices may move in parallel fifths or octaves.',
              'There must not be two fifths or two octaves in a row, not even by contrary motion.',
              'The outer voices (the highest and the lowest notes heard at that moment) must not reach a fifth or an octave by moving in the same direction. A voice that only leaps an octave on the same note does not count as moving.',
              'The voices must not go from a unison to an octave, or back, by similar or contrary motion (a voice that leaps an octave under a held note does not count).',
              'Except at the beginning and end, two voices must not be in unison (with four voices, between tenor and bass it is only a suggestion).',
              'The voices must not cross in the first and last bar.',
              'Going from the V chord to the IV chord (the bass falls from the 5th to the 4th degree) with the leading tone in the upper voice, the leading tone must rise to the tonic (false tritone relation). In major, when the bass falls from the 4th to the 3rd degree, the upper voice must not move to the leading tone.',
              'A crossing of the voices must not give the impression of consecutive fifths or octaves between the highest and the lowest notes heard.',
              'Two voices must not repeat their note at the same moment.',
              'Two upper voices must not move together in thirds or sixths with the bass for more than two chords.',
              'With three voices there must not be more than three thirds or sixths in a row between the outer voices (an inner voice may go on longer with the bass; with four voices it is tolerated).',
            ],
          },
          {
            heading: 'Melody',
            items: [
              'Two leaps in the same direction must not together cover a major seventh or a ninth.',
              'Only these melodic intervals may be used: major and minor seconds and thirds, perfect fourth and fifth, minor sixth (up or down) and octave. Augmented or diminished intervals, the major sixth, the seventh and leaps over an octave must not be used.',
              'Chromatic notes must not be used.',
              'The same note must not be heard three times in a row.',
              'Sequences must not be written: the same formula three times running, moved by the same interval each time in every voice.',
            ],
          },
      ],
    },
    {
      heading: 'Suggestions',
      items: [
        'Take the leading tone to the tonic at the cadence.',
        'Take the second degree of the bass down to the tonic at the cadence (the top voice may rise to the third).',
        'Where an inner voice is involved, reach a fifth or octave by similar motion only with one of the two voices moving by step.',
        'Do not pass with a voice the note the neighbouring voice has just left.',
        'Do not let a crossing of the voices last more than a bar.',
        'Do not triple a note in the middle of the exercise.',
        'Do not double the fifth of a root-position chord (in a 6 chord any note may be doubled, the sixth best).',
        'Do not take the outer voices more than a seventeenth apart: close or moderately open harmony sounds better.',
        'Do not take two neighbouring upper voices more than an octave apart on more than a chord or two, and never more than a thirteenth.',
        'Use few fifths and octaves between the outer voices in the middle of the exercise, no more than about one chord in three.',
        'Avoid a note of one voice being altered at once in the other (false relation).',
        'Raise the seventh that rises to the tonic in minor (it may stay natural if another voice has it natural in the same or a neighbouring bar), and let a raised sixth go on to the leading tone.',
        'Avoid the IV chord straight after the V chord.',
        'Change direction after a leap of a fourth or more.',
        'Do not make two leaps in a row in the same direction (two thirds are allowed), nor more than two leaps in a row.',
        'Touch the highest note only once.',
        'Do not cover a minor seventh with two leaps in the same direction.',
        'Do not run through an augmented fourth or fifth in one direction, unless the line then goes on up a semitone (rising) or down a step (falling).',
        'Stay within an eleventh between the lowest and the highest note.',
      ],
    },
    {
      heading: 'Remarks',
      items: [
        'A dominant in root position at the cadence, the bass leaping to the tonic, is tolerated.',
        'With four voices, leaps not recovered or in a row are tolerated in the inner voices and the bass (only the soprano should avoid them).',
        'A brief crossing of the voices in the middle of the exercise is tolerated.',
      ],
    },
    { heading: 'Score', items: ['The shares of thirds and sixths and of contrary motion are counted between the outer voices.'] },
  ],
};

/** The chords, motion and melody that species 2 to 5 share in three and four voices. */
/** Tonal second species in three and four voices (the rules are in `rules/tonal/multiSpecies.ts`). */
export const THEORY_TONAL_MULTI_SPECIES2_IT: SpeciesTheory = {
  title: 'Tonal counterpoint · 2nd species in three and four voices',
  summary:
    'One voice (your choice, never the cantus firmus) moves in minims, two for each bar of the cantus firmus; the others are in semibreves. The rules of the second species hold between the voice in minims and each of the others, plus those of the chords.',
  sections: [
    {
      heading: 'Shape of the exercise',
      items: [
        'Only one voice follows the species; the others are in semibreves.',
        'The species voice begins with a minim rest.',
        'Each bar has two minims; the last has a semibreve.',
        'The only tie allowed is from the second minim of the third-last bar to the first of the penultimate bar.',
        'The chord of each bar is judged on the note of the first beat, in the penultimate bar on the cadence note.',
      ],
    },
    {
      heading: 'Errors',
      items: [],
        groups: [
          {
            heading: 'Dissonances',
            items: [
              'On the first beat the species voice must be consonant with all the others (between two upper voices the perfect fourth counts too).',
              'On the second beat a dissonance is allowed only as a passing or neighbour note: the voice must reach it and leave it by step.',
            ],
          },
          {
            heading: 'Chords',
            items: [
              'The succession IV - V - IV is not allowed.',
              'If the species voice is not the bass, its first note must be a unison, fifth or octave with the bass (with four voices also a third).',
              'If the species voice is the bass (it opens with a rest), the voice just above it must begin on the tonic.',
              'Every voice must be consonant with the bass; against the bass the fourth is a dissonance.',
              'Two upper voices must be consonant or a perfect fourth apart; the tritone is allowed only in the diminished sixth chord, where the species voice may also leave it by leap. A passing or neighbour note between such intervals is allowed.',
              'The first chord must be the tonic chord, with the tonic in the bass.',
              'The last chord must be the tonic chord, with the tonic in the bass and only notes of the chord.',
              'The penultimate bar must be a complete dominant chord (root position or first inversion) or the leading-tone chord in first inversion; the notes of the species voice consonant with the bass may complete it across the bar.',
            ],
          },
          {
            heading: 'Motion between the voices',
            items: [
              'No two voices may move in parallel fifths or octaves.',
              'There must not be two fifths or two octaves in a row, not even by contrary motion.',
              'The outer voices must not reach a fifth or an octave by moving in the same direction. A voice that only leaps an octave on the same note does not count as moving.',
              'Two fifths, or two octaves, must have at least two minims between them. For fifths one is enough if the second falls on the second beat and is a passing note or comes by contrary motion.',
              'The voices must not go from a unison to an octave, or back, by similar or contrary motion (a voice that leaps an octave under a held note does not count).',
              'In the middle two voices must not be in unison on a first beat (with four voices, between tenor and bass it is only a suggestion).',
              'The voices must not cross in the first and last bar.',
              'Going from the V chord to the IV chord (the bass falls from the 5th to the 4th degree) with the leading tone in the upper voice, the leading tone must rise to the tonic (false tritone relation). In major, when the bass falls from the 4th to the 3rd degree, the upper voice must not move to the leading tone.',
              'A crossing of the voices must not give the impression of consecutive fifths or octaves between the highest and the lowest notes heard.',
              'A unison must not be reached from a minor second.',
            ],
          },
          {
            heading: 'Melody',
            items: [
              'Two leaps in the same direction must not together cover a seventh or a ninth.',
              'Only these melodic intervals may be used: major and minor seconds and thirds, perfect fourth and fifth, minor sixth (up or down) and octave. Augmented or diminished intervals, the major sixth, the seventh and leaps over an octave must not be used.',
              'Chromatic notes must not be used.',
              'The same minim must not be repeated, except into the last bar.',
              'Sequences must not be written: the same formula three times running, moved by the same interval each time in every voice.',
            ],
          },
      ],
    },
    {
      heading: 'Suggestions',
      items: [
        'Take the leading tone to the tonic at the cadence.',
        'Take the second degree of the bass down to the tonic at the cadence (the top voice may rise to the third).',
        'Where an inner voice is involved, reach a fifth or octave by similar motion only with one of the two voices moving by step.',
        'Avoid a passing or neighbour minim a minor second from a note of another voice (a ninth apart is fine; in crotchets it is acceptable).',
        'Do not pass with a voice the note the neighbouring voice has just left.',
        'Do not let a crossing of the voices last more than a bar.',
        'Do not triple a note in the middle of the exercise.',
        'Do not double the fifth of a root-position chord (in a 6 chord any note may be doubled, the sixth best).',
        'Do not take the outer voices more than a seventeenth apart: close or moderately open harmony sounds better.',
        'Do not take two neighbouring upper voices more than an octave apart on more than a chord or two, and never more than a thirteenth.',
        'Use few fifths and octaves between the outer voices in the middle of the exercise, about one every four bars.',
        'Avoid a note of one voice being altered at once in the other (false relation).',
        'Raise the seventh that rises to the tonic in minor (it may stay natural if another voice has it natural in the same or a neighbouring bar), and let a raised sixth go on to the leading tone.',
        'Avoid the IV chord straight after the V chord.',
        'Change direction after a leap of a fourth or more.',
        'Do not make two leaps in a row in the same direction (two thirds are allowed), nor more than two leaps in a row.',
        'Do not run through an augmented fourth or fifth in one direction, unless the line then goes on up a semitone (rising) or down a step (falling).',
        'Stay within an eleventh between the lowest and the highest note.',
        'Avoid repeating the same figure at once (the same notes in the same order): in crotchets two notes alternating twice in the same bar (C D C D) or a bar identical to the one before, while a small figure taken up again from one bar to the next is fine; in minims the third return to the same note (C D C D C) or a figure of three or four notes repeated straight away.',
        'Touch the highest note only once.',
      ],
    },
    {
      heading: 'Remarks',
      items: [
        'A unison on the second beat is tolerated.',
        'A dominant in root position at the cadence, the bass leaping to the tonic, is tolerated.',
        'With four voices, leaps not recovered or in a row are tolerated in the inner voices and the bass (only the soprano should avoid them).',
        'A brief crossing of the voices in the middle of the exercise is tolerated.',
        'The tie from the third-last into the penultimate bar is tolerated: the tied first beat is a suspension, prepared by a consonance and, if dissonant, resolved by a step down.',
      ],
    },
    { heading: 'Score', items: ['The shares of thirds and sixths and of contrary motion are counted between the outer voices.'] },
  ],
};

/** Tonal third species in three and four voices (the rules are in `rules/tonal/multiSpecies.ts`, the species part in `rules/tonal/species3.ts`). */
export const THEORY_TONAL_MULTI_SPECIES3_IT: SpeciesTheory = {
  title: 'Tonal counterpoint · 3rd species in three and four voices',
  summary:
    'One voice (your choice, never the cantus firmus) moves in crotchets, four for each bar of the cantus firmus; the others are in semibreves. The rules of the third species hold between the voice in crotchets and each of the others, plus those of the chords.',
  sections: [
    {
      heading: 'Shape of the exercise',
      items: [
        'Only one voice follows the species; the others are in semibreves.',
        'The species voice begins with a crotchet rest.',
        'Each bar has four crotchets; the last has a semibreve.',
        'The chord of each bar is judged on the note of the first beat, in the penultimate bar on the cadence note or on the whole bar.',
      ],
    },
    {
      heading: 'Errors',
      items: [],
        groups: [
          {
            heading: 'Dissonances',
            items: [
              'On the first beat the species voice must be consonant with all the others (between two upper voices the perfect fourth counts too).',
              'On the second, third and fourth crotchet a dissonance is allowed only as a passing or neighbour note: the voice must reach it and leave it by step, and the notes before and after must be consonant.',
              'Two dissonant crotchets in a row are allowed only when they fill a fourth by step, in one direction, between two consonances.',
              'A unison must not be ornamented with a neighbour note.',
            ],
          },
          {
            heading: 'Chords',
            items: [
              'The succession IV - V - IV is not allowed.',
              'The first bar, and a penultimate bar of crotchets, must hold one chord only; elsewhere at most two, of two crotchets each. The note on the first beat and consonances reached or left by leap count.',
              'Every voice must be consonant with the bass; against the bass the fourth is a dissonance.',
              'Two upper voices must be consonant or a perfect fourth apart; the tritone is allowed only in the diminished sixth chord, where the species voice may also leave it by leap. A passing or neighbour note between such intervals is allowed.',
              'The first chord must be the tonic chord, with the tonic in the bass.',
              'If the species voice is not the bass, its first note must be a unison, fifth or octave with the bass (with four voices also a third).',
              'If the species voice is the bass (it opens with a rest), the voice just above it must begin on the tonic.',
              'The last chord must be the tonic chord, with the tonic in the bass and only notes of the chord.',
              'The penultimate bar must be a complete dominant chord (root position or first inversion) or the leading-tone chord in first inversion; the notes of the species voice consonant with the bass may complete it across the bar.',
            ],
          },
          {
            heading: 'Motion between the voices',
            items: [
              'No two voices may move in parallel fifths or octaves.',
              'There must not be two fifths or two octaves in a row, not even by contrary motion.',
              'The outer voices must not reach a fifth or an octave by moving in the same direction. A voice that only leaps an octave on the same note does not count as moving.',
              'Two fifths, or two octaves, must have at least four crotchets between them. In contrary motion one crotchet is enough, if the second is not on a first beat; for two fifths it is also enough that the second is a passing or neighbour note, again off the first beat. In three and four voices two fifths are saved also when the first is a passing or neighbour note and the second is off the first beat. In four voices two fifths in contrary motion, with at least one crotchet between them, are fine on a first beat too, but not between the outer voices. Two fifths both on the third crotchet of their bars are not allowed. A diminished fifth followed by a perfect fifth is saved by the notes between them, but the perfect fifth must not fall on a first beat.',
              'The voices must not go from a unison to an octave, or back, by similar or contrary motion (a voice that leaps an octave under a held note does not count).',
              'In the middle two voices must not be in unison on a first beat (with four voices, between tenor and bass it is only a suggestion).',
              'The voices must not cross in the first and last bar.',
              'Going from the V chord to the IV chord (the bass falls from the 5th to the 4th degree) with the leading tone in the upper voice, the leading tone must rise to the tonic (false tritone relation). In major, when the bass falls from the 4th to the 3rd degree, the upper voice must not move to the leading tone.',
              'A crossing of the voices must not give the impression of consecutive fifths or octaves between the highest and the lowest notes heard.',
              'A unison must not be reached from a minor second.',
            ],
          },
          {
            heading: 'Melody',
            items: [
              'The minor sixth must stay within a bar, without crossing the barline.',
              'Two leaps in the same direction must not together cover a seventh or a ninth.',
              'Only these melodic intervals may be used: major and minor seconds and thirds, perfect fourth and fifth, minor sixth (up or down) and octave. Augmented or diminished intervals, the major sixth, the seventh and leaps over an octave must not be used.',
              'Chromatic notes must not be used, except a chromatic lower neighbour note in crotchets (for example D C♯ D).',
              'The same crotchet must not be repeated.',
              'Sequences must not be written: the same formula three times running, moved by the same interval each time in every voice.',
              'Inside a bar, four or more notes of the same chord must not be arpeggiated by leaps.',
            ],
          },
      ],
    },
    {
      heading: 'Suggestions',
      items: [
        'Take the leading tone to the tonic at the cadence.',
        'Take the second degree of the bass down to the tonic at the cadence (the top voice may rise to the third).',
        'Where an inner voice is involved, reach a fifth or octave by similar motion only with one of the two voices moving by step.',
        'After a crotchet, avoid moving into the next bar by a leap of a third that goes on in the same direction (for example A B C D | F).',
        'In crotchets, use an octave leap that comes straight back to the same note very sparingly.',
        'Do not pass with a voice the note the neighbouring voice has just left.',
        'Do not let a crossing of the voices last more than a bar.',
        'Do not triple a note in the middle of the exercise.',
        'Do not double the fifth of a root-position chord (in a 6 chord any note may be doubled, the sixth best).',
        'Do not take the outer voices more than a seventeenth apart: close or moderately open harmony sounds better.',
        'Do not take two neighbouring upper voices more than an octave apart on more than a chord or two, and never more than a thirteenth.',
        'Use few fifths and octaves between the outer voices in the middle of the exercise, about one every four bars.',
        'Avoid a note of one voice being altered at once in the other (false relation).',
        'Raise the seventh that rises to the tonic in minor (it may stay natural if another voice has it natural in the same or a neighbouring bar), and let a raised sixth go on to the leading tone.',
        'Do not let the same figure (the same moves and rhythm) come three times in five bars.',
        'Avoid the IV chord straight after the V chord.',
        'Change direction after a leap of a fourth or more.',
        'Do not make two leaps in a row in the same direction (two thirds are allowed), nor more than two leaps in a row.',
        'Do not run through an augmented fourth or fifth in one direction, unless the line then goes on up a semitone (rising) or down a step (falling).',
        'Stay within an eleventh between the lowest and the highest note.',
        'Avoid repeating the same figure at once (the same notes in the same order): in crotchets two notes alternating twice in the same bar (C D C D) or a bar identical to the one before, while a small figure taken up again from one bar to the next is fine; in minims the third return to the same note (C D C D C) or a figure of three or four notes repeated straight away.',
        'Touch the highest note only once; repeating it as a decoration is allowed.',
      ],
    },
    {
      heading: 'Remarks',
      items: [
        'A unison off the first beat is tolerated.',
        'A dominant in root position at the cadence, the bass leaping to the tonic, is tolerated.',
        'With four voices, leaps not recovered or in a row are tolerated in the inner voices and the bass (only the soprano should avoid them).',
        'A brief crossing of the voices in the middle of the exercise is tolerated.',
      ],
    },
    { heading: 'Score', items: ['The shares of thirds and sixths and of contrary motion are counted between the outer voices.'] },
  ],
};

/** Tonal fourth species in three and four voices (the rules are in `rules/tonal/multiSpecies.ts`, the species part in `rules/tonal/species4.ts`). */
export const THEORY_TONAL_MULTI_SPECIES4_IT: SpeciesTheory = {
  title: 'Tonal counterpoint · 4th species in three and four voices',
  summary:
    'One voice (your choice, never the cantus firmus) is syncopated: the second minim of each bar is tied to the first of the next, never into the last; the others are in semibreves. The rules of the fourth species hold between the syncopated voice and each of the others, plus those of the chords.',
  sections: [
    {
      heading: 'Shape of the exercise',
      items: [
        'Only one voice follows the species; the others are in semibreves.',
        'The species voice begins with a minim rest.',
        'Each bar has two minims, and the second is tied into the next bar.',
        'The last bar has a semibreve, which nothing is tied into.',
        'The chord of each bar is judged on the note struck on the second beat (in the first bar on the first note).',
      ],
    },
    {
      heading: 'Errors',
      items: [],
        groups: [
          {
            heading: 'Dissonances',
            items: [
              'On the first beat a dissonance must be a suspension: a tied note, prepared by a consonance and resolved by falling a step onto a consonance.',
              'Suspensions must be 4-3, 7-6 or 9-8 with the counterpoint above, 2-3, 4-5 or 9-10 with the counterpoint below. 2-1 above and 7-8 below are not used. The tied note may also be a diminished fifth from another voice, if it falls a step onto a consonance. In four voices it may also make an augmented fifth with another upper voice, if it is a sixth over the bass and falls a step.',
              'The second beat must be consonant; only where the syncopation is interrupted may it be a passing or neighbour note. It may make the diminished chord when it falls a step from the syncope and goes on by step; and, at the end, the six-four chord, if its fourth is tied over the same bass into the penultimate bar and falls a step there (a retardation). In four voices, in the penultimate bar, after a consonant tied note the second minim may be dissonant as a passing or neighbour note.',
            ],
          },
          {
            heading: 'Chords',
            items: [
              'The succession IV - V - IV is not allowed.',
              'Every voice must be consonant with the bass; against the bass the fourth is a dissonance.',
              'Two upper voices must be consonant or a perfect fourth apart; the tritone is allowed only in the diminished sixth chord, where the species voice may also hold it or leave it by leap. A passing or neighbour note between such intervals is allowed.',
              'The first chord must be the tonic chord, with the tonic in the bass.',
              'The last chord must be the tonic chord, with the tonic in the bass and only notes of the chord.',
              'The penultimate bar must be a complete dominant chord (root position or first inversion) or the leading-tone chord in first inversion (in root position too, when the species voice reaches it from its tied note); the notes of the species voice consonant with the bass may complete it across the bar.',
            ],
          },
          {
            heading: 'Motion between the voices',
            items: [
              'There must be no fifths or octaves on the second beats of two neighbouring bars. The exception is the 5-6 chain with the syncopated voice below (the sixth on the first beat gives the sense of two chords).',
              'With the syncopes removed no consecutive fifths or octaves may remain: after an interrupted syncopation, a dissonant suspension resolving to a fifth or octave must not follow the same interval, by similar motion, on the first beat of the bar before.',
              'No two voices may move in parallel fifths or octaves.',
              'There must not be two fifths or two octaves in a row, not even by contrary motion.',
              'The outer voices must not reach a fifth or an octave by moving in the same direction. A voice that only leaps an octave on the same note does not count as moving. With three voices, the cantus firmus on top and the syncopes in the second voice, an octave reached this way in the last bar is allowed when the bass going the other way would meet the middle voice in unison.',
              'The voices must not go from a unison to an octave, or back, by similar or contrary motion (a voice that leaps an octave under a held note does not count).',
              'In the middle two voices must not be in unison on a first beat (with four voices, between tenor and bass it is only a suggestion).',
              'The voices must not cross in the first and last bar.',
              'A crossing of the voices must not give the impression of consecutive fifths or octaves between the highest and the lowest notes heard.',
            ],
          },
          {
            heading: 'Melody',
            items: [
              'Two leaps in the same direction must not together cover a seventh or a ninth.',
              'Only these melodic intervals may be used: major and minor seconds and thirds, perfect fourth and fifth, minor sixth (up or down) and octave. Augmented or diminished intervals, the major sixth, the seventh and leaps over an octave must not be used.',
              'Chromatic notes must not be used.',
              'The syncopated note must not be repeated.',
              'The syncopation must not be missing in more than half of the bars that allow it: that would be a second-species counterpoint.',
              'Sequences must not be written: the same formula three times running, moved by the same interval each time in every voice.',
            ],
          },
      ],
    },
    {
      heading: 'Suggestions',
      items: [
        'Avoid a passing minim a minor second from a note of another voice, in bars without a tie (a ninth apart is fine).',
        'Take the leading tone to the tonic at the cadence.',
        'Take the second degree of the bass down to the tonic at the cadence (the top voice may rise to the third).',
        'Where an inner voice is involved, reach a fifth or octave by similar motion only with one of the two voices moving by step.',
        'Use the 4-5 suspension with the counterpoint below with reserve.',
        'Make the penultimate chord complete, even where the syncope excuses an incomplete one.',
        'With three voices, do not write more than three thirds in a row between the two voices in semibreves.',
        'Use with reserve, in a major key, the syncope that delays the doubled bass of the 6 chord on the third or the seventh degree: it is weak.',
        'Interrupt the syncopation only rarely, when there is no other way: every interruption costs.',
        'Do not pass with a voice the note the neighbouring voice has just left.',
        'Do not let a crossing of the voices last more than a bar.',
        'Do not triple a note in the middle of the exercise.',
        'Do not double the fifth of a root-position chord (in a 6 chord any note may be doubled, the sixth best).',
        'Do not take the outer voices more than a seventeenth apart: close or moderately open harmony sounds better.',
        'Do not take two neighbouring upper voices more than an octave apart on more than a chord or two, and never more than a thirteenth.',
        'Use few fifths and octaves between the outer voices in the middle of the exercise, about one every four bars.',
        'Avoid a note of one voice being altered at once in the other (false relation).',
        'Raise the seventh that rises to the tonic in minor (it may stay natural if another voice has it natural in the same or a neighbouring bar), and let a raised sixth go on to the leading tone.',
        'Avoid the IV chord straight after the V chord.',
        'Change direction after a leap of a fourth or more.',
        'Do not make two leaps in a row in the same direction (two thirds are allowed), nor more than two leaps in a row.',
        'Do not run through an augmented fourth or fifth in one direction, unless the line then goes on up a semitone (rising) or down a step (falling).',
        'Stay within an eleventh between the lowest and the highest note.',
        'Avoid repeating the same figure at once (the same notes in the same order): in crotchets two notes alternating twice in the same bar (C D C D) or a bar identical to the one before, while a small figure taken up again from one bar to the next is fine; in minims the third return to the same note (C D C D C) or a figure of three or four notes repeated straight away.',
        'Touch the highest note only once.',
      ],
    },
    {
      heading: 'Remarks',
      items: [
        'An octave on the first beats of two neighbouring bars is tolerated, though weak (fifths are free).',
        'Fifths on the second beats of two neighbouring bars are tolerated when reached by contrary motion.',
        'A unison on the second beat is tolerated.',
        'A dominant in root position at the cadence, the bass leaping to the tonic, is tolerated.',
        'With four voices, leaps not recovered or in a row are tolerated in the inner voices and the bass (only the soprano should avoid them).',
        'A brief crossing of the voices in the middle of the exercise is tolerated.',
      ],
    },
    { heading: 'Score', items: ['The shares of thirds and sixths and of contrary motion are counted between the outer voices.'] },
  ],
};

/** Tonal fifth species in three and four voices (the rules are in `rules/tonal/multiSpecies.ts`, the species part in `rules/tonal/species5.ts`). */
export const THEORY_TONAL_MULTI_SPECIES5_IT: SpeciesTheory = {
  title: 'Tonal counterpoint · 5th species in three and four voices',
  summary:
    'One voice (your choice, never the cantus firmus) is florid: you choose the values (minims, crotchets, pairs of quavers, ties) as in the two-voice 5th species; the others are in semibreves.',
  sections: [
    {
      heading: 'Shape of the exercise',
      items: [
        'Only one voice follows the species; the others are in semibreves.',
        'Each bar has two minims; a minim and two crotchets; two crotchets and a minim; or four crotchets.',
        'Two quavers may take the place of the second or fourth crotchet; both pairs in the same bar only with reserve (see the suggestions).',
        'A bar may also begin with a dotted minim, followed by a crotchet or two quavers (see the suggestions).',
        'The semibreve is used only in the last bar.',
        'A crotchet rest may stand on the first or third beat of a bar, between two notes (Dubois uses it in three voices).',
        'The chord of each bar is judged on the first note struck, in the penultimate bar on the last.',
      ],
    },
    {
      heading: 'Errors',
      items: [],
        groups: [
          {
            heading: 'Dissonances',
            items: [
              'On the first beat a dissonance must be a suspension of a second, fourth or seventh (not 2-1 above or 7-8 below), prepared by at least a minim and resolved by falling a step to a consonance on the second half of the bar. If the suspension lasts a crotchet, a variant may come before the resolution: a crotchet or two quavers, consonant or not, by step or by leap.',
              'The suspension must not resolve on the second crotchet and then leave the resolution note: that shortens it.',
              'Off the first beat minims, crotchets and quavers may be dissonant only as passing or neighbour notes, by step and between consonances. A note tied forward must be consonant.',
              'Two dissonant crotchets in a row are allowed only when they fill a fourth by step, in one direction, between two consonances.',
              'A unison must not be ornamented with a neighbour note.',
            ],
          },
          {
            heading: 'Chords',
            items: [
              'The succession IV - V - IV is not allowed.',
              'The first bar, and a penultimate bar of crotchets, must hold one chord only; elsewhere at most two, of two crotchets each. The note on the first beat and consonances reached or left by leap count.',
              'Every voice must be consonant with the bass; against the bass the fourth is a dissonance.',
              'Two upper voices must be consonant or a perfect fourth apart; the tritone is allowed only in the diminished sixth chord, where the species voice may also leave it by leap. A passing or neighbour note between such intervals is allowed.',
              'The first chord must be the tonic chord, with the tonic in the bass.',
              'If the species voice is not the bass, its first note must be a unison, fifth or octave with the bass (with four voices also a third).',
              'If the species voice is the bass (it opens with a rest), the voice just above it must begin on the tonic.',
              'The last chord must be the tonic chord, with the tonic in the bass and only notes of the chord.',
              'The penultimate bar must be a complete dominant chord (root position or first inversion) or the leading-tone chord in first inversion; the notes of the species voice consonant with the bass may complete it across the bar.',
            ],
          },
          {
            heading: 'Motion between the voices',
            items: [
              'No two voices may move in parallel fifths or octaves.',
              'There must not be two fifths or two octaves in a row, not even by contrary motion.',
              'The outer voices must not reach a fifth or an octave by moving in the same direction. A voice that only leaps an octave on the same note does not count as moving.',
              'Two fifths, or two octaves, at a distance must be far enough apart: two minims or four crotchets, unless the second is off the first beat and is saved by contrary motion or by step. Those made by the variant notes between a suspension and its resolution do not count. With four voices two crotchets in between are enough, if the second is not on a first beat.',
              'A dissonant suspension in between must not be used to separate two fifths or two octaves.',
              'The voices must not go from a unison to an octave, or back, by similar or contrary motion (a voice that leaps an octave under a held note does not count).',
              'In the middle two voices must not be in unison on a first beat (with four voices, between tenor and bass it is only a suggestion).',
              'The voices must not cross in the first and last bar.',
              'Going from the V chord to the IV chord (the bass falls from the 5th to the 4th degree) with the leading tone in the upper voice, the leading tone must rise to the tonic (false tritone relation). In major, when the bass falls from the 4th to the 3rd degree, the upper voice must not move to the leading tone.',
              'A crossing of the voices must not give the impression of consecutive fifths or octaves between the highest and the lowest notes heard.',
              'A unison must not be reached from a minor second.',
              'With one florid voice, there must not be more than three thirds or three sixths in a row between the two voices in semibreves.',
            ],
          },
          {
            heading: 'Melody',
            items: [
              'The two quavers of a pair must move by step.',
              'Two leaps in the same direction must not together cover a seventh or a ninth.',
              'Only these melodic intervals may be used: major and minor seconds and thirds, perfect fourth and fifth, minor sixth (up or down) and octave. Augmented or diminished intervals, the major sixth, the seventh and leaps over an octave must not be used.',
              'Chromatic notes must not be used, except a chromatic lower neighbour note in crotchets (for example D C♯ D).',
              'The same minim, crotchet or quaver must not be repeated.',
              'The same rhythmic figure (the same note values, ties included) must not come back for more than two bars in a row.',
              'The fifth species is a mixture of the preceding ones: the bars that repeat the same prevailing value beyond the second in a row must not be more than half.',
              'Sequences must not be written: the same formula three times running, moved by the same interval each time in every voice.',
              'Inside a bar, four or more notes of the same chord must not be arpeggiated by leaps.',
            ],
          },
      ],
    },
    {
      heading: 'Suggestions',
      items: [
        DOTTED_MINIM_IT,
        'Take the leading tone to the tonic at the cadence.',
        'Take the second degree of the bass down to the tonic at the cadence (the top voice may rise to the third).',
        'Where an inner voice is involved, reach a fifth or octave by similar motion only with one of the two voices moving by step.',
        'Begin with a minim or crotchet rest.',
        'Use the 4-5 suspension with the counterpoint below with reserve.',
        'Do not leave quavers by leap.',
        'Do not follow two struck crotchets with an untied minim: the line limps (a first crotchet tied over from the bar before does not count, nor does it when another voice strikes the fourth crotchet).',
        'Do not use more than two quavers in a bar; four only split two and two.',
        'Do not use the same prevailing value for more than two bars in a row (a bar of minims that begins with a tied note is a syncopation and counts apart): better change it in the middle of a bar (for example a minim and two crotchets) than from one bar to the next.',
        'Avoid a passing or neighbour minim a minor second from a note of another voice (a ninth apart is fine; in crotchets it is acceptable).',
        'After a crotchet, avoid moving into the next bar by a leap of a third that goes on in the same direction (for example A B C D | F).',
        'In crotchets, use an octave leap that comes straight back to the same note very sparingly.',
        'Do not pass with a voice the note the neighbouring voice has just left.',
        'Do not let a crossing of the voices last more than a bar.',
        'Do not triple a note in the middle of the exercise.',
        'Do not double the fifth of a root-position chord (in a 6 chord any note may be doubled, the sixth best).',
        'Do not take the outer voices more than a seventeenth apart: close or moderately open harmony sounds better.',
        'Do not take two neighbouring upper voices more than an octave apart on more than a chord or two, and never more than a thirteenth.',
        'Use few fifths and octaves between the outer voices in the middle of the exercise, about one every four bars.',
        'Avoid a note of one voice being altered at once in the other (false relation).',
        'Raise the seventh that rises to the tonic in minor (it may stay natural if another voice has it natural in the same or a neighbouring bar), and let a raised sixth go on to the leading tone.',
        'Do not let the same figure (the same moves and rhythm) come three times in five bars.',
        'Avoid the IV chord straight after the V chord.',
        'Change direction after a leap of a fourth or more.',
        'Do not make two leaps in a row in the same direction (two thirds are allowed), nor more than two leaps in a row.',
        'Do not run through an augmented fourth or fifth in one direction, unless the line then goes on up a semitone (rising) or down a step (falling).',
        'Stay within an eleventh between the lowest and the highest note.',
        'Avoid repeating the same figure at once (the same notes in the same order): in crotchets two notes alternating twice in the same bar (C D C D) or a bar identical to the one before, while a small figure taken up again from one bar to the next is fine; in minims the third return to the same note (C D C D C) or a figure of three or four notes repeated straight away.',
        'Touch the highest note only once; repeating it as a decoration is allowed.',
      ],
    },
    {
      heading: 'Remarks',
      items: [
        'A unison off the first beat is tolerated.',
        'A dominant in root position at the cadence, the bass leaping to the tonic, is tolerated.',
        'With four voices, leaps not recovered or in a row are tolerated in the inner voices and the bass (only the soprano should avoid them).',
        'A brief crossing of the voices in the middle of the exercise is tolerated.',
        'The little-used resolution, touched on the second crotchet and struck again on the second half of the bar, is tolerated.',
        'Exceptionally, a syncopated minor seventh above the lowest voice may resolve only on the next bar, if the rest of its bar is decorated above it.',
      ],
    },
    { heading: 'Score', items: ['The shares of thirds and sixths and of contrary motion are counted between the outer voices.'] },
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
        heading: 'Shape of the exercise',
        items: [
          'The counterpoint has one semibreve for each note of the cantus firmus.',
        ],
      },
      {
        heading: 'Errors',
        items: [],
        groups: [
          {
            heading: 'Dissonances',
            items: [
              'The two voices must always be consonant: third, sixth, fifth, octave or unison. The fourth is a dissonance.',
            ],
          },
          {
            heading: 'Beginning, end and cadence',
            items: [
              'The first note must form a unison, fifth or octave with the cantus firmus.',
              'The last bar must have the tonic in both voices, at the unison or the octave.',
              'At the cadence the two voices must reach the tonic by step, one from the leading tone and the other from the second degree. Alternatively the bass may leap from the dominant to the tonic.',
            ],
          },
          {
            heading: 'Motion between the voices',
            items: [
              'The voices must not reach a fifth or an octave by moving in the same direction. A voice that only leaps an octave on the same note does not count as moving.',
              'There must not be two fifths or two octaves in a row, not even by contrary motion.',
              'The voices must not go from a unison to an octave, or back, by similar or contrary motion (a voice that leaps an octave under a held note does not count).',
              'The voices must form a unison only in the first or last bar.',
              'The voices must not cross in the first and last bar.',
              'Going from the V chord to the IV chord (the bass falls from the 5th to the 4th degree) with the leading tone in the upper voice, the leading tone must rise to the tonic (false tritone relation). In major, when the bass falls from the 4th to the 3rd degree, the upper voice must not move to the leading tone.',
              'There must not be more than three thirds or sixths in a row.',
            ],
          },
          {
            heading: 'Melody',
            items: [
              'Two leaps in the same direction must not together cover a major seventh or a ninth.',
              'Only these melodic intervals may be used: major and minor seconds and thirds, perfect fourth and fifth, minor sixth (up or down) and octave. Augmented or diminished intervals, the major sixth, the seventh and leaps over an octave must not be used.',
              'Chromatic notes must not be used.',
              'The same note must not be heard three times in a row.',
              'Sequences must not be written: the same formula three times running, moved by the same interval each time in every voice.',
            ],
          },
        ],
      },
      {
        heading: 'Suggestions',
        items: [
          'Use few fifths and octaves in the middle of the exercise, about one every four bars.',
          'Do not let a voice pass the note the other has just left.',
          'Do not let a crossing of the voices last more than a bar.',
          'Do not take the voices more than a seventeenth apart.',
          'Avoid a note of one voice being altered at once in the other (false relation).',
          'Raise the seventh that rises to the tonic in minor (it may stay natural if another voice has it natural in the same or a neighbouring bar), and let a raised sixth go on to the leading tone.',
          'Avoid, on the 2nd and 5th degrees, a sixth without its third after a chord holding the note that would be its fourth: it sounds like a six-four chord.',
          'Change direction after a leap of a fourth or more.',
          'Do not make two leaps in a row in the same direction (two thirds are allowed), nor more than two leaps in a row.',
          'Touch the highest note only once.',
          'Do not cover a minor seventh with two leaps in the same direction.',
          'Do not run through an augmented fourth or fifth in one direction, unless the line then goes on up a semitone (rising) or down a step (falling).',
          'Stay within an eleventh between the lowest and the highest note.',
        ],
      },
      {
        heading: 'Remarks',
        items: [
          'A brief crossing of the voices in the middle of the exercise is tolerated.',
        ],
      },
    ],
  },
  2: {
    title: 'Tonal counterpoint · 2nd species',
    summary: 'Two minims against every note of the cantus firmus. The first species rules apply, plus those of the weak beat.',
    sections: [
      {
        heading: 'Shape of the exercise',
        items: [
          'The counterpoint begins with a minim rest.',
          'Each bar has two minims; the last has a semibreve.',
        ],
      },
      {
        heading: 'Errors',
        items: [],
        groups: [
          {
            heading: 'Dissonances',
            items: [
              'On the first beat the two voices must be consonant.',
              'On the second beat a dissonance is allowed only as a passing or neighbour note: the voice must reach it and leave it by step.',
            ],
          },
          {
            heading: 'Beginning, end and cadence',
            items: [
              'The first note must form a unison, fifth or octave with the cantus firmus.',
              'The last bar must have the tonic in both voices, at the unison or the octave.',
              'At the cadence the two voices must reach the tonic by step, one from the leading tone and the other from the second degree. Alternatively the bass may leap from the dominant to the tonic.',
            ],
          },
          {
            heading: 'Motion between the voices',
            items: [
              'The voices must not reach a fifth or an octave by moving in the same direction. A voice that only leaps an octave on the same note does not count as moving.',
              'There must not be two fifths or two octaves in a row, not even by contrary motion.',
              'Two fifths, or two octaves, must have at least two minims between them. For fifths one is enough if the second falls on the second beat and is a passing note or comes by contrary motion.',
              'The voices must not go from a unison to an octave, or back, by similar or contrary motion (a voice that leaps an octave under a held note does not count).',
              'Except at the beginning and end, there must be no unison on a first beat.',
              'The voices must not cross in the first and last bar.',
              'Going from the V chord to the IV chord (the bass falls from the 5th to the 4th degree) with the leading tone in the upper voice, the leading tone must rise to the tonic (false tritone relation). In major, when the bass falls from the 4th to the 3rd degree, the upper voice must not move to the leading tone.',
              'There must not be more than three thirds or sixths in a row, counting every note (a third or sixth with another interval between does not continue the run).',
            ],
          },
          {
            heading: 'Melody',
            items: [
              'Only these melodic intervals may be used: major and minor seconds and thirds, perfect fourth and fifth, minor sixth (up or down) and octave. Augmented or diminished intervals, the major sixth, the seventh and leaps over an octave must not be used.',
              'Two leaps in the same direction must not together cover a seventh or a ninth.',
              'Chromatic notes must not be used.',
              'The same minim must not be repeated.',
              'Sequences must not be written: the same formula three times running, moved by the same interval each time in every voice.',
            ],
          },
        ],
      },
      {
        heading: 'Suggestions',
        items: [
          'Avoid a passing or neighbour minim a minor second from a note of the other voice (a ninth apart is fine; in crotchets it is acceptable).',
          'Use few fifths and octaves on first beats, about one every four bars.',
          'Do not let a voice pass the note the other has just left.',
          'Do not let a crossing of the voices last more than a bar.',
          'Do not take the voices more than a seventeenth apart.',
          'Avoid a note of one voice being altered at once in the other (false relation).',
          'Raise the seventh that rises to the tonic in minor (it may stay natural if another voice has it natural in the same or a neighbouring bar), and let a raised sixth go on to the leading tone.',
          'Avoid, on the 2nd and 5th degrees, a sixth without its third after a chord holding the note that would be its fourth: it sounds like a six-four chord.',
          'Change direction after a leap of a fourth or more.',
          'Do not make two leaps in a row in the same direction (two thirds are allowed), nor more than two leaps in a row.',
          'Touch the highest note only once.',
          'Do not run through an augmented fourth or fifth in one direction, unless the line then goes on up a semitone (rising) or down a step (falling).',
          'Stay within an eleventh between the lowest and the highest note.',
          'Avoid repeating the same figure at once (the same notes in the same order): in crotchets two notes alternating twice in the same bar (C D C D) or a bar identical to the one before, while a small figure taken up again from one bar to the next is fine; in minims the third return to the same note (C D C D C) or a figure of three or four notes repeated straight away.',
        ],
      },
      {
        heading: 'Remarks',
        items: [
          'A unison on the second beat is tolerated.',
          'A brief crossing of the voices in the middle of the exercise is tolerated.',
          'With the counterpoint above the cantus firmus, a tie from the second minim of the third-last bar to the first of the penultimate bar is tolerated. It is a suspension as in the fourth species: prepared by a consonance and, if dissonant (a seventh or a fourth), resolved by a step down. No other tie is allowed.',
        ],
      },
    ],
  },
  3: {
    title: 'Tonal counterpoint · 3rd species',
    summary: 'Four crotchets against every note of the cantus firmus.',
    sections: [
      {
        heading: 'Shape of the exercise',
        items: [
          'The counterpoint begins with a crotchet rest.',
          'Each bar has four crotchets; the last has a semibreve.',
        ],
      },
      {
        heading: 'Errors',
        items: [],
        groups: [
          {
            heading: 'Dissonances',
            items: [
              'On the first beat the two voices must be consonant.',
              'On the second, third and fourth crotchet a dissonance is allowed only as a passing or neighbour note: the voice must reach it and leave it by step, and the notes before and after must be consonant.',
              'Two dissonant crotchets in a row are allowed only when they fill a fourth by step, in one direction, between two consonances.',
              'A unison must not be ornamented with a neighbour note.',
            ],
          },
          {
            heading: 'Beginning, end and cadence',
            items: [
              'The first note must form a unison, fifth or octave with the cantus firmus.',
              'The last bar must have the tonic in both voices, at the unison or the octave.',
              'At the cadence the two voices must reach the tonic by step, one from the leading tone and the other from the second degree. Alternatively the bass may leap from the dominant to the tonic.',
            ],
          },
          {
            heading: 'Chords',
            items: [
              'The first bar, and a penultimate bar of crotchets, must hold one chord only; elsewhere at most two, of two crotchets each. The note on the first beat and consonances reached or left by leap count.',
            ],
          },
          {
            heading: 'Motion between the voices',
            items: [
              'The voices must not reach a fifth or an octave by moving in the same direction. A voice that only leaps an octave on the same note does not count as moving.',
              'There must not be two fifths or two octaves in a row, not even by contrary motion.',
              'Two fifths, or two octaves, must have at least four crotchets between them. In contrary motion one crotchet is enough, if the second is not on a first beat; for two fifths it is also enough that the second is a passing or neighbour note, again off the first beat. Two fifths both on the third crotchet of their bars are not allowed. A diminished fifth followed by a perfect fifth is saved by the notes between them, but the perfect fifth must not fall on a first beat.',
              'The voices must not go from a unison to an octave, or back, by similar or contrary motion (a voice that leaps an octave under a held note does not count).',
              'Except at the beginning and end, there must be no unison on a first beat.',
              'The voices must not cross in the first and last bar.',
              'Going from the V chord to the IV chord (the bass falls from the 5th to the 4th degree) with the leading tone in the upper voice, the leading tone must rise to the tonic (false tritone relation). In major, when the bass falls from the 4th to the 3rd degree, the upper voice must not move to the leading tone.',
              'There must not be more than three thirds or sixths in a row, counting every note (a third or sixth with another interval between does not continue the run).',
              'A unison must not be reached from a minor second.',
            ],
          },
          {
            heading: 'Melody',
            items: [
              'The minor sixth must stay within a bar, without crossing the barline.',
              'Only these melodic intervals may be used: major and minor seconds and thirds, perfect fourth and fifth, minor sixth (up or down) and octave. Augmented or diminished intervals, the major sixth, the seventh and leaps over an octave must not be used.',
              'Two leaps in the same direction must not together cover a seventh or a ninth.',
              'Chromatic notes must not be used, except a chromatic lower neighbour note in crotchets (for example D C♯ D).',
              'The same crotchet must not be repeated.',
              'Sequences must not be written: the same formula three times running, moved by the same interval each time in every voice.',
              'Inside a bar, four or more notes of the same chord must not be arpeggiated by leaps.',
            ],
          },
        ],
      },
      {
        heading: 'Suggestions',
        items: [
          'After a crotchet, avoid moving into the next bar by a leap of a third that goes on in the same direction (for example A B C D | F).',
          'In crotchets, use an octave leap that comes straight back to the same note very sparingly.',
          'Use few fifths and octaves on first beats, about one every four bars.',
          'Do not let a voice pass the note the other has just left.',
          'Do not let a crossing of the voices last more than a bar.',
          'Do not take the voices more than a seventeenth apart.',
          'Avoid a note of one voice being altered at once in the other (false relation).',
          'Raise the seventh that rises to the tonic in minor (it may stay natural if another voice has it natural in the same or a neighbouring bar), and let a raised sixth go on to the leading tone.',
          'Do not let the same figure (the same moves and rhythm) come three times in five bars.',
          'Avoid, on the 2nd and 5th degrees, a sixth without its third after a chord holding the note that would be its fourth: it sounds like a six-four chord.',
          'Change direction after a leap of a fourth or more.',
          'Do not make two leaps in a row in the same direction (two thirds are allowed), nor more than two leaps in a row.',
          'Touch the highest note only once; repeating it as a decoration is allowed.',
          'Do not run through an augmented fourth or fifth in one direction, unless the line then goes on up a semitone (rising) or down a step (falling).',
          'Stay within an eleventh between the lowest and the highest note.',
          'Avoid repeating the same figure at once (the same notes in the same order): in crotchets two notes alternating twice in the same bar (C D C D) or a bar identical to the one before, while a small figure taken up again from one bar to the next is fine; in minims the third return to the same note (C D C D C) or a figure of three or four notes repeated straight away.',
        ],
      },
      {
        heading: 'Remarks',
        items: [
          'A unison off the first beat is tolerated.',
          'A brief crossing of the voices in the middle of the exercise is tolerated.',
        ],
      },
    ],
  },
  4: {
    title: 'Tonal counterpoint · 4th species',
    summary: 'Syncopation: the second minim of each bar is tied to the first of the next. The held note may be dissonant (a suspension) if it is prepared and resolved.',
    sections: [
      {
        heading: 'Shape of the exercise',
        items: [
          'The counterpoint begins with a minim rest.',
          'Each bar has two minims, and the second is tied into the next bar.',
          'The last bar has a semibreve, which nothing is tied into.',
        ],
      },
      {
        heading: 'Errors',
        items: [],
        groups: [
          {
            heading: 'Dissonances',
            items: [
              'On the first beat a dissonance must be a suspension: a tied note, prepared by a consonance and resolved by falling a step onto a consonance.',
              'Suspensions must be 4-3, 7-6 or 9-8 with the counterpoint above, 2-3, 4-5 or 9-10 with the counterpoint below. 2-1 above and 7-8 below are not used.',
              'The second beat must be consonant; only where the syncopation is interrupted may it be a passing or neighbour note.',
            ],
          },
          {
            heading: 'Beginning, end and cadence',
            items: [
              'The first note must form a unison, fifth or octave with the cantus firmus.',
              'The last bar must have the tonic in both voices, at the unison or the octave.',
              'At the cadence the two voices must reach the tonic by step, one from the leading tone and the other from the second degree. Alternatively the bass may leap from the dominant to the tonic.',
              'When the cantus firmus allows it (the 2nd degree in the penultimate bar, with a tonic that can be prepared by a consonance), the penultimate bar must contain a dissonant suspension leading into the cadence.',
            ],
          },
          {
            heading: 'Motion between the voices',
            items: [
              'There must be no fifths or octaves on the second beats of two neighbouring bars. The exception is the 5-6 chain with the syncopated voice below (the sixth on the first beat gives the sense of two chords).',
              'With the syncopes removed no consecutive fifths or octaves may remain: after an interrupted syncopation, a dissonant suspension resolving to a fifth or octave must not follow the same interval, by similar motion, on the first beat of the bar before.',
              'The voices must not reach a fifth or an octave by moving in the same direction. A voice that only leaps an octave on the same note does not count as moving.',
              'There must not be two fifths or two octaves in a row, not even by contrary motion.',
              'The voices must not go from a unison to an octave, or back, by similar or contrary motion (a voice that leaps an octave under a held note does not count).',
              'Except at the beginning and end, there must be no unison on a first beat.',
              'The voices must not cross in the first and last bar.',
            ],
          },
          {
            heading: 'Melody',
            items: [
              'Only these melodic intervals may be used: major and minor seconds and thirds, perfect fourth and fifth, minor sixth (up or down) and octave. Augmented or diminished intervals, the major sixth, the seventh and leaps over an octave must not be used.',
              'Two leaps in the same direction must not together cover a seventh or a ninth.',
              'Chromatic notes must not be used.',
              'The syncopated note must not be repeated.',
              'The syncopation must not be missing in more than half of the bars that allow it: that would be a second-species counterpoint.',
              'Sequences must not be written: the same formula three times running, moved by the same interval each time in every voice.',
            ],
          },
        ],
      },
      {
        heading: 'Suggestions',
        items: [
          'Avoid a passing minim a minor second from a note of the other voice, in bars without a tie (a ninth apart is fine).',
          'Use the 4-5 suspension with the counterpoint below with reserve.',
          'Prefer dissonant syncopes: consonant ones should not be more than three fifths of the ties.',
          'Interrupt the syncopation only rarely, when there is no other way: every interruption costs.',
          'Use few fifths and octaves on second beats, about one every four bars.',
          'Do not let a voice pass the note the other has just left.',
          'Do not let a crossing of the voices last more than a bar.',
          'Do not take the voices more than a seventeenth apart.',
          'Avoid a note of one voice being altered at once in the other (false relation).',
          'Raise the seventh that rises to the tonic in minor (it may stay natural if another voice has it natural in the same or a neighbouring bar), and let a raised sixth go on to the leading tone.',
          'Avoid, on the 2nd and 5th degrees, a sixth without its third after a chord holding the note that would be its fourth: it sounds like a six-four chord.',
          'Change direction after a leap of a fourth or more.',
          'Do not make two leaps in a row in the same direction (two thirds are allowed), nor more than two leaps in a row.',
          'Touch the highest note only once.',
          'Do not run through an augmented fourth or fifth in one direction, unless the line then goes on up a semitone (rising) or down a step (falling).',
          'Stay within an eleventh between the lowest and the highest note.',
          'Avoid repeating the same figure at once (the same notes in the same order): in crotchets two notes alternating twice in the same bar (C D C D) or a bar identical to the one before, while a small figure taken up again from one bar to the next is fine; in minims the third return to the same note (C D C D C) or a figure of three or four notes repeated straight away.',
        ],
      },
      {
        heading: 'Remarks',
        items: [
          'An octave on the first beats of two neighbouring bars is tolerated, though weak (fifths are free).',
          'Fifths on the second beats of two neighbouring bars are tolerated when reached by contrary motion.',
          'A unison on the second beat is tolerated.',
          'A brief crossing of the voices in the middle of the exercise is tolerated.',
        ],
      },
    ],
  },
  5: {
    title: 'Tonal counterpoint · 5th species',
    summary: 'Florid counterpoint: minims, crotchets, quavers and ties. Each value follows the rules of its species.',
    sections: [
      {
        heading: 'Shape of the exercise',
        items: [
          'Each bar has two minims; a minim and two crotchets; two crotchets and a minim; or four crotchets.',
          'Two quavers may take the place of the second or fourth crotchet; both pairs in the same bar only with reserve (see the suggestions).',
          'A bar may also begin with a dotted minim, followed by a crotchet or two quavers (see the suggestions).',
          'The semibreve is used only in the last bar.',
        ],
      },
      {
        heading: 'Errors',
        items: [],
        groups: [
          {
            heading: 'Dissonances',
            items: [
              'On the first beat a dissonance must be a suspension of a second, fourth or seventh (not 2-1 above or 7-8 below), prepared by at least a minim and resolved by falling a step to a consonance on the second half of the bar. If the suspension lasts a crotchet, a variant may come before the resolution: a crotchet or two quavers, consonant or not, by step or by leap.',
              'The suspension must not resolve on the second crotchet and then leave the resolution note: that shortens it.',
              'Off the first beat minims, crotchets and quavers may be dissonant only as passing or neighbour notes, by step and between consonances. A note tied forward must be consonant.',
              'Two dissonant crotchets in a row are allowed only when they fill a fourth by step, in one direction, between two consonances.',
              'A unison must not be ornamented with a neighbour note.',
            ],
          },
          {
            heading: 'Beginning, end and cadence',
            items: [
              'The first note must form a unison, fifth or octave with the cantus firmus.',
              'The last bar must have the tonic in both voices, at the unison or the octave.',
              'At the cadence the two voices must reach the tonic by step, one from the leading tone and the other from the second degree. Alternatively the bass may leap from the dominant to the tonic.',
              'When the cantus firmus allows it (the 2nd degree in the penultimate bar, with a tonic that can be prepared by a consonance), the penultimate bar must contain a dissonant suspension leading into the cadence.',
            ],
          },
          {
            heading: 'Chords',
            items: [
              'The first bar, and a penultimate bar of crotchets, must hold one chord only; elsewhere at most two, of two crotchets each. The note on the first beat and consonances reached or left by leap count.',
            ],
          },
          {
            heading: 'Motion between the voices',
            items: [
              'The voices must not reach a fifth or an octave by moving in the same direction. A voice that only leaps an octave on the same note does not count as moving.',
              'There must not be two fifths or two octaves in a row, not even by contrary motion.',
              'Two fifths, or two octaves, at a distance must be far enough apart: two minims or four crotchets, unless the second is off the first beat and is saved by contrary motion or by step. Those made by the variant notes between a suspension and its resolution do not count.',
              'A dissonant suspension in between must not be used to separate two fifths or two octaves.',
              'The voices must not go from a unison to an octave, or back, by similar or contrary motion (a voice that leaps an octave under a held note does not count).',
              'Except at the beginning and end, there must be no unison on a first beat.',
              'The voices must not cross in the first and last bar.',
              'Going from the V chord to the IV chord (the bass falls from the 5th to the 4th degree) with the leading tone in the upper voice, the leading tone must rise to the tonic (false tritone relation). In major, when the bass falls from the 4th to the 3rd degree, the upper voice must not move to the leading tone.',
              'A unison must not be reached from a minor second.',
            ],
          },
          {
            heading: 'Melody',
            items: [
              'The two quavers of a pair must move by step.',
              'Only these melodic intervals may be used: major and minor seconds and thirds, perfect fourth and fifth, minor sixth (up or down) and octave. Augmented or diminished intervals, the major sixth, the seventh and leaps over an octave must not be used.',
              'Two leaps in the same direction must not together cover a seventh or a ninth.',
              'Chromatic notes must not be used, except a chromatic lower neighbour note in crotchets (for example D C♯ D).',
              'The same minim, crotchet or quaver must not be repeated.',
              'The same rhythmic figure (the same note values, ties included) must not come back for more than two bars in a row.',
              'The fifth species is a mixture of the preceding ones: the bars that repeat the same prevailing value beyond the second in a row must not be more than half.',
              'In two voices the dotted minim must not be used inside the bar.',
              'Sequences must not be written: the same formula three times running, moved by the same interval each time in every voice.',
              'Inside a bar, four or more notes of the same chord must not be arpeggiated by leaps.',
            ],
          },
        ],
      },
      {
        heading: 'Suggestions',
        items: [
          'Do not have more than three thirds or sixths in a row, counting every note.',
          'Begin with a minim or crotchet rest.',
          'Use the 4-5 suspension with the counterpoint below with reserve.',
          'Do not leave quavers by leap.',
          'Do not follow two struck crotchets with an untied minim: the line limps (a first crotchet tied over from the bar before does not count).',
          'Do not use more than two quavers in a bar; four only split two and two.',
          'Do not use the same prevailing value for more than two bars in a row (a bar of minims that begins with a tied note is a syncopation and counts apart): better change it in the middle of a bar (for example a minim and two crotchets) than from one bar to the next.',
          'Avoid a passing or neighbour minim a minor second from a note of the other voice (a ninth apart is fine; in crotchets it is acceptable).',
          'After a crotchet, avoid moving into the next bar by a leap of a third that goes on in the same direction (for example A B C D | F).',
          'In crotchets, use an octave leap that comes straight back to the same note very sparingly.',
          'Use few fifths and octaves on first beats, about one every four bars.',
          'Do not let a voice pass the note the other has just left.',
          'Do not let a crossing of the voices last more than a bar.',
          'Do not take the voices more than a seventeenth apart.',
          'Avoid a note of one voice being altered at once in the other (false relation).',
          'Raise the seventh that rises to the tonic in minor (it may stay natural if another voice has it natural in the same or a neighbouring bar), and let a raised sixth go on to the leading tone.',
          'Do not let the same figure (the same moves and rhythm) come three times in five bars.',
          'Avoid, on the 2nd and 5th degrees, a sixth without its third after a chord holding the note that would be its fourth: it sounds like a six-four chord.',
          'Change direction after a leap of a fourth or more.',
          'Do not make two leaps in a row in the same direction (two thirds are allowed), nor more than two leaps in a row.',
          'Touch the highest note only once; repeating it as a decoration is allowed.',
          'Do not run through an augmented fourth or fifth in one direction, unless the line then goes on up a semitone (rising) or down a step (falling).',
          'Stay within an eleventh between the lowest and the highest note.',
          'Avoid repeating the same figure at once (the same notes in the same order): in crotchets two notes alternating twice in the same bar (C D C D) or a bar identical to the one before, while a small figure taken up again from one bar to the next is fine; in minims the third return to the same note (C D C D C) or a figure of three or four notes repeated straight away.',
        ],
      },
      {
        heading: 'Remarks',
        items: [
          'A unison off the first beat is tolerated.',
          'A brief crossing of the voices in the middle of the exercise is tolerated.',
          'The little-used resolution, touched on the second crotchet and struck again on the second half of the bar, is tolerated.',
          'Exceptionally, a syncopated minor seventh above the bass may resolve only on the next bar, if the rest of its bar is decorated above it.',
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
        'The canon lasts 8 to 14 bars. The last bar is a semibreve in both voices and the canon ends on an octave or a unison on the tonic (a third above the tonic is tolerated too).',
        'The values are those of florid counterpoint: minims, crotchets, pairs of quavers and ties, as in tonal fifth species. The follower has the same values as the leader, except in augmentation and diminution.',
      ],
    },
    {
      heading: 'The three-voice canon',
      items: [
        'In the menu, under “Three voices”, the “Canon” button opens the three-voice canon: the leader and two followers that imitate it, one after the other. “First answer’s interval” and “First answer enters” are for the first follower, “Second answer’s interval” and “Second answer enters” for the second; entries are always on whole bars, and the second comes after the first.',
        'You write as in the two-voice canon: only the leader (and the free parts); the two followers appear on their own staves. Accidentals are changed on each follower. The voices are ordered by height, from the top down, by the intervals you chose. The free coda can last 1 to 4 bars.',
        'The check looks at the faithful copy, the rules of every pair of voices and the chords of the three voices: the rules are in the lists below.',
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
      heading: 'The infinite canon',
      items: [
        'With “Infinite canon: Yes” the canon has no end: when the leader reaches the end of its melody it begins again, and so does every follower. It can be chosen with two, three or four voices, in similar or contrary motion, with entries on whole bars and no cantus firmus.',
        'You write only the leader: its last bars, as many as the last follower waits, are its beginning again and write themselves. The repeat signs show the part that goes round, from the last entry to the end. “Listen” plays it several times, until you press stop.',
        'There is no coda, no cadence and no semibreve at the end. What needs care instead is the return: the last note of the leader must go well with its first, in the melody and against the other voices. “Check” listens to that passage too.',
      ],
    },
    {
      heading: 'The canon in three',
      items: [
        'With “Metre: 3/4” every bar has three crotchets and only the first is strong. It can be chosen with two, three or four voices and for every type of canon, but not with a cantus firmus, which is in semibreves. Changing the metre empties the sheet (“Undo” brings it back).',
        'A bar may hold a dotted minim, a minim and another beat, a dotted crotchet with its quaver, a quaver, a crotchet and a quaver, crotchets and pairs of quavers. The last bar is a dotted minim. A note that reaches the end of the bar may be tied to the next bar; rests last a crotchet or a whole bar.',
        'The rules are the same, but the crotchet takes the place that the minim has in four, and the quaver that of the crotchet: on the first beat the voices are consonant, or there is a prepared suspension that falls by step; on the second and third beats a dissonance may be a passing note.',
        'The followers enter after one or more whole bars. In counter-time the follower enters on the second or third beat.',
      ],
    },
    {
      heading: 'How to use the screen, step by step',
      items: [
        '1. At the top there is “Canon settings” (tap it to open). To begin you can leave what is there: similar motion, the follower an octave below, tonal, entry after 1 bar, 10 bars, 1 bar of coda. Every setting is explained in the next section.',
        '2. Below are the two staves: on the leader’s staff the dashed circles are the empty cells. Choose the value (semibreve, minim, crotchet, quaver) in the row of values and tap the staff at the line or space you want: the note goes in the nearest cell, spelled as the key requires, and a short sound plays. The “Tie” button ties the last note of a bar to the first of the next where that is allowed.',
        'The button with the rest writes a rest of the chosen value (crotchet, minim or whole bar) in the selected cell: the follower repeats it. A rest lets the entry of a voice be heard, or lets the line breathe; it is cleared like a note.',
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
        'The cadence: the penultimate sonority has the leading tone (raised in minor) in one voice and the 2nd degree in the other, both going to the final tonic, by step. Any other form of the dominant chord that resolves is good too: the bass leaping from the dominant to the tonic, or rising from the leading tone, while the other voice has the leading tone, the 2nd or the 4th degree. With only one bar of coda the follower reaches the penultimate bar still imitating: as a rule its last imitated note must be the 2nd degree or the leading tone, and the other voice supplies the other note. If you cannot manage it, change the leader note that this answer corresponds to.',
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
      heading: 'How to fix the most common mistakes',
      items: [
        'Dissonance between two notes struck together: in a canon the new note of the leader sounds against an old note of the follower. As you write, look at what the follower is singing at that moment and choose a third, a sixth, a fifth or an octave for the supporting points; join the other notes by step, as passing notes.',
        'Dissonance on the strong beat with held notes: check that the held note was consonant when it was struck, that it is a second, fourth or seventh and that the other voice steps down onto a consonance; if that is not possible, change the note or the value.',
        'Parallel fifths or octaves between leader and follower: change one of the two notes, usually the second, so that the interval becomes a third or a sixth.',
        'The cadence: look at the penultimate bar; the simplest one has the leading tone in one voice and the 2nd degree in the other, both going to the tonic by step. If the follower’s imitated note is already one of the two, put the other in the leader; otherwise change the leader note that determines it. In minor raise the leading tone with the ♯ button.',
        'In minor, raised 6th and 7th: use the raised 7th only to rise to the tonic and the raised 6th only to rise to the raised 7th; elsewhere use the natural notes. In the tonal answer the program does it by itself where needed.',
        'A message about the follower that the leader does not have (for example an augmented fourth) comes from the transposition: alter it (see above) or change the leader at that point.',
        'Too many suggestions: they often come from a leader with too many leaps or repeated notes; a more singable leader, by step and with few unrecovered leaps, gives fewer suggestions in the follower too.',
        'Structure error: check that every bar is a fifth-species figure and that no note or tie crosses the dashed marks.',
      ],
    },
  ],
  rules: [
    {
      heading: 'Shape of the exercise',
      items: [
        'You write the leader and the free parts; the imitated notes of the follower appear by themselves.',
        'The note values are the florid ones: minims, crotchets, pairs of quavers and ties.',
        'The canon lasts 8 to 14 bars; the last bar is a semibreve in every voice.',
        'The follower does not start before its entry.',
      ],
    },
    {
      heading: 'Errors',
      items: [],
      groups: [
        {
          heading: 'Structure',
          items: [
            'Every bar of the leader and of the free parts must be a figure of the fifth species.',
            'The rests of the leader and of the free parts last a crotchet, a minim or a bar. Every voice must sing at the end of the penultimate bar, and the last bar has no rests.',
            'Once the canon has begun, the voices must not all be silent together.',
            'The opening rest of the leader must not be longer than a bar; inside its line a voice must not be silent for more than two and a half bars.',
            'No note or tie of the leader may cross the end-of-imitation mark or, in a retrograde canon, the end of a stretch.',
            'In a diminution the imitated part of the leader must have no quavers.',
            'In the imitated part of the follower only the accidentals may be changed.',
          ],
        },
        {
          heading: 'Dissonances',
          items: [
            'Two notes that begin together must be consonant (a fourth against the bass is a dissonance), except off the first beat when the voices move in contrary motion and the faster one (or both, with equal values) goes by step.',
            'On the first beat a dissonance with a held note must be a suspension of a second, fourth or seventh (not 2-1 above nor 7-8 below), prepared on a consonance and resolved by a step down; other notes may come between the held note and the resolution, as long as the resolution arrives within the bar.',
            'Off the first beat a note struck against a held one may be dissonant only as a passing or neighbour note, by step and between consonances (two passing quavers in a row are allowed).',
            'Two dissonant crotchets in a row are allowed only when they fill a fourth by step, in one direction, between two consonances.',
          ],
        },
        {
          heading: 'Beginning, end and cadence',
          items: [
            'The leader must begin on the 1st, 3rd or 5th degree.',
            'The last note must be the tonic in every voice (with two voices, at the unison or the octave; a third above the tonic is tolerated).',
            'With two voices the penultimate sonority must be a dominant that resolves: the lower voice reaches the tonic from the second degree, from the leading tone or by a leap from the dominant; in the other voice the leading tone rises to the tonic, the second degree moves by step, the fourth falls to the third.',
          ],
        },
        {
          heading: 'Chords',
          items: [
            'With three or four voices, once all have entered, every voice must be consonant with the bass; two upper voices may be a perfect fourth apart, and the tritone is allowed only in the diminished 6 chord.',
            'With three or four voices the penultimate bar must be a complete dominant chord (root position or first inversion, also with its seventh) or the leading-tone chord in first inversion, and the last chord must be the tonic, with the tonic in the bass (in minor its third may be raised).',
          ],
        },
        {
          heading: 'Motion between the voices',
          items: [
            'Two voices must not move in parallel fifths or octaves, not even by contrary motion, nor once a suspension between them is taken away (with three and four voices this last case counts only with the bass).',
            'Two fifths, or two octaves, in similar motion with one note between them are errors when one of the two falls on a first beat; with two notes between, they are errors when one falls on a first beat and one is reached by leap. A whole bar apart they are free.',
            'On a first beat two voices must not reach a fifth or an octave moving in the same direction (with three or four voices: the outer voices).',
            'The voices must not go from a unison to an octave or the reverse, by similar or contrary motion (a voice that leaps an octave under a held note does not count).',
            'A crossing of the voices must not make two consecutive fifths or octaves heard between the highest and the lowest note.',
            'The voices must not cross in the first and last bar.',
          ],
        },
        {
          heading: 'Melody',
          items: [
            'Only these melodic intervals may be used: major and minor seconds and thirds, perfect fourth and fifth, minor sixth (up or down) and octave; the major sixth is only a suggestion. Augmented or diminished intervals, the seventh and leaps over an octave must not be used (a diminished leap that arises only in the follower is a suggestion).',
            'The two quavers of a pair must move by step.',
            'Chromatic notes must not be used, except a chromatic lower neighbour note in crotchets (for example D C♯ D).',
          ],
        },
      ],
    },
    {
      heading: 'Suggestions',
      items: [
        'Raise the seventh that rises to the tonic in minor (it may stay natural if another voice has it natural in the same or a neighbouring bar), and let a raised sixth go on to the leading tone.',
        'Avoid a unison on a first beat in the middle of the canon.',
        'Going from the V chord to the IV chord (the bass falls from the 5th to the 4th degree), take the leading tone of the upper voice up to the tonic; in major, when the bass falls from the 4th to the 3rd degree, do not take the upper voice to the leading tone (false tritone relation).',
        'Avoid repeating the same minim, crotchet or quaver (after a rest it is free).',
        'In the leader, avoid the same rhythmic figure (the same values, ties included) for more than two bars in a row.',
        'When two voices strike a tritone together, resolve it by step in both voices: the diminished fifth closes, the augmented fourth opens.',
        'Change direction after a leap of a fourth or more.',
        'Do not make two leaps in a row the same way (two thirds are fine), nor more than two leaps in a row.',
        'Reach the highest note only once; repeating it to decorate it is fine.',
        'Do not span a seventh or ninth with two leaps the same way, nor an augmented fourth or fifth in one direction, unless the line then goes on up a semitone (rising) or down a step (falling).',
        'Keep within an eleventh between the lowest and highest note.',
        'Do not follow two crotchets with an untied minim: the line limps.',
        'Do not leave quavers by leap.',
        'Avoid a passing or neighbour minim a minor second from a note of another voice (a ninth apart is fine; in crotchets it is acceptable).',
        'After a crotchet, avoid moving into the next bar by a leap of a third that goes on in the same direction (for example A B C D | F).',
        'In the leader, do not use the same prevailing value for more than two bars running (a bar of minims that begins with a tied note is a syncopation and counts apart): better change it in the middle of a bar than from one bar to the next.',
        'Also avoid hidden fifths and octaves off the first beat, and two fifths or octaves off the first beat with one note between.',
        'Do not let a crossing of the voices last more than a bar.',
        'Do not let a voice pass the note that the neighbouring voice has just left.',
        'Avoid a note of one voice being altered at once in the other (false relation).',
        'Do not have the same interval (third or sixth) more than three times in a row.',
        'With two voices, keep them within a seventeenth and use few fifths and octaves on first beats.',
        'With three or four voices, do not triple a note or double the fifth of a root-position chord, keep the outer voices within a seventeenth and neighbouring upper voices within an octave, apart from a chord or two.',
        'With three or four voices, reach a fifth or octave by similar motion with an inner voice only if one of the two moves by step.',
      ],
    },
    {
      heading: 'Remarks',
      items: [
        'An accidental you change in the follower is tolerated: no penalty.',
        'A unison off the first beat is tolerated.',
        'A 4-5 suspension with the held voice below is tolerated.',
        'Repeating the note that forms the suspension instead of tying it, to prolong the imitation, is tolerated.',
        'A suspension resolved after the middle of the bar, with other notes between, is tolerated.',
        'With two voices, closing on a third above the tonic is tolerated.',
        'A short crossing of the voices in the middle of the canon is tolerated (in canons at the unison and the second, always).',
        'With three or four voices a root-position dominant in the cadence, the bass leaping to the tonic, is tolerated.',
      ],
    },
    {
      heading: 'Score',
      items: [
        'Each error takes away 38 points, each suggestion 4 (the same one repeated within a bar is paid once); remarks do not change the score.',
        'If thirds and sixths are less than half of the intervals between the voices, or contrary and oblique motion together are below 40%, up to 15 points each are lost, in proportion. Only the points where both voices sound count.',
        'The exercise is passed with at least 60 points out of 100: one error alone still passes, one error plus a suggestion does not.',
        'A flaw of the leader that the follower repeats is reported and paid only once.',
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
    'Dubois allows modulation only to the neighbouring keys. Here the cantus firmus goes, in major, to the dominant, the subdominant or the relative minor; in minor, to the relative major or the dominant minor. The setting is off at first and "New cantus firmus" does not change it.',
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
  summary: 'Each voice you write has its own species (first, second, third, fourth or fifth) over or under a cantus firmus; two voices move, in two different species or both florid (fifth species), as in the mixtures Dubois describes. Write the voices yourself and press "Check"; "Show solution" writes one.',
  sections: [
    {
      heading: 'How to use it',
      items: [
        'For each voice you write, choose its species. Two voices move, in two different species or both florid; the others stay in semibreves (first species). If you pick a combination that is not among these, the program changes another voice to keep to them.',
        'Each voice has the rhythm of its own species: in the second, third and fourth species the voice opens with a rest that the program writes for you; in the fifth you choose the note values.',
        'Changing the species of a voice writes the exercise again: the cantus firmus stays, the notes of that voice do not.',
        'These rules are a proposal to be reviewed: Dubois gives few new rules for mixtures, and the program applies those of the single species together.',
      ],
    },
  ],
  rules: [
    {
      heading: 'Shape of the exercise',
      items: [
        'Two written voices move, in two different species or both florid; the others are in semibreves.',
        'Each voice has the rhythm of its own species.',
        'In a florid voice a bar may begin with a dotted minim, followed by a crotchet or two quavers: against a voice that moves it is good.',
        'With two florid voices, one of them may hold a semibreve in a bar, but not in two bars in a row.',
        'With four voices, two fifths or two octaves are free when the chord changes in between, or when at least two crotchets lie between them and the second is not on a first beat.',
        'With two florid voices, there must not be more than three thirds or three sixths in a row between them (with four voices it is tolerated).',
        'A voice that enters after a whole bar of rest need not begin on any particular degree.',
        'Inside a bar, between two notes, a florid voice may have a crotchet rest on the first or third beat (Dubois uses it).',
        'Two fifths or two octaves a whole bar apart, the second off the first beat, are tolerated.',
        'With a voice in syncopes: a fifth or an octave made with its held note does not count against the next one; a direct fifth between the two lower voices is tolerated; in the penultimate bar the chord may change at the half, where the syncope resolves.',
        'The chord of each bar is judged with every moving voice reduced to its chord note.',
      ],
    },
    {
      heading: 'Errors',
      items: [],
      groups: [
        {
          heading: 'Mixed species',
          items: [
            'Each moving voice must follow the rules of its own species, against the still voices and in its own line (see the species pages).',
            'Between the two moving voices a dissonance struck by both at once must not be a second, and is allowed only by contrary motion with the faster voice moving by step, or between two passing notes; on the first beat a dissonance must be a prepared, resolved suspension; elsewhere only a passing or neighbour note.',
          ],
        },
        ...THEORY_TONAL_MULTI_SPECIES5_IT.sections.find((section) => section.heading === 'Errors')!.groups!,
      ],
    },
    { ...THEORY_TONAL_MULTI_SPECIES5_IT.sections.find((section) => section.heading === 'Suggestions')!, items: THEORY_TONAL_MULTI_SPECIES5_IT.sections.find((section) => section.heading === 'Suggestions')!.items.filter((item) => item !== DOTTED_MINIM_IT) },
    THEORY_TONAL_MULTI_SPECIES5_IT.sections.find((section) => section.heading === 'Remarks')!,
    THEORY_TONAL_MULTI_SPECIES5_IT.sections.find((section) => section.heading === 'Score')!,
  ],
};
