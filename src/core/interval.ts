import { diatonicIndex, midi, STEP_SEMITONES, type Pitch } from './pitch';

export type Quality =
  | 'doublyDiminished'
  | 'diminished'
  | 'minor'
  | 'perfect'
  | 'major'
  | 'augmented'
  | 'doublyAugmented';

export type Direction = 'ascending' | 'descending' | 'unison';

/**
 * Size of the distance between two pitches. It has no direction: direction
 * belongs to melodic motion (see `directionBetween`).
 * `number` is the diatonic number: 1 = unison, 3 = third, 8 = octave, 9 = ninth.
 */
export interface Interval {
  readonly quality: Quality;
  readonly number: number;
}

/** Interval classes (number mod 7) that take perfect/diminished/augmented. */
const PERFECT_CLASSES: ReadonlySet<number> = new Set([0, 3, 4]);

/**
 * Direction from `from` to `to`. It follows the diatonic position; for
 * same-letter pitches (e.g. C4 -> C#4) it follows sounding height.
 */
export function directionBetween(from: Pitch, to: Pitch): Direction {
  const diatonic = diatonicIndex(to) - diatonicIndex(from);
  const semitones = midi(to) - midi(from);
  if (diatonic > 0 || (diatonic === 0 && semitones > 0)) return 'ascending';
  if (diatonic < 0 || (diatonic === 0 && semitones < 0)) return 'descending';
  return 'unison';
}

/** Interval between two pitches. Symmetric: the order of the arguments does not matter. */
export function intervalBetween(from: Pitch, to: Pitch): Interval {
  const sign = directionBetween(from, to) === 'descending' ? -1 : 1;
  const absDiatonic = (diatonicIndex(to) - diatonicIndex(from)) * sign;
  const absSemitones = (midi(to) - midi(from)) * sign;

  const octaves = Math.floor(absDiatonic / 7);
  const intervalClass = absDiatonic % 7;
  const reference = STEP_SEMITONES[intervalClass] ?? 0;
  const deviation = absSemitones - octaves * 12 - reference;

  return {
    quality: qualityFromDeviation(intervalClass, deviation),
    number: absDiatonic + 1,
  };
}

function qualityFromDeviation(intervalClass: number, deviation: number): Quality {
  if (PERFECT_CLASSES.has(intervalClass)) {
    switch (deviation) {
      case -2:
        return 'doublyDiminished';
      case -1:
        return 'diminished';
      case 0:
        return 'perfect';
      case 1:
        return 'augmented';
      case 2:
        return 'doublyAugmented';
    }
  } else {
    // The reference is the major interval; minor is one semitone smaller.
    switch (deviation) {
      case -3:
        return 'doublyDiminished';
      case -2:
        return 'diminished';
      case -1:
        return 'minor';
      case 0:
        return 'major';
      case 1:
        return 'augmented';
      case 2:
        return 'doublyAugmented';
    }
  }
  throw new RangeError(`Interval too altered to classify (class ${intervalClass}, deviation ${deviation})`);
}

/** Simple interval number (1-7), octaves and compounds folded: 8 -> 8, 9 -> 2, 15 -> 8. */
export function simpleNumber(interval: Interval): number {
  if (interval.number <= 8) return interval.number;
  const folded = ((interval.number - 1) % 7) + 1;
  return folded === 1 ? 8 : folded;
}

export function isCompound(interval: Interval): boolean {
  return interval.number > 8;
}
