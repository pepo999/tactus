import { describe, expect, it } from 'vitest';
import { createSteadyClock } from './steadyClock';

const FRAME = 1 / 60;
const BLOCK = 0.3;
/** An audio clock that waits for half a second, then moves in blocks. */
const audio = (now: number): number => Math.max(0, Math.floor((now - 0.5) / BLOCK) * BLOCK);

describe('the steady clock', () => {
  it('waits for the music, then moves a little at every frame and stays with it', () => {
    const clock = createSteadyClock();
    let last = 0;
    for (let now = 0; now < 60; now += FRAME) {
      const position = clock(audio(now), now);
      if (audio(now) === 0) expect(position).toBe(0);
      else if (last > 0) {
        expect(position - last).toBeGreaterThan(0.7 * FRAME);
        expect(position - last).toBeLessThan(1.3 * FRAME);
        expect(Math.abs(position - audio(now))).toBeLessThan(BLOCK + 0.05);
      }
      last = position;
    }
  });
  it('goes at once where the music is after a long sleep of the page', () => {
    const clock = createSteadyClock();
    clock(0, 0);
    clock(0.1, 0.1);
    expect(clock(4, 10)).toBe(4);
  });
});
