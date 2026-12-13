import { describe, expect, it } from 'vitest';
import { parseMelody } from './melody';
import { layoutBars, regrid, stepsInBar } from './score';

const run = (length: number) => [{ start: 0, length, midi: 60 }];

describe('more time signatures', () => {
  it('measures the bar in steps', () => {
    expect(stepsInBar(5, 2)).toBe(10);
    expect(stepsInBar(6, 2, 8)).toBe(6);
    expect(stepsInBar(3, 2, 2)).toBe(12);
  });
  it('cuts a long note at the groups of 6/8 and ties it', () => {
    const pieces = layoutBars(run(12), 6, 2, 8);
    expect(pieces.map((p) => [p.bar, p.offset, p.length])).toEqual([[0, 0, 6], [1, 0, 6]]);
  });
  it('never crosses the middle of 5/4 except as a whole bar', () => {
    const pieces = layoutBars(run(10), 5, 2, 4);
    expect(pieces.reduce((sum, p) => sum + p.length, 0)).toBe(10);
    expect(pieces.every((p) => !(p.offset < 6 && p.offset + p.length > 6) || p.length === 10)).toBe(true);
  });
  it('7/8 is 2+2+3', () => {
    const pieces = layoutBars(run(7), 7, 2, 8);
    expect(pieces.reduce((s, p) => s + p.length, 0)).toBe(7);
    expect(pieces.every((p) => !(p.offset < 4 && p.offset + p.length > 4))).toBe(true);
  });
  it('regrids and reads saves strictly', () => {
    expect(regrid(run(3), 1, 2)).toEqual([{ start: 0, length: 6, midi: 60 }]);
    const base = { items: [{ start: 0, length: 6, midi: 60 }], bpm: 90, beats: 6, perBeat: 2 };
    expect(parseMelody({ ...base, unit: 8 })?.unit).toBe(8);
    expect(parseMelody({ ...base, perBeat: 1, unit: 8 })).toBeUndefined();
    expect(parseMelody({ ...base, beats: 13 })).toBeUndefined();
  });
});

describe('guessGrid', () => {
  const at = (gaps: number[]) => {
    let t = 0;
    return [0, ...gaps].map((g) => ({ start: (t += g), end: t + g * 0.8 }));
  };
  it('uses quavers for a tune of quavers and crotchets', async () => {
    const { guessGrid } = await import('./rhythm');
    expect(guessGrid(at([0.6, 0.6, 0.3, 0.3, 0.6, 0.6, 0.3, 0.3]), 100)).toBe(2);
  });
  it('uses semiquavers when many notes are close together', async () => {
    const { guessGrid } = await import('./rhythm');
    expect(guessGrid(at([0.15, 0.15, 0.3, 0.15, 0.15, 0.3, 0.6, 0.15]), 100)).toBe(4);
  });
});
