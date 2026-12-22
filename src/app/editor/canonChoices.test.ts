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

describe('the infinite canon as a choice', () => {
  it('is offered in similar and contrary motion, for every number of voices, never with a cantus firmus', () => {
    for (const spec of [DEFAULT_CANON_SPEC, DEFAULT_CANON3_SPEC, DEFAULT_CANON4_SPEC]) {
      expect(offeredValues(spec, 'infinite')).toEqual(['no', 'yes']);
      const on = applyChoice(spec, 'infinite', 'yes');
      expect(on && canonLayoutN(on)).toBeDefined();
      expect(on).toMatchObject({ infinite: true, coda: 0 });
      expect(offeredValues(on as typeof spec, 'coda')).toEqual([]);
      const off = applyChoice(on as typeof spec, 'infinite', 'no');
      expect(off?.infinite).toBeUndefined();
      expect(off?.coda).toBe(1);
    }
    const contrary = applyChoice(DEFAULT_CANON_SPEC, 'type', 'contrary') as typeof DEFAULT_CANON_SPEC;
    expect(applyChoice(contrary, 'infinite', 'yes')?.infinite).toBe(true);
    for (const type of ['retrograde', 'augmentation', 'diminution', 'countertime'] as const) {
      expect(offeredValues(applyChoice(DEFAULT_CANON_SPEC, 'type', type) as typeof DEFAULT_CANON_SPEC, 'infinite')).toEqual([]);
    }
  });
  it('ends when a type or a cantus firmus that has no return is chosen', () => {
    const two = applyChoice(DEFAULT_CANON_SPEC, 'infinite', 'yes') as typeof DEFAULT_CANON_SPEC;
    expect(applyChoice(two, 'type', 'contrary')?.infinite).toBe(true);
    expect(applyChoice(two, 'type', 'retrograde')).toMatchObject({ coda: 1 });
    expect(applyChoice(two, 'type', 'retrograde')?.infinite).toBeUndefined();
    const three = applyChoice(DEFAULT_CANON3_SPEC, 'infinite', 'yes') as typeof DEFAULT_CANON_SPEC;
    expect(applyChoice(three, 'withCantus', 'yes')?.infinite).toBeUndefined();
    expect(offeredValues(two, 'delay').every((delay) => Number(delay) % 8 === 0)).toBe(true);
  });
});
