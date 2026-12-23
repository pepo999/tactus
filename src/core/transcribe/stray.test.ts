import { describe, expect, it } from 'vitest';
import { analyseSignal } from './analyser';
import { hearNotes } from './notes';
import { perform, TUNES, type Tune } from './testVoice';

const RATE = 48000;
const SUNG = { bpm: 100, gap: 0.05, timing: 0.02, pitch: 0.15, scoop: 0.5, vibrato: 0.2 };
const low = (tune: Tune): Tune => tune.map(([m, b]) => [m! - 12, b] as const);
const heard = (signal: Float32Array) => hearNotes(analyseSignal(signal, RATE)).notes.map((n) => n.midi);

/** Adds a short whistle of the given pitch, louder than the voice, over the music at `at` seconds (the voice is hidden while it lasts). */
function whistle(signal: Float32Array, at: number, seconds: number, midi: number): void {
  const frequency = 440 * 2 ** ((midi - 69) / 12);
  for (let i = 0; i < seconds * RATE; i++) {
    const shape = Math.min(1, i / 400, (seconds * RATE - i) / 400);
    const k = Math.round(at * RATE) + i;
    signal[k] = (signal[k] as number) * (1 - shape) + 0.1 * shape * Math.sin((2 * Math.PI * frequency * i) / RATE);
  }
}

describe('stray sounds', () => {
  const tune = low(TUNES['Frere Jacques']!.tune.slice(0, 14));
  const written = tune.map(([m]) => m);

  // in the middle of a note, between two notes, before the first, after the last
  it.each([0.8, 1.65, 0.2, 0.5 + 16 * 0.6 + 0.3])('a short note far above the melody is not written (at %f s)', (at) => {
    for (const [seconds, midi] of [[0.1, 84], [0.15, 91], [0.2, 79]] as const) {
      const signal = perform(tune, SUNG, RATE);
      whistle(signal, at, seconds, midi);
      expect(heard(signal), `${midi}, ${seconds} s`).toEqual(written);
    }
  });
  it('two in the same recording', () => {
    const signal = perform(tune, SUNG, RATE);
    whistle(signal, 2.3, 0.12, 88);
    whistle(signal, 5.2, 0.1, 93);
    expect(heard(signal)).toEqual(written);
  });
  it('real leaps stay: quavers an octave and a twelfth away, and a long note two octaves up', () => {
    const leaps: Tune = [[48, 1], [50, 1], [52, 0.5], [64, 0.5], [52, 1], [48, 0.5], [67, 0.5], [55, 1], [53, 1], [76, 1], [52, 1], [50, 1], [48, 2]];
    expect(heard(perform(leaps, { ...SUNG, scoop: 0, vibrato: 0 }, RATE))).toEqual(leaps.map(([m]) => m));
  });
});
