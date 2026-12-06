import { durationEquals, formatDuration } from './duration';
import type { Tonality } from './tonality';
import type { Metre } from './timeSignature';
import { totalDuration, type Voice } from './voice';

/**
 * Where an exercise (in particular its cantus firmus) comes from.
 * Shown in small text in the UI.
 */
export type Source =
  | { readonly kind: 'published'; readonly author: string; readonly work: string; readonly location?: string }
  | { readonly kind: 'generated'; readonly seed: number };

export interface Exercise {
  readonly id?: string;
  readonly tonality: Tonality;
  /** Ordered from the highest voice to the lowest. */
  readonly voices: readonly Voice[];
  readonly source: Source;
  /** The metre of a harmony exercise with one chord per beat; absent in every other exercise (and in harmony with one chord per bar). */
  readonly metre?: Metre;
}

/**
 * Creates an exercise. It must have exactly one cantus firmus,
 * and all voices must have the same total length.
 * A cantus firmus alone is allowed (e.g. before the user writes the counterpoint,
 * or for ear-training dictation).
 */
export function exercise(fields: Exercise): Exercise {
  const { voices } = fields;
  if (voices.length === 0) {
    throw new RangeError('An exercise needs at least one voice');
  }
  const cantusCount = voices.filter((voice) => voice.role === 'cantusFirmus').length;
  if (cantusCount !== 1) {
    throw new RangeError(`An exercise needs exactly one cantus firmus, got ${cantusCount}`);
  }
  const lengths = voices.map(totalDuration);
  const [first] = lengths;
  if (first && lengths.some((length) => !durationEquals(length, first))) {
    throw new RangeError(`All voices must have the same length, got ${lengths.map(formatDuration).join(', ')}`);
  }
  return fields;
}

export function cantusFirmusOf(ex: Exercise): Voice {
  const cantus = ex.voices.find((voice) => voice.role === 'cantusFirmus');
  if (!cantus) throw new RangeError('Exercise has no cantus firmus');
  return cantus;
}
