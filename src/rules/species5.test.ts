import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, modal, parseEvents, type Exercise } from '../core';
import { semibreves } from './fixtures/fux';
import { FLORID_PATTERNS, limpingCrotchets, monotonousRhythm, species5Rhythm, weakPositionDissonance } from './species5';
import type { Rule, Violation } from './types';

/** "A4_4~ G4_2 R_4": note, underscore, length in eighths of a bar, "~" = tied. */
function events5(text: string): string {
  return text
    .trim()
    .split(/\s+/)
    .map((token) => {
      const [, name, units, tie] = /^(\S+?)_(\d)(~?)$/.exec(token) ?? [];
      if (token.includes(':')) return token;
      return `${name}:${Number(units)}/8${tie}`;
    })
    .join(' ');
}

function ex5(cp: string, cf = 'D4 F4 E4 D4'): Exercise {
  return exercise({
    tonality: modal('dorian'),
    voices: [counterpoint(5, parseEvents(events5(cp))), cantusFirmus(parseEvents(semibreves(cf)))],
    source: { kind: 'generated', seed: 0 },
  });
}

function summary(violations: readonly Violation[]): string[] {
  return violations.map((v) => `${v.ruleId}/${v.severity}@${[...new Set(v.notes.filter((n) => n.voiceIndex === 0).map((n) => n.eventIndex))].join(',')}`);
}
const run = (rule: Rule, ex: Exercise) => summary(rule(ex));
const reasons = (rule: Rule, ex: Exercise) => rule(ex).map((v) => v.params.reason);

describe('florid patterns', () => {
  it('contains the five base patterns and their quaver variants only on the 2nd and 4th crotchet', () => {
    expect(FLORID_PATTERNS.has('8')).toBe(true);
    expect(FLORID_PATTERNS.has('2,1,1,4')).toBe(true);
    expect(FLORID_PATTERNS.has('2,2,2,1,1')).toBe(true);
    expect(FLORID_PATTERNS.has('1,1,2,4')).toBe(false);
    expect(FLORID_PATTERNS.has('2,2,1,1,2')).toBe(false);
  });
});

describe('species5Rhythm', () => {
  it('accepts a mixture of figures, ties and an opening rest', () => {
    expect(run(species5Rhythm, ex5('R_4 A4_4~ A4_4 D5_2 C5_1 B4_1 D5_8 D5_8'.replace('D5_8 D5_8', 'D5_8'), 'D4 F4 E4'))).toEqual([]);
  });
  it('accepts a crotchet rest at the start', () => {
    expect(run(species5Rhythm, ex5('R_2 A4_2 C5_4 D5_8 D5_8', 'D4 F4 D4'))).toEqual([]);
  });
  it('flags quavers on the first crotchet', () => {
    expect(reasons(species5Rhythm, ex5('R_4 A4_4 C5_1 B4_1 A4_2 D5_4 D5_8', 'D4 F4 D4'))).toEqual(['quaver']);
  });
  it('flags a note that crosses the barline', () => {
    expect(reasons(species5Rhythm, ex5('R_4 A4_2 D5_4 D5_2 C5_4 D5_8', 'D4 F4 D4'))).toEqual(['pattern']);
  });
  it('flags a tie that does not start at the weak half', () => {
    expect(reasons(species5Rhythm, ex5('R_4 A4_4 A4_2~ A4_2 C5_4 D5_8', 'D4 F4 D4'))).toEqual(['tie']);
  });
  it('flags a tie into the last bar', () => {
    expect(reasons(species5Rhythm, ex5('R_4 A4_4 C5_4 D5_4~ D5_8', 'D4 F4 D4'))).toEqual(['tie']);
  });
  it('flags a last bar that is not a semibreve', () => {
    expect(reasons(species5Rhythm, ex5('R_4 A4_4 C5_4 D5_4 D5_4 D5_4', 'D4 F4 D4'))).toEqual(['pattern']);
  });
});

describe('weakPositionDissonance', () => {
  const head = 'R_4 A4_4';
  it('accepts a passing note on the second crotchet', () => {
    expect(run(weakPositionDissonance, ex5(`${head} A4_2 G4_2 F4_4 C5_8 D5_8`))).toEqual([]);
  });
  it('flags a neighbour note', () => {
    expect(reasons(weakPositionDissonance, ex5(`${head} A4_2 G4_2 A4_4 C5_8 D5_8`))).toEqual(['neighbor']);
  });
  it('flags a dissonance reached by leap', () => {
    expect(reasons(weakPositionDissonance, ex5(`${head} C5_2 G4_2 F4_4 C5_8 D5_8`))).toEqual(['leap']);
  });
  it('flags a dissonant minim that prepares a tie', () => {
    expect(reasons(weakPositionDissonance, ex5(`${head} A4_4 G4_4~ G4_4 B4_4 D5_8`))).toEqual(['ligature']);
  });
  it('accepts the cambiata (Fux, pp. 64-65)', () => {
    expect(run(weakPositionDissonance, ex5(`${head} A4_2 C5_2 D5_4 E5_2 D5_2 B4_2 C5_2 D5_8`))).toEqual([]);
  });
  it('requires consonances on both sides of a passing note on the third beat', () => {
    // cantus F4: G4 (second) on beat 3 between A4 and F4 is fine
    expect(run(weakPositionDissonance, ex5(`${head} A4_4 G4_2 F4_2 C5_8 D5_8`))).toEqual([]);
  });
});

describe('suggestions of rhythm', () => {
  it('suggests against two crotchets at the start of a bar without a ligature after them', () => {
    expect(run(limpingCrotchets, ex5('R_4 A4_4 A4_2 C5_2 D5_4 C5_8 D5_8'))).toEqual(['limpingCrotchets/suggestion@2']);
  });
  it('does not when a ligature follows', () => {
    expect(run(limpingCrotchets, ex5('R_4 A4_4 A4_2 C5_2 D5_4~ D5_4 C5_4 D5_8'))).toEqual([]);
  });
  it('suggests against the same figure more than three bars in a row', () => {
    const cf = 'D4 F4 E4 D4 G4 F4 E4 D4';
    const bars = 'R_4 A4_4 A4_4 C5_4 C5_4 D5_4 D5_4 E5_4 E5_4 D5_4 C5_4 D5_4 C5_4 A4_4 D5_8'.replace(' D5_8', ' D5_8');
    expect(run(monotonousRhythm, ex5(bars, cf))).toEqual(['monotonousRhythm/suggestion@8']);
  });
});
