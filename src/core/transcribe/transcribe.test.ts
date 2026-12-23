import { describe, expect, it } from 'vitest';
import { guessKey } from './key';
import { shiftItems, transcribeRhythm } from './rhythm';
import type { HeardNote } from './notes';

/** Notes at the given lengths in beats, with a small human jitter and a short gap between notes. */
function melody(bpm: number, parts: readonly (readonly [number, number])[], jitter = 0.02, startAt = 0.4): Pick<HeardNote, 'start' | 'end' | 'midi'>[] {
  const beat = 60 / bpm;
  let at = startAt;
  let seed = 7;
  const noise = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647 - 0.5) * 2 * jitter;
  };
  return parts.map(([midi, beats]) => {
    const start = at + noise();
    const end = at + beats * beat - 0.03 + noise();
    at += beats * beat;
    return { start, end, midi };
  });
}

const PATTERN = [1, 0.5, 0.5, 1, 1, 2, 1, 0.5, 0.5, 1, 2, 1, 1, 0.5, 0.5, 2, 4];
const pitches = [60, 62, 64, 65, 67, 65, 64, 62, 60, 64, 67, 72, 67, 65, 64, 62, 60];
const withPitches = (bpm: number, pattern = PATTERN, jitter = 0.02) => melody(bpm, pattern.map((b, i) => [pitches[i % pitches.length] as number, b] as const), jitter);

describe('guessKey', () => {
  const asNotes = (midis: number[]) => midis.map((midi, i) => ({ start: i, end: i + 1, midi }));
  it('finds C major from a C major tune and A minor from an A minor one', () => {
    expect(guessKey(asNotes([60, 62, 64, 65, 67, 65, 64, 62, 60, 67, 64, 60]))).toEqual({ tonic: 0, scale: 'major' });
    expect(guessKey(asNotes([69, 71, 72, 74, 72, 71, 69, 68, 69, 64, 68, 69]))).toEqual({ tonic: 9, scale: 'minor' });
  });
  it('finds a transposed key', () => {
    expect(guessKey(asNotes([62, 64, 66, 67, 69, 67, 66, 64, 62, 69, 66, 62]))).toEqual({ tonic: 2, scale: 'major' });
  });
  it('gives nothing for too few notes', () => {
    expect(guessKey(asNotes([60, 62]))).toBeUndefined();
  });
});

describe('tempo and rhythm', () => {
  it('finds the tempo and the values of a jittery melody at several speeds', () => {
    for (const bpm of [70, 90, 110, 130]) {
      const r = transcribeRhythm(withPitches(bpm));
      expect(Math.abs(r.bpm - bpm), String(bpm)).toBeLessThanOrEqual(3);
      expect(r.items.map((i) => i.length / r.perBeat), String(bpm)).toEqual(PATTERN);
    }
  });
  it('keeps a fixed tempo', () => {
    expect(transcribeRhythm(withPitches(100), { bpm: 100, beats: 3 })).toMatchObject({ bpm: 100, beats: 3, guessed: { bpm: false } });
    // the same tune read at half the tempo: every value is half as long
    const half = transcribeRhythm(withPitches(100), { bpm: 50, beats: 4 });
    expect(half.items.slice(0, 4).map((i) => i.length / half.perBeat)).toEqual([0.5, 0.25, 0.25, 0.5]);
  });
  it('writes a rest for a long silence, and none for a breath', () => {
    const at = (midi: number, start: number, end: number) => ({ midi, start, end });
    const steady = [at(60, 0, 0.55), at(62, 0.6, 1.15), at(64, 1.2, 1.75), at(65, 1.8, 2.35)];
    const r = transcribeRhythm([...steady, at(67, 3.6, 4.15), at(65, 4.2, 4.6), at(64, 4.8, 5.3)], { bpm: 100 });
    expect(r.items.map((i) => [i.midi, i.length / r.perBeat])).toEqual([[60, 1], [62, 1], [64, 1], [65, 1], [undefined, 2], [67, 1], [65, 1], [64, 1]]);
  });
  it('is empty for no notes and keeps the uncertain mark', () => {
    expect(transcribeRhythm([]).items).toEqual([]);
    expect(transcribeRhythm([{ start: 0, end: 0.5, midi: 60, uncertain: true }]).items[0]!.uncertain).toBe(true);
  });
});

describe('shiftItems', () => {
  const base = [60, 62, 64, 65].map((midi, start) => ({ start, length: 1, midi }));
  it('moves the melody later with a rest at the start, and back again', () => {
    const later = shiftItems(base, 2, 4, 1);
    expect(later[0]).toEqual({ start: 0, length: 2 });
    expect(later[1]).toMatchObject({ start: 2, midi: 60 });
    expect(shiftItems(later, -2, 4, 1).map((i) => [i.start, i.midi])).toEqual(base.map((i) => [i.start, i.midi]));
  });
  it('cannot go before the start, nor past the last step of the second bar', () => {
    expect(shiftItems(base, -3, 4, 1)).toEqual(base);
    const far = shiftItems(base, 50, 4, 1);
    expect(far[0]).toEqual({ start: 0, length: 7 }); // 2 bars of 4 steps, minus one
    expect(far[1]).toMatchObject({ start: 7, midi: 60 });
  });
});
