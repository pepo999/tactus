/**
 * Transcription, step 1: from the microphone signal to frames, a hundred a second. The analyser is fed with blocks of samples as
 * they arrive (every sample once, in order), so the time of a frame is its place in the signal and not the moment the page found
 * time for it. The low rumble of rooms and phones is filtered out first. A frame does not decide its pitch: it holds the few
 * pitches that would explain it, each with how badly it does (YIN's normalised difference, 0 = perfectly periodic); `track.ts`
 * chooses among them looking at the whole recording. The sound itself is not kept. Pure.
 */
import { DEFAULT_TUNING } from '../tuning';
import { createFft } from './fft';

export interface Candidate {
  /** Fractional MIDI number (69 = A4 at the reference). */
  readonly midi: number;
  /** 0 = perfectly periodic at this pitch, 1 = not at all. */
  readonly doubt: number;
}

export interface Frame {
  /** Seconds from the start of the recording, at the middle of the window. */
  readonly time: number;
  /** RMS level around `time`, rumble excluded. */
  readonly level: number;
  readonly candidates: readonly Candidate[];
}

export const FRAMES_PER_SECOND = 100;
/** The lowest and highest pitch looked for: from below the low C of a cello to the top of a piano. */
export const MIN_HZ = 60;
export const MAX_HZ = 4200;
/** Frames quieter than this hold nothing to look for. */
const MIN_LEVEL = 0.00005;
/** Pitches that explain the frame worse than this are not kept. */
const MAX_DOUBT = 0.6;
const MAX_CANDIDATES = 6;
/** Seconds of sound compared with itself. */
const WINDOW_SECONDS = 0.034;
const RUMBLE_HZ = 55;
/** Below this the sound is turned down gently too: rumble is loudest in the bass, and a low voice is known by its harmonics as well. */
const TILT_HZ = 250;

