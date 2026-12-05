/**
 * The logo: a staff of five parallel lines that together follow the beat of an electrocardiogram (Tactus: the beat, and the
 * heartbeat): the lines are flat, swell with a small P wave, rise in the sharp R wave and fall below in the S wave, then swell
 * again in the T wave. Each line is the same wave moved down by one line spacing, so they stay parallel like a rastrum drawing a
 * staff. The shape is a sum of smooth bumps (Gaussians), so the lines fan out round the peak and never cross.
 *
 * The box is 40 wide and 40 x 1.618 = 64.72 high (the owner's proportion for the logo). `scripts/makeIcons.py` has the same
 * numbers and draws `public/icon.svg` and the PNG icons: keep them in step.
 */
export const LOGO_WIDTH = 40;
export const LOGO_HEIGHT = 64.72;
export const LOGO_STROKE = 2;

/** Vertical position of the middle line, and the distance between lines. */
const MIDDLE = 37;
const SPACING = 4.2;
/** Height of the R wave and width of the R and S waves. */
const PEAK = 22;
const SHARPNESS = 2.6;
const STEPS = 120;

function bump(x: number, centre: number, width: number): number {
  return Math.exp(-(((x - centre) / width) ** 2) / 2);
}

/** How far the wave lifts the line at x (negative = up in the drawing). */
export function wave(x: number): number {
  return -(
    2.6 * bump(x, 8, 2.6) - // P
    1.6 * bump(x, 15.2, 1.1) + // Q: a small dip before the peak
    PEAK * bump(x, 18.5, SHARPNESS) - // R
    0.55 * PEAK * bump(x, 22.6, SHARPNESS * 1.05) + // S
    4.2 * bump(x, 31, 3.2) // T
  );
}

/** The five lines as SVG path data, from the top one to the bottom one. */
export function logoPaths(): string[] {
  return [-2, -1, 0, 1, 2].map((line) => {
    const points = Array.from({ length: STEPS + 1 }, (_unused, step) => {
      const x = (LOGO_WIDTH * step) / STEPS;
      return `${x.toFixed(2)} ${(MIDDLE + line * SPACING + wave(x)).toFixed(2)}`;
    });
    return `M${points.join(' L')}`;
  });
}
