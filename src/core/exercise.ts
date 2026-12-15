import { durationEquals, formatDuration } from './duration';
import { keyAt, keySections, type KeySection } from './modulation';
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
  /**
   * Modulation (tonal exercises with a key): the key from each bar of the cantus firmus on, the first section being the home key at bar 0.
   * Absent = the whole exercise is in `tonality`. See `docs/modulation-design.md`.
   */
  readonly sections?: readonly KeySection[];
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
  if (fields.sections && !keySections(fields.tonality, fields.sections)) {
    throw new RangeError('The key sections must start at bar 0 in the home key and go only to related keys');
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

/** The key in force at a bar (an event of the cantus firmus; the bar of a canon or of a measured exercise counts the same way): the home key if the exercise does not modulate. */
export function tonalityAt(ex: Exercise, bar: number): Tonality {
  return keyAt(ex.tonality, ex.sections, bar);
}

/** Whether the exercise passes to another key somewhere. */
export function modulates(ex: Exercise): boolean {
  return (ex.sections?.length ?? 0) > 1;
}
