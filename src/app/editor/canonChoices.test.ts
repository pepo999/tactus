import { describe, expect, it } from 'vitest';
import { canonLayoutN } from '../../core';
import { applyChoice, CANON_TYPES, DEFAULT_CANON_SPEC, DEFAULT_CANON3_SPEC, DEFAULT_CANON4_SPEC, offeredValues, typeOf } from './canonChoices';

describe('canon setup choices', () => {
  it('the default setups have a layout and their type', () => {
    for (const spec of [DEFAULT_CANON_SPEC, DEFAULT_CANON3_SPEC, DEFAULT_CANON4_SPEC]) expect(canonLayoutN(spec)).toBeDefined();
    expect(typeOf(DEFAULT_CANON_SPEC)).toBe('similar');
  });

  it('has no type to choose with more than two voices', () => {
    for (const spec of [DEFAULT_CANON3_SPEC, DEFAULT_CANON4_SPEC]) {
      expect(offeredValues(spec, 'type')).toEqual([]);
      expect(applyChoice(spec, 'type', 'contrary')).toBeUndefined();
    }
  });

  it('every type can be chosen from every other, with a layout', () => {
    expect(offeredValues(DEFAULT_CANON_SPEC, 'type')).toEqual(CANON_TYPES);
    for (const from of CANON_TYPES)
      for (const to of CANON_TYPES) {
        const spec = applyChoice(applyChoice(DEFAULT_CANON_SPEC, 'type', from)!, 'type', to);
        expect(spec && canonLayoutN(spec)).toBeDefined();
        expect(typeOf(spec!)).toBe(to);
      }
  });

  it('offers every interval, both answers and only what has a layout', () => {
    expect(offeredValues(DEFAULT_CANON_SPEC, 'place')).toHaveLength(15);
    expect(offeredValues(DEFAULT_CANON_SPEC, 'transposition')).toEqual(['tonal', 'real']);
    expect(offeredValues(DEFAULT_CANON_SPEC, 'coda')).toEqual([1, 2, 3, 4]);
    for (const delay of offeredValues(DEFAULT_CANON_SPEC, 'delay')) expect(canonLayoutN(applyChoice(DEFAULT_CANON_SPEC, 'delay', delay)!)).toBeDefined();
    expect(offeredValues(DEFAULT_CANON_SPEC, 'delay')).not.toContain(0);
  });

  it('a choice that needs other changes moves them', () => {
    const inverted = applyChoice(applyChoice(DEFAULT_CANON_SPEC, 'type', 'contrary')!, 'axis', 3);
    expect(inverted?.inversion).toEqual({ axis: 3, register: 'below' });
    expect(offeredValues(inverted!, 'place')).toEqual(['above', 'below']);
    const diminished = applyChoice(DEFAULT_CANON_SPEC, 'type', 'diminution');
    expect(diminished?.scale).toBe(0.5);
    expect(diminished && canonLayoutN(diminished)).toBeDefined();
  });

  it('keeps the other fields when it can, and refuses what no setup has', () => {
    expect(applyChoice(DEFAULT_CANON_SPEC, 'place', 4)).toMatchObject({ interval: 4, bars: 10, delay: 8 });
    expect(applyChoice(DEFAULT_CANON_SPEC, 'coda', 9)).toBeUndefined();
    expect(applyChoice(DEFAULT_CANON_SPEC, 'place2', 4)).toBeUndefined();
  });
});

describe('retrograde and counter-time choices', () => {
  const retro = applyChoice(DEFAULT_CANON_SPEC, 'type', 'retrograde')!;
  const counter = applyChoice(DEFAULT_CANON_SPEC, 'type', 'countertime')!;

  it('a retrograde has a stretch of one or two bars, and may also invert', () => {
    expect(offeredValues(retro, 'unit')).toEqual([1, 2]);
    expect(offeredValues(DEFAULT_CANON_SPEC, 'unit')).toEqual([]);
    const phrases = applyChoice(retro, 'unit', 2)!;
    expect(phrases.retrograde).toBe(2);
    expect(phrases.delay).toBeGreaterThanOrEqual(16);
    const inverted = applyChoice(phrases, 'axis', 1)!;
    expect(inverted).toMatchObject({ retrograde: 2, inversion: { axis: 1 } });
    expect(typeOf(inverted)).toBe('retrograde');
    for (const delay of offeredValues(retro, 'delay')) expect(Number(delay) % 8).toBe(0);
  });

  it('counter-time enters after an odd number of crotchets', () => {
    expect(counter.delay).toBe(6);
    const delays = offeredValues(counter, 'delay');
    expect(delays.length).toBeGreaterThan(3);
    for (const delay of delays) expect(Number(delay) % 4).toBe(2);
    expect(offeredValues(counter, 'axis')).toEqual([0, 1, 3, 5]);
    expect(typeOf(applyChoice(counter, 'axis', 3)!)).toBe('countertime');
  });
});
