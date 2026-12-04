/**
 * Examples from J. J. Fux, Gradus ad Parnassum (Vienna, 1725), used as test fixtures.
 *
 * Transcribed from the Latin first edition (IMSLP 286170); page numbers refer to it.
 * Cross-checked with the interval figures Fux prints under each example, and
 * with the English abridgement "Practical Rules for Learning Composition"
 * (London, c. 1791; IMSLP 370587) for the Dorian examples.
 *
 * Pupil examples are the ones Joseph writes with mistakes, before Aloysius
 * corrects them: the wrong notes are as printed, the rest is the corrected text.
 */
import {
  cantusFirmus,
  counterpoint,
  exercise,
  modal,
  parseEvents,
  type Exercise,
  type Mode,
  type Source,
} from '../../core';
import type { RuleId } from '../types';

/** "D4 F4" -> "D4:1 F4:1" (all semibreves). */
export function semibreves(pitches: string): string {
  return pitches
    .trim()
    .split(/\s+/)
    .map((p) => `${p}:1`)
    .join(' ');
}

/** Fux's cantus firmi for first species (pp. 47-55). */
export const CANTUS: Readonly<Record<Exclude<Mode, 'ionian'>, string>> = {
  dorian: 'D4 F4 E4 D4 G4 F4 A4 G4 F4 E4 D4',
  phrygian: 'E4 C4 D4 C4 A3 A4 G4 E4 F4 E4',
  lydian: 'F3 G3 A3 F3 D3 E3 F3 C4 A3 F3 G3 F3',
  mixolydian: 'G3 C4 B3 G3 C4 E4 D4 G4 E4 C4 D4 B3 A3 G3',
  aeolian: 'A3 C4 B3 D4 C4 E4 F4 E4 D4 C4 B3 A3',
};

export const DORIAN_CANTUS = CANTUS.dorian;

function species1(
  mode: Exclude<Mode, 'ionian'>,
  position: 'above' | 'below',
  counterpointPitches: string,
  page: number,
  note = '',
): Exercise {
  const cp = counterpoint(1, parseEvents(semibreves(counterpointPitches)));
  const cf = cantusFirmus(parseEvents(semibreves(CANTUS[mode])));
  const source: Source = {
    kind: 'published',
    author: 'J. J. Fux',
    work: 'Gradus ad Parnassum (1725)',
    location: `p. ${page}: first species, ${mode}, counterpoint ${position}${note}`,
  };
  return exercise({
    tonality: modal(mode),
    voices: position === 'above' ? [cp, cf] : [cf, cp],
    source,
  });
}

export const dorianSpecies1Above = species1('dorian', 'above', 'A4 A4 G4 A4 B4 C5 C5 B4 D5 C#5 D5', 47);
export const dorianSpecies1Below = species1('dorian', 'below', 'D3 D3 A3 F3 E3 D3 F3 C4 D4 C#4 D4', 48);

/** Fux's correct first-species solutions (Fux gives no Ionian example here). */
export const fuxSpecies1: readonly { readonly name: string; readonly exercise: Exercise }[] = [
  { name: 'dorian above', exercise: dorianSpecies1Above },
  { name: 'dorian below', exercise: dorianSpecies1Below },
  { name: 'phrygian above', exercise: species1('phrygian', 'above', 'B4 C5 F4 G4 A4 C5 B4 E5 D5 E5', 51) },
  { name: 'phrygian below', exercise: species1('phrygian', 'below', 'E3 A3 D3 E3 F3 F3 C4 C4 D4 E4', 51, ' (corrected)') },
  { name: 'lydian above', exercise: species1('lydian', 'above', 'F4 E4 C4 F4 F4 G4 A4 G4 C4 F4 E4 F4', 52) },
  { name: 'lydian below', exercise: species1('lydian', 'below', 'F3 E3 F3 A3 Bb3 G3 A3 E3 F3 D3 E3 F3', 52) },
  {
    name: 'mixolydian above',
    exercise: species1('mixolydian', 'above', 'G4 E4 D4 G4 G4 G4 A4 B4 G4 C5 A4 G4 F#4 G4', 53, ' (corrected)'),
  },
  {
    name: 'mixolydian below',
    exercise: species1('mixolydian', 'below', 'G3 A3 G3 E3 E3 C3 G3 B3 C4 A3 F#3 G3 F#3 G3', 54),
  },
  { name: 'aeolian above', exercise: species1('aeolian', 'above', 'A4 E4 G4 F4 E4 C5 A4 B4 B4 A4 G#4 A4', 55) },
  { name: 'aeolian below', exercise: species1('aeolian', 'below', 'A3 A3 G3 F3 E3 E3 D3 C3 G3 A3 G#3 A3', 55) },
];

