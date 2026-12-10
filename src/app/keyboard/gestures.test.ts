import { describe, expect, it } from 'vitest';
import { createGestures } from './gestures';

/** Keys are 50 px wide: x 0-49 is key 60, 50-99 key 62, and so on; nothing below y 100 or left of 0. */
const keyAt = (x: number, y: number): number | undefined => (x < 0 || y > 100 || y < 0 ? undefined : 60 + 2 * Math.floor(x / 50));

describe('gestures', () => {
  it('presses at once and releases on lift', () => {
    const g = createGestures(keyAt);
    expect(g.down(1, 10, 10)).toEqual([{ type: 'press', midi: 60, id: 1 }]);
    expect(g.up(1)).toEqual([{ type: 'release', midi: 60, id: 1 }]);
    expect(g.up(1)).toEqual([]);
  });
  it('several fingers play a chord, each released on its own', () => {
    const g = createGestures(keyAt);
    expect(g.down(1, 10, 10)).toEqual([{ type: 'press', midi: 60, id: 1 }]);
    expect(g.down(2, 110, 10)).toEqual([{ type: 'press', midi: 64, id: 2 }]);
    expect(g.down(3, 160, 10)).toEqual([{ type: 'press', midi: 66, id: 3 }]);
    expect(g.up(2)).toEqual([{ type: 'release', midi: 64, id: 2 }]);
    expect(g.move(1, 20, 10)).toEqual([]);
  });
  it('a glissando releases the old key and presses the new one', () => {
    const g = createGestures(keyAt);
    g.down(1, 10, 10);
    expect(g.move(1, 60, 10)).toEqual([{ type: 'release', midi: 60, id: 1 }, { type: 'press', midi: 62, id: 1 }]);
    expect(g.move(1, 70, 10)).toEqual([]);
  });
  it('a horizontal move never scrolls: it only changes keys', () => {
    const g = createGestures(keyAt);
    g.down(1, 10, 10);
    expect(g.move(1, 400, 10)).toEqual([{ type: 'release', midi: 60, id: 1 }, { type: 'press', midi: 76, id: 1 }]);
  });
  it('sliding off the keys releases, coming back presses', () => {
    const g = createGestures(keyAt);
    g.down(1, 10, 10);
    expect(g.move(1, 10, 500)).toEqual([{ type: 'release', midi: 60, id: 1 }]);
    expect(g.move(1, 60, 10)).toEqual([{ type: 'press', midi: 62, id: 1 }]);
  });
  it('a finger that starts off the keys plays nothing until it slides on', () => {
    const g = createGestures(keyAt);
    expect(g.down(1, 10, 500)).toEqual([]);
    expect(g.up(1)).toEqual([]);
  });
  it('cancel releases too', () => {
    const g = createGestures(keyAt);
    g.down(1, 10, 10);
    expect(g.cancel(1)).toEqual([{ type: 'release', midi: 60, id: 1 }]);
    expect(g.up(1)).toEqual([]);
  });
  it('allUp releases every held key', () => {
    const g = createGestures(keyAt);
    g.down(1, 10, 10);
    g.down(2, 110, 10);
    expect(g.allUp()).toEqual([{ type: 'release', midi: 60, id: 1 }, { type: 'release', midi: 64, id: 2 }]);
    expect(g.allUp()).toEqual([]);
  });
});
