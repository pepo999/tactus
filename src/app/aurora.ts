/**
 * The Aurora theme's background, made by code: curtains of northern light on a night sky, that sway and drift slowly. Pure and seeded: the colour
 * of a point at a time; x goes from 0 to 1, y from 0 (top) to the height of the page over its width. `decor.ts` paints it on a small canvas a
 * few times a second, stretched by the stylesheet.
 */
import { noise } from './wood';

type Rgb = readonly [number, number, number];
const TOP: Rgb = [5, 8, 20];
const BOTTOM: Rgb = [10, 26, 36];

/** A curtain: the height of its lower edge (share of the page), its strength, and its colour at the foot and at the top. */
interface Curtain {
  readonly edge: number;
  readonly strength: number;
  readonly foot: Rgb;
  readonly crown: Rgb;
}
const CURTAINS: readonly Curtain[] = [
  { edge: 0.3, strength: 0.38, foot: [60, 200, 190], crown: [150, 70, 210] },
  { edge: 0.56, strength: 0.5, foot: [70, 225, 140], crown: [90, 80, 215] },
  { edge: 0.88, strength: 0.4, foot: [70, 215, 130], crown: [170, 60, 170] },
];

const smooth = (value: number, from: number, to: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export function auroraColor(seed: number, x: number, y: number, aspect: number, seconds: number): [number, number, number] {
  const depth = Math.min(1, Math.max(0, y / aspect));
  const color: [number, number, number] = [0, 0, 0];
  for (const channel of [0, 1, 2] as const) color[channel] = TOP[channel] + (BOTTOM[channel] - TOP[channel]) * depth;
  CURTAINS.forEach(({ edge, strength, foot, crown }, index) => {
    const own = seed + index * 11;
    // the lower edge: a long wave and smaller folds, both moving
    const wave = 0.13 * Math.sin(x * (2.4 + index * 0.5) + own + seconds * 0.06) + 0.3 * (noise(x * 2.6 + seconds * 0.035, own * 0.7 + seconds * 0.02, own) - 0.5);
    const above = edge * aspect + wave - y;
    // sharp below, fading slowly upwards
    const height = 0.34 + 0.22 * noise(x * 3 - seconds * 0.05, 3, own + 1);
    const veil = above < 0 ? Math.exp(above / 0.035) : Math.exp(-above / height);
    if (veil < 0.01) return;
    // upright rays, and stretches where the curtain is nearly gone
    const rays = 0.5 + 0.5 * noise(x * 13 + above * 0.6 + seconds * 0.12, seconds * 0.08, own + 2);
    const patches = 0.15 + 0.85 * smooth(noise(x * 1.7 - seconds * 0.03, seconds * 0.025, own + 3), 0.25, 0.75);
    const light = strength * veil * rays * patches;
    const rise = smooth(above, 0.02, 0.5);
    for (const channel of [0, 1, 2] as const) color[channel] += (foot[channel] + (crown[channel] - foot[channel]) * rise) * light;
  });
  return [Math.min(255, Math.round(color[0])), Math.min(255, Math.round(color[1])), Math.min(255, Math.round(color[2]))];
}
