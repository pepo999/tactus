import { describe, expect, it } from 'vitest';
import { heldLevel } from './envelope';

const envelope = { attack: 0.1, decay: 0.5, sustain: 0.4, release: 0.3 };

describe('heldLevel', () => {
  it('starts at nothing, is full at the end of the attack and settles on the sustain', () => {
    expect(heldLevel(envelope, 0)).toBe(0);
    expect(heldLevel(envelope, 0.05)).toBeCloseTo(0.5);
    expect(heldLevel(envelope, 0.1)).toBeCloseTo(1);
    expect(heldLevel(envelope, 0.6)).toBeCloseTo(0.4, 1);
    expect(heldLevel(envelope, 10)).toBeCloseTo(0.4, 6);
  });
  it('never jumps', () => {
    for (let t = 0; t < 2; t += 0.001) expect(Math.abs(heldLevel(envelope, t + 0.001) - heldLevel(envelope, t))).toBeLessThan(0.02);
  });
});