/**
 * Second species. The pitches are derived from the cantus firmus and the interval
 * figures Fux prints under every note, which were read from the scan (Latin
 * edition, pp. 59-60).
 */
function species2(
  mode: Exclude<Mode, 'ionian'>,
  position: 'above' | 'below',
  counterpointEvents: string,
  page: number,
): Exercise {
  const cp = counterpoint(2, parseEvents(counterpointEvents));
  const cf = cantusFirmus(parseEvents(semibreves(CANTUS[mode])));
  return exercise({
    tonality: modal(mode),
    voices: position === 'above' ? [cp, cf] : [cf, cp],
    source: {
      kind: 'published',
      author: 'J. J. Fux',
      work: 'Gradus ad Parnassum (1725)',
      location: `p. ${page}: second species, ${mode}, counterpoint ${position}`,
    },
  });
}

export const fuxSpecies2: readonly { readonly name: string; readonly exercise: Exercise }[] = [
  {
    name: 'dorian above',
    exercise: species2(
      'dorian',
      'above',
      'A4:1/2 D5:1/2 A4:1/2 B4:1/2 C5:1/2 G4:1/2 A4:1/2 D5:1/2 B4:1/2 C5:1/2 D5:1/2 A4:1/2 ' +
        'C5:1/2 D5:1/2 E5:1/2 B4:1/2 D5:1/2 A4:1/2 B4:1/2 C#5:1/2 D5:1',
      59,
    ),
  },
  {
    name: 'dorian below',
    exercise: species2(
      'dorian',
      'below',
      'R:1/2 D3:1/2 D4:1/2 A3:1/2 C4:1/2 A3:1/2 B3:1/2 A3:1/2 G3:1/2 B3:1/2 D4:1/2 E4:1/2 ' +
        'F4:1/2 C4:1/2 E4:1/2 B3:1/2 D4:1/2 D3:1/2 A3:1/2 C#4:1/2 D4:1',
      60,
    ),
  },
  {
    name: 'phrygian above',
    exercise: species2(
      'phrygian',
      'above',
      'R:1/2 B4:1/2 C5:1/2 B4:1/2 A4:1/2 B4:1/2 C5:1/2 G4:1/2 A4:1/2 B4:1/2 C5:1/2 A4:1/2 ' +
        'B4:1/2 D5:1/2 E5:1/2 D5:1/2 C5:1/2 D5:1/2 E5:1',
      60,
    ),
  },
  {
    name: 'phrygian below',
    exercise: species2(
      'phrygian',
      'below',
      'R:1/2 E3:1/2 A3:1/2 G3:1/2 F3:1/2 D3:1/2 E3:1/2 C3:1/2 F3:1/2 F3:1/2 F4:1/2 D4:1/2 ' +
        'E4:1/2 D4:1/2 C4:1/2 B3:1/2 A3:1/2 D4:1/2 E4:1',
      60,
    ),
  },
  {
    name: 'lydian above',
    exercise: species2(
      'lydian',
      'above',
      'R:1/2 F4:1/2 E4:1/2 D4:1/2 C4:1/2 Bb3:1/2 A3:1/2 G3:1/2 F3:1/2 A3:1/2 C4:1/2 Bb3:1/2 ' +
        'A3:1/2 A4:1/2 G4:1/2 E4:1/2 F4:1/2 G4:1/2 A4:1/2 F4:1/2 D4:1/2 E4:1/2 F4:1',
      61,
    ),
  },
];

/** Crotchets written bar by bar ("D4 E4 F4 G4|A4 ..."), then the final semibreve. */
function crotchets(bars: string, final: string): string {
  return bars
    .split('|')
    .map((bar) => bar.split(' ').map((n) => `${n}:1/4`).join(' '))
    .join(' ') + ` ${final}:1`;
}

/**
 * Third species, read like the second: the cantus firmus plus the interval
 * figures printed under (or over) every note, Latin edition pp. 66-67. The
 * accidentals are the ones printed in the scan where they could be read.
 */
