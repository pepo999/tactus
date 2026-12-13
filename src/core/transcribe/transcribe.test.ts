import { describe, expect, it } from 'vitest';
import { guessKey } from './key';
import { guessBeats, guessTempo, quantise, shiftItems, transcribeRhythm } from './rhythm';
import { meanOffset, tuneNotes } from './tune';
import type { RawNote } from './segment';
import type { TunedNote } from './tune';

/** Notes at the given lengths in beats, with a small human jitter and a short gap between notes. */
function melody(bpm: number, parts: readonly (readonly [number, number])[], jitter = 0.02, startAt = 0.4): TunedNote[] {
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
    return { start, end, midi, uncertain: false, level: 0.5 };
  });
}

const PATTERN = [1, 0.5, 0.5, 1, 1, 2, 1, 0.5, 0.5, 1, 2, 1, 1, 0.5, 0.5, 2, 4];
const pitches = [60, 62, 64, 65, 67, 65, 64, 62, 60, 64, 67, 72, 67, 65, 64, 62, 60];
const withPitches = (bpm: number, pattern = PATTERN, jitter = 0.02) => melody(bpm, pattern.map((b, i) => [pitches[i % pitches.length] as number, b] as const), jitter);

describe('meanOffset and tuneNotes', () => {
  const raw = (midi: number, length = 0.5): RawNote => ({ start: 0, end: length, midi, level: 0.5 });
  it('finds a singer who is flat all through and rounds after taking it away', () => {
    const notes = [60 - 0.4, 62 - 0.35, 64 - 0.45, 65 - 0.4, 67 - 0.4].map((m) => raw(m));
    expect(meanOffset(notes)).toBeCloseTo(-0.4, 1);
    expect(tuneNotes(notes).map((n) => n.midi)).toEqual([60, 62, 64, 65, 67]);
  });
  it('works across the boundary of the grid (some notes +0.45, some -0.45 are the same offset)', () => {
    const notes = [raw(60.45), raw(61.55), raw(63.5), raw(64.45)];
    expect(Math.abs(meanOffset(notes))).toBeCloseTo(0.5, 0);
  });
  it('marks a note near a boundary as uncertain', () => {
    const notes = [raw(60), raw(62), raw(64), raw(65.45), raw(67)];
    const tuned = tuneNotes(notes);
    expect(tuned[3]!.uncertain).toBe(true);
    expect(tuned[0]!.uncertain).toBe(false);
  });
  it('has nothing to do for no notes', () => {
    expect(tuneNotes([])).toEqual([]);
  });
});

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

describe('tempo and metre', () => {
  it('finds the tempo of a jittery melody at several speeds', () => {
    for (const bpm of [70, 90, 110, 130]) expect(Math.abs(guessTempo(withPitches(bpm), 2) - bpm), String(bpm)).toBeLessThanOrEqual(3);
  });
  it('finds 4/4 for a melody with a long note at the end of bars of four, and 3/4 for a waltz', () => {
    const four = withPitches(100);
    expect(guessBeats(four, 100)).toBe(4);
    const waltz = melody(96, [[60, 3], [64, 1], [65, 1], [67, 1], [69, 3], [67, 3], [65, 1], [64, 1], [62, 1], [60, 3]] as [number, number][]);
    expect(guessBeats(waltz, 96)).toBe(3);
  });
  it('keeps a fixed setting and guesses the others', () => {
    const notes = withPitches(100);
    const all = transcribeRhythm(notes, { bpm: 80, beats: 3, perBeat: 2 });
    expect(all).toMatchObject({ bpm: 80, beats: 3, guessed: { bpm: false, beats: false } });
    const half = transcribeRhythm(notes, { bpm: 100, perBeat: 2 });
    expect(half.bpm).toBe(100);
    expect(half.guessed).toEqual({ bpm: false, beats: true });
    const none = transcribeRhythm(notes, { perBeat: 2 });
    expect(none.guessed).toEqual({ bpm: true, beats: true });
  });
});

describe('quantise', () => {
  it('puts a jittery melody on the grid, in crotchet steps', () => {
    const notes = melody(100, [60, 62, 64, 65, 67, 67].map((m, i) => [m, i === 5 ? 2 : 1] as const));
    const items = quantise(notes, 100, 1);
    expect(items.map((i) => [i.start, i.length])).toEqual([[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 2]]);
    expect(items.map((i) => i.midi)).toEqual([60, 62, 64, 65, 67, 67]);
  });
  it('writes a rest for a silence longer than a step and absorbs a shorter gap', () => {
    const beat = 0.6;
    const notes: TunedNote[] = [
      { start: 0, end: beat - 0.05, midi: 60, uncertain: false, level: 1 },
      { start: 2 * beat, end: 3 * beat - 0.05, midi: 62, uncertain: false, level: 1 },
    ];
    const items = quantise(notes, 100, 2);
    expect(items.map((i) => [i.start, i.length, i.midi])).toEqual([[0, 2, 60], [2, 2, undefined], [4, 2, 62]]);
  });
  it('is empty for no notes and keeps the uncertain mark', () => {
    expect(quantise([], 100, 2)).toEqual([]);
    expect(quantise([{ start: 0, end: 0.5, midi: 60, uncertain: true, level: 1 }], 100, 1)[0]!.uncertain).toBe(true);
  });
  it('uses the click origin when there is one', () => {
    const notes: TunedNote[] = [{ start: 2.4, end: 2.9, midi: 60, uncertain: false, level: 1 }];
    const items = quantise(notes, 100, 1, 1.2);
    expect(items[0]).toMatchObject({ start: 0, length: 2 });
    expect(items[1]).toMatchObject({ start: 2, midi: 60 });
  });
});

describe('shiftItems', () => {
  const base = quantise(melody(100, [60, 62, 64, 65].map((m) => [m, 1] as const)), 100, 1);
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
