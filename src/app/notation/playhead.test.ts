import { describe, expect, it } from 'vitest';
import { buildTrack, glideMoments, positionAt, sheetScroll, systemBox } from './playhead';
import type { NotationGeometry } from './render';

const quarter = { numerator: 1, denominator: 4 };
const sequence = { events: [quarter, quarter, quarter, quarter].map((duration) => ({ duration })) };
const bar = (measureIndex: number, systemIndex: number, topLineY: number) => ({
  voiceIndex: 0, measureIndex, systemIndex, clef: 'treble' as const, left: 0, right: 0, notesLeft: 0, notesRight: 0, topLineY, lineSpacing: 10,
});
const geometry: NotationGeometry = {
  width: 400, height: 300,
  bars: [bar(0, 0, 20), bar(1, 1, 150)],
  notes: [0, 1, 2, 3].map((i) => ({ voiceIndex: 0, eventIndex: i, measureIndex: i < 2 ? 0 : 1, x: 50 + i * 100, y: 0 })),
};

describe('playhead', () => {
  const track = buildTrack(geometry, [sequence], 60); // a quarter note = 1 s
  it('knows the end of the music', () => expect(track.end).toBe(4));
  it('sits on a note when it sounds', () => expect(positionAt(track, 1)).toEqual({ x: 150, systemIndex: 0 }));
  it('glides between two notes of a system', () => expect(positionAt(track, 0.5)?.x).toBe(100));
  it('waits at the last note of a system, then moves to the next', () => {
    expect(positionAt(track, 1.9)).toEqual({ x: 150, systemIndex: 0 });
    expect(positionAt(track, 2)).toEqual({ x: 250, systemIndex: 1 });
  });
  it('shifts by a lead', () => expect(positionAt(buildTrack(geometry, [sequence], 60, 2), 1)).toEqual({ x: 50, systemIndex: 0 }));
  it('gives the height of a system', () => expect(systemBox(geometry, 1)).toEqual({ top: 130, height: 80 }));
});

describe('a voice that opens with a whole-bar rest', () => {
  // the rest is drawn in the middle of the bar, and its voice has more events than the other
  const whole = { numerator: 1, denominator: 1 };
  const half = { numerator: 1, denominator: 2 };
  const drawn = (voiceIndex: number, eventIndex: number, x: number) => ({ voiceIndex, eventIndex, measureIndex: 0, x });
  const twoVoices = {
    ...geometry,
    notes: [drawn(0, 0, 90), drawn(0, 1, 200), drawn(0, 2, 250), drawn(1, 0, 40), drawn(1, 1, 200)],
  } as unknown as NotationGeometry;
  const sequences = [[whole, half, half], [whole, whole]].map((durations) => ({ events: durations.map((duration) => ({ duration })) }));
  const track = buildTrack(twoVoices, sequences, 60);

  it('starts on the note of the other voice', () => expect(positionAt(track, 0)?.x).toBe(40));
  it('takes every onset of every voice', () => expect(track.anchors.map((a) => a.x)).toEqual([40, 200, 250]));
});

describe('the sheet moving under the line', () => {
  // notes a second apart, wide and narrow in turn: the line goes at 60 and 20 pixels a second
  const xs = Array.from({ length: 41 }, (_, i) => 40 * i + (i % 2 === 1 ? 20 : 0));
  const lineAt = (t: number): number => {
    const i = Math.min(39, Math.max(0, Math.floor(t)));
    return (xs[i] as number) + ((xs[i + 1] as number) - (xs[i] as number)) * Math.min(1, Math.max(0, t - i));
  };
  const scrollAt = (t: number) => sheetScroll(glideMoments(t).map(lineAt), 400, 1640);
  it('keeps the line near the middle, away from the ends', () => {
    for (let t = 8; t < 32; t += 0.1) expect(Math.abs(lineAt(t) - scrollAt(t) - 200)).toBeLessThan(12);
  });
  it('starts at the beginning, stops at the end and never turns back or jumps', () => {
    expect(scrollAt(0)).toBe(0);
    expect(scrollAt(40)).toBe(1240);
    for (let t = 0; t < 40; t += 0.05) {
      const step = scrollAt(t + 0.05) - scrollAt(t);
      expect(step).toBeGreaterThanOrEqual(-1e-9);
      expect(step).toBeLessThan(60 * 0.05 + 1e-9);
    }
  });
  it('does not move a sheet that fits', () => expect(sheetScroll([10, 300], 400, 380)).toBe(0));
});
