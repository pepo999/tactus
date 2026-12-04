/**
 * Seeded pseudo-random numbers (mulberry32): the same seed always gives the
 * same sequence, so generated exercises are reproducible and testable.
 */
export interface Random {
  /** A number in [0, 1). */
  next(): number;
  /** An integer in [0, max). */
  int(max: number): number;
  /**
   * The items in a random order where higher weights tend to come first
   * (weighted sampling without replacement).
   */
  weightedOrder<T>(items: readonly T[], weight: (item: T) => number): T[];
}

export function seededRandom(seed: number): Random {
  if (!Number.isInteger(seed)) {
    throw new RangeError(`Seed must be an integer, got ${seed}`);
  }
  let state = seed >>> 0;

  function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  return {
    next,
    int: (max) => Math.floor(next() * max),
    weightedOrder: (items, weight) =>
      items
        .map((item) => ({ item, key: Math.pow(next(), 1 / Math.max(weight(item), Number.EPSILON)) }))
        .sort((a, b) => b.key - a.key)
        .map(({ item }) => item),
  };
}
