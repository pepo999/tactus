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
    'You write a melody, the leader; the follower imitates it after a delay and at a chosen interval. Press “Generate” to write the follower, then “Check”: the check looks at the faithful copy and, together, at the counterpoint between the two voices. Here are all the rules and their exceptions, by topic.',
  sections: [
    {
      heading: 'What a canon is',
      items: [
        'A canon is a melody imitated by a second voice, note for note, while the first goes on. The first voice is the leader, the second the follower.',
        'The canon lasts 8 to 14 bars; the last bar is a semibreve in both voices and the canon ends on an octave or a unison on the tonic.',
        'Two levels of note values: semibreves (one note per bar) or florid (minims, crotchets, pairs of quavers and ties, as in tonal fifth species). The follower has the same values as the leader, except in augmentation and diminution.',
      ],
    },
    {
      heading: 'The leader and the follower',
      items: [
        'You write the leader: it starts on the 1st, 3rd or 5th degree of the scale (otherwise it is an error) and has no rests.',
        'The follower enters after the chosen delay and imitates the leader; until then it rests. You do not write it: the program writes it when you press “Generate”.',
        'If you change the leader or the settings the follower is out of date: “Check” stays off until you press “Generate” again.',
        'A leader note that the follower cannot imitate (it would need a double accidental) is flagged, and the follower is not written until you change it.',
      ],
    },
    {
      heading: 'The delay',
      items: [
        'The delay is counted in minims: one minim, one bar, two bars… The follower enters after that time.',
        'With a delay of half a bar (a minim) the follower enters on the weak beat: the two voices move at different times and suspensions and passing notes appear that must be checked.',
        'The delay cannot be longer than the imitated part of the leader, and the imitated part must be at least three bars: setups that do not allow it are not offered.',
      ],
    },
    {
      heading: 'The interval, tonal and real answers',
      items: [
        'The follower sits at an interval from the leader, above or below: unison, second, … octave. The interval is counted in scale steps.',
        'Tonal answer: every note moves by the same number of scale steps. The quality of the intervals may change (a perfect fourth may become augmented): that is exactly what you learn, and the check reports it on the follower as for any melody.',
        'Real answer: every note moves by the same number of semitones, so the intervals stay identical and the follower may leave the key (accidentals are needed). The interval has the size it has in the scale of the key (in major a major third, in minor a minor third).',
        'In minor the tonal answer does not copy the leader’s raised notes (6th and 7th): it answers them with natural notes, then raises by itself the 7th degree that rises to the tonic and the 6th that rises to a raised 7th.',
      ],
    },
    {
      heading: 'By contrary motion (inversion)',
      items: [
        'The follower turns the leader’s motion upside down: where the leader rises the follower falls by the same number of steps, around an axis.',
        'Three axes: 1st (the tonic is answered by the tonic; fourth and fifth exchange), 3rd (the tonic is answered by the mediant; in major it is the exact mirror of the scale), 5th (the tonic is answered by the dominant; the third stays put, the most used scheme).',
        'The follower sits above or below the leader: its first note is the one nearest, in the chosen direction, to the degree that answers the leader’s first note.',
        'An accidental of the leader is inverted too: a raised note that leans up becomes a lowered note that leans down.',
      ],
    },
    {
      heading: 'Retrograde (crab canon)',
      items: [
        'The follower plays the leader backwards, from the last note to the first, each with its own length. With no delay the two voices start together and cover the same stretch (the classic crab canon).',
        'It can be combined with an interval and with inversion. The rules are the same: the check looks at the intervals that arise where the two directions meet.',
        'With only one free bar at the end the cadence can be reached only in a few cases: that is why some setups are offered with two free bars.',
      ],
    },
    {
      heading: 'Augmentation',
      items: [
        'The follower’s notes last twice as long: a semibreve becomes two tied semibreves. The whole canon has the fixed length, so the leader is imitated only in the first part; the final part is free.',
        'On the sheet a dashed mark shows where the imitated part ends.',
      ],
    },
    {
      heading: 'Diminution',
      items: [
        'The follower’s notes last half as long: the follower runs twice as fast and could reach a note the leader has not yet sung. So the delay must be at least half of the imitated part (setups that do not respect it are not offered).',
        'In diminution the leader cannot use quavers (the follower would have notes that are too short): a quaver in the leader is a structure error.',
      ],
    },
    {
      heading: 'The free parts',
      items: [
        'The last part of the leader, as long as the delay, has no note to imitate: it is free. The follower too has a free stretch at the end. On top of that there is the coda: 0 to 2 final bars, free in both voices.',
        'You write the free parts, with the values allowed for that level, and the rules of counterpoint apply. On the sheet, dashed marks show where a voice stops imitating.',
        'A value that crosses one of those marks, or a rhythm that is not allowed in the free parts, is a structure error: in that case the check looks at nothing else.',
      ],
    },
    {
      heading: 'Dissonance',
      items: [
        'Two notes that start together are consonant (the fourth is a dissonance). A dissonance between two notes struck together is an error.',
        'On the strong beat one voice may hold a dissonant note while the other strikes: it is a suspension, allowed if the note was consonant when it was struck and it resolves by a step down onto a consonance. Unusual forms (9-8 above, 2-1 above, 4-5 below) are suggestions; a 7-8 with the held voice below is an error.',
        'Off the strong beat a dissonance struck against a held note is allowed as a passing note (a minim only on the weak half; a crotchet also as a neighbour note or the cambiata; a quaver by step in and out). A dissonance that lasts longer than the time left until the other voice’s next note is never a passing note.',
      ],
    },
    {
      heading: 'Fifths, octaves and motion between the voices',
      items: [
        'Parallel or contrary-motion fifths and octaves, and hidden ones (reached by similar motion by two notes struck together) are errors; the final octave of the cadence is the exception.',
        'The same fifths or octaves on consecutive strong beats, a unison going to an octave and a unison in the middle of the canon follow the rules of tonal counterpoint; a held unison, or one left by step, is free.',
        'Voice crossing: a suggestion, counted once for each crossed stretch; in canons at the unison and the second it is only a remark, because it cannot be avoided there. Overlap: a suggestion.',
        'Suggestions: voices more than a tenth apart, more than three thirds or sixths in a row, leaps at the same point in both voices, a chromatic cross relation between the voices, too many perfect consonances in the middle.',
        'The final cadence is that of tonal counterpoint: the leading tone (raised in minor) and the 2nd degree rise and fall by step to the tonic; the V-I form is a remark.',
      ],
    },
    {
      heading: 'The melodies',
      items: [
        'The melodic rules apply to the leader and to the free parts: forbidden leaps (sixths allowed), a single highest point, repeated notes, leap recovery, consecutive leaps; at the florid level also the quaver and note-value rules of the fifth species.',
        'The imitated follower is judged only once: if a fault of the leader is repeated in the follower, it is reported on the leader and the two notes are coloured together, with a single penalty.',
        'If the tonal answer creates a fault that the leader did not have (for example an augmented fourth), the check reports it separately on the follower.',
      ],
    },
    {
      heading: 'The follower’s accidentals',
      items: [
        'After “Generate” you can change the accidentals of the follower’s notes with the sharp, natural and flat buttons: it serves to correct an interval that the tonal answer made augmented or diminished.',
        'Every accidental you change is a remark (“the answer is altered here”): no penalty, in any number. The notes you altered are then judged like any other note.',
        'The notes of the imitated follower cannot be moved or changed in value: if they differ from the computed answer it is a structure error.',
      ],
    },
    {
      heading: 'The score',
      items: [
        'Each error takes away 38 points, each suggestion 4; remarks do not change the score.',
        'If thirds and sixths are less than half of the intervals between the voices, or contrary motion is under 40%, up to 15 points each are lost, in proportion. Only the points where both voices sound count.',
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
