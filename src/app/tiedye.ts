/**
 * The Trippy theme's background: a rainbow tie-dye, made by code from a seed. Pure: it gives the colour of a point of the
 * picture; `decor.ts` paints a small canvas with it and stretches it over the page (the stretching softens it).
 * It imitates a spiral tie-dye: bands of colour wind round a few centres, the cloth is folded in pleats (pale creases that
 * go out from each centre) and the whole is bent a little, so no two skies are the same.
 */
import { seededRandom } from '../core';

export interface TieDyeCenter {
  readonly x: number;
  readonly y: number;
  /** Pleats (pale creases) round the centre: 5 to 8. */
  readonly arms: number;
  /** How tightly the colours wind: bands of the rainbow per unit of distance. */
  readonly rings: number;
  readonly turn: number;
}

export interface TieDyeParams {
  readonly centers: readonly TieDyeCenter[];
  /** Sine waves that bend the picture. */
  readonly bends: readonly { readonly amount: number; readonly kx: number; readonly ky: number; readonly phase: number }[];
  /** The picture is taller than wide: height over width. */
  readonly aspect: number;
}

export function tieDyeParams(seed: number, aspect = 1.7): TieDyeParams {
  const random = seededRandom(seed);
  const between = (low: number, high: number) => low + random.next() * (high - low);
  const count = 2 + random.int(2); // two or three spirals
  const centers = Array.from({ length: count }, (_, index): TieDyeCenter => ({
    // spread over the page: one in each third of the height
    x: between(0.15, 0.85),
    y: ((index + between(0.2, 0.8)) / count) * aspect,
    arms: 5 + random.int(4),
    rings: between(2.2, 4),
    turn: between(0.4, 1.2) * (random.next() < 0.5 ? -1 : 1),
  }));
  const bends = Array.from({ length: 3 }, () => ({
    amount: between(0.015, 0.05),
    kx: between(3, 9),
    ky: between(3, 9),
    phase: between(0, Math.PI * 2),
  }));
  return { centers, bends, aspect };
}

function hslToRgb(hue: number, saturation: number, lightness: number): [number, number, number] {
  const a = saturation * Math.min(lightness, 1 - lightness);
  const channel = (n: number) => {
    const k = (n + hue * 12) % 12;
    return lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [Math.round(channel(0) * 255), Math.round(channel(8) * 255), Math.round(channel(4) * 255)];
}

/** The colour at a point: x from 0 to 1 across, y from 0 to the aspect ratio down. */
export function tieDyeColor(params: TieDyeParams, x: number, y: number): [number, number, number] {
  let px = x;
  let py = y;
  for (const bend of params.bends) {
    px += bend.amount * Math.sin(bend.kx * y + bend.phase);
    py += bend.amount * Math.sin(bend.ky * x + bend.phase * 1.7);
  }
  // each centre says a hue (a point on the colour circle) and how near a pleat is; nearer centres count more
  let cos = 0;
  let sin = 0;
  let weights = 0;
  let crease = 0;
  for (const center of params.centers) {
    const dx = px - center.x;
    const dy = py - center.y;
    const distance = Math.hypot(dx, dy);
    const turns = Math.atan2(dy, dx) / (Math.PI * 2);
    // a whole number of windings, so the colour meets itself where the angle wraps round (no seam)
    const windings = Math.sign(center.turn) * Math.max(1, Math.round(Math.abs(center.turn * center.arms * 0.5)));
    const phase = windings * turns + center.rings * distance;
    const weight = 1 / (distance * distance + 0.03);
    cos += weight * Math.cos(phase * Math.PI * 2);
    sin += weight * Math.sin(phase * Math.PI * 2);
    crease += weight * Math.abs(Math.cos(Math.PI * turns * center.arms)) ** 10;
    weights += weight;
  }
  const hue = (Math.atan2(sin, cos) / (Math.PI * 2) + 1) % 1;
  const fold = crease / weights;
  return hslToRgb(hue, 0.85 - 0.3 * fold, 0.4 + 0.15 * fold);
}
