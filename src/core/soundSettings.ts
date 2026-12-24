/**
 * Settings of the synthesized sound: four oscillators, each with a waveform, an envelope (ADSR), a pitch offset in semitones
 * and cents, a volume, and an on/off switch (at least one is on). With a few presets and validation.
 * Pure data: only applying them to the synth lives in `app/`.
 */

export const WAVEFORMS = ['sine', 'triangle', 'square', 'sawtooth', 'pulse', 'pwm', 'organ', 'string'] as const;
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
  /** How many of the waveform's harmonics are left: 1 = all of them, less = the upper ones fade, 0 = a pure tone (see `partialsOf`). */
  readonly harmonics: number;
}

/** How many oscillators the sound has (the settings screen has one card for each). */
export const OSCILLATOR_COUNT = 4;

/**
 * The vibrato of the whole sound (owner's request, for a voice-like sound): one slow, small pitch wobble applied to the mixed output
 * of the oscillators, so it costs one LFO however many voices and oscillators sound. `depthCents` is the peak
 * deviation (0 = off); the same wobble runs through every note, it does not start with each one.
 */
export interface Vibrato {
  readonly depthCents: number;
  readonly rateHz: number;
}

/**
 * A low-pass filter and an LFO for the whole sound (owner's request). Like the vibrato they work on the mixed output of all the
 * voices, so each costs one or two audio nodes however many notes sound, and nothing at all while it is not used.
 */
export interface Filter {
  /** In Hz; `CUTOFF_MAX` = open, no filter. */
  readonly cutoff: number;
  /** The peak at the cutoff, in decibels. */
  readonly resonance: number;
}
export const LFO_TARGETS = ['volume', 'cutoff'] as const;
export type LfoTarget = (typeof LFO_TARGETS)[number];
export interface Lfo {
  readonly target: LfoTarget;
  /** 0 = off. On the volume: how much of it goes away at the lowest point; on the cutoff: 1 = `LFO_CUTOFF_CENTS` either way. */
  readonly depth: number;
  readonly rateHz: number;
}

/** The room the whole sound is in: one for all the notes, and nothing at all while the amount is 0. */
export interface Reverb {
  /** 0 = off, 1 = as much room as sound. */
  readonly amount: number;
  /** How long it takes to die away. */
  readonly seconds: number;
}
export const REVERB_MIN_SECONDS = 0.5;
export const REVERB_MAX_SECONDS = 4;
export const DEFAULT_REVERB: Reverb = { amount: 0, seconds: 2 };

export interface SoundSettings {
  /** Always `OSCILLATOR_COUNT` of them, at least one on. */
  readonly oscillators: readonly Oscillator[];
  readonly vibrato: Vibrato;
  readonly filter: Filter;
  readonly lfo: Lfo;
  readonly reverb: Reverb;
}

export const CUTOFF_MIN = 100;
export const CUTOFF_MAX = 20000;
export const RESONANCE_MAX = 12;
export const DEFAULT_FILTER: Filter = { cutoff: CUTOFF_MAX, resonance: 0 };
export const LFO_MIN_RATE = 0.1;
export const LFO_MAX_RATE = 12;
/** Two octaves. */
export const LFO_CUTOFF_CENTS = 2400;
export const DEFAULT_LFO: Lfo = { target: 'volume', depth: 0, rateHz: 5 };

/** Whether the sound needs the filter at all: it is closed a little, or the LFO moves it. */
export function usesFilter({ filter, lfo }: SoundSettings): boolean {
  return filter.cutoff < CUTOFF_MAX || filter.resonance > 0 || (lfo.target === 'cutoff' && lfo.depth > 0);
}

/** The cutoff slider goes 0..1 with the same distance for every octave. */
export function cutoffAt(position: number): number {
  return Math.round(CUTOFF_MIN * (CUTOFF_MAX / CUTOFF_MIN) ** Math.min(1, Math.max(0, position)));
}
export function cutoffPosition(cutoff: number): number {
  return Math.log(cutoff / CUTOFF_MIN) / Math.log(CUTOFF_MAX / CUTOFF_MIN);
}

