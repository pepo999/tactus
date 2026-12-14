import { durationEquals, formatDuration } from './duration';
import type { Tonality } from './tonality';
import type { Metre } from './timeSignature';
import type { CanonSpec } from './canon';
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
  /** Set on a canon: the setup the follower was derived from. A canon has two or more counterpoint voices and no cantus firmus. */
  readonly canon?: CanonSpec;
}

/**
 * Creates an exercise. It must have exactly one cantus firmus (a canon has none: two counterpoint voices),
 * and all voices must have the same total length.
 * A cantus firmus alone is allowed (e.g. before the user writes the counterpoint,
 * or for ear-training dictation).
 */
export function exercise(fields: Exercise): Exercise {
  const { voices } = fields;
  if (voices.length === 0) {
    throw new RangeError('An exercise needs at least one voice');
  }
  if (fields.canon) {
    const species = 5;
    const wanted = 2 + (fields.canon.more?.length ?? 0);
    const given = fields.canon.cantus ? 1 : 0;
    const imitating = voices.filter((voice) => voice.role === 'counterpoint' && voice.species === species);
    if (imitating.length !== wanted || voices.length !== wanted + given || voices.filter((voice) => voice.role === 'cantusFirmus').length !== given) {
      throw new RangeError(`A canon needs exactly ${wanted} counterpoint voices in species ${species}${given ? ' and a cantus firmus' : ''}`);
    }
  } else {
    const cantusCount = voices.filter((voice) => voice.role === 'cantusFirmus').length;
    if (cantusCount !== 1) {
      throw new RangeError(`An exercise needs exactly one cantus firmus, got ${cantusCount}`);
    }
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
