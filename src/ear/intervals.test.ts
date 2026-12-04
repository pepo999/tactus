import { describe, expect, it } from 'vitest';
import { INTERVAL_SIZES, checkInterval, generateInterval, intervalEvents, type IntervalKind } from './intervals';

describe('interval questions', () => {
  it('are reproducible from the seed', () => {
    expect(generateInterval({ kind: 'ascending', seed: 5 })).toEqual(generateInterval({ kind: 'ascending', seed: 5 }));
  });

  it('only ask the listed intervals, inside the range, in the right direction', () => {
    {
      for (const kind of ['ascending', 'descending', 'harmonic'] as IntervalKind[]) {
        for (let seed = 1; seed <= 60; seed++) {
          const q = generateInterval({ kind, seed });
          expect(INTERVAL_SIZES).toContain(q.semitones);
          expect(Math.abs(q.second - q.first)).toBe(q.semitones);
          expect(Math.min(q.first, q.second)).toBeGreaterThanOrEqual(55);
          expect(Math.max(q.first, q.second)).toBeLessThanOrEqual(84);
          expect(Math.sign(q.second - q.first)).toBe(kind === 'descending' ? -1 : 1);
        }
      }
    }
  });

  it('use every interval of the level over many seeds', () => {
    const seen = new Set<number>();
    for (let seed = 1; seed <= 200; seed++) seen.add(generateInterval({ kind: 'ascending', seed }).semitones);
    expect(seen.size).toBe(12);
  });

  it('ask a weighted interval more often', () => {
    let fifths = 0;
    for (let seed = 1; seed <= 300; seed++) {
      if (generateInterval({ kind: 'ascending', seed, weights: { 7: 8 } }).semitones === 7) fifths++;
    }
    expect(fifths).toBeGreaterThan(300 / 9 + 40);
  });

  it('plays two notes in turn, or together when harmonic', () => {
    const melodic = intervalEvents(generateInterval({ kind: 'descending', seed: 1 }));
    expect(melodic).toHaveLength(2);
    expect(melodic[1]!.start).not.toEqual(melodic[0]!.start);
    const harmonic = intervalEvents(generateInterval({ kind: 'harmonic', seed: 1 }));
    expect(harmonic[1]!.start).toEqual(harmonic[0]!.start);
  });

  it('checks the answer by semitones', () => {
    const q = generateInterval({ kind: 'ascending', seed: 3 });
    expect(checkInterval(q, q.semitones)).toBe(true);
    expect(checkInterval(q, q.semitones + 1)).toBe(false);
  });
});