/** The harmonics of an organ pipe (a principal), the fundamental first. */
const ORGAN_PIPE = [1, 0.6, 0.35, 0.22, 0.12, 0.1, 0.05, 0.06, 0.03, 0.02] as const;
/** Where the string is plucked, as a share of its length: the harmonics with a still point there are missing. */
const PLUCK_POINT = 0.13;
const PULSE_WIDTH = 0.3;
const MAX_PARTIALS = 64;

/** The strength of harmonic `n` of a waveform (only the size matters to the ear). */
function harmonicOf(waveform: Waveform, n: number): number {
  switch (waveform) {
    case 'sine':
      return n === 1 ? 1 : 0;
    case 'triangle':
      return n % 2 === 0 ? 0 : (n % 4 === 1 ? 1 : -1) / (n * n);
    case 'square':
      return n % 2 === 0 ? 0 : 1 / n;
    case 'sawtooth':
    case 'pwm':
      return 1 / n;
    case 'pulse':
      return Math.sin(Math.PI * n * PULSE_WIDTH) / n;
    case 'organ':
      return ORGAN_PIPE[n - 1] ?? 0;
    case 'string':
      return Math.sin(Math.PI * n * PLUCK_POINT) / n;
  }
}

/** Waveforms with nothing for the harmonics slider to take away: a sine has one harmonic, a PWM keeps changing them. */
export function hasHarmonics(waveform: Waveform): boolean {
  return waveform !== 'sine' && waveform !== 'pwm';
}

/**
 * The harmonics to build an oscillator from, or undefined where the browser's own waveform is used (all the harmonics of a common
 * one). Each harmonic is weaker than its share by a constant factor per step, so the slider darkens the sound smoothly down to a
 * pure tone. It costs the same as any other waveform: the oscillator reads one table.
 */
export function partialsOf(waveform: Waveform, harmonics: number): number[] | undefined {
  const built = waveform === 'organ' || waveform === 'string' || waveform === 'pulse';
  if (!built && (harmonics >= 1 || !hasHarmonics(waveform))) return undefined;
  // most of what the ear notices happens near the top, hence the square
  const step = 1 - (1 - harmonics) ** 2;
  const all = Array.from({ length: MAX_PARTIALS }, (_, i) => harmonicOf(waveform, i + 1) * step ** i);
  const floor = 0.0005 * Math.abs(all[0] as number);
  let count = all.length;
  while (count > 1 && Math.abs(all[count - 1] as number) < floor) count--;
  return all.slice(0, count);
}

/** The deepest vibrato (cents either way) and the range of its speed (Hz). */
export const VIBRATO_MAX_CENTS = 50;
export const VIBRATO_MIN_RATE = 2;
export const VIBRATO_MAX_RATE = 9;
export const DEFAULT_VIBRATO: Vibrato = { depthCents: 0, rateHz: 5.5 };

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
  organ: -13,
  // it dies away, so only its first moment is near this level
  string: -10,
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
export const DEFAULT_EXTRA: Oscillator = { on: false, waveform: 'triangle', envelope: SOFT_ENVELOPE, semitones: 0, cents: 0, volume: SECOND_VOLUME, harmonics: 1 };

/** The oscillators of a preset: the first one as given, the others off. */
function preset(waveform: Waveform, envelope: Envelope): SoundSettings {
  const first: Oscillator = { on: true, waveform, envelope, semitones: 0, cents: 0, volume: 1, harmonics: 1 };
  return sound([first]);
}

/** A whole sound: the oscillators that are on (the others follow, off) and what it needs of the rest. */
function sound(oscillators: readonly Oscillator[], rest: Partial<Omit<SoundSettings, 'oscillators'>> = {}): SoundSettings {
  const all = Array.from({ length: OSCILLATOR_COUNT }, (_, i) => oscillators[i] ?? DEFAULT_EXTRA);
  return { oscillators: all, vibrato: rest.vibrato ?? DEFAULT_VIBRATO, filter: rest.filter ?? DEFAULT_FILTER, lfo: rest.lfo ?? DEFAULT_LFO, reverb: rest.reverb ?? DEFAULT_REVERB };
}

