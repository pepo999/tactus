import { describe, expect, it } from 'vitest';
import { clampTuning, DEFAULT_TUNING, frequencyOf, MAX_TUNING, MIN_TUNING } from './tuning';

describe('tuning', () => {
  it('puts A4 at the reference and doubles an octave up', () => {
    expect(frequencyOf(69)).toBe(440);
    expect(frequencyOf(81)).toBeCloseTo(880, 9);
    expect(frequencyOf(60)).toBeCloseTo(261.6256, 3);
    expect(frequencyOf(69, 432)).toBe(432);
    expect(frequencyOf(57, 415)).toBeCloseTo(207.5, 9);
  });

  it('keeps a valid value, rounds it and limits it to the range', () => {
    expect(clampTuning(442)).toBe(442);
    expect(clampTuning(441.6)).toBe(442);
    expect(clampTuning(100)).toBe(MIN_TUNING);
    expect(clampTuning(900)).toBe(MAX_TUNING);
    expect(clampTuning('440')).toBe(DEFAULT_TUNING);
    expect(clampTuning(Number.NaN)).toBe(DEFAULT_TUNING);
  });
});
