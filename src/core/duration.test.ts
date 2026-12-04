import { describe, expect, it } from 'vitest';
import {
  addDurations,
  compareDurations,
  duration,
  durationEquals,
  formatDuration,
  HALF,
  parseDuration,
  QUARTER,
  WHOLE,
} from './duration';

describe('duration', () => {
  it('reduces to lowest terms', () => {
    expect(duration(2, 4)).toEqual({ numerator: 1, denominator: 2 });
    expect(duration(4, 2)).toEqual({ numerator: 2, denominator: 1 });
  });

  it.each([
    [0, 1],
    [-1, 2],
    [1, 0],
    [1, -2],
    [1.5, 2],
    [1, 2.5],
  ])('rejects %d/%d', (n, d) => {
    expect(() => duration(n, d)).toThrow(RangeError);
  });
});

describe('arithmetic and comparison', () => {
  it('adds exactly, without floating-point drift', () => {
    expect(addDurations(HALF, HALF)).toEqual(WHOLE);
    expect(addDurations(QUARTER, QUARTER)).toEqual(HALF);
    expect(addDurations(duration(1, 3), duration(1, 6))).toEqual(HALF);
  });

  it('compares', () => {
    expect(compareDurations(QUARTER, HALF)).toBeLessThan(0);
    expect(compareDurations(WHOLE, HALF)).toBeGreaterThan(0);
    expect(compareDurations(HALF, duration(2, 4))).toBe(0);
  });

  it('checks equality regardless of how it was written', () => {
    expect(durationEquals(HALF, duration(3, 6))).toBe(true);
    expect(durationEquals(HALF, QUARTER)).toBe(false);
  });
});

describe('parseDuration / formatDuration', () => {
  it.each(['1', '1/2', '2', '1/8', '3/4'])('round-trips %s', (text) => {
    expect(formatDuration(parseDuration(text))).toBe(text);
  });

  it('normalises on parse', () => {
    expect(parseDuration('2/4')).toEqual(HALF);
  });

  it.each(['', '1/', '/2', 'a', '1/2/3', '-1/2', '0', '1/0', '0.5'])('rejects "%s"', (text) => {
    expect(() => parseDuration(text)).toThrow();
  });
});
