/** For the tests only: a synthetic performer (voice or instrument) with the faults of a real one, and a few tunes. */
export type Tune = readonly (readonly [midi: number | undefined, beats: number])[];

export interface Performance {
  readonly bpm: number;
  readonly seed?: number;
  /** Random error of every onset (seconds) and of every pitch (semitones), at most. */
  readonly timing?: number;
  readonly pitch?: number;
  /** The whole recording sharp (+) or flat, and how much more by the end (semitones). */
  readonly offset?: number;
  readonly drift?: number;
  /** The tempo at the end against the start (1.1 = a tenth faster). */
  readonly hurry?: number;
  /** Semitones a note starts below its pitch. */
  readonly scoop?: number;
  readonly vibrato?: number;
  /** Seconds of silence before the next note (0 = joined; the level still dips). */
  readonly gap?: number;
  /** Noise in the voice, and the rumble and hiss of the room, against the voice. */
  readonly breath?: number;
  readonly rumble?: number;
  readonly hiss?: number;
  readonly level?: number;
  /** The strength of each harmonic. */
  readonly harmonics?: readonly number[];
}

export const VOICE = [0.5, 1, 0.8, 0.5, 0.3, 0.25, 0.2, 0.1];
export const CLARINET = [1, 0.05, 0.7, 0.05, 0.4, 0.05, 0.2];
export const FLUTE = [1, 0.3, 0.1];

export function perform(tune: Tune, options: Performance, rate = 48000): Float32Array {
  const { bpm, timing = 0.02, pitch = 0.1, offset = 0, drift = 0, hurry = 1, scoop = 0, vibrato = 0, gap = 0.04, breath = 0, rumble = 0, hiss = 0.001, level = 0.1, harmonics = VOICE } = options;
  let state = options.seed ?? 7;
  const random = (): number => {
    state = (state * 16807) % 2147483647;
    return (state / 2147483647) * 2 - 1;
  };
  const beats = tune.reduce((sum, [, b]) => sum + b, 0);
  const out = new Float32Array(Math.ceil((beats * (60 / bpm) * Math.max(1, 1 / hurry) + 2) * rate));
  const size = harmonics.reduce((a, b) => a + b, 0);
  let at = 0.5;
  let done = 0;
  let phase = 0;
  for (const [midi, length] of tune) {
    const share = done / beats;
    const seconds = (length * 60) / bpm / (1 + (hurry - 1) * share);
    if (midi !== undefined) {
      const first = Math.round((at + random() * timing) * rate);
      const sounds = Math.max(0.08, seconds - gap);
      const base = midi + offset + drift * share + random() * pitch;
      let noise = 0;
      for (let i = 0; i < sounds * rate && first + i < out.length; i++) {
        const t = i / rate;
        const m = base - (t < 0.08 ? scoop * (1 - t / 0.08) : 0) + vibrato * Math.sin(2 * Math.PI * 5.5 * t);
        phase += (2 * Math.PI * 440 * 2 ** ((m - 69) / 12)) / rate;
        const shape = Math.min(1, t / 0.03, (sounds - t) / 0.05);
        noise = 0.6 * noise + random();
        let value = 0;
        harmonics.forEach((strength, k) => (value += strength * Math.sin((k + 1) * phase)));
        out[first + i] = (out[first + i] as number) + level * shape * (value / size + breath * noise * 0.3);
      }
    }
    at += seconds;
    done += length;
  }
  let low = 0;
  for (let i = 0; i < out.length; i++) {
    low = 0.999 * low + random() * 0.02;
    out[i] = (out[i] as number) + level * (rumble * low + hiss * random());
  }
  return out;
}

const q = 0.5;
/** Traditional tunes; the written octave does not matter. */
export const TUNES: Readonly<Record<string, { readonly tune: Tune; readonly tonic: number; readonly scale: 'major' | 'minor' }>> = {
  'Frere Jacques': {
    tonic: 0,
    scale: 'major',
    tune: [[60, 1], [62, 1], [64, 1], [60, 1], [60, 1], [62, 1], [64, 1], [60, 1], [64, 1], [65, 1], [67, 2], [64, 1], [65, 1], [67, 2], [67, q], [69, q], [67, q], [65, q], [64, 1], [60, 1], [67, q], [69, q], [67, q], [65, q], [64, 1], [60, 1], [60, 1], [55, 1], [60, 2], [60, 1], [55, 1], [60, 2]],
  },
  'Ode to Joy': {
    tonic: 2,
    scale: 'major',
    tune: [[66, 1], [66, 1], [67, 1], [69, 1], [69, 1], [67, 1], [66, 1], [64, 1], [62, 1], [62, 1], [64, 1], [66, 1], [66, 1.5], [64, q], [64, 2], [66, 1], [66, 1], [67, 1], [69, 1], [69, 1], [67, 1], [66, 1], [64, 1], [62, 1], [62, 1], [64, 1], [66, 1], [64, 1.5], [62, q], [62, 2]],
  },
  Twinkle: {
    tonic: 10,
    scale: 'major',
    tune: [[58, 1], [58, 1], [65, 1], [65, 1], [67, 1], [67, 1], [65, 2], [63, 1], [63, 1], [62, 1], [62, 1], [60, 1], [60, 1], [58, 2], [65, 1], [65, 1], [63, 1], [63, 1], [62, 1], [62, 1], [60, 2]],
  },
  Greensleeves: {
    tonic: 9,
    scale: 'minor',
    tune: [[57, 1], [60, 2], [62, 1], [64, 1.5], [65, q], [64, 1], [62, 2], [59, 1], [55, 1.5], [57, q], [59, 1], [60, 2], [57, 1], [57, 1.5], [56, q], [57, 1], [59, 2], [56, 1], [52, 3]],
  },
  'London Bridge': {
    tonic: 7,
    scale: 'major',
    tune: [[62, 1.5], [64, q], [62, 1], [60, 1], [59, 1], [60, 1], [62, 2], [57, 1], [59, 1], [60, 2], [59, 1], [60, 1], [62, 2], [62, 1.5], [64, q], [62, 1], [60, 1], [59, 1], [60, 1], [62, 2], [57, 2], [62, 2], [59, 1], [55, 3]],
  },
};
