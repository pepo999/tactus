/**
 * Transcription: from a MIDI number to a written pitch in a key. A note of the key's scale is spelled as the key spells it; any other
 * note takes a sharp in a sharp key and a flat in a flat key (in C major and A minor: sharps, except B flat). The melody is stored as
 * MIDI numbers only, so a change of key re-spells the notes without moving them.
 */
import { STEP_SEMITONES, type Alter, type Pitch, type Step } from '../pitch';
import { scalePitchClasses, type Tonality } from '../tonality';

const NATURAL_STEPS: readonly (Step | undefined)[] = [0, undefined, 1, undefined, 2, 3, undefined, 4, undefined, 5, undefined, 6];

/** Signature of the key: positive = sharps, negative = flats (the sum of the alterations of its scale). */
export function signatureOf(tonality: Tonality | undefined): number {
  if (!tonality) return 0;
  return scalePitchClasses(tonality).reduce((sum, pc) => sum + pc.alter, 0);
}

const pitchFor = (midi: number, step: Step, alter: Alter): Pitch => ({ step, alter, octave: Math.round((midi - (STEP_SEMITONES[step] as number) - alter) / 12) - 1 });

export function spellMidi(midi: number, tonality: Tonality | undefined): Pitch {
  const pc = ((midi % 12) + 12) % 12;
  if (tonality) {
    for (const degree of scalePitchClasses(tonality)) {
      if ((((STEP_SEMITONES[degree.step] as number) + degree.alter) % 12 + 12) % 12 === pc) return pitchFor(midi, degree.step, degree.alter);
    }
  }
  const natural = NATURAL_STEPS[pc];
  if (natural !== undefined) return pitchFor(midi, natural, 0);
  const flats = tonality ? signatureOf(tonality) < 0 : false;
  const flatless = pc === 10 && signatureOf(tonality) <= 0; // B flat in C major / A minor
  if (flats || flatless) return pitchFor(midi, NATURAL_STEPS[(pc + 1) % 12] as Step, -1);
  return pitchFor(midi, NATURAL_STEPS[pc - 1] as Step, 1);
}
