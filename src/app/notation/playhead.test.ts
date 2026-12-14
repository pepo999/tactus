import { describe, expect, it } from 'vitest';
import { buildTrack, positionAt, systemBox } from './playhead';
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
