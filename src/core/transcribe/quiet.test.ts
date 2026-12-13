import { describe, expect, it } from 'vitest';
import { makeFrame, WINDOW_SAMPLES } from './frames';

const RATE = 44100;
const tone = (hz: number, amp: number): Float32Array => Float32Array.from({ length: WINDOW_SAMPLES }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / RATE));
let seed = 1;
const noise = (amp: number): Float32Array => Float32Array.from({ length: WINDOW_SAMPLES }, () => amp * (((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1));

describe('quiet input', () => {
  it('hears a very quiet note', () => {
    const frame = makeFrame(tone(261.6, 0.0008), RATE, 0);
    expect(frame.midi).toBeDefined();
    expect(Math.round(frame.midi as number)).toBe(60);
  });
  it('hears no pitch in quiet noise', () => {
    for (let i = 0; i < 50; i++) expect(makeFrame(noise(0.001), RATE, 0).midi).toBeUndefined();
  });
});
