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

/** A bright star: bigger, with a halo, and a very faint colour (blue, red, yellow or pink) in the star and its halo. */
export interface BrightStar {
  readonly x: number;
  readonly y: number;
  /** Diameter in pixels. */
  readonly size: number;
  /** Radius of the (small) glow in pixels, used for the glow's reach only. */
  readonly halo: number;
  /** The faint colour as red, green, blue (0-255): near white, so the hue is hardly felt. */
  readonly tint: readonly [number, number, number];
  readonly twinkle: boolean;
  readonly period: number;
  readonly delay: number;
}

/** Faint hues: blue, red, yellow, pink. */
const TINTS: readonly (readonly [number, number, number])[] = [
  [205, 225, 255],
  [255, 214, 206],
  [255, 243, 204],
  [255, 214, 236],
];

/** A handful of bright stars, spread apart (the dark theme draws them on top of the small ones). */
export function brightStarLayout({ seed, count = 6 }: StarOptions): BrightStar[] {
  const random = seededRandom(seed * 7919 + 13);
  const stars: BrightStar[] = [];
  for (let n = 0; n < count; n++) {
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const x = 5 + random.next() * 90;
      const y = 4 + random.next() * 88;
      if (stars.some((other) => Math.hypot(other.x - x, other.y - y) < 22)) continue;
      const size = 3.6 + random.next() * 2.4;
      stars.push({
        x,
        y,
        size,
        halo: size * (3 + random.next() * 2),
        tint: TINTS[random.int(TINTS.length)] as readonly [number, number, number],
        twinkle: random.next() < 0.5,
        period: 4 + random.next() * 4,
        delay: random.next() * 6,
      });
      break;
    }
  }
  return stars;
}
