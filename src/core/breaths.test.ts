import { describe, expect, it } from 'vitest';
import { withBreaths, writtenTime } from './playback';

const note = (startSeconds: number, durationSeconds: number) => ({ voiceIndex: 0, midi: 60, startSeconds, durationSeconds });
const breaths = [{ at: 2, seconds: 0.4 }, { at: 4, seconds: 0.4 }];

describe('breaths at the end of a phrase', () => {
  it('delay what follows and leave a silence before it', () => {
    const [before, after, last] = withBreaths([note(1, 1), note(2, 1), note(4, 1)], breaths);
    expect(before).toMatchObject(note(1, 1));
    expect(after?.startSeconds).toBeCloseTo(2.4);
    expect(after?.durationSeconds).toBeCloseTo(1);
    expect(last?.startSeconds).toBeCloseTo(4.8);
  });
  it('lengthen a note held across one', () => {
    expect(withBreaths([note(1, 2)], breaths)[0]).toMatchObject({ startSeconds: 1, durationSeconds: 2.4 });
  });
  it('keep the line on the sheet still while they last', () => {
    expect([1, 2.2, 2.4, 3.4, 4.6, 5.8].map((seconds) => Number(writtenTime(seconds, breaths).toFixed(6)))).toEqual([1, 2, 2, 3, 4, 5]);
  });
});
