/**
 * The examples of the "?" page of Armonia with decorations (Fioriture): three short four-voice exercises in C major, 4/4, written
 * by hand from fixed notes (no solver needed): the plain skeleton, the same with decorations, and the same with one wrong note.
 * The page judges them with the real checker, so what it says about them is what the app says to the user.
 */
import { cantusFirmus, counterpoint, exercise, key, metre, parseEvents, parsePitchClass, type Exercise } from '../../core';

type Voices = readonly [string, string, string, string];

/** Soprano (given), alto, tenor, bass: crotchets for every beat of bar 1 and a semibreve for the last bar. */
const build = ([soprano, alto, tenor, bass]: Voices): Exercise =>
  exercise({
    tonality: key(parsePitchClass('C'), 'major'),
    voices: [cantusFirmus(parseEvents(soprano)), counterpoint(1, parseEvents(alto)), counterpoint(1, parseEvents(tenor)), counterpoint(1, parseEvents(bass))],
    source: { kind: 'generated', seed: 0 },
    metre: metre(4),
  });

const SOPRANO = 'E5:1/4 G5:1/4 F5:1/4 D5:1/4 C5:1';

/** I - I6 - IV - V - I, one note per voice per beat. */
export const ORNAMENT_PLAIN: Voices = [SOPRANO, 'G4:1/4 G4:1/4 A4:1/4 G4:1/4 E4:1', 'C4:1/4 C4:1/4 C4:1/4 B3:1/4 C4:1', 'C3:1/4 E3:1/4 F3:1/4 G3:1/4 C3:1'];

/** The same with a passing tone (bass, beat 1), a tie (tenor, beats 2-3) and an anticipation of the last note (tenor, beat 4). */
export const ORNAMENT_DECORATED: Voices = [
  SOPRANO,
  'G4:1/4 G4:1/4 A4:1/4 G4:1/4 E4:1',
  'C4:1/4 C4:1/4~ C4:1/4 B3:1/8 C4:1/8 C4:1',
  'C3:1/8 D3:1/8 E3:1/4 F3:1/4 G3:1/4 C3:1',
];

/** The same with a wrong note: on the second quaver of beat 3 the alto leaves the chord by a leap and goes on by a leap, which is none of the decorations. */
export const ORNAMENT_WRONG: Voices = [
  SOPRANO,
  'G4:1/4 G4:1/4 A4:1/8 E4:1/8 G4:1/4 E4:1',
  'C4:1/4 C4:1/4~ C4:1/4 B3:1/8 C4:1/8 C4:1',
  'C3:1/8 D3:1/8 E3:1/4 F3:1/4 G3:1/4 C3:1',
];

export interface OrnamentExamples {
  readonly plain: Exercise;
  readonly decorated: Exercise;
  readonly wrong: Exercise;
}

export const ornamentExamples = (): OrnamentExamples => ({ plain: build(ORNAMENT_PLAIN), decorated: build(ORNAMENT_DECORATED), wrong: build(ORNAMENT_WRONG) });
