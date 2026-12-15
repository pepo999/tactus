/**
 * Temperaments (owner's request): ways of tuning the twelve notes other than equal temperament, used by every playback, the
 * keyboard and the tuner. Pure; the tables are computed from the formulas below (nothing is copied from a book).
 *
 * Two kinds (owner's decision):
 *  - fixed: Werckmeister III, Kirnberger III, Vallotti and Young are tables of twelve values in C, as historically; A stays
 *    exactly at the "Intonazione" frequency and the other notes move;
 *  - tonic: Pythagorean, quarter-comma meantone and 5-limit just intonation are turned to the tonic of the music (the tonic
 *    keeps its equal-temperament frequency) and use the spelling of a note when it has one (G sharp is not A flat). A note with
 *    no spelling (keyboard, tuner, test note) uses a 12-key window of fifths -4..+7 from the tonic.
 * Equal temperament is both, with every deviation 0.
 */
import { duration, ZERO, type Offset } from './duration';
import type { PlaybackEvent, TimedNote } from './playback';
import { STEP_SEMITONES, type Pitch } from './pitch';
import type { PitchClass } from './tonality';

export type TemperamentId = 'equal' | 'pythagorean' | 'meantone' | 'werckmeister3' | 'kirnberger3' | 'vallotti' | 'young' | 'just';
/** The order of the select in the settings. */
export const TEMPERAMENT_IDS: readonly TemperamentId[] = ['equal', 'pythagorean', 'meantone', 'werckmeister3', 'kirnberger3', 'vallotti', 'young', 'just'];
export const DEFAULT_TEMPERAMENT: TemperamentId = 'equal';

export type TemperamentAnchor = 'fixed' | 'tonic';

export function isTemperamentId(value: unknown): value is TemperamentId {
  return TEMPERAMENT_IDS.includes(value as TemperamentId);
}

/** 'tonic' for the ones turned to the tonic; equal is 'fixed' (it makes no difference). */
export function anchorOf(id: TemperamentId): TemperamentAnchor {
  return id === 'pythagorean' || id === 'meantone' || id === 'just' ? 'tonic' : 'fixed';
}

export const PURE_FIFTH = 1200 * Math.log2(3 / 2);
export const SYNTONIC_COMMA = 1200 * Math.log2(81 / 80);
export const PYTHAGOREAN_COMMA = 1200 * Math.log2(531441 / 524288);
export const SCHISMA = PYTHAGOREAN_COMMA - SYNTONIC_COMMA;
export const MEANTONE_FIFTH = (1200 * Math.log2(5)) / 4;

const pc = (step: PitchClass['step'], alter: PitchClass['alter'] = 0): PitchClass => ({ step, alter });

/** The tonics the keyboard and the tuner can be turned to (the same ones the exercises offer). */
export const INSTRUMENT_TONICS: readonly PitchClass[] = [pc(0), pc(1), pc(2), pc(3), pc(4), pc(5), pc(6), pc(6, -1), pc(2, -1), pc(5, -1), pc(3, 1), pc(0, 1)];

/** The temperament and, for the tonic ones, the tonic that the keyboard, the tuner and the test note are turned to. */
export interface TemperamentSettings {
  readonly id: TemperamentId;
  readonly tonic: PitchClass;
  /** Music with a key (exercises, Armonia, canon, dictation) is tuned from its own tonic (true, the default) or from `tonic` like the instruments (false). */
  readonly followExercise: boolean;
}
export const DEFAULT_TEMPERAMENT_SETTINGS: TemperamentSettings = { id: DEFAULT_TEMPERAMENT, tonic: pc(0), followExercise: true };

/** Forgiving reading: an unknown temperament is equal, a tonic that is not on offer is C. */
export function parseTemperamentSettings(data: unknown): TemperamentSettings {
  const source = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  const tonic = source.tonic as Partial<PitchClass> | undefined;
  const found = INSTRUMENT_TONICS.find((t) => t.step === tonic?.step && t.alter === tonic?.alter);
  return { id: isTemperamentId(source.id) ? source.id : DEFAULT_TEMPERAMENT, tonic: found ?? pc(0), followExercise: source.followExercise !== false };
}

