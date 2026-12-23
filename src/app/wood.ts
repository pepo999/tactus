/**
 * The Wood theme's background: dark oak, made by code. Pure and seeded: it gives the colour of a pixel. One continuous surface of
 * wood (no tiles, no seams: owner's request), the grain running down the page: flowing growth rings bent by noise into long
 * arches, fine fibres along the grain, a few darker pores and a slow change of tone across the page. Painted once on a canvas by
 * `decor.ts` (no animation).
 */

export interface WoodParams {
  readonly seed: number;
}

export function woodParams(seed: number): WoodParams {
  return { seed };
}

function hash(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise in 0..1 (the other painted themes use it too). */
export function noise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const top = hash(ix, iy, seed) * (1 - sx) + hash(ix + 1, iy, seed) * sx;
  const bottom = hash(ix, iy + 1, seed) * (1 - sx) + hash(ix + 1, iy + 1, seed) * sx;
  return top * (1 - sy) + bottom * sy;
}

// dark oak: from the darkest grain to the lightest
const DARK: readonly [number, number, number] = [42, 25, 14];
const LIGHT: readonly [number, number, number] = [104, 68, 38];

// Oval figures in the grain (the "eyes" of a board): rare, mostly long and upright like the grain, a few rounder ones. They sit on a
// coarse grid, at most one in a cell, so they never need to be listed and the colour of a pixel stays a pure function of x and y.
const CELL_W = 430;
const CELL_H = 560;
const OVAL_CHANCE = 0.5;

interface Oval {
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
  readonly rings: number;
}

function ovalOf(cellX: number, cellY: number, seed: number): Oval | undefined {
  if (hash(cellX, cellY, seed + 31) > OVAL_CHANCE) return undefined;
  const round = hash(cellX, cellY, seed + 37) < 0.3;
  const rx = 14 + 26 * hash(cellX, cellY, seed + 41);
  const ry = round ? rx * (1.1 + 0.7 * hash(cellX, cellY, seed + 43)) : rx * (2.4 + 3.2 * hash(cellX, cellY, seed + 47));
  return {
    cx: (cellX + 0.15 + 0.7 * hash(cellX, cellY, seed + 53)) * CELL_W,
    cy: (cellY + 0.15 + 0.7 * hash(cellX, cellY, seed + 59)) * CELL_H,
    rx,
    ry,
    rings: 3 + Math.floor(3 * hash(cellX, cellY, seed + 61)),
  };
}

/** How much the ovals take over the grain at this point (0..1) and the ring pattern there (0..1). */
function ovalGrain(x: number, y: number, seed: number): { weight: number; rings: number; core: number } {
  let weight = 0;
  let rings = 0;
  let core = 0;
  const cellX = Math.floor(x / CELL_W);
  const cellY = Math.floor(y / CELL_H);
  for (let i = cellX - 1; i <= cellX + 1; i++) {
    for (let j = cellY - 1; j <= cellY + 1; j++) {
      const oval = ovalOf(i, j, seed);
      if (!oval) continue;
      // the outline is bent a little by noise, so it is not a perfect ellipse
      const wobble = 1 + 0.18 * (noise(x * 0.02, y * 0.02, seed + 67) - 0.5);
      const d = Math.hypot((x - oval.cx) / oval.rx, (y - oval.cy) / oval.ry) * wobble;
      if (d >= 2.8) continue;
      const w = 1 - Math.min(1, Math.max(0, (d - 1.2) / 1.6)) ** 1;
      if (w > weight) {
        weight = w;
        rings = 0.5 + 0.5 * Math.sin(d * oval.rings * Math.PI * 1.6);
        core = d < 0.45 ? 1 - d / 0.45 : 0;
      }
    }
  }
  return { weight, rings, core };
}

export function woodColor(params: WoodParams, x: number, y: number): [number, number, number] {
  const { seed } = params;
  // the rings: stripes across the page, bent by two scales of noise into long arches (the grain of a flat-sawn board)
  const bent = x + 70 * noise(y * 0.0035, x * 0.002, seed) + 22 * noise(y * 0.011 + 9, x * 0.006, seed + 3) + 8 * noise(y * 0.03, x * 0.02, seed + 5);
  const rings = 0.5 + 0.5 * Math.sin(bent * 0.16);
  const ringsFine = 0.5 + 0.5 * Math.sin(bent * 0.55 + 2 * noise(y * 0.01, x * 0.01, seed + 6));
  // thin fibres along the grain
  const fibres = noise(x * 0.8, y * 0.018, seed + 1);
  // a few darker pores
  const pores = noise(x * 0.45, y * 0.12, seed + 2) > 0.82 ? 0.65 : 1;
  // a slow change of tone over the page
  const tone = noise(x * 0.004, y * 0.003, seed + 4);
  let grain = (0.25 + 0.3 * tone + 0.22 * rings + 0.1 * ringsFine + 0.18 * fibres) * pores;
  const oval = ovalGrain(x, y, seed);
  if (oval.weight > 0) {
    const eye = (0.2 + 0.4 * oval.rings + 0.15 * fibres) * (1 - 0.45 * oval.core);
    grain = grain * (1 - oval.weight * 0.85) + eye * oval.weight * 0.85;
  }
  const mix = (low: number, high: number): number => Math.round(low + (high - low) * grain);
  return [mix(DARK[0], LIGHT[0]), mix(DARK[1], LIGHT[1]), mix(DARK[2], LIGHT[2])];
}
