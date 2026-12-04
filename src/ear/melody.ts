/**
 * Melodies for ear training (melodic dictation), generated at random under rules, so that they sound like
 * simple tunes in a clear tonal centre. First a rhythm is drawn, bar by bar (4/4, note values from the
 * semibreve to the quaver, the last bar one semibreve), then the pitches over it: they are diatonic, start on the tonic, the third or the fifth, end on
 * the tonic approached by a step, move mostly by step, recover leaps by a step in the other direction, never
 * leap twice in the same direction in a row, keep to a range, and have a single highest note. Same seed, same
 * melody. Pure: no audio, no UI, and no dependency on the counterpoint rules.
 */
import {
  scalePitchClasses,
  seededRandom,
  tonicOf,
  type Pitch,
  type PitchClass,
  type Random,
  type Source,
  type Tonality,
} from '../core';

/** Note values are counted in sixteenths of a semibreve: 16 semibreve, 8 minim, 4 crotchet, 2 quaver, 1 semiquaver. */
export const UNITS_PER_SEMIBREVE = 16;

/** Bar rhythms (quavers come in pairs, semiquavers in fours). */
const BARS: readonly (readonly number[])[] = [
  [8, 8], [8, 4, 4], [4, 4, 8], [16], [4, 4, 4, 4], [4, 2, 2, 8], [8, 4, 2, 2], [4, 2, 2, 4, 4], [4, 4, 4, 2, 2], [4, 4, 4, 1, 1, 1, 1],
];

interface Profile {
  /** Number of bars, the last one (a semibreve) included. */
  readonly bars: readonly [number, number];
  /** The bar rhythms a bar may have (the last bar is always a semibreve). */
  readonly rhythms: readonly (readonly number[])[];
  /** Largest leap, in scale steps (2 = a third, 4 = a fifth). */
  readonly maxLeap: number;
  /** Chance that a move is a leap rather than a step. */
  readonly leapChance: number;
  /** At most this share of the moves are leaps. */
  readonly leapShare: number;
  /** Highest minus lowest note, in scale steps. */
  readonly span: number;
}

/** There are no difficulty levels (owner's decision): one profile, with plenty of leaps and quavers. */
export const PROFILE: Profile = { bars: [4, 6], rhythms: BARS, maxLeap: 5, leapChance: 0.5, leapShare: 0.5, span: 8 };

export interface Melody {
  readonly tonality: Tonality;
  readonly pitches: readonly Pitch[];
  /** The note values of each bar, in sixteenths of a semibreve (the pitches follow them, one for each value). */
  readonly rhythm: readonly (readonly number[])[];
  /** All the note values in order (the rhythm without the bars). */
  readonly values: readonly number[];
  /** The notes as scale degrees counted from the tonic in the register used (0 = tonic, -1 = the note below it, 7 = the octave). */
  readonly degrees: readonly number[];
  readonly source: Source;
}

export class MelodyError extends Error {}

export interface MelodyOptions {
  readonly tonality: Tonality;
  readonly seed: number;
  /** Octave of the tonic (4 gives melodies on the treble staff). */
  readonly octave?: number;
}

/** The pitch of a scale degree: degree 0 is the tonic in `octave`, 7 the tonic an octave above. */
export function pitchOfDegree(tonality: Tonality, degree: number, octave: number): Pitch {
  const scale = scalePitchClasses(tonality);
  const tonic = tonicOf(tonality);
  const index = ((degree % 7) + 7) % 7;
  const pc = scale[index] as PitchClass;
  const letters = tonic.step + degree;
  return { step: pc.step, alter: pc.alter, octave: octave + Math.floor(letters / 7) };
}

export function generateMelody({ tonality, seed, octave = 4 }: MelodyOptions): Melody {
  const profile = PROFILE;
  const random = seededRandom(seed);
  const rhythm = drawRhythm(random, profile);
  const length = rhythm.reduce((sum, bar) => sum + bar.length, 0);
  const low = -2;
  const high = low + profile.span;
  for (let attempt = 0; attempt < 200; attempt++) {
    const degrees = tryMelody(random, profile, length, low, high);
    if (degrees) {
      return {
        tonality,
        degrees,
        pitches: degrees.map((degree) => pitchOfDegree(tonality, degree, octave)),
        rhythm,
        values: rhythm.flat(),
        source: { kind: 'generated', seed },
      };
    }
  }
  throw new MelodyError(`No melody found (seed ${seed})`);
}

