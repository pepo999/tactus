import { describe, expect, it } from 'vitest';
import { FLOW_SPEED, tieDyeColor, tieDyeParams } from './tiedye';

describe('tie-dye', () => {
  it('has the same picture for the same seed and another for another seed', () => {
    expect(tieDyeParams(5)).toEqual(tieDyeParams(5));
    expect(tieDyeParams(5)).not.toEqual(tieDyeParams(6));
  });

  it('has two or three spirals with pleats, inside the picture', () => {
    for (let seed = 0; seed < 50; seed++) {
      const { centers, aspect } = tieDyeParams(seed);
      expect(centers.length).toBeGreaterThanOrEqual(2);
      expect(centers.length).toBeLessThanOrEqual(3);
      for (const center of centers) {
        expect(center.arms).toBeGreaterThanOrEqual(5);
        expect(center.arms).toBeLessThanOrEqual(8);
        expect(center.x).toBeGreaterThan(0);
        expect(center.x).toBeLessThan(1);
        expect(center.y).toBeGreaterThan(0);
        expect(center.y).toBeLessThan(aspect);
      }
    }
  });

  it('gives valid colours everywhere, with the whole range of hues and some pale creases', () => {
    const params = tieDyeParams(11);
    let pale = 0;
    let reds = 0;
    let greens = 0;
    let blues = 0;
    for (let i = 0; i < 60; i++) {
      for (let j = 0; j < 100; j++) {
        const [r, g, b] = tieDyeColor(params, i / 60, (j / 100) * params.aspect);
        for (const channel of [r, g, b]) {
          expect(channel).toBeGreaterThanOrEqual(0);
          expect(channel).toBeLessThanOrEqual(255);
          expect(Number.isInteger(channel)).toBe(true);
        }
        if (Math.min(r, g, b) > 60) pale++;
        if (r > g + 60 && r > b + 60) reds++;
        if (g > r + 60 && g > b + 60) greens++;
        if (b > r + 60 && b > g + 60) blues++;
      }
    }
    expect(pale).toBeGreaterThan(0);
    expect(reds).toBeGreaterThan(100);
    expect(greens).toBeGreaterThan(100);
    expect(blues).toBeGreaterThan(100);
  });

  it('moves with time, is the old picture at time 0, and gives valid colours', () => {
    const params = tieDyeParams(3);
    expect(tieDyeColor(params, 0.4, 0.7, 0)).toEqual(tieDyeColor(params, 0.4, 0.7));
    expect(tieDyeColor(params, 0.4, 0.7, 5)).not.toEqual(tieDyeColor(params, 0.4, 0.7, 0));
    for (const channel of tieDyeColor(params, 0.2, 0.3, 123.4)) {
      expect(channel).toBeGreaterThanOrEqual(0);
      expect(channel).toBeLessThanOrEqual(255);
    }
    expect(FLOW_SPEED).toBeGreaterThan(0);
  });
});