const STEP_FIFTHS = [0, 2, 4, -1, 1, 3, 5] as const;

/** Position on the line of fifths of a spelled note: C = 0, G = 1, F = -1, a sharp adds 7, a flat takes 7 away. */
export function fifthsOf(note: PitchClass): number {
  return (STEP_FIFTHS[note.step] as number) + 7 * note.alter;
}

const pitchClassNumber = (note: PitchClass): number => (((STEP_SEMITONES[note.step] as number) + note.alter) % 12 + 12) % 12;

/** The only n in -4..+7 with 7n = distance (mod 12): the 12-key window of fifths from the tonic. */
function windowPosition(distance: number): number {
  const n = (7 * (((distance % 12) + 12) % 12)) % 12;
  return n > 7 ? n - 12 : n;
}

/** The spelling a pitch class has in the 12-key window from the tonic, or undefined when it would need a double accidental. */
export function windowSpelling(pitchClass: number, tonic: PitchClass): PitchClass | undefined {
  const fifths = windowPosition(pitchClass - pitchClassNumber(tonic)) + fifthsOf(tonic);
  const step = (STEP_FIFTHS as readonly number[]).map((value, index) => ({ value, index })).find(({ value }) => ((fifths - value) % 7 + 7) % 7 === 0 && Math.abs((fifths - value) / 7) <= 1);
  if (!step) return undefined;
  return pc(step.index as PitchClass['step'], ((fifths - step.value) / 7) as PitchClass['alter']);
}

/** Deviation in cents of the note `n` fifths from the tonic, from equal temperament with the tonic at its equal frequency. */
function lineDeviation(id: 'pythagorean' | 'meantone' | 'just', n: number): number {
  if (id === 'pythagorean') return n * (PURE_FIFTH - 700);
  if (id === 'meantone') return n * (MEANTONE_FIFTH - 700);
  return n * (PURE_FIFTH - 700) - Math.floor((n + 1) / 4) * SYNTONIC_COMMA;
}

/**
 * How much each fifth of the well temperaments is narrowed from a pure one, round the circle C-G-D-A-E-B-F#-C#-G#-Eb-Bb-F-(C)
 * (index 0 is C-G).
 */
function narrowing(id: 'werckmeister3' | 'kirnberger3' | 'vallotti' | 'young'): readonly number[] {
  const narrowed = (indexes: readonly number[], by: number): number[] => Array.from({ length: 12 }, (_, i) => (indexes.includes(i) ? by : 0));
  switch (id) {
    case 'werckmeister3':
      return narrowed([0, 1, 2, 5], PYTHAGOREAN_COMMA / 4);
    case 'kirnberger3': {
      const fifths = narrowed([0, 1, 2, 3], SYNTONIC_COMMA / 4);
      fifths[6] = SCHISMA;
      return fifths;
    }
    case 'vallotti':
      return narrowed([11, 0, 1, 2, 3, 4], PYTHAGOREAN_COMMA / 6);
    case 'young':
      return narrowed([0, 1, 2, 3, 4, 5], PYTHAGOREAN_COMMA / 6);
  }
}

/** Cents above C of each pitch class in a fixed temperament. */
function circularCents(id: 'werckmeister3' | 'kirnberger3' | 'vallotti' | 'young'): number[] {
  const cents = new Array<number>(12).fill(0);
  const fifths = narrowing(id);
  let position = 0;
  for (let i = 0; i < 11; i++) {
    position = (position + PURE_FIFTH - (fifths[i] as number)) % 1200;
    cents[(7 * (i + 1)) % 12] = position;
  }
  return cents;
}

const fixedCache = new Map<TemperamentId, readonly number[]>();
/** The twelve deviations of a fixed temperament by pitch class (C = 0 ... B = 11), A at 0. */
function fixedDeviations(id: TemperamentId): readonly number[] {
  const known = fixedCache.get(id);
  if (known) return known;
  let result: number[];
  if (id === 'werckmeister3' || id === 'kirnberger3' || id === 'vallotti' || id === 'young') {
    const fromEqual = circularCents(id).map((cents, index) => cents - 100 * index);
    const reference = fromEqual[9] as number;
    result = fromEqual.map((value) => value - reference);
  } else {
    result = new Array<number>(12).fill(0);
  }
  fixedCache.set(id, Object.freeze(result));
  return fixedCache.get(id) as readonly number[];
}

