import { describe, expect, it } from 'vitest';
import { canonLayout, isCanonOffered } from '../../core';
import { applyChoice, DEFAULT_CANON_SPEC, offeredValues, randomOffered } from './canonChoices';

describe('canon setup choices', () => {
  it('the default setup is offered', () => {
    expect(isCanonOffered(DEFAULT_CANON_SPEC)).toBe(true);
  });

  it('only offers what isCanonOffered allows', () => {
    expect(offeredValues(DEFAULT_CANON_SPEC, 'coda')).toEqual(expect.arrayContaining([1, 2]));
    expect(offeredValues(DEFAULT_CANON_SPEC, 'coda')).not.toContain(0);
    expect(offeredValues(DEFAULT_CANON_SPEC, 'scale').sort()).toEqual([0.5, 1, 2]);
  });

  it('a choice that needs other changes moves them and stays offered', () => {
    const inverted = applyChoice({ ...DEFAULT_CANON_SPEC, bars: 12, delay: 16 }, 'axis', 3);
    expect(inverted?.inversion?.axis).toBe(3);
    expect(inverted && isCanonOffered(inverted)).toBe(true);
    const back = applyChoice(inverted as never, 'axis', 0);
    expect(back?.inversion).toBeUndefined();
    expect(back && isCanonOffered(back)).toBe(true);
  });

  it('keeps the other fields when it can', () => {
    const next = applyChoice(DEFAULT_CANON_SPEC, 'place', 4);
    expect(next).toMatchObject({ interval: 4, level: 'whole', bars: 10, delay: 8 });
  });

  it('returns undefined for a value no offered setup has', () => {
    expect(applyChoice(DEFAULT_CANON_SPEC, 'coda', 0)).toBeUndefined();
  });

  it('retrograde can be chosen and brings the setup to one that is offered', () => {
    expect(offeredValues(DEFAULT_CANON_SPEC, 'retrograde').sort()).toEqual([0, 1]);
    const crab = applyChoice(DEFAULT_CANON_SPEC, 'retrograde', 1);
    expect(crab).toMatchObject({ retrograde: true, interval: -7, coda: 1 });
    expect(crab && isCanonOffered(crab)).toBe(true);
    expect(offeredValues(crab as never, 'delay')).toContain(0);
    expect(offeredValues(DEFAULT_CANON_SPEC, 'delay')).not.toContain(0);
    const florid = applyChoice({ ...DEFAULT_CANON_SPEC, level: 'florid' }, 'retrograde', 1);
    expect(florid && isCanonOffered(florid)).toBe(true); // moves the level back to semibreves
    expect(florid?.level).toBe('whole');
    const back = applyChoice(crab as never, 'retrograde', 0);
    expect(back?.retrograde).toBe(false);
    expect(back && isCanonOffered(back)).toBe(true);
  });

  it('a random offered setup has a layout', () => {
    for (const pick of [0, 0.3, 0.7, 0.999]) expect(canonLayout(randomOffered(pick))).toBeDefined();
  });
});
