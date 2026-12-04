import { directionBetween } from './interval';
import type { Pitch } from './pitch';

/**
 * Relative motion of two voices between two moments.
 * - contraryMotion: they move in opposite directions;
 * - similarMotion: they move in the same direction (parallel motion included);
 * - obliqueMotion: one moves, the other stays;
 * - noMotion: neither moves.
 */
export type Motion = 'contraryMotion' | 'similarMotion' | 'obliqueMotion' | 'noMotion';

export function motionBetween(
  upperFrom: Pitch,
  upperTo: Pitch,
  lowerFrom: Pitch,
  lowerTo: Pitch,
): Motion {
  const upper = directionBetween(upperFrom, upperTo);
  const lower = directionBetween(lowerFrom, lowerTo);
  if (upper === 'unison' && lower === 'unison') return 'noMotion';
  if (upper === 'unison' || lower === 'unison') return 'obliqueMotion';
  return upper === lower ? 'similarMotion' : 'contraryMotion';
}
