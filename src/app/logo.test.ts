import { describe, expect, it } from 'vitest';
import { LOGO_HEIGHT, LOGO_WIDTH, logoPaths, wave } from './logo';

describe('logo', () => {
  it('is as high as its width times the golden ratio', () => {
    expect(LOGO_HEIGHT / LOGO_WIDTH).toBeCloseTo(1.618, 3);
  });

  it('has five lines that stay inside the box', () => {
    const paths = logoPaths();
    expect(paths).toHaveLength(5);
    for (const path of paths) {
      const ys = path.slice(1).split(' L').map((point) => Number(point.split(' ')[1]));
      for (const y of ys) {
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(LOGO_HEIGHT);
      }
    }
  });

  it('is flat at both ends, with a high peak and a dip after it', () => {
    expect(Math.abs(wave(0))).toBeLessThan(0.1);
    expect(Math.abs(wave(40))).toBeLessThan(0.1);
    expect(wave(18.5)).toBeLessThan(-15); // up
    const lowest = Math.max(...Array.from({ length: 60 }, (_unused, i) => wave(20 + i / 10)));
    expect(lowest).toBeGreaterThan(5); // down, after the peak
  });
});
