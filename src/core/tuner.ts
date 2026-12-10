/**
 * The tuner (owner's request): from a short piece of microphone signal to a note. Pure: pitch detection (the YIN method), the nearest
 * note and how many cents off it is for any reference A4, a smoother for the readings and the settings of the "colours" mode (one
 * colour for each of the twelve notes). Only the microphone and the screen are in `app/`.
 */
import { DEFAULT_TUNING, temperedFrequency } from './tuning';

export interface PitchReading {
  /** The frequency in Hz. */
  readonly frequency: number;
  /** 0 to 1: how clearly periodic the signal is (1 = a pure tone). */
  readonly clarity: number;
}

export interface DetectOptions {
  readonly minHz?: number;
  readonly maxHz?: number;
  /** The YIN threshold: lower is stricter. */
  readonly threshold?: number;
  /** A signal quieter than this (RMS, 0..1) is silence. */
  readonly minLevel?: number;
}

/**
 * The pitch of a piece of signal, or undefined if it is silence, noise or not clear enough. YIN: the signal is compared with itself
 * shifted by every lag; the first deep dip of the (normalised) difference is the period. `samples` should hold at least two
 * periods of the lowest pitch wanted (2048 samples reach down to about 45 Hz at 44.1 kHz).
 */
export function detectPitch(samples: Float32Array, sampleRate: number, options: DetectOptions = {}): PitchReading | undefined {
  const { minHz = 50, maxHz = 2000, threshold = 0.15, minLevel = 0.0012 } = options;
  const half = samples.length >> 1;
  let energy = 0;
  for (let i = 0; i < samples.length; i++) energy += (samples[i] as number) ** 2;
  if (Math.sqrt(energy / samples.length) < minLevel) return undefined;

  const tauMin = Math.max(2, Math.floor(sampleRate / maxHz));
  const tauMax = Math.min(half - 1, Math.floor(sampleRate / minHz));
  if (tauMax <= tauMin + 2) return undefined;

  const normalised = new Float32Array(tauMax + 1);
  normalised[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    let sum = 0;
    for (let i = 0; i < half; i++) {
      const delta = (samples[i] as number) - (samples[i + tau] as number);
      sum += delta * delta;
    }
    running += sum;
    normalised[tau] = running === 0 ? 1 : (sum * tau) / running;
  }

  // the first lag below the threshold, followed down to the bottom of its dip
  let found = -1;
  for (let tau = tauMin; tau < tauMax; tau++) {
    if ((normalised[tau] as number) < threshold) {
      while (tau + 1 < tauMax && (normalised[tau + 1] as number) < (normalised[tau] as number)) tau++;
      found = tau;
      break;
    }
  }
  if (found < 0) return undefined;

  // a parabola through the dip and its neighbours gives a lag between the samples
  const before = normalised[found - 1] as number;
  const at = normalised[found] as number;
  const after = normalised[found + 1] as number;
  const curve = before - 2 * at + after;
  const lag = curve === 0 ? found : found + (before - after) / (2 * curve);
  return { frequency: sampleRate / lag, clarity: Math.max(0, Math.min(1, 1 - at)) };
}

export interface NoteReading {
  /** The nearest note, as a MIDI number (60 = middle C). */
  readonly midi: number;
  /** 0 = C ... 11 = B. */
  readonly pitchClass: number;
  readonly octave: number;
  /** How far the sound is from that note, -50..+50 (negative = flat). */
  readonly cents: number;
  /** The frequency the note should have, with this A4. */
  readonly targetHz: number;
}

const ZERO12: readonly number[] = new Array<number>(12).fill(0);

/**
 * The nearest note to a frequency and its distance in cents, with A4 at `a4` Hz. `deviations` are the twelve cents by pitch class
 * of a temperament (equal temperament: all 0): the target of each note is its tempered frequency, and the nearest of the three
 * candidate notes around the frequency wins.
 */
export function noteOfFrequency(frequency: number, a4: number = DEFAULT_TUNING, deviations: readonly number[] = ZERO12): NoteReading {
  const exact = 69 + 12 * Math.log2(frequency / a4);
  const rounded = Math.round(exact);
  let best: NoteReading | undefined;
  for (const midi of [rounded - 1, rounded, rounded + 1]) {
    const pitchClass = ((midi % 12) + 12) % 12;
    const targetHz = temperedFrequency(midi, a4, deviations[pitchClass] ?? 0);
    const cents = 1200 * Math.log2(frequency / targetHz);
    if (!best || Math.abs(cents) < Math.abs(best.cents)) best = { midi, pitchClass, octave: Math.floor(midi / 12) - 1, cents, targetHz };
  }
  return best as NoteReading;
}

/** The names of the twelve notes with sharps, by letter. */
export const NOTE_LETTERS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'] as const;
/** The same in Italian (fixed-do names). */
export const NOTE_SOLFEGE = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'] as const;

/** How close (in cents) counts as in tune. */
export const IN_TUNE_CENTS = 5;

/**
 * Steadies the readings: the median of the last few, so one wrong reading does not make the needle jump, and silence for a short
 * while does not blank the display at once.
 */
export function createSmoother(size = 5, patience = 6): { push(reading: number | undefined): number | undefined } {
  const recent: number[] = [];
  let silent = 0;
  return {
    push(reading) {
      if (reading === undefined) {
        silent++;
        if (silent > patience) recent.length = 0;
        return silent > patience ? undefined : median(recent);
      }
      silent = 0;
      // a jump far from the others (an octave error, a click) starts again
      const last = median(recent);
      if (last !== undefined && Math.abs(Math.log2(reading / last)) > 0.5) recent.length = 0;
      recent.push(reading);
      if (recent.length > size) recent.shift();
      return median(recent);
    },
  };
}

function median(values: readonly number[]): number | undefined {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[sorted.length >> 1];
}

// ---------------------------------------------------------------- the colours

/** The "colours" mode: off by default; one colour for each note (C ... B), as `#rrggbb`. */
export interface TunerSettings {
  readonly colors: boolean;
  readonly noteColors: readonly string[];
}

const hslToHex = (hue: number, saturation: number, lightness: number): string => {
  const a = saturation * Math.min(lightness, 1 - lightness);
  const channel = (n: number): string => {
    const k = (n + hue / 30) % 12;
    const value = lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255).toString(16).padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
};

/** The first colours: a hue wheel, one step of the wheel for each semitone. */
export const DEFAULT_NOTE_COLORS: readonly string[] = Array.from({ length: 12 }, (_, pitchClass) => hslToHex(pitchClass * 30, 0.65, 0.45));

export const DEFAULT_TUNER_SETTINGS: TunerSettings = { colors: false, noteColors: DEFAULT_NOTE_COLORS };

export const isHexColor = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

export function parseTunerSettings(data: unknown): TunerSettings {
  const source = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  const stored = Array.isArray(source.noteColors) ? source.noteColors : [];
  return {
    colors: source.colors === true,
    noteColors: DEFAULT_NOTE_COLORS.map((fallback, index) => (isHexColor(stored[index]) ? (stored[index] as string).toLowerCase() : fallback)),
  };
}

/** Black or white, whichever reads better on this colour. */
export function textOn(color: string): '#000000' | '#ffffff' {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16) / 255) as [number, number, number];
  const linear = (c: number): number => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  return luminance > 0.35 ? '#000000' : '#ffffff';
}
