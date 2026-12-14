import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass, type Exercise } from '../../core';
import { checkExercise } from '../check';
import { semibreves } from '../fixtures/fux';
import type { Rule } from '../types';
import { separatedPerfects, unisonNeighbour } from './dubois';
import { antiparallelPerfects, tonalPerfectMotion } from './species1';
import { sixthAcrossBar, tonalMultipleClimax3, tonalUnisonInMiddle3, tonalWeakBeatDissonance3 } from './species3';

const C_MAJOR = key(parsePitchClass('C'), 'major');

/** `cp` in crotchets (a note with ":1" is a semibreve), `cf` in semibreves; the counterpoint is above the cantus firmus. */
function ex(cp: string, cf: string): Exercise {
  const events = parseEvents(cp.split(/\s+/).map((n) => (n.includes(':') ? n : `${n}:1/4`)).join(' '));
  return exercise({
    tonality: C_MAJOR,
    voices: [counterpoint(3, events), cantusFirmus(parseEvents(semibreves(cf)))],
    source: { kind: 'generated', seed: 0 },
  });
}

/** `rule:severity` of everything a rule finds. */
function run(rule: Rule, cp: string, cf: string): string[] {
  return rule(ex(cp, cf)).map((v) => `${v.ruleId}:${v.severity}`);
}

describe('tonal species 3: dissonance on the crotchets 2-4', () => {
  it('a passing note between two consonances is fine', () => {
    expect(run(tonalWeakBeatDissonance3, 'E5 D5 C5 A4', 'C4')).toEqual([]);
  });

  it('a neighbour note is fine on any of the crotchets 2-4', () => {
    expect(run(tonalWeakBeatDissonance3, 'C5 D5 C5 E5', 'C4')).toEqual([]);
    expect(run(tonalWeakBeatDissonance3, 'C5 E5 D5 E5', 'C4')).toEqual([]);
  });

  it('a double neighbour, a cambiata and a skipped passing note are errors', () => {
    expect(run(tonalWeakBeatDissonance3, 'C5 D5 B4 C5', 'C4')).toContain('weakBeatDissonance:error');
    expect(run(tonalWeakBeatDissonance3, 'C5 B4 G4 A4', 'C4')).toContain('weakBeatDissonance:error');
    expect(run(tonalWeakBeatDissonance3, 'G4 B4 C5 E5', 'C4')).toContain('weakBeatDissonance:error');
  });

  it('a dissonance reached by a leap is an error', () => {
    expect(run(tonalWeakBeatDissonance3, 'C5 F5 E5 C5', 'C4')).toContain('weakBeatDissonance:error');
  });

  it('two dissonances next to each other are an error', () => {
    expect(run(tonalWeakBeatDissonance3, 'E5 F5 D5 C5', 'C4')).toContain('weakBeatDissonance:error');
  });

  it('a dissonant downbeat is an error', () => {
    const found = checkExercise(ex('D5 C5 B4 A4 C5:1', 'C4 C4'), 'tonal').map((v) => `${v.ruleId}:${v.severity}`);
    expect(found).toContain('dissonance:error');
  });
});

describe('tonal species 3: perfect intervals', () => {
  it('fifths on neighbouring crotchets in similar motion are an error', () => {
    expect(run(tonalPerfectMotion, 'C5 E5 B4 G4 A4 F4 D4 F4', 'C4 D4')).toContain('parallelFifths:error');
  });

  it('fifths need four crotchets between them', () => {
    expect(run(separatedPerfects, 'C5 E5 G4 E4 A4 F4 D4 F4', 'C4 D4')).toContain('separatedFifths:error');
    expect(run(separatedPerfects, 'C5 E5 G4 E4 C4 E4 F4 A4', 'C4 D4')).not.toContain('separatedFifths:error');
  });

  it('neighbouring points are left to the parallel rules', () => {
    expect(run(antiparallelPerfects, 'G4 E4 D5 B4 A4 F4 D4 F4', 'C4 D4')).toEqual([]);
  });

  it('a fifth reached in similar motion on a downbeat is an error', () => {
    expect(run(tonalPerfectMotion, 'E4 G4 B4 D4 A4 F4 D4 F4', 'C4 D4')).toContain('hiddenFifths:error');
  });
});

describe('tonal species 3: unisons and the line', () => {
  it('a unison on a downbeat in the middle is an error, on another crotchet a remark', () => {
    expect(run(tonalUnisonInMiddle3, 'E5 G5 E5 G5 C4 E4 G4 E4 C5:1', 'C4 C4 C4')).toContain('unisonInMiddle:error');
    expect(run(tonalUnisonInMiddle3, 'E5 C4 E5 G5 E4 G4 E4 G4 C5:1', 'C4 C4 C4')).toEqual(['weakBeatUnison:remark']);
  });

  it('a unison is not ornamented with a neighbour note', () => {
    expect(run(unisonNeighbour, 'E4 C4 D4 C4 E4 F4 G4 E4', 'C4 C4')).toEqual(['unisonNeighbour:error']);
  });

  it('the minor sixth stays inside the bar', () => {
    expect(run(sixthAcrossBar, 'C5 B4 C5 E4 C5 D5 E5 C5', 'C4 C4')).toEqual(['sixthAcrossBar:error']);
    expect(run(sixthAcrossBar, 'C5 B4 E4 C5 D5 E5 D5 C5', 'C4 C4')).toEqual([]);
  });

  it('a high point decorated by a neighbour note counts once, repeated later it is a suggestion', () => {
    expect(run(tonalMultipleClimax3, 'E4 G4 F4 G4 E4 D4 C4 D4 C4:1', 'C4 C4 C4')).toEqual([]);
    expect(run(tonalMultipleClimax3, 'E4 G4 F4 E4 D4 C4 D4 G4 C4:1', 'C4 C4 C4')).toEqual(['multipleClimax:suggestion']);
  });


});
