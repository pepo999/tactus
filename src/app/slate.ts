/**
 * The Blackboard theme's background, made by code. Pure and seeded: the colour of a point of the page, in pixels. A slate almost black, with the
 * pale sweeps a cloth leaves when chalk is wiped off, a fine grain and a little dust. Painted once by `decor.ts`.
 */
import { noise } from './wood';

export function slateColor(seed: number, x: number, y: number): [number, number, number] {
  // the cloth goes round in wide arcs: the streaks follow circles round a point off the page
  const dx = x + 260;
  const dy = y - 1500;
  const radius = Math.hypot(dx, dy) + 30 * noise(x * 0.004, y * 0.004, seed);
  const angle = Math.atan2(dy, dx) * 900;
  const streaks = 0.6 * noise(radius * 0.09, angle * 0.004, seed + 1) + 0.4 * noise(radius * 0.4, angle * 0.007, seed + 2);
  const wiped = Math.max(0, noise(x * 0.0055, y * 0.004, seed + 3) - 0.38) * 1.5;
  const grain = noise(x * 0.9, y * 0.9, seed + 4) - 0.5;
  const dust = noise(x * 0.55, y * 0.55, seed + 5) > 0.94 ? 1 : 0;
  const chalk = 24 * wiped * streaks + 4 * grain + 9 * dust * wiped;
  const tone = 24 + 5 * noise(x * 0.003, y * 0.003, seed + 6) + chalk;
  // chalk is a little warm, the slate a little cold
  const warm = Math.max(0, chalk) * 0.06;
  return [Math.round(tone + warm), Math.round(tone + 0.6), Math.round(tone + 2 - warm)];
}
