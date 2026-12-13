import { describe, expect, it } from 'vitest';
import { analyseSignal } from './frames';
import { guessKey } from './key';
import { transcribeRhythm } from './rhythm';
import { segmentNotes } from './segment';
import { tuneNotes } from './tune';

const RATE = 44100;
const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Frere Jacques in C: [midi, beats]. */
const TUNE: [number, number][] = [
  [60, 1], [62, 1], [64, 1], [60, 1], [60, 1], [62, 1], [64, 1], [60, 1],
  [64, 1], [65, 1], [67, 2], [64, 1], [65, 1], [67, 2],
  [67, 0.5], [69, 0.5], [67, 0.5], [65, 0.5], [64, 1], [60, 1], [67, 0.5], [69, 0.5], [67, 0.5], [65, 0.5], [64, 1], [60, 1],
  [60, 1], [55, 1], [60, 2], [60, 1], [55, 1], [60, 2],
];

/** A sung syllable each: a glide into the note, vibrato, a level that swells and dips, and a short consonant (silence) before the next. */
function sing(tune: readonly [number, number][], bpm: number, opts: { jitter: number; flat: number; consonant: number; vibrato: number }): Float32Array {
  const beat = 60 / bpm;
  let seed = 11;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647 - 0.5;
  };
  const total = tune.reduce((s, [, b]) => s + b * beat, 0) + 1.5;
  const out = new Float32Array(Math.round(total * RATE));
  let at = 0.3;
  let phase = 0;
  for (const [midi, beats] of tune) {
    const start = at + rnd() * 2 * opts.jitter;
    const length = beats * beat - opts.consonant;
    const n = Math.round(length * RATE);
    const first = Math.round(start * RATE);
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      const glide = t < 0.06 ? (1 - t / 0.06) * (rnd() > 0 ? 1 : -1) * 0.8 : 0;
      const vib = opts.vibrato * Math.sin(2 * Math.PI * 5.5 * t);
      phase += (2 * Math.PI * hz(midi + opts.flat + glide + vib)) / RATE;
      const attack = Math.min(1, t / 0.03);
      const release = Math.min(1, (length - t) / 0.03);
      const swell = 0.75 + 0.25 * Math.sin((Math.PI * t) / length);
      const level = 0.25 * attack * release * swell;
      const idx = first + i;
      if (idx < out.length) out[idx] = level * (Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.3 * Math.sin(3 * phase) + 0.1 * Math.sin(4 * phase));
    }
    at += beats * beat;
  }
  return out;
}

describe('a sung tune, not a clean one', () => {
  for (const [bpm, flat] of [[100, 0], [84, -0.3], [120, 0.25]] as const) {
    it(`Frere Jacques at ${bpm} bpm, ${flat} semitones off`, () => {
      const signal = sing(TUNE, bpm, { jitter: 0.03, flat, consonant: 0.07, vibrato: 0.25 });
      const tuned = tuneNotes(segmentNotes(analyseSignal(signal, RATE)));
      const heard = tuned.map((n) => n.midi);
      const wanted = TUNE.map(([m]) => m);
      // the notes found, in order, against the notes sung
      expect(heard.length, `heard ${heard.join(',')}`).toBe(wanted.length);
      expect(heard).toEqual(wanted);
      const rhythm = transcribeRhythm(tuned, { perBeat: 2 });
      expect(Math.abs(rhythm.bpm - bpm), `tempo ${rhythm.bpm}`).toBeLessThanOrEqual(4);
      expect(rhythm.beats, 'metre').toBe(4);
      expect(guessKey(tuned)).toEqual({ tonic: 0, scale: 'major' });
    });
  }
});