/**
 * The deviation in cents of a note. Fixed temperaments (and equal) look only at the MIDI number. Tonic ones use the spelling
 * of `pitch` when there is one, else the 12-key window.
 */
export function deviation(id: TemperamentId, note: { readonly midi: number; readonly pitch?: Pitch }, tonic: PitchClass): number {
  if (anchorOf(id) === 'fixed') return fixedDeviations(id)[((note.midi % 12) + 12) % 12] as number;
  const line = id as 'pythagorean' | 'meantone' | 'just';
  const n = note.pitch
    ? fifthsOf({ step: note.pitch.step, alter: note.pitch.alter }) - fifthsOf(tonic)
    : windowPosition(note.midi - pitchClassNumber(tonic));
  return lineDeviation(line, n);
}

/** Twelve deviations by pitch class, for notes with no spelling (keyboard, tuner, test note). */
export function keyDeviations(id: TemperamentId, tonic: PitchClass): readonly number[] {
  return Array.from({ length: 12 }, (_, index) => deviation(id, { midi: index }, tonic));
}

/** Place on the line of fifths of the upper note of each interval (by semitones 1..12), spelled as the interval's name (the tritone is an augmented fourth). */
export const INTERVAL_FIFTHS: Readonly<Record<number, number>> = { 1: -5, 2: 2, 3: -3, 4: 4, 5: -1, 6: 6, 7: 1, 8: -4, 9: 3, 10: -2, 11: 5, 12: 0 };

/**
 * The deviations of the two notes of an interval question, tuned from the lower note: with a tonic temperament the lower note is
 * the tonic and the upper is spelled as the interval's name (a minor third is a third); with a fixed one, the table by pitch class.
 */
export function intervalDeviation(id: TemperamentId, lowerMidi: number, semitones: number): { lower: number; upper: number } {
  if (anchorOf(id) === 'tonic') {
    const n = INTERVAL_FIFTHS[semitones];
    if (n !== undefined) return { lower: 0, upper: lineDeviation(id as 'pythagorean' | 'meantone' | 'just', n) };
  }
  const table = keyDeviations(id, pc(0));
  return { lower: table[((lowerMidi % 12) + 12) % 12] as number, upper: table[(((lowerMidi + semitones) % 12) + 12) % 12] as number };
}

/**
 * Adds the deviation of the temperament to each note's `cents`. Equal temperament returns the same array (no `cents` field), so
 * the sound is exactly what it was.
 */
export function temperNotes(notes: readonly TimedNote[], id: TemperamentId, tonic: PitchClass): TimedNote[] {
  if (id === 'equal') return notes as TimedNote[];
  return notes.map((note) => ({ ...note, cents: (note.cents ?? 0) + deviation(id, note, tonic) }));
}

/** The wolf fifth of the 12-key window (from the sharpened first degree to the flattened sixth), in places on the line of fifths from the tonic; none for the others. */
export function hasTonicWolf(id: TemperamentId): boolean {
  return id === 'pythagorean' || id === 'meantone';
}

export function wolfOf(id: TemperamentId): { readonly from: number; readonly to: number } | undefined {
  return anchorOf(id) === 'tonic' ? { from: 7, to: -4 } : undefined;
}

/** A cadence I - IV - V - I in C major, four voices (bass, tenor, alto, soprano), a semibreve each: the difference between temperaments is heard in chords. */
export function demoCadence(): PlaybackEvent[] {
  const chords: readonly (readonly number[])[] = [
    [48, 55, 64, 72],
    [53, 57, 65, 72],
    [55, 59, 62, 71],
    [48, 55, 64, 72],
  ];
  const events: PlaybackEvent[] = [];
  chords.forEach((chord, index) => {
    const start: Offset = index === 0 ? ZERO : { numerator: index, denominator: 1 };
    chord.forEach((midi, voiceIndex) => events.push({ voiceIndex, midi, start, duration: duration(1, 1) }));
  });
  return events;
}
