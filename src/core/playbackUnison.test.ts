import { describe, expect, it } from 'vitest';
import { toSeconds, REPEAT_GAP_SECONDS, type PlaybackEvent } from './playback';
import { duration, ZERO } from './duration';

const event = (voiceIndex: number, midi: number, start: number, length: number): PlaybackEvent => ({
  voiceIndex,
  midi,
  start: start === 0 ? ZERO : { numerator: start, denominator: 4 },
  duration: duration(length, 4),
});

describe('unisons in playback', () => {
  it('sounds two notes struck together once, as long as the longer', () => {
    const notes = toSeconds([event(0, 60, 0, 1), event(1, 60, 0, 4)], 60);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ startSeconds: 0, durationSeconds: 4 });
  });
  it('stops the held note when the unison arrives, which then lasts as long as the held one would have', () => {
    const [held, arriving] = toSeconds([event(0, 60, 0, 4), event(1, 60, 2, 1)], 60);
    expect(held!.durationSeconds).toBeCloseTo(2 - REPEAT_GAP_SECONDS);
    expect(arriving).toMatchObject({ startSeconds: 2, durationSeconds: 2 });
  });
  it('keeps the breath of a voice that strikes the pitch again', () => {
    const notes = toSeconds([event(0, 60, 0, 1), event(0, 60, 1, 1), event(1, 60, 0, 1)], 60);
    expect(notes.map((n) => n.durationSeconds)).toEqual([1 - REPEAT_GAP_SECONDS, 1]);
  });
  it('leaves different pitches and notes that only follow each other alone', () => {
    expect(toSeconds([event(0, 60, 0, 2), event(1, 62, 0, 2), event(1, 60, 2, 2)], 60).map((n) => n.durationSeconds)).toEqual([2, 2, 2]);
  });
});
