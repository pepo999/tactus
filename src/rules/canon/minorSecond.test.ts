import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass } from '../../core';
import { canonMinorSecondClash } from './dissonance';

const C_MAJOR = key(parsePitchClass('C'), 'major');

// A plain two-voice exercise is enough: the rule reads only the two lines and the bar.
function run(upper: string, lower: string): string[] {
  const ex = exercise({
    tonality: C_MAJOR,
    voices: [cantusFirmus(parseEvents(upper)), counterpoint(5, parseEvents(lower))],
    source: { kind: 'generated', seed: 0 },
  });
  return canonMinorSecondClash(ex).map((v) => `${v.ruleId}:${v.severity}`);
}

describe('canon: a minim a minor second from a held note (Dubois general rule 21)', () => {
  it('a passing minim a minor second below a held note is a suggestion', () => {
    expect(run('C5:1 C5:1', 'A4:1/2 B4:1/2 C5:1')).toEqual(['minorSecondClash:suggestion']);
  });
  it('a ninth apart is fine', () => {
    expect(run('C5:1 C5:1', 'A3:1/2 B3:1/2 C4:1')).toEqual([]);
  });
  it('in crotchets it is acceptable', () => {
    expect(run('C5:1 C5:1', 'A4:1/2 A4:1/4 B4:1/4 C5:1')).toEqual([]);
  });
  it('a major second is not this rule', () => {
    expect(run('D5:1 D5:1', 'B4:1/2 C5:1/2 D5:1')).toEqual([]);
  });
});
