/**
 * Diatonic pitch: letter name (step), accidental (alter) and octave.
 * Spelling is preserved (C# is not Db), which counterpoint rules need
 * because they speak in diatonic interval numbers (third, fifth...).
 */

/** Letter name as an index: C=0, D=1, E=2, F=3, G=4, A=5, B=6. */
export type Step = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Accidental: -1 flat, 0 natural, +1 sharp. */
export type Alter = -1 | 0 | 1;

export interface Pitch {
  readonly step: Step;
  readonly alter: Alter;
  /** Scientific pitch notation octave (middle C = C4). */
  readonly octave: number;
}

const STEP_LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;

/** Semitones above C for each natural step. */
export const STEP_SEMITONES: readonly [number, number, number, number, number, number, number] = [
  0, 2, 4, 5, 7, 9, 11,
];

export function pitch(step: Step, alter: Alter, octave: number): Pitch {
  if (!Number.isInteger(octave)) {
    throw new RangeError(`Octave must be an integer, got ${octave}`);
  }
  return { step, alter, octave };
}

/** Position on the diatonic scale: C0 = 0, D0 = 1, ... C1 = 7. Ignores alter. */
export function diatonicIndex(p: Pitch): number {
  return p.octave * 7 + p.step;
}

/** MIDI note number (C4 = 60). */
export function midi(p: Pitch): number {
  return (p.octave + 1) * 12 + STEP_SEMITONES[p.step] + p.alter;
}

export function pitchEquals(a: Pitch, b: Pitch): boolean {
  return a.step === b.step && a.alter === b.alter && a.octave === b.octave;
}

/** Orders by sounding height, then by spelling (diatonic position) as tie-break. */
export function comparePitch(a: Pitch, b: Pitch): number {
  return midi(a) - midi(b) || diatonicIndex(a) - diatonicIndex(b);
}

const PITCH_PATTERN = /^([A-G])([#b]?)(-?\d+)$/;

/** Parses scientific notation: "C4", "F#3", "Bb5". Throws on invalid input. */
export function parsePitch(text: string): Pitch {
  const match = PITCH_PATTERN.exec(text.trim());
  if (!match) {
    throw new SyntaxError(`Invalid pitch: "${text}"`);
  }
  const [, letter, accidental, octave] = match;
  const step = STEP_LETTERS.indexOf(letter as (typeof STEP_LETTERS)[number]) as Step;
  const alter: Alter = accidental === '#' ? 1 : accidental === 'b' ? -1 : 0;
  return pitch(step, alter, Number(octave));
}

export function formatPitch(p: Pitch): string {
  const accidental = p.alter === 1 ? '#' : p.alter === -1 ? 'b' : '';
  return `${STEP_LETTERS[p.step]}${accidental}${p.octave}`;
}
