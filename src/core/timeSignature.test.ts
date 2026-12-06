import { describe, expect, it } from 'vitest';
import { barDuration, barsOfSlots, durationEquals, duration, metre, parseMetre, slotCount, slotDuration, slotPosition } from './index';

describe('the metre of a harmony exercise', () => {
  it('counts slots: a beat each, the last bar as one', () => {
    expect(slotCount(metre(4), 3)).toBe(9); // 4 + 4 + the final bar
    expect(slotCount(metre(3), 4)).toBe(10);
    expect(slotCount(metre(4, 1), 3)).toBe(10);
    expect(barsOfSlots(metre(4, 1), 10)).toBe(3);
    expect(barsOfSlots(metre(4), 10)).toBeUndefined();
  });

  it('has a bar as long as its beats', () => {
    expect(durationEquals(barDuration(metre(3)), duration(3, 4))).toBe(true);
    expect(durationEquals(slotDuration(metre(4), 8, 9), duration(1, 1))).toBe(true);
    expect(durationEquals(slotDuration(metre(4), 0, 9), duration(1, 4))).toBe(true);
  });

  it('finds the bar and beat of a slot; beats 1 and 3 of 4/4 and the final bar are strong', () => {
    const slots = slotCount(metre(4), 3);
    const beats = Array.from({ length: slots }, (_, i) => slotPosition(metre(4), i, slots));
    expect(beats.map((p) => `${p.bar}.${p.beat}`)).toEqual(['1.1', '1.2', '1.3', '1.4', '2.1', '2.2', '2.3', '2.4', '3.1']);
    expect(beats.map((p) => p.strong)).toEqual([true, false, true, false, true, false, true, false, true]);
    expect(beats[8]?.final).toBe(true);
  });

  it('puts the upbeat in bar 0, on the last beats of the bar', () => {
    const slots = slotCount(metre(4, 1), 2);
    expect(slotPosition(metre(4, 1), 0, slots)).toMatchObject({ bar: 0, beat: 4, strong: false, upbeat: true });
    expect(slotPosition(metre(4, 1), 1, slots)).toMatchObject({ bar: 1, beat: 1, strong: true });
    const waltz = slotPosition(metre(3, 2), 1, slotCount(metre(3, 2), 2));
    expect(waltz).toMatchObject({ bar: 0, beat: 3 });
    expect(slotPosition(metre(3), 1, 7).strong).toBe(false);
    expect(slotPosition(metre(3), 2, 7).strong).toBe(false);
  });

  it('reads a stored metre strictly', () => {
    expect(parseMetre({ beats: 3, upbeat: 2 })).toEqual({ beats: 3, upbeat: 2 });
    expect(parseMetre({ beats: 4 })).toEqual({ beats: 4, upbeat: 0 });
    for (const bad of [null, 5, { beats: 6 }, { beats: 4, upbeat: 4 }, { beats: 3, upbeat: -1 }, { beats: 4, upbeat: 0.5 }]) expect(parseMetre(bad)).toBeUndefined();
  });
});
