/**
 * Settings of the synthesized sound: four oscillators, each with a waveform, an envelope (ADSR), a pitch offset in semitones
 * and cents, a volume, and an on/off switch (at least one is on). With a few presets and validation.
 * Pure data: only applying them to the synth lives in `app/`.
 */

export const WAVEFORMS = ['sine', 'triangle', 'square', 'sawtooth', 'pulse', 'pwm'] as const;
export type Waveform = (typeof WAVEFORMS)[number];

/** Times are in seconds, sustain is a level from 0 to 1. */
export interface Envelope {
  readonly attack: number;
  readonly decay: number;
  readonly sustain: number;
  readonly release: number;
}

/** One oscillator: on or off, its own waveform and envelope, a pitch offset (against the written note) in semitones and cents, and a volume. */
export interface Oscillator {
  readonly on: boolean;
  readonly waveform: Waveform;
  readonly envelope: Envelope;
  /** Whole semitones against the written note: up to a thirteenth (21 semitones) above or below. */
  readonly semitones: number;
  /** A fine adjustment in whole cents on top of the semitones: up to one semitone (100 cents) either way. */
  readonly cents: number;
  /** 0 (silent) to 1 (as loud as it can be before the headroom). */
  readonly volume: number;
}

/** How many oscillators the sound has (the settings screen has one card for each). */
export const OSCILLATOR_COUNT = 4;

export interface SoundSettings {
  /** Always `OSCILLATOR_COUNT` of them, at least one on. */
  readonly oscillators: readonly Oscillator[];
}

/** A thirteenth: an octave and a sixth, 21 semitones. */
export const MAX_SEMITONES = 21;
/** The fine adjustment goes up to one semitone either way. */
export const MAX_CENTS = 100;

/**
 * How much each waveform is turned down, in decibels, so that several voices
 * and the tails of the notes before them can sound together without going over
 * the maximum level (which is heard as distortion and clicks). Measured with
 * two voices and long releases: without this the sum peaked at 1.6-3.6 times
 * the maximum; with it, at most 0.9 and nothing clips. Square, sawtooth and the pulses are
 * turned down more because they are the brightest.
 */
export const HEADROOM_DB: Readonly<Record<Waveform, number>> = {
  sine: -12,
  triangle: -12,
  square: -15,
  sawtooth: -15,
  pulse: -15,
  pwm: -15,
};

/** Attenuation of every oscillator when several are on (their levels add up): 0 dB for one, -6 for two, -9 for three or four. */
export function overlapDb(onCount: number): number {
  return onCount <= 1 ? 0 : onCount === 2 ? -6 : -9;
}

/** The level of an oscillator in decibels, from its volume (0 is silent). */
export function volumeToDb(volume: number): number {
  return volume <= 0.001 ? Number.NEGATIVE_INFINITY : 20 * Math.log10(volume);
}

/** The ratio between the frequency of an oscillator and the written note. */
export function semitoneRatio(semitones: number, cents = 0): number {
  return 2 ** ((semitones + cents / 100) / 12);
}

/** Allowed ranges of each envelope field. */
export const ENVELOPE_RANGES: Readonly<Record<keyof Envelope, { readonly min: number; readonly max: number }>> = {
  attack: { min: 0.001, max: 2 },
  decay: { min: 0.001, max: 2 },
  sustain: { min: 0, max: 1 },
  release: { min: 0.001, max: 5 },
};

export interface SoundPreset {
  readonly id: string;
  readonly settings: SoundSettings;
}

const SOFT_ENVELOPE: Envelope = { attack: 0.02, decay: 0.2, sustain: 0.6, release: 0.5 };
const SECOND_VOLUME = 0.6;

/** An oscillator that has never been used: off, a triangle on the written pitch. */
export const DEFAULT_EXTRA: Oscillator = { on: false, waveform: 'triangle', envelope: SOFT_ENVELOPE, semitones: 0, cents: 0, volume: SECOND_VOLUME };

/** The oscillators of a preset: the first one as given, the others off. */
function preset(waveform: Waveform, envelope: Envelope): SoundSettings {
  const first: Oscillator = { on: true, waveform, envelope, semitones: 0, cents: 0, volume: 1 };
  return { oscillators: [first, ...Array.from({ length: OSCILLATOR_COUNT - 1 }, () => DEFAULT_EXTRA)] };
}

export const SOUND_PRESETS: readonly SoundPreset[] = [
  { id: 'soft', settings: preset('triangle', SOFT_ENVELOPE) },
  { id: 'pluck', settings: preset('sawtooth', { attack: 0.005, decay: 0.3, sustain: 0.1, release: 0.3 }) },
  { id: 'pure', settings: preset('sine', { attack: 0.03, decay: 0.1, sustain: 0.8, release: 0.4 }) },
];

