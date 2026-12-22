/**
 * The examples of the "?" page of Armonia with decorations (Fioriture): three short four-voice exercises in C major, 4/4, written
 * by hand from fixed notes (no solver needed): the plain skeleton, the same with decorations, and the same with one wrong note.
 * The page judges them with the real checker, so what it says about them is what the app says to the user.
 */
import { cantusFirmus, counterpoint, exercise, key, metre, parseEvents, parsePitchClass, type Exercise } from '../../core';

type Voices = readonly [string, string, string, string];

/** Soprano (given), alto, tenor, bass: crotchets for every beat and a semibreve for the last bar. */
const build = ([soprano, alto, tenor, bass]: Voices, tonality = key(parsePitchClass('C'), 'major')): Exercise =>
  exercise({
    tonality,
    voices: [cantusFirmus(parseEvents(soprano)), counterpoint(1, parseEvents(alto)), counterpoint(1, parseEvents(tenor)), counterpoint(1, parseEvents(bass))],
    source: { kind: 'generated', seed: 0 },
    metre: metre(4),
  });

const SOPRANO = 'E5:1/4 G5:1/4 F5:1/4 D5:1/4 C5:1';

/** I - I6 - IV - V - I, one note per voice per beat. */
export const ORNAMENT_PLAIN: Voices = [SOPRANO, 'C5:1/4 C5:1/4 C5:1/4 B4:1/4 C5:1', 'G4:1/4 G4:1/4 A4:1/4 G4:1/4 E4:1', 'C3:1/4 E3:1/4 F3:1/4 G3:1/4 C4:1'];

/** The same with a passing tone (bass, beat 1), a tie (alto, beats 2-3) and an anticipation of the last note (alto, beat 4). */
export const ORNAMENT_DECORATED: Voices = [
  SOPRANO,
  'C5:1/4 C5:1/4~ C5:1/4 B4:1/8 C5:1/8 C5:1',
  'G4:1/4 G4:1/4 A4:1/4 G4:1/4 E4:1',
  'C3:1/8 D3:1/8 E3:1/4 F3:1/4 G3:1/4 C4:1',
];

/** The same with a wrong note: on the second quaver of beat 3 the tenor leaves the chord by a leap and goes on by a leap, which is none of the decorations. */
export const ORNAMENT_WRONG: Voices = [
  SOPRANO,
  'C5:1/4 C5:1/4~ C5:1/4 B4:1/8 C5:1/8 C5:1',
  'G4:1/4 G4:1/4 A4:1/8 E4:1/8 G4:1/4 E4:1',
  'C3:1/8 D3:1/8 E3:1/4 F3:1/4 G3:1/4 C4:1',
];

/** I - vi - ii7 - V9 - I - ii4/2 - V6 - V7 - I: the seventh of ii7 (the C of the tenor, then of the bass) held from the chord before, the ninth (the A of the soprano) struck freely; both fall. */
export const SEVENTHS_MAJOR: Voices = [
  'G4:1/4 A4:1/4 A4:1/4 A4:1/4 G4:1/4 F4:1/4 G4:1/4 G4:1/4 G4:1',
  'E4:1/4 E4:1/4 F4:1/4 F4:1/4 E4:1/4 D4:1/4 D4:1/4 F4:1/4 E4:1',
  'C4:1/4 C4:1/4 C4:1/4 B3:1/4 C4:1/4 A3:1/4 G3:1/4 B3:1/4 C4:1',
  'C3:1/4 A2:1/4 D3:1/4 G2:1/4 C3:1/4 C3:1/4 B2:1/4 G2:1/4 C3:1',
];

/** A minor, i - vii°6/5 - i6 - V7 - i: the diminished seventh needs no preparation. */
export const DIMINISHED_MINOR: Voices = [
  'C5:1/4 D5:1/4 C5:1/4 B4:1/4 C5:1',
  'A4:1/4 G#4:1/4 A4:1/4 G#4:1/4 A4:1',
  'E4:1/4 F4:1/4 E4:1/4 D4:1/4 C4:1',
  'A2:1/4 B2:1/4 C3:1/4 E3:1/4 A2:1',
];

/** I - ii6/5 - V - V7 - I: the seventh of ii7 (the C of the tenor) was in other voices in the chord before. */
export const SEVENTH_UNPREPARED: Voices = [
  'C5:1/4 D5:1/4 D5:1/4 D5:1/4 C5:1',
  'G4:1/4 A4:1/4 G4:1/4 F4:1/4 E4:1',
  'E4:1/4 C4:1/4 B3:1/4 B3:1/4 C4:1',
  'C3:1/4 F3:1/4 G3:1/4 G3:1/4 C3:1',
];

