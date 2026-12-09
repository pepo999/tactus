import { describe, expect, it } from 'vitest';
import { clampMasterVolume, DEFAULT_MASTER_VOLUME, masterVolumeToDb } from './masterVolume';

describe('master volume', () => {
  it('is 6 dB louder than the old level by default and 12 dB at the maximum', () => {
    expect(masterVolumeToDb(DEFAULT_MASTER_VOLUME)).toBeCloseTo(6, 6);
    expect(masterVolumeToDb(1)).toBeCloseTo(12, 6);
  });

  it('is silent at 0 and grows with the slider', () => {
    expect(masterVolumeToDb(0)).toBe(Number.NEGATIVE_INFINITY);
    expect(masterVolumeToDb(0.01)).toBeLessThan(masterVolumeToDb(0.5));
    expect(masterVolumeToDb(0.5)).toBeLessThan(masterVolumeToDb(0.9));
  });

  it('reads saved values strictly', () => {
    expect(clampMasterVolume(undefined)).toBe(DEFAULT_MASTER_VOLUME);
    expect(clampMasterVolume('0.3')).toBe(DEFAULT_MASTER_VOLUME);
    expect(clampMasterVolume(Number.NaN)).toBe(DEFAULT_MASTER_VOLUME);
    expect(clampMasterVolume(2)).toBe(1);
    expect(clampMasterVolume(-1)).toBe(0);
    expect(clampMasterVolume(0.456)).toBe(0.46);
  });
});
