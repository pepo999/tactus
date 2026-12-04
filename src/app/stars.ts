/**
 * Where the stars of the dark theme go: small light dots of different sizes and
 * brightness, not too close to each other, a few of them twinkling.
 * Pure: same seed, same sky.
 */
import { seededRandom } from '../core';

export interface Star {
  /** Position, in percent of the screen. */
  readonly x: number;
  readonly y: number;
  /** Diameter in pixels. */
  readonly size: number;
  /** Brightness, 0-1. */
  readonly opacity: number;
  /** A twinkling star dims and brightens slowly; the others are still. */
  readonly twinkle: boolean;
  /** Seconds of one twinkle, and how long to wait before it starts (so they do not blink together). */
  readonly period: number;
  readonly delay: number;
}

export interface StarOptions {
  readonly seed: number;
  readonly count?: number;
}

const MIN_DISTANCE = 4.5; // percent of the screen, between two stars
const ATTEMPTS = 30;

export function starLayout({ seed, count = 70 }: StarOptions): Star[] {
  const random = seededRandom(seed);
  const stars: Star[] = [];
  for (let n = 0; n < count; n++) {
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const x = random.next() * 100;
      const y = random.next() * 100;
      // Most stars are tiny and faint; a few are bigger and bright.
      const brightness = Math.pow(random.next(), 2.2);
      const size = 1 + brightness * 2.4;
      const opacity = 0.3 + brightness * 0.65;
      const twinkle = random.next() < 0.25;
      const period = 3 + random.next() * 4;
      const delay = random.next() * period;
      if (stars.some((other) => Math.hypot(other.x - x, other.y - y) < MIN_DISTANCE)) continue;
      stars.push({ x, y, size, opacity, twinkle, period, delay });
      break;
    }
  }
  return stars;
}
