import { describe, expect, it } from 'vitest';
import { ceilingCurve } from './synth';

describe('the ceiling at the end of the sound path', () => {
  const range = 4;
  const curve = ceilingCurve(range, 4097);
  const at = (x: number) => curve[Math.round(((x / range + 1) / 2) * 4096)] as number;
  it('leaves normal levels as they are', () => {
    for (const x of [-0.75, -0.3, 0, 0.5, 0.75]) expect(at(x)).toBeCloseTo(x, 2);
  });
  it('never goes past 1, and never turns back', () => {
    expect(Math.max(...curve)).toBeLessThanOrEqual(1);
    expect(Math.min(...curve)).toBeGreaterThanOrEqual(-1);
    for (let i = 1; i < curve.length; i++) expect(curve[i] as number).toBeGreaterThanOrEqual(curve[i - 1] as number);
  });
});