/** I - vi - V6/5 of V - V - V6/5 of vi - vi - ii6 - V7 - I: two passing changes of key; the bass alone sings G and G sharp. */
export const MODULATION: Voices = [
  'G4:1/4 A4:1/4 A4:1/4 G4:1/4 E4:1/4 E4:1/4 F4:1/4 F4:1/4 E4:1',
  'E4:1/4 E4:1/4 D4:1/4 D4:1/4 D4:1/4 C4:1/4 D4:1/4 B3:1/4 C4:1',
  'C4:1/4 C4:1/4 C4:1/4 B3:1/4 B3:1/4 A3:1/4 A3:1/4 G3:1/4 G3:1',
  'C3:1/4 A2:1/4 F#2:1/4 G2:1/4 G#2:1/4 A2:1/4 F2:1/4 G2:1/4 C3:1',
];

/** I - V7 of vi - vi - V7 - I: the alto has G and then the soprano G sharp. */
export const FALSE_RELATION: Voices = [
  'C5:1/4 G#4:1/4 A4:1/4 B4:1/4 C5:1',
  'G4:1/4 E4:1/4 E4:1/4 F4:1/4 E4:1',
  'E4:1/4 D4:1/4 C4:1/4 D4:1/4 C4:1',
  'C3:1/4 E3:1/4 A2:1/4 G2:1/4 C3:1',
];

/** I - I+ - IV - IV6 - 6+(5) of V - I6/4 - V - V7 - I: the raised fifth goes up, the augmented sixth opens onto the octave of the dominant. */
export const ALTERED: Voices = [
  'C5:1/4 C5:1/4 C5:1/4 C5:1/4 C5:1/4 C5:1/4 B4:1/4 B4:1/4 C5:1',
  'G4:1/4 G#4:1/4 A4:1/4 F4:1/4 F#4:1/4 G4:1/4 G4:1/4 F4:1/4 E4:1',
  'E4:1/4 E4:1/4 F4:1/4 C4:1/4 Eb4:1/4 E4:1/4 D4:1/4 D4:1/4 C4:1',
  'C3:1/4 C3:1/4 F3:1/4 A3:1/4 Ab3:1/4 G3:1/4 G3:1/4 G3:1/4 C3:1',
];

/** I - ii6 - V7 - V+7 - I: the D sharp of the tenor right under the F of the alto, a diminished third. */
export const DIMINISHED_THIRD: Voices = [
  'C5:1/4 D5:1/4 B4:1/4 B4:1/4 C5:1',
  'G4:1/4 A4:1/4 F4:1/4 F4:1/4 E4:1',
  'E4:1/4 D4:1/4 D4:1/4 D#4:1/4 E4:1',
  'C3:1/4 F3:1/4 G3:1/4 G3:1/4 C3:1',
];

/** A tonic pedal of six beats: V7 and vii° over the held C, the tenor moving by step as the real bass. */
export const PEDAL: Voices = [
  'E4:1/4 F4:1/4 E4:1/4 F4:1/4 F4:1/4 G4:1/4 A4:1/4 G4:1/4 G4:1',
  'C4:1/4 B3:1/4 C4:1/4 C4:1/4 D4:1/4 E4:1/4 F4:1/4 D4:1/4 E4:1',
  'G3:1/4 G3:1/4 G3:1/4 A3:1/4 B3:1/4 C4:1/4 C4:1/4 B3:1/4 C4:1',
  'C3:1/4 C3:1/4 C3:1/4 C3:1/4 C3:1/4 C3:1/4 F3:1/4 G3:1/4 C3:1',
];

/** The examples of the dissonant and altered chords, of the changes of key and of the pedal, with the chords written under them. */
export const chordExamples = (): { readonly sevenths: Exercise; readonly diminished: Exercise; readonly unprepared: Exercise; readonly modulation: Exercise; readonly falseRelation: Exercise; readonly altered: Exercise; readonly diminishedThird: Exercise; readonly pedal: Exercise } => ({
  sevenths: build(SEVENTHS_MAJOR),
  diminished: build(DIMINISHED_MINOR, key(parsePitchClass('A'), 'minor')),
  unprepared: build(SEVENTH_UNPREPARED),
  modulation: build(MODULATION),
  falseRelation: build(FALSE_RELATION),
  altered: build(ALTERED),
  diminishedThird: build(DIMINISHED_THIRD),
  pedal: build(PEDAL),
});

export interface OrnamentExamples {
  readonly plain: Exercise;
  readonly decorated: Exercise;
  readonly wrong: Exercise;
}

export const ornamentExamples = (): OrnamentExamples => ({ plain: build(ORNAMENT_PLAIN), decorated: build(ORNAMENT_DECORATED), wrong: build(ORNAMENT_WRONG) });
