import { describe, expect, it } from 'vitest';
import { createGestures, SWIPE_SLOP } from './gestures';

/** Keys are 50 px wide: x 0-49 is key 60, 50-99 key 62, and so on; nothing below y 100 or left of 0. */
const keyAt = (x: number, y: number): number | undefined => (x < 0 || y > 100 || y < 0 ? undefined : 60 + 2 * Math.floor(x / 50));

describe('gestures', () => {
  it('unlocked: the attack waits for the hold, then sounds until lift', () => {
    const g = createGestures(keyAt, () => false);
    expect(g.down(1, 10, 10)).toEqual([]);
    expect(g.hold(1)).toEqual([{ type: 'press', midi: 60, id: 1 }]);
    expect(g.hold(1)).toEqual([]);
    expect(g.up(1)).toEqual([{ type: 'release', midi: 60, id: 1 }]);
  });
  it('unlocked: a quick tap sounds on lift', () => {
    const g = createGestures(keyAt, () => false);
    g.down(1, 10, 10);
    expect(g.up(1)).toEqual([{ type: 'press', midi: 60, id: 1 }, { type: 'release', midi: 60, id: 1 }]);
  });
  it('unlocked: a swipe that starts before the hold never sounds', () => {
    const g = createGestures(keyAt, () => false);
    g.down(1, 10, 10);
    expect(g.move(1, 10 + SWIPE_SLOP + 8, 10)).toEqual([{ type: 'scrollBy', dx: SWIPE_SLOP + 8 }]);
    expect(g.hold(1)).toEqual([]);
    expect(g.up(1)).toEqual([{ type: 'snap' }]);
  });
  it('unlocked: a swipe after the hold stops the note', () => {
    const g = createGestures(keyAt, () => false);
    g.down(1, 10, 10);
    g.hold(1);
    expect(g.move(1, 10 + SWIPE_SLOP + 8, 10)).toEqual([{ type: 'release', midi: 60, id: 1 }, { type: 'scrollBy', dx: SWIPE_SLOP + 8 }]);
  });
  it('unlocked: a second finger makes the waiting one sound', () => {
    const g = createGestures(keyAt, () => false);
    g.down(1, 10, 10);
    expect(g.down(2, 110, 10)).toEqual([{ type: 'press', midi: 60, id: 1 }, { type: 'press', midi: 64, id: 2 }]);
  });
  it('locked: presses at once and releases on lift', () => {
    const g = createGestures(keyAt, () => true);
    expect(g.down(1, 10, 10)).toEqual([{ type: 'press', midi: 60, id: 1 }]);
    expect(g.up(1)).toEqual([{ type: 'release', midi: 60, id: 1 }]);
  });
  it('cancel releases too', () => {
    const g = createGestures(keyAt, () => true);
    g.down(1, 10, 10);
    expect(g.cancel(1)).toEqual([{ type: 'release', midi: 60, id: 1 }]);
    expect(g.up(1)).toEqual([]);
  });
  it('locked: a glissando releases the old key and presses the new one', () => {
    const g = createGestures(keyAt, () => true);
    g.down(1, 10, 10);
    expect(g.move(1, 60, 10)).toEqual([{ type: 'release', midi: 60, id: 1 }, { type: 'press', midi: 62, id: 1 }]);
    expect(g.move(1, 70, 10)).toEqual([]);
  });
  it('glissando outside the keys releases and does not press', () => {
    const g = createGestures(keyAt, () => true);
    g.down(1, 10, 10);
    expect(g.move(1, 10, 500)).toEqual([{ type: 'release', midi: 60, id: 1 }]);
    expect(g.move(1, 60, 10)).toEqual([{ type: 'press', midi: 62, id: 1 }]);
  });
  it('unlocked, one finger: small moves keep the key; past the slop it scrolls and the note stops', () => {
    const g = createGestures(keyAt, () => false);
    g.down(1, 10, 10);
    g.hold(1);
    expect(g.move(1, 10 + SWIPE_SLOP, 10)).toEqual([]);
    expect(g.move(1, 10 + SWIPE_SLOP + 8, 10)).toEqual([{ type: 'release', midi: 60, id: 1 }, { type: 'scrollBy', dx: SWIPE_SLOP + 8 }]);
    expect(g.move(1, 40, 10)).toEqual([{ type: 'scrollBy', dx: 40 - (10 + SWIPE_SLOP + 8) }]);
    expect(g.up(1)).toEqual([{ type: 'snap' }]);
  });
  it('a mostly vertical move does not scroll', () => {
    const g = createGestures(keyAt, () => false);
    g.down(1, 10, 10);
    expect(g.move(1, 30, 90)).toEqual([]);
  });
  it('with two fingers there is no scroll, only glissando', () => {
    const g = createGestures(keyAt, () => false);
    g.down(1, 10, 10);
    g.down(2, 110, 10);
    expect(g.move(1, 40, 10)).toEqual([]);
    expect(g.move(1, 60, 10)).toEqual([{ type: 'release', midi: 60, id: 1 }, { type: 'press', midi: 62, id: 1 }]);
  });
  it('allUp releases every held key', () => {
    const g = createGestures(keyAt, () => true);
    g.down(1, 10, 10);
    g.down(2, 110, 10);
    const actions = g.allUp();
    expect(actions).toEqual([{ type: 'release', midi: 60, id: 1 }, { type: 'release', midi: 64, id: 2 }]);
    expect(g.allUp()).toEqual([]);
  });
});
