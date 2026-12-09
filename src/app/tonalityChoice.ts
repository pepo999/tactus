/**
 * The two settings that fix the tonality of an exercise: the mode (one of Fux's six;
 * Ionian is major and Aeolian is minor, the rules treat them alike) and the tonic (the final of a mode). Pure, so it can be
 * tested; the screen only shows the choices. A new exercise picks both at random,
 * favouring the most used modes and the tonics with fewer accidentals.
 */
import { raisedLeadingTone, type CounterpointStyle } from '../rules';
import {
  modal,
  scalePitchClasses,
  seededRandom,
  type Mode,
  type PitchClass,
  type Random,
  type Tonality,
} from '../core';

export type ModeChoice = Mode;

export const MODE_CHOICES: readonly ModeChoice[] = ['dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian', 'ionian'];

/** The modes offered in a style: the tonal setting has major and minor only (for now). */
export function modeChoicesFor(style: CounterpointStyle): readonly ModeChoice[] {
  return style === 'tonal' ? ['aeolian', 'ionian'] : MODE_CHOICES;
}

/** How often a random exercise uses each one (the common ones more). */
const MODE_WEIGHTS: Readonly<Record<ModeChoice, number>> = {
  ionian: 4,
  aeolian: 4,
  dorian: 3,
  mixolydian: 2,
  phrygian: 1.5,
  lydian: 1,
};

const pc = (step: PitchClass['step'], alter: PitchClass['alter'] = 0): PitchClass => ({ step, alter });

/** Tonics offered, in the order of the list (C D E F G A B first, then those with accidentals; C♯ and not D♭, and no G♯ since A♭ is the same note, by the owner's choice). */
export const TONICS: readonly PitchClass[] = [
  pc(0), pc(1), pc(2), pc(3), pc(4), pc(5), pc(6),
  pc(6, -1), pc(2, -1), pc(5, -1), pc(3, 1), pc(0, 1),
];

/** Most accidentals in the key signature of a tonality offered to the user. */
const MAX_ACCIDENTALS = 7;

export function tonalityOf(mode: ModeChoice, tonic: PitchClass): Tonality {
  return modal(mode, tonic);
}

/** Number of accidentals of the scale, or undefined when it needs a double one. */
function accidentals(mode: ModeChoice, tonic: PitchClass): number | undefined {
  try {
    return scalePitchClasses(tonalityOf(mode, tonic)).reduce((sum, p) => sum + Math.abs(p.alter), 0);
  } catch {
    return undefined;
  }
}

/**
 * The tonics a mode can be written on: no double accidentals, and a signature the staff
 * can show without crowding. A mode's natural final is always among them.
 */
export function tonicsFor(mode: ModeChoice): PitchClass[] {
  return TONICS.filter((tonic) => {
    const count = accidentals(mode, tonic);
    return count !== undefined && count <= MAX_ACCIDENTALS && hasLeadingTone(mode, tonic);
  });
}

/**
 * Fux's cadence needs a leading tone a semitone below the final (except in Phrygian). A mode whose seventh is
 * already sharp (G♯ Dorian, Mixolydian and Aeolian) would need a double sharp to raise it, which the pitch model
 * does not have: those are left out.
 */
function hasLeadingTone(mode: ModeChoice, tonic: PitchClass): boolean {
  if (mode === 'phrygian') return true;
  const tonality = tonalityOf(mode, tonic);
  if (raisedLeadingTone(tonality) !== undefined) return true;
  const seventh = scalePitchClasses(tonality)[6] as PitchClass;
  const semitones = (p: PitchClass) => [0, 2, 4, 5, 7, 9, 11][p.step]! + p.alter;
  return (((semitones(tonic) - semitones(seventh)) % 12) + 12) % 12 === 1;
}

export function samePitchClass(a: PitchClass, b: PitchClass): boolean {
  return a.step === b.step && a.alter === b.alter;
}

/** What a tonality is made of, as the two settings show it. */
export function choiceOf(tonality: Tonality): { mode: ModeChoice; tonic: PitchClass } {
  if (tonality.kind === 'mode') return { mode: tonality.mode, tonic: tonality.final };
  // a key is the same scale as the mode of that name
  return { mode: tonality.scale === 'major' ? 'ionian' : 'aeolian', tonic: tonality.tonic };
}

/** A random mode and tonic; the same seed always gives the same choice. */
export function randomChoice(random: Random | number, style: CounterpointStyle = 'modal'): { mode: ModeChoice; tonic: PitchClass } {
  const rng = typeof random === 'number' ? seededRandom(random) : random;
  const mode = rng.weightedOrder(modeChoicesFor(style), (choice) => MODE_WEIGHTS[choice])[0] as ModeChoice;
  const tonics = tonicsFor(mode);
  // fewer accidentals, more likely
  const tonic = rng.weightedOrder(tonics, (candidate) => 7 - (accidentals(mode, candidate) ?? 7))[0] as PitchClass;
  return { mode, tonic };
}
