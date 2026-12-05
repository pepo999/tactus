import { describe, expect, it } from 'vitest';
import { barWidth, planSystems } from './system';

describe('barWidth', () => {
  it('grows with the number of notes, with a minimum', () => {
    expect(barWidth(1)).toBe(54);
    expect(barWidth(4)).toBeGreaterThan(barWidth(2));
  });
});

describe('planSystems', () => {
  it('puts every measure in exactly one system, in order', () => {
    const plan = planSystems(Array(11).fill(80), 360, 60);
    expect(plan.flatMap((system) => system.measures)).toEqual(Array.from({ length: 11 }, (_, i) => i));
  });

  it('fills each system as far as the width allows', () => {
    // 60 header + 3 x 80 = 300 fits in 360, a fourth bar would make 380
    const plan = planSystems(Array(7).fill(80), 360, 60);
    expect(plan.map((system) => system.measures.length)).toEqual([3, 3, 1]);
  });

  it('stretches the full systems to the width, the last one only a little', () => {
    const plan = planSystems(Array(7).fill(80), 360, 60);
    const total = (index: number) => (plan[index]?.widths ?? []).reduce((a, b) => a + b, 0);
    expect(total(0)).toBeCloseTo(300);
    expect(total(2)).toBeCloseTo(80 * 1.4);
  });

  it('puts one bar on a system even if it is wider than the line', () => {
    expect(planSystems([500, 500], 300, 60).map((s) => s.measures.length)).toEqual([1, 1]);
  });

  it('handles no measures', () => {
    expect(planSystems([], 300, 60)).toEqual([]);
  });
});

describe('planSystems for a sheet that scrolls', () => {
  it('puts every bar on one system at its natural width (no stretching)', () => {
    const plan = planSystems([54, 80, 128, 54], Number.POSITIVE_INFINITY, 60, 1);
    expect(plan).toHaveLength(1);
    expect(plan[0]?.measures).toEqual([0, 1, 2, 3]);
    expect(plan[0]?.widths).toEqual([54, 80, 128, 54]);
  });
});