/** A second-order filter that keeps its state between blocks. */
function biquad(kind: 'low' | 'high', hz: number, rate: number, q: number): (x: number) => number {
  const w = (2 * Math.PI * hz) / rate;
  const alpha = Math.sin(w) / (2 * q);
  const cos = Math.cos(w);
  const a0 = 1 + alpha;
  const b1 = (kind === 'low' ? 1 - cos : -(1 + cos)) / a0;
  const b0 = Math.abs(b1) / 2;
  const a1 = (-2 * cos) / a0;
  const a2 = (1 - alpha) / a0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  return (x) => {
    const y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}

/** A first-order high-pass: 6 dB an octave below `hz`. */
function tilt(hz: number, rate: number): (x: number) => number {
  const keep = Math.exp((-2 * Math.PI * hz) / rate);
  let before = 0;
  let out = 0;
  return (x) => {
    out = keep * (out + x - before);
    before = x;
    return out;
  };
}

export interface Analyser {
  /** Takes the next samples and gives the frames they complete. */
  push(samples: Float32Array): Frame[];
}

export function createAnalyser(sampleRate: number, a4: number = DEFAULT_TUNING): Analyser {
  // pitch needs no more than about 24 kHz: fewer samples, less work
  const factor = Math.max(1, Math.round(sampleRate / 24000));
  const rate = sampleRate / factor;
  const filters = [
    ...(factor > 1 ? [biquad('low', rate * 0.4, sampleRate, 0.54), biquad('low', rate * 0.4, sampleRate, 1.31)] : []),
    biquad('high', RUMBLE_HZ, sampleRate, 0.54),
    biquad('high', RUMBLE_HZ, sampleRate, 1.31),
    tilt(TILT_HZ, sampleRate),
  ];
  const window = Math.round(rate * WINDOW_SECONDS);
  const lags = Math.ceil(rate / MIN_HZ) + 2;
  const minLag = Math.max(2, Math.floor(rate / MAX_HZ));
  const span = window + lags;
  const fft = createFft(2 ** Math.ceil(Math.log2(span + lags)));
  const re = new Float64Array(fft.size);
  const im = new Float64Array(fft.size);
  const energy = new Float64Array(span + 1);
  const difference = new Float64Array(lags + 1);
  const productRe = new Float64Array(fft.size);
  const productIm = new Float64Array(fft.size);

  const buffer = new Float32Array(span * 8);
  let filled = 0;
  /** Samples (at the lower rate) before the first of the buffer. */
  let dropped = 0;
  let phase = 0;
  let frame = 0;

  function analyse(at: number): Frame {
    const time = (dropped + at + span / 2) / rate;
    energy[0] = 0;
    for (let i = 0; i < span; i++) energy[i + 1] = (energy[i] as number) + (buffer[at + i] as number) ** 2;
    const middle = span >> 1;
    const near = Math.round(rate * 0.01);
    const level = Math.sqrt(((energy[middle + near] as number) - (energy[middle - near] as number)) / (2 * near));

    if (level < MIN_LEVEL) return { time, level, candidates: [] };

    // two real signals in one transform: the window (real part) and the whole span (imaginary part)
    re.fill(0);
    im.fill(0);
    for (let i = 0; i < window; i++) re[i] = buffer[at + i] as number;
    for (let i = 0; i < span; i++) im[i] = buffer[at + i] as number;
    fft.run(re, im);
    const n = fft.size;
    for (let k = 0; k <= n / 2; k++) {
      const m = (n - k) % n;
      const ar = ((re[k] as number) + (re[m] as number)) / 2;
      const ai = ((im[k] as number) - (im[m] as number)) / 2;
      const br = ((im[k] as number) + (im[m] as number)) / 2;
      const bi = ((re[m] as number) - (re[k] as number)) / 2;
      const pr = ar * br + ai * bi;
      const pi = ar * bi - ai * br;
      productRe[k] = pr;
      productIm[k] = pi;
      productRe[m] = pr;
      productIm[m] = k === m ? pi : -pi;
    }
    fft.run(productIm, productRe); // the inverse: real and imaginary parts exchanged
    let running = 0;
    difference[0] = 1;
    for (let lag = 1; lag <= lags; lag++) {
      const shifted = (energy[lag + window] as number) - (energy[lag] as number);
      const d = Math.max(0, (energy[window] as number) + shifted - (2 * (productRe[lag] as number)) / n);
      running += d;
      difference[lag] = running === 0 ? 1 : (d * lag) / running;
    }
    const found: Candidate[] = [];
    for (let lag = minLag; lag < lags; lag++) {
      const here = difference[lag] as number;
      if (here > MAX_DOUBT || here > (difference[lag - 1] as number) || here >= (difference[lag + 1] as number)) continue;
      const exact = dip(lag);
      found.push({ midi: 69 + 12 * Math.log2(rate / refine(exact.lag) / a4), doubt: Math.max(0, exact.value) });
    }
    // every multiple of the period is a dip too: the best ones are enough, the shortest first
    const best = [...found].sort((a, b) => a.doubt - b.doubt).slice(0, MAX_CANDIDATES - 1);
    const first = found.find((c) => c.doubt < (best[0]?.doubt ?? 0) + 0.15);
    return { time, level, candidates: first && !best.includes(first) ? [first, ...best] : best };
  }

  /** The bottom of the dip around a lag, between the samples. */
  function dip(lag: number): { lag: number; value: number } {
    const a = difference[lag - 1] as number;
    const b = difference[lag] as number;
    const c = difference[lag + 1] as number;
    const curve = a - 2 * b + c;
    const move = curve <= 0 ? 0 : Math.max(-0.5, Math.min(0.5, (a - c) / (2 * curve)));
    return { lag: lag + move, value: b - ((a - c) * move) / 4 };
  }

  /** A short period is only a few samples long: it is measured over several periods. */
  function refine(period: number): number {
    let result = period;
    for (let times = 2; times <= 8 && result * times < Math.min(lags - 1, 120); times++) {
      const near = Math.round(result * times);
      let lag = near;
      for (const other of [near - 1, near + 1]) if ((difference[other] as number) < (difference[lag] as number)) lag = other;
      const exact = dip(lag);
      if (exact.value > 0.5 || Math.abs(exact.lag / times - result) > 0.6 / times) break;
      result = exact.lag / times;
    }
    return result;
  }

  return {
    push(samples) {
      const frames: Frame[] = [];
      for (let i = 0; i < samples.length; i++) {
        let x = samples[i] as number;
        for (const filter of filters) x = filter(x);
        phase = (phase + 1) % factor;
        if (phase !== 0) continue;
        if (filled === buffer.length) {
          // keep only what the next frame needs
          const from = Math.round((frame * rate) / FRAMES_PER_SECOND) - dropped;
          buffer.copyWithin(0, from, filled);
          filled -= from;
          dropped += from;
        }
        buffer[filled++] = x;
        const at = Math.round((frame * rate) / FRAMES_PER_SECOND) - dropped;
        if (filled >= at + span) {
          frames.push(analyse(at));
          frame++;
        }
      }
      return frames;
    },
  };
}

/** All the frames of a signal already in memory (tests). */
export const analyseSignal = (signal: Float32Array, sampleRate: number, a4?: number): Frame[] => createAnalyser(sampleRate, a4).push(signal);