type Times = readonly [attack: number, decay: number, sustain: number, release: number];
function osc(waveform: Waveform, volume: number, [attack, decay, sustain, release]: Times, extra: { semitones?: number; cents?: number; harmonics?: number } = {}): Oscillator {
  return { on: true, waveform, envelope: { attack, decay, sustain, release }, semitones: extra.semitones ?? 0, cents: extra.cents ?? 0, volume, harmonics: extra.harmonics ?? 1 };
}

/**
 * The instruments. The idea of each: a waveform with the right harmonics, two oscillators a few cents apart where the real thing
 * is never quite in tune with itself (organ ranks, piano strings, a section of violins), a bright one that dies sooner than the
 * dark one for struck and plucked strings, and the filter for the body. Three oscillators at most, to stay light on a phone.
 * Struck and plucked sounds keep part of their level (real ones fade to nothing), or the long notes of an exercise would vanish;
 * the harpsichord does not (owner's request): it dies away even while the key is held, with a short tail when it is let go.
 * Chosen from what is known of the instruments and from measurements of the result, not by ear.
 */
const PIANO = sound(
  [
    osc('string', 1, [0.003, 2, 0.22, 0.3], { harmonics: 0.55 }),
    osc('string', 0.55, [0.002, 0.7, 0.02, 0.2], { cents: 3 }),
  ],
  { filter: { cutoff: 5000, resonance: 0 } },
);
const ELECTRIC_PIANO = sound(
  [osc('organ', 1, [0.003, 2, 0.3, 0.35], { harmonics: 0.3 }), osc('sine', 0.18, [0.001, 0.2, 0, 0.1], { semitones: 36 })],
  { lfo: { target: 'volume', depth: 0.3, rateHz: 4.5 } },
);
const HARPSICHORD = sound(
  [osc('string', 1, [0.001, 1.7, 0, 0.18]), osc('string', 0.5, [0.001, 0.9, 0, 0.12], { semitones: 12, cents: 2 })],
  { filter: { cutoff: 9000, resonance: 0 } },
);
/** Three ranks of pipes: 8 foot, 4 foot and 2 foot, slightly apart, with a short tail like a room. */
const ORGAN = sound(
  [
    osc('organ', 1, [0.03, 0.08, 0.92, 0.22]),
    osc('organ', 0.5, [0.02, 0.05, 1, 0.2], { semitones: 12, cents: 3 }),
    osc('organ', 0.22, [0.015, 0.05, 1, 0.18], { semitones: 24, cents: -4, harmonics: 0.7 }),
  ],
  { filter: { cutoff: 7000, resonance: 0 } },
);
const GUITAR = sound(
  [osc('string', 1, [0.002, 2, 0.18, 0.25], { harmonics: 0.6 }), osc('string', 0.6, [0.001, 0.35, 0, 0.12], { cents: 4, harmonics: 0.85 })],
  { filter: { cutoff: 3500, resonance: 2 } },
);
const STRINGS = sound(
  [osc('sawtooth', 1, [0.12, 0.2, 0.9, 0.35], { cents: -5, harmonics: 0.8 }), osc('sawtooth', 0.9, [0.16, 0.2, 0.9, 0.4], { cents: 6, harmonics: 0.8 })],
  { filter: { cutoff: 3200, resonance: 1 }, vibrato: { depthCents: 10, rateHz: 5.4 } },
);
const FLUTE = sound([osc('organ', 0.85, [0.06, 0.1, 0.9, 0.15], { harmonics: 0.25 })], { vibrato: { depthCents: 8, rateHz: 5 }, lfo: { target: 'volume', depth: 0.12, rateHz: 5 } });
const CLARINET = sound([osc('square', 1, [0.04, 0.08, 0.9, 0.12], { harmonics: 0.68 }), osc('sawtooth', 0.15, [0.03, 0.1, 0.8, 0.12], { harmonics: 0.7 })], { filter: { cutoff: 3000, resonance: 1 } });
/** The resonance of the filter stands for the mouth of a singer on an open vowel. */
const VOICE = sound(
  [osc('sawtooth', 1, [0.1, 0.15, 0.9, 0.3], { cents: -4, harmonics: 0.65 }), osc('sawtooth', 0.8, [0.13, 0.15, 0.9, 0.3], { cents: 5, harmonics: 0.65 })],
  { filter: { cutoff: 1100, resonance: 6 }, vibrato: { depthCents: 20, rateHz: 5.5 } },
);
const PAD = sound(
  [osc('sawtooth', 1, [0.4, 0.4, 0.8, 0.9], { cents: -7, harmonics: 0.8 }), osc('sawtooth', 0.9, [0.45, 0.4, 0.8, 0.9], { cents: 7, harmonics: 0.8 })],
  { filter: { cutoff: 1400, resonance: 3 }, lfo: { target: 'cutoff', depth: 0.4, rateHz: 0.25 } },
);

