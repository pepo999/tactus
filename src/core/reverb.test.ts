import { describe, expect, it } from 'vitest';
import { roomResponse } from './reverb';

describe('the room of the reverb', () => {
  const rate = 8000;
  const energy = (samples: Float32Array, from = 0, to = samples.length) => samples.slice(from, to).reduce((sum, x) => sum + x * x, 0);
  it('has the same energy whatever its length', () => {
    for (const seconds of [0.5, 2, 4]) expect(energy(roomResponse(rate, seconds, 0))).toBeCloseTo(1, 4);
  });
  it('is silent at first, then dies away', () => {
    const room = roomResponse(rate, 2, 0);
    expect(energy(room, 0, 90)).toBe(0);
    const [early, middle, late] = [0, 1, 2].map((i) => energy(room, 100 + i * 5000, 5100 + i * 5000)) as [number, number, number];
    expect(middle).toBeLessThan(early / 10);
    expect(late).toBeLessThan(middle / 10);
  });
  it('is different for each ear, and the same every time', () => {
    expect(roomResponse(rate, 0.5, 0)).toEqual(roomResponse(rate, 0.5, 0));
    expect(roomResponse(rate, 0.5, 0)).not.toEqual(roomResponse(rate, 0.5, 1));
  });
});