/** A rhythm for every bar: not the same one three times running; the last bar is a semibreve. */
function drawRhythm(random: Random, profile: Profile): number[][] {
  const bars = profile.bars[0] + random.int(profile.bars[1] - profile.bars[0] + 1);
  const rhythm: number[][] = [];
  for (let bar = 0; bar < bars - 1; bar++) {
    const lastTwo = rhythm.slice(-2).map((pattern) => pattern.join());
    const options = profile.rhythms.filter((pattern) => !(lastTwo.length === 2 && lastTwo.every((p) => p === pattern.join())));
    rhythm.push([...(options[random.int(options.length)] as readonly number[])]);
  }
  rhythm.push([UNITS_PER_SEMIBREVE]);
  return rhythm;
}

/** Start, end and the shape in between, or undefined when the random walk does not fit the rules. */
function tryMelody(random: Random, profile: Profile, length: number, low: number, high: number): number[] | undefined {
  const start = random.weightedOrder([0, 2, 4].filter((degree) => degree >= low && degree <= high), (degree) => (degree === 0 ? 5 : 2))[0] as number;
  const penultimate = random.next() < 0.5 ? 1 : -1;
  const melody: number[] = [start];
  const maxLeaps = Math.max(1, Math.floor(length * profile.leapShare));

  /** The moves from `from` that keep to the range and the rules, given what came before. */
  const options = (from: number, before: readonly number[]): number[] => {
    const previousMove = before.length >= 2 ? from - (before[before.length - 2] as number) : 0;
    const leapsSoFar = melody.slice(1).filter((n, i) => Math.abs(n - (melody[i] as number)) > 1).length;
    const moves: number[] = [];
    for (let size = 1; size <= profile.maxLeap; size++) {
      for (const sign of [1, -1]) {
        const move = size * sign;
        const to = from + move;
        if (to < low || to > high) continue;
        if (size > 1 && leapsSoFar >= maxLeaps) continue;
        if (Math.abs(previousMove) > 2 && !(size === 1 && Math.sign(move) !== Math.sign(previousMove))) continue; // recover a leap of more than a third by a step the other way
        if (Math.abs(previousMove) > 1 && size > 1 && Math.sign(move) === Math.sign(previousMove)) continue; // no two leaps the same way
        moves.push(move);
      }
    }
    return moves;
  };

  const weight = (move: number): number => (Math.abs(move) === 1 ? 1 - profile.leapChance : profile.leapChance / (Math.abs(move) - 0.5));

  let budget = 4000;
  const extend = (): boolean => {
    if (--budget < 0) return false;
    const position = melody.length;
    if (position === length - 2) {
      // the note before the end: a step from the tonic, reachable from here
      const from = melody[position - 1] as number;
      const allowed = options(from, melody).includes(penultimate - from);
      if (!allowed) return false;
      melody.push(penultimate, 0);
      if (valid(melody)) return true;
      melody.length = position;
      return false;
    }
    const from = melody[position - 1] as number;
    for (const move of random.weightedOrder(options(from, melody), weight)) {
      melody.push(from + move);
      if (extend()) return true;
      melody.pop();
    }
    return false;
  };

  if (length < 3) return undefined;
  return extend() ? melody : undefined;
}

/** The finished melody has one highest note (the tonic at the end does not count) and no note three times in a row. */
function valid(melody: readonly number[]): boolean {
  const body = melody.slice(0, -1);
  const top = Math.max(...body);
  if (body.filter((degree) => degree === top).length > 1 && top !== (melody[0] as number)) return false;
  if (melody.slice(1).some((degree, i) => degree === melody[i])) return false;
  // a leap of more than a third is followed by a step the other way (the last move is not checked while building)
  for (let i = 2; i < melody.length; i++) {
    const before = (melody[i - 1] as number) - (melody[i - 2] as number);
    const move = (melody[i] as number) - (melody[i - 1] as number);
    if (Math.abs(before) > 2 && !(Math.abs(move) === 1 && Math.sign(move) !== Math.sign(before))) return false;
  }
  return melody.length >= 3;
}