export const SOUND_PRESETS: readonly SoundPreset[] = [
  { id: 'soft', settings: preset('triangle', SOFT_ENVELOPE) },
  { id: 'pluck', settings: preset('sawtooth', { attack: 0.005, decay: 0.3, sustain: 0.1, release: 0.3 }) },
  { id: 'pure', settings: preset('sine', { attack: 0.03, decay: 0.1, sustain: 0.8, release: 0.4 }) },
  { id: 'piano', settings: PIANO },
  { id: 'electricPiano', settings: ELECTRIC_PIANO },
  { id: 'harpsichord', settings: HARPSICHORD },
  { id: 'organ', settings: ORGAN },
  { id: 'guitar', settings: GUITAR },
  { id: 'strings', settings: STRINGS },
  { id: 'flute', settings: FLUTE },
  { id: 'clarinet', settings: CLARINET },
  { id: 'voice', settings: VOICE },
  { id: 'pad', settings: PAD },
];

export const DEFAULT_SOUND_SETTINGS: SoundSettings = (SOUND_PRESETS[0] as SoundPreset).settings;

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const inRange = (value: unknown, min: number, max: number): value is number => isNumber(value) && value >= min && value <= max;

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
  const { depthCents, rateHz } = settings.vibrato;
  if (!isNumber(depthCents) || depthCents < 0 || depthCents > VIBRATO_MAX_CENTS) problems.push(`vibrato.depthCents: must be between 0 and ${VIBRATO_MAX_CENTS}`);
  if (!isNumber(rateHz) || rateHz < VIBRATO_MIN_RATE || rateHz > VIBRATO_MAX_RATE) problems.push(`vibrato.rateHz: must be between ${VIBRATO_MIN_RATE} and ${VIBRATO_MAX_RATE}`);
  const { filter, lfo, reverb } = settings;
  if (!inRange(reverb.amount, 0, 1)) problems.push('reverb.amount: must be between 0 and 1');
  if (!inRange(reverb.seconds, REVERB_MIN_SECONDS, REVERB_MAX_SECONDS)) problems.push(`reverb.seconds: must be between ${REVERB_MIN_SECONDS} and ${REVERB_MAX_SECONDS}`);
  if (!inRange(filter.cutoff, CUTOFF_MIN, CUTOFF_MAX)) problems.push(`filter.cutoff: must be between ${CUTOFF_MIN} and ${CUTOFF_MAX}`);
  if (!inRange(filter.resonance, 0, RESONANCE_MAX)) problems.push(`filter.resonance: must be between 0 and ${RESONANCE_MAX}`);
  if (!LFO_TARGETS.includes(lfo.target)) problems.push(`lfo.target: unknown "${String(lfo.target)}"`);
  if (!inRange(lfo.depth, 0, 1)) problems.push('lfo.depth: must be between 0 and 1');
  if (!inRange(lfo.rateHz, LFO_MIN_RATE, LFO_MAX_RATE)) problems.push(`lfo.rateHz: must be between ${LFO_MIN_RATE} and ${LFO_MAX_RATE}`);
  if (!settings.oscillators.some((o) => o.on)) problems.push('oscillators: at least one must be on');
  settings.oscillators.forEach((o, index) => {
    const prefix = `oscillators[${index}].`;
    if (typeof o.on !== 'boolean') problems.push(`${prefix}on: must be true or false`);
    if (!WAVEFORMS.includes(o.waveform)) problems.push(`${prefix}waveform: unknown "${String(o.waveform)}"`);
    problems.push(...envelopeProblems(o.envelope, prefix));
    if (!Number.isInteger(o.semitones) || Math.abs(o.semitones) > MAX_SEMITONES) problems.push(`${prefix}semitones: must be a whole number from -${MAX_SEMITONES} to ${MAX_SEMITONES}`);
    if (!Number.isInteger(o.cents) || Math.abs(o.cents) > MAX_CENTS) problems.push(`${prefix}cents: must be a whole number from -${MAX_CENTS} to ${MAX_CENTS}`);
    if (!isNumber(o.volume) || o.volume < 0 || o.volume > 1) problems.push(`${prefix}volume: must be between 0 and 1`);
    if (!inRange(o.harmonics, 0, 1)) problems.push(`${prefix}harmonics: must be between 0 and 1`);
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
  const { semitones, cents, volume, harmonics } = stored;
  return {
    on: typeof stored.on === 'boolean' ? stored.on : fallback.on,
    waveform: parseWaveform(stored.waveform, fallback.waveform),
    envelope: parseEnvelope(stored.envelope, fallback.envelope),
    semitones: Number.isInteger(semitones) && Math.abs(semitones as number) <= MAX_SEMITONES ? (semitones as number) : fallback.semitones,
    cents: Number.isInteger(cents) && Math.abs(cents as number) <= MAX_CENTS ? (cents as number) : fallback.cents,
    volume: isNumber(volume) && volume >= 0 && volume <= 1 ? volume : fallback.volume,
    // a sound saved before there were harmonics has all of them
    harmonics: inRange(harmonics, 0, 1) ? harmonics : 1,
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
  const stored = asRecord(source.vibrato);
  const { depthCents, rateHz } = stored;
  const vibrato: Vibrato = {
    depthCents: isNumber(depthCents) && depthCents >= 0 && depthCents <= VIBRATO_MAX_CENTS ? depthCents : DEFAULT_VIBRATO.depthCents,
    rateHz: isNumber(rateHz) && rateHz >= VIBRATO_MIN_RATE && rateHz <= VIBRATO_MAX_RATE ? rateHz : DEFAULT_VIBRATO.rateHz,
  };
  const { cutoff, resonance } = asRecord(source.filter);
  const { target, depth, rateHz: lfoRate } = asRecord(source.lfo);
  const filter: Filter = { cutoff: inRange(cutoff, CUTOFF_MIN, CUTOFF_MAX) ? cutoff : DEFAULT_FILTER.cutoff, resonance: inRange(resonance, 0, RESONANCE_MAX) ? resonance : DEFAULT_FILTER.resonance };
  const lfo: Lfo = { target: LFO_TARGETS.find((t) => t === target) ?? DEFAULT_LFO.target, depth: inRange(depth, 0, 1) ? depth : DEFAULT_LFO.depth, rateHz: inRange(lfoRate, LFO_MIN_RATE, LFO_MAX_RATE) ? lfoRate : DEFAULT_LFO.rateHz };
  const { amount, seconds } = asRecord(source.reverb);
  const reverb: Reverb = { amount: inRange(amount, 0, 1) ? amount : DEFAULT_REVERB.amount, seconds: inRange(seconds, REVERB_MIN_SECONDS, REVERB_MAX_SECONDS) ? seconds : DEFAULT_REVERB.seconds };
  return { oscillators: list, vibrato, filter, lfo, reverb };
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
