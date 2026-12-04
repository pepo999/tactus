/**
 * The marks of old paper for the light theme: small brown specks ("foxing"), more
 * of them near the edges, and a few large faint stains. Pure: same seed, same paper.
 */
import { seededRandom } from '../core';

export interface Speck {
  /** Position, in percent of the screen. */
  readonly x: number;
  readonly y: number;
  /** Diameter in pixels. */
  readonly size: number;
  readonly opacity: number;
  /** 0 = light tan, 1 = dark brown. */
  readonly tone: number;
}

export interface Stain {
  readonly x: number;
  readonly y: number;
  /** Diameter in pixels. */
  readonly size: number;
  readonly opacity: number;
}

export interface Paper {
  readonly specks: readonly Speck[];
  readonly stains: readonly Stain[];
}

export interface PaperOptions {
  readonly seed: number;
  readonly specks?: number;
  readonly stains?: number;
}

/** Share of the specks that gather along the edges, where paper ages first. */
const EDGE_SHARE = 0.4;
const EDGE_DEPTH = 12; // percent of the screen

export function paperLayout({ seed, specks = 140, stains = 6 }: PaperOptions): Paper {
  const random = seededRandom(seed);
  const marks: Speck[] = [];
  for (let n = 0; n < specks; n++) {
    let x = random.next() * 100;
    let y = random.next() * 100;
    if (random.next() < EDGE_SHARE) {
      const depth = random.next() * EDGE_DEPTH;
      const side = random.int(4);
      if (side === 0) x = depth;
      else if (side === 1) x = 100 - depth;
      else if (side === 2) y = depth;
      else y = 100 - depth;
    }
    const roll = random.next();
    marks.push({
      x,
      y,
      // mostly tiny, rarely up to about 4 px
      size: 0.6 + Math.pow(roll, 4) * 3.6,
      opacity: 0.12 + random.next() * 0.38,
      tone: random.next(),
    });
  }
  const patches: Stain[] = Array.from({ length: stains }, () => ({
    x: random.next() * 100,
    y: random.next() * 100,
    size: 140 + random.next() * 220,
    opacity: 0.04 + random.next() * 0.06,
  }));
  return { specks: marks, stains: patches };
}
