import { describe, expect, it } from 'vitest';
import type { CanonSpec } from './canon';
import { isCanonOffered } from './canonOffered';

const spec = (changes: Partial<CanonSpec> = {}): CanonSpec => ({
  level: 'whole',
  interval: -7,
  transposition: 'tonal',
  retrograde: false,
  scale: 1,
  delay: 8,
  bars: 10,
  coda: 1,
  ...changes,
});

describe('isCanonOffered', () => {
  it('offers the measured setups', () => {
    expect(isCanonOffered(spec())).toBe(true);
    expect(isCanonOffered(spec({ level: 'florid', interval: 4, delay: 4 }))).toBe(true);
    expect(isCanonOffered(spec({ inversion: { axis: 5, register: 'below' } }))).toBe(true);
    expect(isCanonOffered(spec({ scale: 2, interval: 0 }))).toBe(true);
    expect(isCanonOffered(spec({ scale: 0.5, delay: 40 }))).toBe(true);
    expect(isCanonOffered(spec({ interval: -3, transposition: 'real', bars: 14 }))).toBe(true);
  });

  it('offers the measured retrograde setups only', () => {
    const retro = (changes: Partial<CanonSpec> = {}): CanonSpec => spec({ retrograde: true, coda: 2, ...changes });
    expect(isCanonOffered(retro())).toBe(true);
    expect(isCanonOffered(retro({ delay: 0, interval: 0 }))).toBe(true);
    expect(isCanonOffered(retro({ inversion: { axis: 3, register: 'above' }, delay: 0 }))).toBe(true);
    expect(isCanonOffered(retro({ interval: -3, transposition: 'real' }))).toBe(true);
    expect(isCanonOffered(retro({ bars: 8, interval: 5 }))).toBe(true);
    expect(isCanonOffered(retro({ coda: 1, interval: -5 }))).toBe(true);
    expect(isCanonOffered(retro({ delay: 4 }))).toBe(false); // 10 of 16 runs at best
    expect(isCanonOffered(retro({ delay: 0, interval: 4 }))).toBe(false); // 9-18 s
    expect(isCanonOffered(retro({ interval: 4 }))).toBe(false);
    expect(isCanonOffered(retro({ coda: 1, interval: 0 }))).toBe(false);
    expect(isCanonOffered(retro({ level: 'florid' }))).toBe(false);
    expect(isCanonOffered(retro({ scale: 2 }))).toBe(false);
    expect(isCanonOffered(retro({ bars: 14 }))).toBe(false);
  });

  it('does not offer what failed or was not measured', () => {
    expect(isCanonOffered(spec({ coda: 0 }))).toBe(false);
    expect(isCanonOffered(spec({ interval: -1 }))).toBe(false); // a second below, in semibreves
    expect(isCanonOffered(spec({ level: 'florid', interval: 4, delay: 24 }))).toBe(false);
    expect(isCanonOffered(spec({ scale: 0.5, delay: 36 }))).toBe(false);
    expect(isCanonOffered(spec({ inversion: { axis: 3, register: 'below' }, transposition: 'real' }))).toBe(false);
    expect(isCanonOffered(spec({ delay: 0 }))).toBe(false); // no layout
  });
});
