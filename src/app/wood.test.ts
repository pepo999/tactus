import { describe, expect, it } from 'vitest';
import { woodColor, woodParams } from './wood';

const params = woodParams(7);

describe('wood', () => {
  it('gives the same colour for the same pixel and seed', () => {
    expect(woodColor(params, 51, 77)).toEqual(woodColor(params, 51, 77));
    expect(woodColor(woodParams(8), 51, 77)).not.toEqual(woodColor(params, 51, 77));
  });
  it('is dark oak: dark on average, brown (red > green > blue), every channel valid', () => {
    let sum = 0;
    let count = 0;
    for (let y = 0; y < 600; y += 4) {
      for (let x = 0; x < 400; x += 4) {
        const [r, g, b] = woodColor(params, x, y);
        for (const channel of [r, g, b]) expect(channel >= 0 && channel <= 255).toBe(true);
        expect(r).toBeGreaterThanOrEqual(g);
        expect(g).toBeGreaterThanOrEqual(b);
        sum += (r + g + b) / 3;
        count++;
      }
    }
    expect(sum / count).toBeLessThan(90);
  });
  it('has a grain: the colour changes across the page more than down it', () => {
    const variation = (dx: number, dy: number) => {
      let total = 0;
      for (let i = 0; i < 300; i++) {
        const x = 20 + (i % 20) * 7;
        const y = 20 + Math.floor(i / 20) * 9;
        total += Math.abs(woodColor(params, x, y)[0] - woodColor(params, x + dx, y + dy)[0]);
      }
      return total;
    };
    expect(variation(6, 0)).toBeGreaterThan(variation(0, 6));
  });
});
