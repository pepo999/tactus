import { describe, expect, it } from 'vitest';
import { addBar, barCount, layoutBars, MAX_BARS, removeBar } from './score';

const empty = [{ start: 0, length: 8 }];

describe('measures of a transcribed melody', () => {
  it('adds empty measures and removes them again', () => {
    const two = addBar(empty, 4, 2);
    expect(barCount(two, 4, 2)).toBe(2);
    expect(new Set(layoutBars(two, 4, 2).map((p) => p.bar)).size).toBe(2);
    expect(removeBar(two, 4, 2)).toEqual(empty);
  });
  it('completes a partly filled measure before adding one', () => {
    const items = addBar([{ start: 0, length: 2, midi: 60 }], 4, 2);
    expect(items).toEqual([{ start: 0, length: 2, midi: 60 }, { start: 2, length: 14 }]);
  });
  it('cuts a note that runs into the removed measure, and keeps one measure', () => {
    expect(removeBar([{ start: 0, length: 12, midi: 60 }, { start: 12, length: 4 }], 4, 2)).toEqual([{ start: 0, length: 8, midi: 60 }]);
    expect(removeBar(empty, 4, 2)).toEqual(empty);
  });
  it('stops at the limit', () => {
    let items = empty;
    for (let i = 0; i < MAX_BARS + 3; i++) items = addBar(items, 4, 2);
    expect(barCount(items, 4, 2)).toBe(MAX_BARS);
  });
});
