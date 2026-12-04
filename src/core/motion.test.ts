import { describe, expect, it } from 'vitest';
import { motionBetween } from './motion';
import { parsePitch } from './pitch';

function motion(upper: string, lower: string) {
  const [uFrom = '', uTo = ''] = upper.split('-');
  const [lFrom = '', lTo = ''] = lower.split('-');
  return motionBetween(parsePitch(uFrom), parsePitch(uTo), parsePitch(lFrom), parsePitch(lTo));
}

describe('motionBetween', () => {
  it.each([
    ['A4-B4', 'D4-C4', 'contraryMotion'],
    ['A4-B4', 'D4-E4', 'similarMotion'],
    ['A4-G4', 'D4-C4', 'similarMotion'],
    ['A4-A4', 'D4-E4', 'obliqueMotion'],
    ['A4-B4', 'D4-D4', 'obliqueMotion'],
    ['A4-A4', 'D4-D4', 'noMotion'],
  ])('upper %s, lower %s -> %s', (upper, lower, expected) => {
    expect(motion(upper, lower)).toBe(expected);
  });
});
