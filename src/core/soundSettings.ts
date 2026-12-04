/**
 * Settings of the synthesized sound: waveform and envelope (ADSR), with a few
 * presets and validation. Pure data: only applying them to the synth lives in `app/`.
 */

export const WAVEFORMS = ['sine', 'triangle', 'square', 'sawtooth', 'supersaw'] as const;
export type Waveform = (typeof WAVEFORMS)[number];

/** The supersaw is this many sawtooth oscillators, slightly detuned (Tone.js "fatsawtooth"). */
export const SUPERSAW_OSCILLATORS = 7;
/** Detune spread of the supersaw at full width, in cents (the oscillators are spread evenly across it). */
export const SUPERSAW_MAX_SPREAD_CENTS = 25;
/** Default supersaw width: a light detune (owner found the first, full-width one too wide). */
export const DEFAULT_SUPERSAW_WIDTH = 0.3;

/** The detune spread in cents for a width from 0 (no detune) to 1 (full). */
export function supersawSpreadCents(width: number): number {
  return width * SUPERSAW_MAX_SPREAD_CENTS;
}

/** Times are in seconds, sustain is a level from 0 to 1. */
export interface Envelope {
  readonly attack: number;
  readonly decay: number;
  readonly sustain: number;
  readonly release: number;
}

export interface SoundSettings {
  readonly waveform: Waveform;
  readonly envelope: Envelope;
  /** 0 to 1; only the supersaw uses it. */
  readonly supersawWidth: number;
}

/**
 * How much each waveform is turned down, in decibels, so that several voices
 * and the tails of the notes before them can sound together without going over
 * the maximum level (which is heard as distortion and clicks). Measured with
 * two voices and long releases: without this the sum peaked at 1.6-3.6 times
 * the maximum; with it, at most 0.9 and nothing clips. Square and sawtooth are
 * turned down more because they are the brightest.
 */
export const HEADROOM_DB: Readonly<Record<Waveform, number>> = {
  sine: -12,
  triangle: -12,
  square: -15,
  sawtooth: -15,
  supersaw: -12,
};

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

export const SOUND_PRESETS: readonly SoundPreset[] = [
  { id: 'soft', settings: { waveform: 'triangle', envelope: { attack: 0.02, decay: 0.2, sustain: 0.6, release: 0.5 }, supersawWidth: DEFAULT_SUPERSAW_WIDTH } },
  { id: 'organ', settings: { waveform: 'square', envelope: { attack: 0.01, decay: 0.05, sustain: 0.9, release: 0.15 }, supersawWidth: DEFAULT_SUPERSAW_WIDTH } },
  { id: 'pluck', settings: { waveform: 'sawtooth', envelope: { attack: 0.005, decay: 0.3, sustain: 0.1, release: 0.3 }, supersawWidth: DEFAULT_SUPERSAW_WIDTH } },
  { id: 'pure', settings: { waveform: 'sine', envelope: { attack: 0.03, decay: 0.1, sustain: 0.8, release: 0.4 }, supersawWidth: DEFAULT_SUPERSAW_WIDTH } },
  { id: 'super', settings: { waveform: 'supersaw', envelope: { attack: 0.04, decay: 0.2, sustain: 0.7, release: 0.6 }, supersawWidth: DEFAULT_SUPERSAW_WIDTH } },
];

export const DEFAULT_SOUND_SETTINGS: SoundSettings = (SOUND_PRESETS[0] as SoundPreset).settings;

/** The problems of a settings value, as readable strings; empty when it is valid. */
export function validateSoundSettings(settings: SoundSettings): string[] {
  const problems: string[] = [];
  if (!WAVEFORMS.includes(settings.waveform)) problems.push(`waveform: unknown "${String(settings.waveform)}"`);
  for (const field of Object.keys(ENVELOPE_RANGES) as (keyof Envelope)[]) {
    const { min, max } = ENVELOPE_RANGES[field];
    const value = settings.envelope[field];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
      problems.push(`${field}: must be between ${min} and ${max}`);
    }
  }
  const width = settings.supersawWidth;
  if (typeof width !== 'number' || !Number.isFinite(width) || width < 0 || width > 1) {
    problems.push('supersawWidth: must be between 0 and 1');
  }
  return problems;
}

/**
 * Reads settings from stored data of unknown shape (the progress storage).
 * Any missing or invalid field falls back to the default, so old or damaged
 * saved data never breaks the app.
 */
export function parseSoundSettings(data: unknown): SoundSettings {
  const source = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  const stored = (typeof source.envelope === 'object' && source.envelope !== null ? source.envelope : {}) as Record<string, unknown>;
  const waveform = WAVEFORMS.find((w) => w === source.waveform) ?? DEFAULT_SOUND_SETTINGS.waveform;
  const envelope = { ...DEFAULT_SOUND_SETTINGS.envelope };
  for (const field of Object.keys(ENVELOPE_RANGES) as (keyof Envelope)[]) {
    const { min, max } = ENVELOPE_RANGES[field];
    const value = stored[field];
    if (typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max) {
      envelope[field] = value;
    }
  }
  const width = source.supersawWidth;
  const supersawWidth =
    typeof width === 'number' && Number.isFinite(width) && width >= 0 && width <= 1 ? width : DEFAULT_SUPERSAW_WIDTH;
  return { waveform, envelope, supersawWidth };
}
