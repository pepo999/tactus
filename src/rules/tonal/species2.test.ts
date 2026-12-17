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
const GOOD = 'R G3 F3 G3 A3 B3 C4 B3 E4 B3 C4 D4 G4 G3 A3 B3';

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
    expect(found(GOOD.replace(/A3 B3$/, 'A3 F3'))).toContain('tonalCadence:error');
  });

  it('a unison on a downbeat in the middle is an error', () => {
    expect(found(GOOD.replace('A3 B3', 'F3 B3'))).toContain('unisonInMiddle:error');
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

describe('tonal species 2: the tie into the penultimate bar (rule-check.md, S2-5)', () => {
  // bars 7-8: E4 C4~ | C4 B3 | C4 over E3 D3 C3, a 7-6 suspension into the cadence
  const TIED = GOOD.replace('G4 G3 A3 B3', 'E4 C4~ C4 B3');

  it('is a remark with the counterpoint above, the suspension resolving down', () => {
    const all = found(TIED);
    expect(all).toContain('penultimateTie:remark');
    expect(all.filter((s) => s.endsWith(':error'))).toEqual([]);
  });

  it('is a rhythm error anywhere else', () => {
    expect(found(GOOD.replace('C4 D4 G4 G3', 'C4 D4~ D4 G3'))).toEqual(['species2Rhythm:error']);
  });

  it('a held dissonance that does not resolve down by step is an error', () => {
    expect(found(TIED.replace('C4~ C4 B3', 'C4~ C4 D4'))).toContain('syncopation:error');
  });
});

describe('tonal species 2 below the cantus firmus', () => {
  it('may not tie', () => {
    const e = exercise({
      tonality: C_MAJOR,
      voices: [cantusFirmus(parseEvents(semibreves('C5 E5 D5 C5'))), counterpoint(2, parseEvents(`${minims('R A4 G4 F4~ F4 B3')} ${semibreves('C4')}`))],
      source: { kind: 'generated', seed: 0 },
    });
    expect(checkExercise(e, 'tonal').map((v) => v.ruleId)).toEqual(['species2Rhythm']);
  });
});
