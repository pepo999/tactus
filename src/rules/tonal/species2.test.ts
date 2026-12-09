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

// minims over C D F E G F E D (one pair per bar), then C4 over the final C3
const GOOD = 'G3 E3 F3 A3 A3 G3 G3 B3 B3 D4 A3 F3 G3 E3 B3 A3';

describe('tonal species 2, two voices', () => {
  it('a downbeat dissonance is an error', () => {
    expect(found('G3 E3 G3 A3 A3 G3 G3 B3 B3 D4 A3 F3 G3 E3 B3 A3')).toContain('dissonance:error');
  });

  it('a weak-beat dissonance that is not a passing note is an error', () => {
    // C3 over G3 E3: E3 against C3 is a third; use D3 bar: F3 (3rd) then G3 (4th, leap)
    expect(found('G3 E3 A3 G3 A3 G3 G3 B3 B3 D4 A3 F3 G3 E3 B3 A3')).toContain('weakBeatDissonance:error');
  });

  it('hidden fifths from the weak beat into the downbeat are an error', () => {
    expect(found('G3 E3 A3 C4 A3 G3 G3 B3 B3 D4 A3 F3 G3 E3 B3 A3').some((s) => s.startsWith('hidden') || s.startsWith('parallel'))).toBe(true);
  });

  it('the cadence: leading tone on the weak half of the penultimate bar', () => {
    expect(found(GOOD.replace('B3 A3', 'A3 A3'))).toContain('tonalCadence:error');
  });

  it('a unison on a downbeat in the middle is an error', () => {
    expect(found('G3 E3 D3 A3 A3 G3 G3 B3 B3 D4 A3 F3 G3 E3 B3 A3')).toContain('unisonInMiddle:error');
  });

  it('the same interval on more than three downbeats is a suggestion', () => {
    expect(found('E3 D3 F3 E3 A3 G3 G3 F3 B3 A3 A3 G3 G3 F3 B3 A3')).toContain('sameDownbeatInterval:suggestion');
  });

  it('a repeated note is a suggestion, a high point reached twice an error', () => {
    expect(found('G3 G3 A3 B3 A3 G3 G3 B3 B3 C4 A3 F3 G3 E3 B3 A3')).toContain('repeatedNote:suggestion');
    expect(found('G3 B3 A3 C4 B3 A3 C4 B3 G3 B3 A3 F3 G3 B3 B3 A3')).toContain('multipleClimax:error');
  });

  it('a line without a subsidiary high point gets a suggestion; one with a second peak does not', () => {
    // one rise and one fall: a single peak
    expect(found('E3 F3 G3 A3 B3 C4 D4 C4 B3 A3 G3 F3 E3 D3 A3 B3')).toContain('noSubsidiaryClimax:suggestion');
    expect(found('G3 A3 G3 F3 A3 C4 B3 D4 C4 B3 A3 G3 G3 F3 B3 A3')).not.toContain('noSubsidiaryClimax:suggestion');
  });

  it('a neighbour note on the weak beat is worded for the tonal setting', () => {
    const v = checkExercise(build('G3 E3 G3 A3 A3 G3 G3 B3 B3 D4 A3 F3 G3 E3 B3 A3'), 'tonal').find((x) => x.ruleId === 'weakBeatDissonance');
    expect(v?.params.tonal).toBe(1);
  });
});
