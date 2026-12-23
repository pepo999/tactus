/**
 * The Water theme's background, made by code: the light on the bottom of a pool, a net of bright lines that drifts slowly. Pure and seeded: the
 * colour of a point at a time; x goes from 0 to 1, y from 0 (top) to the height of the page over its width. `decor.ts` paints it on a
 * small canvas a few times a second, stretched by the stylesheet.
 */
import { noise } from './wood';

type Rgb = readonly [number, number, number];
const TOP: Rgb = [176, 226, 230];
const BOTTOM: Rgb = [120, 196, 210];
const LIGHT: Rgb = [240, 254, 252];

/** The lines where two sheets of moving noise meet. */
function net(x: number, y: number, t: number, scale: number, seed: number): number {
  const a = noise(x * scale + t * 0.11, y * scale + t * 0.05, seed);
  const b = noise(x * scale - t * 0.07 + 7, y * scale + t * 0.09, seed + 1);
  return Math.max(0, 1 - Math.abs(a - b) * 5.5) ** 3;
}

export function waterColor(seed: number, x: number, y: number, aspect: number, seconds: number): [number, number, number] {
  // the net itself sways a little
  const sx = x + 0.05 * Math.sin(y * 7 + seconds * 0.35);
  const sy = y + 0.05 * Math.sin(x * 8 - seconds * 0.3);
  const light = Math.min(1, 0.62 * net(sx, sy, seconds, 5, seed) + 0.3 * net(sx, sy, seconds * 1.3, 9, seed + 5)) * (0.55 + 0.45 * noise(x * 2 + seconds * 0.04, y * 2, seed + 9));
  const depth = Math.min(1, Math.max(0, y / aspect));
  const mix = (channel: 0 | 1 | 2): number => {
    const water = TOP[channel] + (BOTTOM[channel] - TOP[channel]) * depth;
    return Math.round(water + (LIGHT[channel] - water) * light);
  };
  return [mix(0), mix(1), mix(2)];
}
