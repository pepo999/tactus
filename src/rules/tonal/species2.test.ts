import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass, type Exercise } from '../../core';
import { checkExercise } from '../check';
import { minims, semibreves } from '../fixtures/fux';

const C_MAJOR = key(parsePitchClass('C'), 'major');
const CF = 'C3 D3 F3 E3 G3 F3 E3 D3 C3';

/** `bars` = the minims of all bars but the last (two per bar), `last` = the final semibreve. */
function build(bars: string, last = 'C4', cf = CF): Exercise {
  const events = parseEvents(`${minims(bars)} ${semibreves(last)}`);
  return exercise({
    tonality: C_MAJOR,
    voices: [counterpoint(2, events), cantusFirmus(parseEvents(semibreves(cf)))],
    source: { kind: 'generated', seed: 0 },
  });
}

function found(bars: string, last = 'C4', cf = CF): string[] {
  return checkExercise(build(bars, last, cf), 'tonal').map((v) => `${v.ruleId}:${v.severity}`);
}

// minims over C D F E G F E D (one pair per bar, the first a rest), then C4 over the final C3
const GOOD = 'R G3 F3 G3 A3 B3 C4 B3 E4 B3 C4 D4 E4 G4 F4 A3';

describe('tonal species 2, two voices', () => {
  it('a well-formed exercise has no findings', () => {
    expect(found(GOOD)).toEqual([]);
  });

  it('opens with a rest', () => {
    expect(found(GOOD.replace('R G3', 'G3 G3'))).toContain('openingRest:error');
  });

  it('a downbeat dissonance is an error', () => {
    expect(found(GOOD.replace('F3 G3', 'G3 A3'))).toContain('dissonance:error');
  });

  it('a weak-beat dissonance that is not a passing note is an error', () => {
    expect(found(GOOD.replace('F3 G3', 'F3 C4'))).toContain('weakBeatDissonance:error');
  });

  it('parallel fifths from the weak beat into the downbeat are an error', () => {
    expect(found(GOOD.replace('E4 B3', 'D4 B3'))).toContain('parallelFifths:error');
  });

  it('the cadence: the dominant harmony on the weak half of the penultimate bar', () => {
    expect(found(GOOD.replace('F4 A3', 'F4 F3'))).toContain('tonalCadence:error');
  });

  it('a unison on a downbeat in the middle is an error', () => {
    expect(found(GOOD.replace('A3 B3', 'F3 B3'))).toContain('unisonInMiddle:error');
  });

  it('the same interval on more than three downbeats is a suggestion', () => {
    expect(found('E3 D3 F3 E3 A3 G3 G3 F3 B3 A3 A3 G3 G3 F3 B3 A3')).toContain('sameDownbeatInterval:suggestion');
  });

  it('a repeated minim is an error, a high point reached twice a suggestion', () => {
    expect(found('G3 G3 A3 B3 A3 G3 G3 B3 B3 C4 A3 F3 G3 E3 B3 A3')).toContain('repeatedNote:error');
    expect(found('G3 B3 A3 C4 B3 A3 C4 B3 G3 B3 A3 F3 G3 B3 B3 A3')).toContain('multipleClimax:suggestion');
  });

  it('a neighbour note on the weak beat is worded for the tonal setting', () => {
    const v = checkExercise(build('G3 E3 G3 A3 A3 G3 G3 B3 B3 D4 A3 F3 G3 E3 B3 A3'), 'tonal').find((x) => x.ruleId === 'weakBeatDissonance');
    expect(v?.params.tonal).toBe(1);
  });
});
