/**
 * The Marble theme's background, made by code. Pure and seeded: the colour of a point of the page, in pixels. White marble with soft grey veins
 * that run aslant, bend, split and fade away, and a few very thin ones of old gold. Painted once by `decor.ts`.
 */
import { noise } from './wood';

type Rgb = readonly [number, number, number];
const STONE: Rgb = [246, 244, 240];
const CLOUD: Rgb = [226, 225, 224];
const VEIN: Rgb = [128, 130, 138];
const GOLD: Rgb = [186, 152, 84];

/** How close the point is to a line where the noise crosses its middle: 1 on the line, 0 away from it. */
const ridge = (value: number, width: number): number => Math.max(0, 1 - Math.abs(value - 0.5) / width);
const smooth = (value: number, from: number, to: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export function marbleColor(seed: number, x: number, y: number): [number, number, number] {
  // the page is turned, so that the veins run from corner to corner, and stretched along them
  const along = x * 0.62 + y * 0.78;
  const across = x * 0.78 - y * 0.62;
  // bent by two scales of noise
  const bendA = 150 * (noise(x * 0.004, y * 0.004, seed) - 0.5) + 46 * (noise(x * 0.015, y * 0.015, seed + 1) - 0.5) + 12 * (noise(x * 0.05, y * 0.05, seed + 2) - 0.5);
  const u = across + bendA;
  const main = ridge(noise(u * 0.0075, along * 0.0014, seed + 3), 0.036) ** 1.6 * smooth(noise(x * 0.005, y * 0.005, seed + 4), 0.35, 0.7);
  const halo = ridge(noise(u * 0.0075, along * 0.0014, seed + 3), 0.22) ** 2 * smooth(noise(x * 0.005, y * 0.005, seed + 4), 0.3, 0.8);
  const thin = ridge(noise((u + bendA * 0.7) * 0.02, along * 0.005, seed + 5), 0.03) * smooth(noise(x * 0.008, y * 0.008, seed + 6), 0.5, 0.8);
  const gold = ridge(noise((u - bendA * 0.4) * 0.006, along * 0.002, seed + 7), 0.011) * smooth(noise(x * 0.006, y * 0.006, seed + 8), 0.55, 0.8);
  const cloud = 0.75 * noise(u * 0.006, along * 0.003, seed + 9) + 0.25 * noise(x * 0.03, y * 0.03, seed + 10);
  const grey = Math.min(0.75, 0.5 * main + 0.09 * halo + 0.3 * thin);
  const mix = (channel: 0 | 1 | 2): number => {
    const stone = STONE[channel] + (CLOUD[channel] - STONE[channel]) * cloud;
    const veined = stone + (VEIN[channel] - stone) * grey;
    return Math.round(veined + (GOLD[channel] - veined) * 0.65 * gold);
  };
  return [mix(0), mix(1), mix(2)];
}
