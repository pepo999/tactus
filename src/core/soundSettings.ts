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
  /** Whole semitones against the written note: up to three octaves (36 semitones) above or below, enough for the upper partials of an additive preset. */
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

/** Three octaves: the 8th partial of a note is 36 semitones up (it was 21; the instrument presets need the higher partials). */
export const MAX_SEMITONES = 36;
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

/** An oscillator of a built preset: a partial `semitones` above the written note, `volume` as loud as the first, with its own envelope. */
function partial(waveform: Waveform, semitones: number, volume: number, envelope: Envelope, cents = 0): Oscillator {
  return { on: true, waveform, envelope, semitones, cents, volume };
}

/**
 * Presets that imitate an instrument by additive synthesis: up to four oscillators, the upper ones being partials
 * (12 = the octave, 19 = the twelfth, 24 = two octaves) with their own, usually shorter, envelope, because the upper
 * partials of a struck or plucked string die away before the fundamental. No filter or noise is available, so these are
 * approximations by design; the numbers were chosen from the known spectra, not tuned by ear.
 */
const PIANO = settingsOf(
  partial('triangle', 0, 1, { attack: 0.003, decay: 2, sustain: 0.04, release: 0.35 }),
  partial('sine', 12, 0.55, { attack: 0.003, decay: 1.1, sustain: 0.02, release: 0.3 }),
  partial('sine', 19, 0.3, { attack: 0.002, decay: 0.55, sustain: 0, release: 0.25 }),
  partial('sine', 24, 0.2, { attack: 0.002, decay: 0.3, sustain: 0, release: 0.2 }),
);
const ORGAN = settingsOf(
  partial('sine', 0, 1, { attack: 0.012, decay: 0.05, sustain: 1, release: 0.08 }),
  partial('sine', 12, 0.8, { attack: 0.012, decay: 0.05, sustain: 1, release: 0.08 }),
  partial('sine', 19, 0.5, { attack: 0.015, decay: 0.05, sustain: 1, release: 0.08 }),
  partial('sine', 24, 0.4, { attack: 0.015, decay: 0.05, sustain: 1, release: 0.08 }),
);
const GUITAR = settingsOf(
  partial('triangle', 0, 1, { attack: 0.002, decay: 1, sustain: 0.06, release: 0.25 }),
  partial('sawtooth', 0, 0.3, { attack: 0.002, decay: 0.45, sustain: 0.02, release: 0.15 }, 4),
  partial('sine', 12, 0.5, { attack: 0.002, decay: 0.5, sustain: 0.04, release: 0.2 }),
  partial('sine', 19, 0.25, { attack: 0.002, decay: 0.22, sustain: 0, release: 0.12 }),
);
// a sung "ah": two slightly detuned sawtooths (the choir's width), a triangle for the body and a quiet pulse for the nasal edge
const VOICE = settingsOf(
  partial('sawtooth', 0, 0.7, { attack: 0.12, decay: 0.2, sustain: 0.85, release: 0.3 }, -9),
  partial('sawtooth', 0, 0.7, { attack: 0.14, decay: 0.2, sustain: 0.85, release: 0.3 }, 9),
  partial('triangle', 0, 0.7, { attack: 0.1, decay: 0.2, sustain: 0.9, release: 0.3 }),
  partial('pulse', 12, 0.18, { attack: 0.16, decay: 0.2, sustain: 0.8, release: 0.3 }),
);

function settingsOf(...oscillators: Oscillator[]): SoundSettings {
  return { oscillators };
}

export const SOUND_PRESETS: readonly SoundPreset[] = [
  { id: 'soft', settings: preset('triangle', SOFT_ENVELOPE) },
  { id: 'pluck', settings: preset('sawtooth', { attack: 0.005, decay: 0.3, sustain: 0.1, release: 0.3 }) },
  { id: 'pure', settings: preset('sine', { attack: 0.03, decay: 0.1, sustain: 0.8, release: 0.4 }) },
  { id: 'piano', settings: PIANO },
  { id: 'organ', settings: ORGAN },
  { id: 'guitar', settings: GUITAR },
  { id: 'voice', settings: VOICE },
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

/** A sound the user saved under a name of their own. */
export interface UserPreset {
  readonly name: string;
  readonly settings: SoundSettings;
}

export const MAX_PRESET_NAME_LENGTH = 24;
export const MAX_USER_PRESETS = 30;
/** Letters (any language), digits, spaces, hyphens and underscores: no other character. */
const PRESET_NAME_PATTERN = /^[\p{L}\p{N} _-]+$/u;

export type PresetNameProblem = 'empty' | 'tooLong' | 'specialCharacters' | 'exists';

/** The name as it is stored: without spaces at the ends and with runs of spaces made one. */
export function cleanPresetName(name: string): string {
  return name.trim().replace(/ +/g, ' ');
}

/** Why a name cannot be used for a new preset (`taken`: every name in use, built-in ones included; capitals do not count), or null when it is fine. */
export function presetNameProblem(name: string, taken: readonly string[]): PresetNameProblem | null {
  const clean = cleanPresetName(name);
  if (clean === '') return 'empty';
  if (!PRESET_NAME_PATTERN.test(clean)) return 'specialCharacters';
  if (clean.length > MAX_PRESET_NAME_LENGTH) return 'tooLong';
  const lower = clean.toLocaleLowerCase();
  if (taken.some((other) => cleanPresetName(other).toLocaleLowerCase() === lower)) return 'exists';
  return null;
}

/** Whether two settings are the same sound. */
export function sameSound(a: SoundSettings, b: SoundSettings): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Reads the saved presets of unknown shape: an entry with a bad name is dropped, a repeated name is kept once, damaged settings fall back field by field. */
export function parseUserPresets(data: unknown): UserPreset[] {
  if (!Array.isArray(data)) return [];
  const presets: UserPreset[] = [];
  for (const entry of data) {
    const stored = asRecord(entry);
    if (typeof stored.name !== 'string') continue;
    const name = cleanPresetName(stored.name);
    if (presetNameProblem(name, presets.map((p) => p.name)) !== null) continue;
    presets.push({ name, settings: parseSoundSettings(stored.settings) });
    if (presets.length >= MAX_USER_PRESETS) break;
  }
  return presets;
}
