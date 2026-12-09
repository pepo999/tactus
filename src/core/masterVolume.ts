/**
 * The master volume (owner's request: the app was too quiet next to other apps). A slider from 0 to 1 that is mapped to a gain in dB
 * relative to the level the app had before the setting existed: the default (0.7) is 6 dB louder, the maximum 12 dB louder, 0 is silent.
 * The limiter before the output stays the safety net; this only moves the level that goes into it.
 */
export const DEFAULT_MASTER_VOLUME = 0.7;
export const MAX_BOOST_DB = 12;
/** dB lost per unit of slider below the maximum (1 -> +12 dB, 0.7 -> +6 dB, 0.01 -> about -8 dB). */
export const MASTER_DB_PER_UNIT = 20;

/** A volume from saved data: anything that is not a number between 0 and 1 falls back to the default. */
export function clampMasterVolume(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_MASTER_VOLUME;
  return Math.min(1, Math.max(0, Math.round(value * 100) / 100));
}

/** The gain in dB for a slider value: -Infinity at 0 (silent), then linear in dB up to +12 dB at 1. */
export function masterVolumeToDb(volume: number): number {
  const v = clampMasterVolume(volume);
  return v === 0 ? Number.NEGATIVE_INFINITY : MAX_BOOST_DB - MASTER_DB_PER_UNIT * (1 - v);
}
