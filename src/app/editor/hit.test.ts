import { describe, expect, it } from 'vitest';
import { diatonicIndex, parsePitch } from '../../core';
import type { NotationGeometry } from '../notation/render';
import { yForPitch } from '../notation/model';
import { hitTest, locateCell } from './hit';

/** Two voices (0 treble, 1 bass), two bars of 100 px each, two cells in the bars of voice 0. */
const geometry: NotationGeometry = {
  width: 300,
  height: 300,
  bars: [0, 1].flatMap((measureIndex) =>
    [0, 1].map((voiceIndex) => ({
      voiceIndex,
      measureIndex,
      systemIndex: 0,
      clef: voiceIndex === 0 ? ('treble' as const) : ('bass' as const),
      left: 50 + measureIndex * 100,
      right: 150 + measureIndex * 100,
      notesLeft: 60 + measureIndex * 100,
      notesRight: 140 + measureIndex * 100,
      topLineY: 40 + voiceIndex * 120,
      lineSpacing: 10,
    })),
  ),
  notes: [
    { voiceIndex: 0, eventIndex: 0, measureIndex: 0, x: 70, y: 0 },
    { voiceIndex: 0, eventIndex: 1, measureIndex: 0, x: 110, y: 0 },
    { voiceIndex: 0, eventIndex: 2, measureIndex: 1, x: 170, y: 0 },
    { voiceIndex: 0, eventIndex: 3, measureIndex: 1, x: 210, y: 0 },
    { voiceIndex: 1, eventIndex: 0, measureIndex: 0, x: 80, y: 0 },
  ],
};

const yOf = (text: string) => yForPitch('treble', parsePitch(text), 40, 10);

describe('hitTest', () => {
  it('finds the cell and the pitch under a tap', () => {
    const hit = hitTest(geometry, 0, 72, yOf('A4'));
    expect(hit).toEqual({ eventIndex: 0, measureIndex: 0, diatonic: diatonicIndex(parsePitch('A4')) });
  });

  it('picks the nearest cell of the tapped bar', () => {
    expect(hitTest(geometry, 0, 100, yOf('C5'))?.eventIndex).toBe(1);
    expect(hitTest(geometry, 0, 205, yOf('C5'))?.eventIndex).toBe(3);
    expect(hitTest(geometry, 0, 140, yOf('C5'))?.eventIndex).toBe(1); // still bar 0
  });

  it('snaps to the nearest line or space', () => {
    const expected = diatonicIndex(parsePitch('G4'));
    for (const offset of [-2, 0, 2]) expect(hitTest(geometry, 0, 72, yOf('G4') + offset)?.diatonic).toBe(expected);
  });

  it('offers a few ledger lines and no more', () => {
    const veryHigh = hitTest(geometry, 0, 72, -100);
    const high = hitTest(geometry, 0, 72, 40 - 30); // three spaces above the top line
    expect(veryHigh).toBeUndefined();
    expect(high?.diatonic).toBe(diatonicIndex(parsePitch('F5')) + 6);
  });

  it('ignores taps on another voice, outside the bars and between staves', () => {
    expect(hitTest(geometry, 0, 80, 40 + 120 + 20)).toBeUndefined(); // on the bass staff
    expect(hitTest(geometry, 1, 72, yOf('A4'))).toBeUndefined(); // asking for the bass, tapping the treble
    expect(hitTest(geometry, 0, 20, yOf('A4'))).toBeUndefined(); // left of the first bar
    expect(hitTest(geometry, 0, 72, 40 + 60 + 30)).toBeUndefined(); // gap between the two staves
  });
});

describe('locateCell', () => {
  it('gives the centre and the staff of a cell', () => {
    expect(locateCell(geometry, 0, 2)).toEqual({ x: 177, topLineY: 40, lineSpacing: 10 });
    expect(locateCell(geometry, 1, 0)?.topLineY).toBe(160);
    expect(locateCell(geometry, 0, 99)).toBeUndefined();
  });
});