export const fuxSpecies3: readonly { readonly name: string; readonly exercise: Exercise }[] = [
  {
    name: 'dorian above',
    exercise: exercise({
      tonality: modal('dorian'),
      voices: [
        counterpoint(
          3,
          parseEvents(
            crotchets(
              'D4 E4 F4 G4|A4 B4 C5 D5|E5 D5 B4 C5|D5 C5 Bb4 A4|Bb4 C5 D5 E5|F5 F4 A4 Bb4|C5 A4 Bb4 C5|Bb4 A4 G4 Bb4|A4 D4 E4 F4|G4 A4 B4 C#5',
              'D5',
            ),
          ),
        ),
        cantusFirmus(parseEvents(semibreves(CANTUS.dorian))),
      ],
      source: { kind: 'published', author: 'J. J. Fux', work: 'Gradus ad Parnassum (1725)', location: 'p. 66: third species, dorian, counterpoint above' },
    }),
  },
  {
    name: 'dorian below',
    exercise: exercise({
      tonality: modal('dorian'),
      voices: [
        cantusFirmus(parseEvents(semibreves(CANTUS.dorian))),
        counterpoint(
          3,
          parseEvents(
            crotchets(
              'D3 E3 F3 G3|A3 D3 A3 Bb3|C4 B3 G3 A3|B3 A3 G3 F3|E3 E4 B3 C4|D4 A3 D3 E3|F3 G3 A3 B3|C4 D4 E4 C4|D4 A3 D3 D4|C#4 A3 B3 C#4',
              'D4',
            ),
          ),
        ),
      ],
      source: { kind: 'published', author: 'J. J. Fux', work: 'Gradus ad Parnassum (1725)', location: 'p. 67: third species, dorian, counterpoint below' },
    }),
  },
];

/** The pupil's mistakes, as printed before the correction, with the errors the master points out. */
export const fuxSpecies1Pupil: readonly {
  readonly name: string;
  readonly exercise: Exercise;
  readonly expectedErrors: readonly RuleId[];
}[] = [
  {
    // Notes 1-2 crossed out: starting a fifth below puts the piece in G, and
    // note 2 -> 3 goes from a third to a fifth by similar motion.
    name: 'dorian below, notes 1-2',
    exercise: species1('dorian', 'below', 'G3 D4 A3 F3 E3 D3 F3 C4 D4 C#4 D4', 48, ' (pupil)'),
    expectedErrors: ['openingInterval', 'hiddenFifths'],
  },
  {
    // Note 6 -> 7: F up to B, a tritone ("mi contra fa").
    name: 'phrygian below, note 7',
    exercise: species1('phrygian', 'below', 'E3 A3 D3 E3 F3 F3 B3 C4 D4 E4', 51, ' (pupil)'),
    expectedErrors: ['forbiddenLeap'],
  },
  {
    // Note 9 -> 10: leap of a major sixth. Note 10 -> 11: "octava battuta",
    // which Fux leaves to the composer's choice (p. 54), so it is not an error here.
    name: 'mixolydian above, notes 10-11',
    exercise: species1('mixolydian', 'above', 'G4 E4 D4 G4 G4 G4 A4 B4 G4 E5 D5 G4 F#4 G4', 53, ' (pupil)'),
    expectedErrors: ['forbiddenLeap'],
  },
];

/** "R A4~ A4 D5~" -> minims, a trailing "~" ties the note to the next one; the final note ("D5:1") keeps its length. */
export function minims(notes: string): string {
  return notes
    .trim()
    .split(/\s+/)
    .map((token) => (token.includes(':') ? token : token.endsWith('~') ? `${token.slice(0, -1)}:1/2~` : `${token}:1/2`))
    .join(' ');
}

/**
 * Fourth species (pp. 74-75). The first example, Dorian with the counterpoint above,
 * is read from the notes and from the figures Fux prints under them (5 3 6 7 6 7 6 3 1 3 5 3 6 7 6 7 6 7 6 8).
 * In the fifth bar Fux leaves the ligature out and Aloysius says it was possible (p. 74).
 */
export const fuxSpecies4: readonly { readonly name: string; readonly exercise: Exercise }[] = [
  {
    name: 'dorian above',
    exercise: exercise({
      tonality: modal('dorian'),
      voices: [
        counterpoint(
          4,
          parseEvents(minims('R A4~ A4 D5~ D5 C5~ C5 Bb4~ Bb4 G4 A4 C5~ C5 F5~ F5 E5~ E5 D5~ D5 C#5 D5:1')),
        ),
        cantusFirmus(parseEvents(semibreves(CANTUS.dorian))),
      ],
      source: { kind: 'published', author: 'J. J. Fux', work: 'Gradus ad Parnassum (1725)', location: 'p. 74: fourth species, dorian, counterpoint above' },
    }),
  },
];