export const DEFAULT_SOUND_SETTINGS: SoundSettings = (SOUND_PRESETS[0] as SoundPreset).settings;

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

function envelopeProblems(envelope: Envelope, prefix: string): string[] {
  const problems: string[] = [];
  for (const field of Object.keys(ENVELOPE_RANGES) as (keyof Envelope)[]) {
    const { min, max } = ENVELOPE_RANGES[field];
    const value = envelope[field];
    if (!isNumber(value) || value < min || value > max) problems.push(`${prefix}${field}: must be between ${min} and ${max}`);
  }
  return problems;
}

/** The problems of a settings value, as readable strings; empty when it is valid. */
export function validateSoundSettings(settings: SoundSettings): string[] {
  const problems: string[] = [];
  if (settings.oscillators.length !== OSCILLATOR_COUNT) return [`oscillators: there must be ${OSCILLATOR_COUNT}`];
  if (!settings.oscillators.some((o) => o.on)) problems.push('oscillators: at least one must be on');
  settings.oscillators.forEach((o, index) => {
    const prefix = `oscillators[${index}].`;
    if (typeof o.on !== 'boolean') problems.push(`${prefix}on: must be true or false`);
    if (!WAVEFORMS.includes(o.waveform)) problems.push(`${prefix}waveform: unknown "${String(o.waveform)}"`);
    problems.push(...envelopeProblems(o.envelope, prefix));
    if (!Number.isInteger(o.semitones) || Math.abs(o.semitones) > MAX_SEMITONES) problems.push(`${prefix}semitones: must be a whole number from -${MAX_SEMITONES} to ${MAX_SEMITONES}`);
    if (!Number.isInteger(o.cents) || Math.abs(o.cents) > MAX_CENTS) problems.push(`${prefix}cents: must be a whole number from -${MAX_CENTS} to ${MAX_CENTS}`);
    if (!isNumber(o.volume) || o.volume < 0 || o.volume > 1) problems.push(`${prefix}volume: must be between 0 and 1`);
  });
  return problems;
}

function parseEnvelope(data: unknown, fallback: Envelope): Envelope {
  const stored = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  const envelope = { ...fallback };
  for (const field of Object.keys(ENVELOPE_RANGES) as (keyof Envelope)[]) {
    const { min, max } = ENVELOPE_RANGES[field];
    const value = stored[field];
    if (isNumber(value) && value >= min && value <= max) envelope[field] = value;
  }
  return envelope;
}

/** A stored waveform name (the supersaw, removed, becomes a plain sawtooth; an unknown name gives the fallback). */
function parseWaveform(value: unknown, fallback: Waveform): Waveform {
  if (value === 'supersaw') return 'sawtooth';
  return WAVEFORMS.find((w) => w === value) ?? fallback;
}

const asRecord = (value: unknown): Record<string, unknown> => (typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {});

function parseOscillator(data: unknown, fallback: Oscillator): Oscillator {
  const stored = asRecord(data);
  const { semitones, cents, volume } = stored;
  return {
    on: typeof stored.on === 'boolean' ? stored.on : fallback.on,
    waveform: parseWaveform(stored.waveform, fallback.waveform),
    envelope: parseEnvelope(stored.envelope, fallback.envelope),
    semitones: Number.isInteger(semitones) && Math.abs(semitones as number) <= MAX_SEMITONES ? (semitones as number) : fallback.semitones,
    cents: Number.isInteger(cents) && Math.abs(cents as number) <= MAX_CENTS ? (cents as number) : fallback.cents,
    volume: isNumber(volume) && volume >= 0 && volume <= 1 ? volume : fallback.volume,
  };
}

/**
 * Reads settings from stored data of unknown shape (the progress storage).
 * Any missing or invalid field falls back to the default, so old or damaged saved data never breaks the app. Settings saved
 * before there were four oscillators (a first one at the top, `second` beside it) become the first two of the list.
 */
export function parseSoundSettings(data: unknown): SoundSettings {
  const source = asRecord(data);
  const defaults = DEFAULT_SOUND_SETTINGS.oscillators;
  let list: Oscillator[];
  if (Array.isArray(source.oscillators)) {
    list = defaults.map((fallback, index) => parseOscillator(source.oscillators && (source.oscillators as unknown[])[index], fallback));
  } else {
    const first = parseOscillator({ ...source, on: true }, defaults[0] as Oscillator);
    const second = parseOscillator(source.second, defaults[1] as Oscillator);
    list = [first, second, ...defaults.slice(2)];
  }
  // never silent: with every oscillator off the first one is switched on
  if (!list.some((o) => o.on)) list[0] = { ...(list[0] as Oscillator), on: true };
  return { oscillators: list };
}
