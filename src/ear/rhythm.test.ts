import { describe, expect, it } from 'vitest';
import {
  BEATS_PER_BAR,
  MAX_GRACE,
  MIN_GRACE,
  eventStarts,
  expectedTaps,
  generateRhythm,
  graceSeconds,
  matchTaps,
  scoreTaps,
  shortestGap,
  unitSeconds,
  type Rhythm,
} from './rhythm';

const rhythmOf = (...bars: [number, boolean?][][]): Rhythm => ({
  seed: 0,
  bars: bars.map((bar) => bar.map(([units, rest]) => ({ units, rest: rest ?? false }))),
});

describe('generated rhythms', () => {
  it('are reproducible from the seed and differ between seeds', () => {
    expect(generateRhythm({ seed: 4, bars: 6 })).toEqual(generateRhythm({ seed: 4, bars: 6 }));
    const distinct = new Set(Array.from({ length: 30 }, (_, seed) => JSON.stringify(generateRhythm({ seed, bars: 4 }).bars)));
    expect(distinct.size).toBeGreaterThan(25);
  });

  it('have the asked number of full 4/4 bars, never only rests, starting and ending on a note', () => {
    for (let seed = 1; seed <= 100; seed++) {
      for (const bars of [4, 7, 16]) {
        const rhythm = generateRhythm({ seed, bars });
        expect(rhythm.bars).toHaveLength(bars);
        rhythm.bars.forEach((bar) => {
          expect(bar.reduce((sum, event) => sum + event.units, 0)).toBe(16);
          expect(bar.some((event) => !event.rest)).toBe(true);
        });
        expect(rhythm.bars[0]![0]!.rest).toBe(false);
        expect(rhythm.bars.at(-1)!.at(-1)!.rest).toBe(false);
      }
    }
  });

  it('use rests and semiquavers sometimes, and never the same bar twice in a row', () => {
    let rests = 0;
    let semiquavers = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const { bars } = generateRhythm({ seed, bars: 8 });
      bars.forEach((bar, index) => {
        rests += bar.filter((event) => event.rest).length;
        semiquavers += bar.filter((event) => event.units === 1).length;
        if (index > 0) expect(bar.map((e) => e.units)).not.toEqual(bars[index - 1]!.map((e) => e.units));
      });
    }
    expect(rests).toBeGreaterThan(0);
    expect(semiquavers).toBeGreaterThan(0);
  });

  it('refuse a number of bars out of range', () => {
    expect(() => generateRhythm({ seed: 1, bars: 3 })).toThrow(RangeError);
    expect(() => generateRhythm({ seed: 1, bars: 17 })).toThrow(RangeError);
  });
});

describe('times of the taps asked for', () => {
  const rhythm = rhythmOf([[8], [4], [4, true]], [[4], [4, true], [8]]);

  it('lists where each event starts', () => {
    expect(eventStarts(rhythm).map((e) => e.start)).toEqual([0, 8, 12, 16, 20, 24]);
  });

  it('skips the rests and counts a sixteenth as a quarter of a beat', () => {
    expect(unitSeconds(60)).toBe(0.25);
    expect(expectedTaps(rhythm, 60)).toEqual([0, 2, 4, 6]);
    expect(expectedTaps(rhythm, 120)).toEqual([0, 1, 2, 3]);
    expect(BEATS_PER_BAR).toBe(4);
  });

  it('finds the shortest gap, the end of the loop included', () => {
    expect(shortestGap(rhythm, 60)).toBe(2);
    expect(shortestGap(rhythmOf([[1], [1], [1], [1], [12]]), 60)).toBeCloseTo(0.25, 9);
    expect(shortestGap(rhythmOf([[12], [4]]), 60)).toBeCloseTo(1, 9);
  });
});

describe('grace time', () => {
  it('is a third of the shortest gap, kept between the minimum and the maximum', () => {
    expect(graceSeconds(0.3)).toBeCloseTo(0.12, 9);
    expect(graceSeconds(0.05)).toBe(MIN_GRACE);
    expect(graceSeconds(5)).toBe(MAX_GRACE);
  });
});

describe('matching the taps', () => {
  const wanted = [0, 1, 2, 3];

  it('accepts exact taps and taps within the grace time, early or late', () => {
    const match = matchTaps(wanted, [0.02, 0.95, 2.1, 3], 0.15);
    expect(match.right).toBe(true);
    expect(match.answers.map((a) => a?.offset.toFixed(2))).toEqual(['0.02', '-0.05', '0.10', '0.00']);
  });

  it('is not right when a tap is outside the grace time (counts as a missing and an extra one)', () => {
    const match = matchTaps(wanted, [0, 1.3, 2, 3], 0.15);
    expect(match.right).toBe(false);
    expect(match.answers[1]).toBeUndefined();
    expect(match.extra).toEqual([1]);
  });

  it('is not right when a note is missed or a tap is added', () => {
    expect(matchTaps(wanted, [0, 1, 3], 0.15).right).toBe(false);
    expect(matchTaps(wanted, [0, 1, 1.5, 2, 3], 0.15).extra).toEqual([2]);
    expect(matchTaps(wanted, [0, 1, 2, 3, 3.05], 0.15).right).toBe(false);
  });

  it('lets a tap answer only one wanted time (a double tap is one too many)', () => {
    const match = matchTaps([1, 1.1], [1.05], 0.15);
    expect(match.answers.filter((a) => a !== undefined)).toHaveLength(1);
    expect(match.right).toBe(false);
  });

  it('does not depend on the order of the taps, and a rhythm with no taps asked and none made is right', () => {
    expect(matchTaps(wanted, [3, 0, 2, 1], 0.1).right).toBe(true);
    expect(matchTaps([], [], 0.1).right).toBe(true);
    expect(matchTaps([], [0.5], 0.1).right).toBe(false);
  });
});

describe('scoring a run', () => {
  const expected = [0, 1, 2, 3];
  const grace = 0.2;
  it('gives 100 to taps near their notes', () => {
    const result = scoreTaps(matchTaps(expected, [0.01, 1.02, 2.0, 2.99], grace), grace);
    expect(result.score).toBe(100);
    expect(result.passed).toBe(true);
  });
  it('lowers the score for taps far from the notes but inside the grace time', () => {
    const result = scoreTaps(matchTaps(expected, [0.1, 0.9, 2.1, 2.9], grace), grace);
    expect(result.score).toBeLessThan(100);
    expect(result.score).toBeGreaterThan(0);
  });
  it('does not hold a steady lateness against the player', () => {
    const result = scoreTaps(matchTaps(expected, [0.09, 1.09, 2.09, 3.09], grace), grace);
    expect(result.score).toBe(100);
    expect(result.driftMs).toBe(90);
    expect(result.meanErrorMs).toBe(0);
  });
  it('counts a missed note as nothing and an extra tap as half a note; passes from 80', () => {
    const missed = scoreTaps(matchTaps(expected, [0, 1, 2], grace), grace);
    expect(missed.score).toBe(75);
    expect(missed.passed).toBe(false);
    const extra = scoreTaps(matchTaps(expected, [0, 1, 2, 3, 3.5], grace), grace);
    expect(extra.score).toBe(88);
    expect(extra.passed).toBe(true);
  });
});
