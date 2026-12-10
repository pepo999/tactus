/** The reference pitch (the Hz of A4) and the frequency of a MIDI note, for the sound. Pure. */
export const DEFAULT_TUNING = 440;
export const MIN_TUNING = 400;
export const MAX_TUNING = 480;

/** A tuning the user typed, made valid: a whole number of Hz within the range (anything else gives the default). */
export function clampTuning(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_TUNING;
  return Math.min(MAX_TUNING, Math.max(MIN_TUNING, Math.round(value)));
}

/** The frequency in Hz of a MIDI note (A4 = 69) in equal temperament, with A4 at `a4` Hz. */
export function frequencyOf(midiNumber: number, a4: number = DEFAULT_TUNING): number {
  return a4 * 2 ** ((midiNumber - 69) / 12);
}

/** The frequency of a MIDI note moved by `cents` (a temperament's deviation from equal temperament); with 0 cents it is exactly `frequencyOf`. */
export function temperedFrequency(midiNumber: number, a4: number = DEFAULT_TUNING, cents = 0): number {
  const base = frequencyOf(midiNumber, a4);
  return cents === 0 ? base : base * 2 ** (cents / 1200);
}
