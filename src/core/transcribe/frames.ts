/**
 * Transcription, step 1 (design: docs/transcription-design.md): from the microphone signal to a list of frames, about 30 a second,
 * each with its level and, when the sound is clear enough, its pitch as a fractional MIDI number (69 = A4 at `a4` Hz). Pure: the
 * microphone only hands over windows of samples. The recording itself is never kept, only these frames.
 */
import { DEFAULT_TUNING } from '../tuning';
import { detectPitch } from '../tuner';

export interface Frame {
  /** Seconds from the start of the recording, at the middle of the window. */
  readonly time: number;
  /** RMS level of the window, 0..1. */
  readonly level: number;
  /** Fractional MIDI number of the pitch heard, or undefined if the window is silent, noisy or unclear. */
  readonly midi?: number;
}

export interface FrameOptions {
  readonly a4?: number;
  /** A window quieter than this (RMS) is silence. */
  readonly minLevel?: number;
  /** A pitch with less clarity than this is not used. */
  readonly minClarity?: number;
  readonly minHz?: number;
  readonly maxHz?: number;
}

/** The window the detector needs: two periods of the lowest pitch. */
export const WINDOW_SAMPLES = 2048;
/** Frames per second the app asks for. */
export const FRAME_RATE = 30;

export const rmsOf = (samples: Float32Array): number => {
  let energy = 0;
  for (let i = 0; i < samples.length; i++) energy += (samples[i] as number) ** 2;
  return Math.sqrt(energy / Math.max(1, samples.length));
};

export const midiOfFrequency = (frequency: number, a4: number = DEFAULT_TUNING): number => 69 + 12 * Math.log2(frequency / a4);

/** The frame of one window of samples (`time` is the middle of the window). */
export function makeFrame(samples: Float32Array, sampleRate: number, time: number, options: FrameOptions = {}): Frame {
  const { a4 = DEFAULT_TUNING, minLevel = 0.0001, minClarity = 0.8, minHz = 80, maxHz = 1200 } = options;
  const level = rmsOf(samples);
  if (level < minLevel) return { time, level };
  const reading = detectPitch(samples, sampleRate, { minHz, maxHz, minLevel });
  if (!reading || reading.clarity < minClarity) return { time, level };
  return { time, level, midi: midiOfFrequency(reading.frequency, a4) };
}

/** All the frames of a whole signal (for tests and for analysing a signal already in memory). */
export function analyseSignal(signal: Float32Array, sampleRate: number, options: FrameOptions & { rate?: number } = {}): Frame[] {
  const hop = Math.round(sampleRate / (options.rate ?? FRAME_RATE));
  const frames: Frame[] = [];
  for (let start = 0; start + WINDOW_SAMPLES <= signal.length; start += hop) {
    frames.push(makeFrame(signal.subarray(start, start + WINDOW_SAMPLES), sampleRate, (start + WINDOW_SAMPLES / 2) / sampleRate, options));
  }
  return frames;
}
