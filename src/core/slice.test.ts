import { describe, expect, it } from 'vitest';
import { formatDuration } from './duration';
import { formatEvent } from './note';
import { verticalSlices, type Slice } from './slice';
import { cantusFirmus, counterpoint, parseEvents } from './voice';

/** Compact view of a slice: "offset | event(flags) | event(flags)"; flags: s = startsHere, * = struck. */
function describeSlice(slice: Slice): string {
  const entries = slice.entries.map(
    (entry) => `${formatEvent(entry.event)}(${entry.startsHere ? 's' : ''}${entry.struck ? '*' : ''})`,
  );
  return [formatDuration(slice.offset), ...entries].join(' | ');
}

const cf = cantusFirmus(parseEvents('D4:1 F4:1 E4:1 D4:1'));

describe('verticalSlices', () => {
  it('species 1: one slice per note, all struck together', () => {
    const cp = counterpoint(1, parseEvents('A4:1 A4:1 C5:1 D5:1'));
    expect(verticalSlices([cp, cf]).map(describeSlice)).toEqual([
      '0 | A4:1(s*) | D4:1(s*)',
      '1 | A4:1(s*) | F4:1(s*)',
      '2 | C5:1(s*) | E4:1(s*)',
      '3 | D5:1(s*) | D4:1(s*)',
    ]);
  });

  it('species 2: the cantus firmus is held under the second minim, and an opening rest is not struck', () => {
    const cp = counterpoint(2, parseEvents('R:1/2 A4:1/2 A4:1/2 B4:1/2 C5:1/2 A4:1/2 D5:1'));
    expect(verticalSlices([cp, cf]).map(describeSlice)).toEqual([
      '0 | R:1/2(s) | D4:1(s*)',
      '1/2 | A4:1/2(s*) | D4:1()',
      '1 | A4:1/2(s*) | F4:1(s*)',
      '3/2 | B4:1/2(s*) | F4:1()',
      '2 | C5:1/2(s*) | E4:1(s*)',
      '5/2 | A4:1/2(s*) | E4:1()',
      '3 | D5:1(s*) | D4:1(s*)',
    ]);
  });

  it('species 4: a tied note is not struck when the cantus firmus moves (suspension)', () => {
    const cp = counterpoint(4, parseEvents('R:1/2 A4:1/2~ A4:1/2 G4:1/2~ G4:1/2 F4:1/2 E4:1'));
    const slices = verticalSlices([cp, cf]);
    expect(slices.map(describeSlice)).toEqual([
      '0 | R:1/2(s) | D4:1(s*)',
      '1/2 | A4:1/2~(s*) | D4:1()',
      '1 | A4:1/2(s) | F4:1(s*)',
      '3/2 | G4:1/2~(s*) | F4:1()',
      '2 | G4:1/2(s) | E4:1(s*)',
      '5/2 | F4:1/2(s*) | E4:1()',
      '3 | E4:1(s*) | D4:1(s*)',
    ]);
    // The suspension: the counterpoint holds A4 while the cantus firmus moves to F4.
    expect(slices[2]?.entries[0]).toMatchObject({ voiceIndex: 0, eventIndex: 2, startsHere: true, struck: false });
  });

  it('a note held across a slice without a tie is not struck', () => {
    const cp = counterpoint(5, parseEvents('A4:3/2 G4:1/2 F4:1 E4:1'));
    const slices = verticalSlices([cp, cf]);
    expect(slices.map(describeSlice)).toEqual([
      '0 | A4:3/2(s*) | D4:1(s*)',
      '1 | A4:3/2() | F4:1(s*)',
      '3/2 | G4:1/2(s*) | F4:1()',
      '2 | F4:1(s*) | E4:1(s*)',
      '3 | E4:1(s*) | D4:1(s*)',
    ]);
  });

  it('works with a single voice', () => {
    expect(verticalSlices([cf])).toHaveLength(4);
  });
});
