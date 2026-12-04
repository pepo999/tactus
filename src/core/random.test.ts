import { describe, expect, it } from 'vitest';
import { seededRandom } from './random';

describe('seededRandom', () => {
  it('gives the same sequence for the same seed', () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    expect(Array.from({ length: 5 }, () => a.next())).toEqual(Array.from({ length: 5 }, () => b.next()));
  });

  it('gives different sequences for different seeds', () => {
    expect(seededRandom(1).next()).not.toBe(seededRandom(2).next());
  });

  it('stays in [0, 1) and int stays in range', () => {
    const random = seededRandom(7);
    for (let i = 0; i < 1000; i++) {
      const value = random.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
      const int = random.int(5);
      expect(int).toBeGreaterThanOrEqual(0);
      expect(int).toBeLessThan(5);
    }
  });

  it('weightedOrder keeps every item and favours heavy ones', () => {
    const random = seededRandom(3);
    let heavyFirst = 0;
    for (let i = 0; i < 500; i++) {
      const order = random.weightedOrder(['heavy', 'light'], (item) => (item === 'heavy' ? 9 : 1));
      expect([...order].sort()).toEqual(['heavy', 'light']);
      if (order[0] === 'heavy') heavyFirst++;
    }
    expect(heavyFirst).toBeGreaterThan(400);
  });

  it('rejects non-integer seeds', () => {
    expect(() => seededRandom(1.5)).toThrow(RangeError);
  });
});
