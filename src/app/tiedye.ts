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

/** A line pulled out of a point, like a stick dragged through liquid colour: it drags the colour with it, along the line. */
export interface TieDyeDrag {
  /** Where the line starts (its own point, not a centre of a spiral). */
  readonly x: number;
  readonly y: number;
  /** Direction (radians) and length of the line, the width of the dragged band, how far the colour is carried. */
  readonly angle: number;
  readonly length: number;
  readonly width: number;
  readonly pull: number;
  /** Where it is in its slow sway (phase and speed), so the lines swing and stretch instead of staying put. */
  readonly phase: number;
  readonly speed: number;
}

export interface TieDyeParams {
  readonly drags: readonly TieDyeDrag[];
  readonly centers: readonly TieDyeCenter[];
  /** Sine waves that bend the picture. */
  readonly bends: readonly { readonly amount: number; readonly kx: number; readonly ky: number; readonly phase: number }[];
  /** The picture is taller than wide: height over width. */
  readonly aspect: number;
  /** A smooth, random bending of the colour circle (new colours at every start, like oil on water). */
  readonly palette: { readonly offset: number; readonly a1: number; readonly p1: number; readonly a2: number; readonly p2: number };
}

/** Whole number of windings of a centre, so the colour meets itself where the angle wraps round (no seam). */
export function centerWindings(center: TieDyeCenter): number {
  return Math.sign(center.turn) * Math.max(1, Math.round(Math.abs(center.turn * center.arms * 0.5)));
}

/** Lines pulled out of points. */
const LINE_ORIGINS = 4;
const LINES_PER_ORIGIN = 4;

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
  // the lines start from points of their own, not from the centres of the spirals
  const drags = Array.from({ length: LINE_ORIGINS }, () => {
    const x = between(0.1, 0.9);
    const y = between(0.1, aspect - 0.1);
    return Array.from({ length: LINES_PER_ORIGIN }, (_, index): TieDyeDrag => ({
      x,
      y,
      // spread round the point with some random variation in direction and length
      angle: ((index + between(-0.4, 0.4)) / LINES_PER_ORIGIN) * Math.PI * 2,
      length: between(0.25, 0.7),
      width: between(0.03, 0.07),
      pull: between(0.06, 0.16) * (random.next() < 0.5 ? -1 : 1),
      phase: between(0, Math.PI * 2),
      speed: between(0.08, 0.2),
    }));
  }).flat();
  // drawn last, so the layout of a seed is unchanged; amplitudes keep the bending monotonic (2*pi*a1 + 4*pi*a2 < 1)
  const palette = {
    offset: between(0, 1),
    a1: between(0.04, 0.09),
    p1: between(0, Math.PI * 2),
    a2: between(0.015, 0.04),
    p2: between(0, Math.PI * 2),
  };
  return { centers, drags, bends, aspect, palette };
}

function hslToRgb(hue: number, saturation: number, lightness: number): [number, number, number] {
  const a = saturation * Math.min(lightness, 1 - lightness);
  const channel = (n: number) => {
    const k = (n + hue * 12) % 12;
    return lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [Math.round(channel(0) * 255), Math.round(channel(8) * 255), Math.round(channel(4) * 255)];
}

/** How vivid the colours are (0 grey, 1 full); it was 0.85, the owner found that too much. */
export const BASE_SATURATION = 0.68;
/** How much darker the colour is where a stick has passed (lightness taken away, 0 to 1). */
export const STREAK_DARKNESS = 0.2;
/** How fast the colours flow outward from the centres: cycles of the rainbow per second (one in about 25 s). */
export const FLOW_SPEED = 0.04;
/** How fast the folds of the cloth sway: radians per second of their phase. */
export const SWAY_SPEED = 0.12;

/**
 * The colour at a point: x from 0 to 1 across, y from 0 to the aspect ratio down. `time` (seconds) makes it move like a
 * liquid: the bands of colour flow away from the centres and the bends sway; at time 0 it is the still picture. The picture
 * at time t and t + 1 / FLOW_SPEED is the same up to the swaying, so it never has to be restarted.
 */
export function tieDyeColor(params: TieDyeParams, x: number, y: number, time = 0): [number, number, number] {
  let px = x;
  let py = y;
  for (const bend of params.bends) {
    px += bend.amount * Math.sin(bend.kx * y + bend.phase + time * SWAY_SPEED);
    py += bend.amount * Math.sin(bend.ky * x + bend.phase * 1.7 - time * SWAY_SPEED);
  }
  // the sticks: the colour at this point is the one that was upstream, carried along each line; the lines are also darker
  let streak = 0;
  for (const drag of params.drags) {
    const sway = Math.sin(time * drag.speed + drag.phase);
    const angle = drag.angle + 0.35 * sway;
    const length = drag.length * (1 + 0.25 * Math.sin(time * drag.speed * 0.7 + drag.phase * 2));
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    const rx = px - drag.x;
    const ry = py - drag.y;
    const along = rx * ux + ry * uy;
    if (along <= 0 || along >= length) continue;
    const across = (rx * uy - ry * ux) / drag.width;
    const strength = Math.exp(-across * across) * Math.sin((Math.PI * along) / length);
    streak += strength;
    const carried = drag.pull * strength;
    px -= ux * carried;
    py -= uy * carried;
  }
  // each centre says a hue (a point on the colour circle) and how near a pleat is; nearer centres count more
  let cos = 0;
  let sin = 0;
  let weights = 0;
  let nearest = Infinity;
  for (const center of params.centers) {
    const dx = px - center.x;
    const dy = py - center.y;
    const distance = Math.hypot(dx, dy);
    nearest = Math.min(nearest, distance);
    const turns = Math.atan2(dy, dx) / (Math.PI * 2);
    // a whole number of windings, so the colour meets itself where the angle wraps round (no seam)
    const windings = centerWindings(center);
    const phase = windings * turns + center.rings * distance - time * FLOW_SPEED;
    const weight = 1 / (distance * distance + 0.03);
    cos += weight * Math.cos(phase * Math.PI * 2);
    sin += weight * Math.sin(phase * Math.PI * 2);
    weights += weight;
  }
  const turned = (Math.atan2(sin, cos) / (Math.PI * 2) + 1) % 1;
  const { offset, a1, p1, a2, p2 } = params.palette;
  const hue = (((turned + offset + a1 * Math.sin(turned * Math.PI * 2 + p1) + a2 * Math.sin(turned * Math.PI * 4 + p2)) % 1) + 1) % 1;
  // where the centres pull the hue in opposite ways it changes from one pixel to the next (the little squares): there the
  // colour is made paler and softer, so the jump is not seen; `agreement` is 1 when they agree and falls towards 0 where they cancel
  const agreement = Math.min(1, Math.hypot(cos, sin) / weights / 0.5);
  // right at a centre the hue turns through every colour in a point: paled too, so no coloured star is left there
  const close = Math.min(1, nearest / 0.06);
  const soft = agreement * agreement * (3 - 2 * agreement) * close * close * (3 - 2 * close);
  return hslToRgb(hue, BASE_SATURATION * (0.35 + 0.65 * soft), 0.4 + 0.12 * (1 - soft) - STREAK_DARKNESS * Math.min(1, streak));
}
