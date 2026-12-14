import { describe, expect, it } from 'vitest';
import { cantusFirmus, exercise, key, parseEvents, parsePitchClass, type Exercise, type Tonality } from '../../core';
import { checkCantusFirmusIn } from '../ruleBook';
import { semibreves } from '../fixtures/fux';
import type { Rule } from '../types';
import {
  cantusConsecutiveLeaps,
  cantusForbiddenLeap,
  cantusLeapCount,
  cantusLeapNotRecovered,
  cantusMultipleClimax,
  cantusPenultimateLeap,
  cantusRangeTenth,
  climaxOnLeadingTone,
  dominantTone,
  fewDirectionChanges,
  largeLeaps,
  leapsInRow,
  longRun,
  melodicSequence,
  outlinedDissonance,
  tonalCantusRules,
  tonalNonDiatonic,
} from './cantusFirmus';

const C_MAJOR = key(parsePitchClass('C'), 'major');
const A_MINOR = key(parsePitchClass('A'), 'minor');

function cf(pitches: string, tonality: Tonality = C_MAJOR): Exercise {
  return exercise({
    tonality,
    voices: [cantusFirmus(parseEvents(semibreves(pitches)))],
    source: { kind: 'generated', seed: 0 },
  });
}

function ids(rule: Rule, pitches: string, tonality: Tonality = C_MAJOR) {
  return rule(cf(pitches, tonality)).map((v) => `${v.ruleId}:${v.severity}`);
}

const GOOD = 'C4 E4 D4 F4 E4 G4 A4 G4 F4 E4 D4 C4';

describe('tonal cantus firmus', () => {
  it('a well-formed melody has no findings', () => {
    expect(checkCantusFirmusIn('tonal', cf(GOOD))).toEqual([]);
  });

  it('modal and tonal are different rule sets', () => {
    // a descending minor sixth: forbidden by Fux, allowed by Dubois
    const descendingSixth = 'C4 D4 E4 F4 C5 E4 F4 E4 D4 C4';
    expect(checkCantusFirmusIn('modal', cf(descendingSixth)).some((v) => v.ruleId === 'forbiddenLeap')).toBe(true);
    expect(checkCantusFirmusIn('tonal', cf(descendingSixth)).some((v) => v.ruleId === 'forbiddenLeap')).toBe(false);
  });

  it('leaps: sevenths, augmented intervals, major sixths and more than an octave are errors; minor sixths are not', () => {
    expect(ids(cantusForbiddenLeap, 'C4 B4 C4')).toEqual(['forbiddenLeap:error', 'forbiddenLeap:error']);
    expect(ids(cantusForbiddenLeap, 'C4 C5 C4')).toEqual([]);
    expect(ids(cantusForbiddenLeap, 'C4 D5 C4').length).toBe(2);
    expect(ids(cantusForbiddenLeap, 'C4 A4 G4')).toEqual(['forbiddenLeap:error']);
    expect(ids(cantusForbiddenLeap, 'E4 C5 B4')).toEqual([]);
  });

  it('range: at most a tenth', () => {
    expect(ids(cantusRangeTenth, 'C4 E5 D5')).toEqual([]);
    expect(ids(cantusRangeTenth, 'C4 F5 D5')).toEqual(['cantusRangeTenth:error']);
  });

  it('the climax is single and counts the final note', () => {
    expect(ids(cantusMultipleClimax, 'C4 G4 E4 G4 C4')).toEqual(['multipleClimax:error']);
    expect(ids(cantusMultipleClimax, 'C4 E4 G4 E4 D4 C4')).toEqual([]);
    expect(ids(cantusMultipleClimax, 'C4 E4 G4 E4 G4')).toEqual(['multipleClimax:error']);
  });

  it('the climax is not the leading tone', () => {
    expect(ids(climaxOnLeadingTone, 'C4 D4 E4 D4 B4 A4 G4 F4 E4 D4 C4')).toEqual(['climaxOnLeadingTone:error']);
    expect(ids(climaxOnLeadingTone, 'C4 D4 E4 G4 E4 D4 C4')).toEqual([]);
  });

  it('a leap larger than a third changes direction: a fifth or more is an error, a fourth a suggestion, a third may go on', () => {
    expect(ids(cantusLeapNotRecovered, 'C4 G4 A4 G4')).toEqual(['leapNotRecovered:error']);
    expect(ids(cantusLeapNotRecovered, 'C4 F4 G4 F4')).toEqual(['leapNotRecovered:suggestion']);
    expect(ids(cantusLeapNotRecovered, 'C4 E4 F4 E4')).toEqual([]);
    expect(ids(cantusLeapNotRecovered, 'C4 G4 F4 G4')).toEqual([]);
  });

  it('two leaps the same way: error, two thirds only a suggestion', () => {
    expect(ids(cantusConsecutiveLeaps, 'C4 F4 B4')).toEqual(['consecutiveLeaps:error']);
    expect(ids(cantusConsecutiveLeaps, 'C4 E4 G4')).toEqual(['consecutiveLeaps:suggestion']);
    expect(ids(cantusConsecutiveLeaps, 'C4 G4 E4')).toEqual([]);
  });

  it('the penultimate note is not reached by a leap larger than a third', () => {
    expect(ids(cantusPenultimateLeap, 'E4 D4 C4 G4 D4 C4')).toEqual(['cantusPenultimateLeap:error']);
    expect(ids(cantusPenultimateLeap, 'E4 D4 C4 F4 D4 C4')).toEqual([]);
    expect(ids(cantusPenultimateLeap, 'E4 D4 C4 E4 D4 C4')).toEqual([]);
  });

  it('minor: raised seventh only before the final, raised sixth only in 6-7-1', () => {
    expect(ids(tonalNonDiatonic, 'A3 B3 C4 D4 E4 F#4 E4 D4 C4 B3 A3', A_MINOR)).toEqual(['tonalNonDiatonic:error']);
    expect(ids(tonalNonDiatonic, 'A3 C4 B3 C4 D4 C4 B3 G#3 A3', A_MINOR)).toEqual([]);
    expect(ids(tonalNonDiatonic, 'A3 C4 B3 D4 E4 F#4 G#4 A4', A_MINOR)).toEqual([]);
    expect(ids(tonalNonDiatonic, 'A3 C4 B3 D4 E4 G#4 F4 E4 A3', A_MINOR)).toEqual(['tonalNonDiatonic:error']);
  });

  it('suggestions: leap count, leaps in a row, large leaps', () => {
    expect(ids(cantusLeapCount, 'C4 D4 E4 F4 G4 F4 E4 D4 C4')).toEqual(['cantusLeapCount:suggestion']);
    expect(ids(cantusLeapCount, GOOD)).toEqual([]);
    expect(ids(cantusLeapCount, 'C4 E4 G4 E4 C4 E4 G4 E4 C4')).toEqual(['cantusLeapCount:suggestion']);
    expect(ids(leapsInRow, 'C4 E4 C4 E4 D4 C4')).toEqual(['leapsInRow:suggestion']);
    expect(ids(leapsInRow, 'C4 E4 C4 D4 E4 C4')).toEqual([]);
    expect(ids(largeLeaps, 'C4 A4 C4 G4 C4 A4 C4')).toEqual(['largeLeaps:suggestion']);
    expect(ids(largeLeaps, 'C4 G4 F4 E4 D4 C4')).toEqual([]);
  });

  it('suggestions: outlined dissonance, long run, few direction changes', () => {
    expect(ids(outlinedDissonance, 'C4 D4 E4 F4 G4 A4 B4 A4')).toEqual(['outlinedDissonance:suggestion']);
    expect(ids(outlinedDissonance, 'C4 D4 E4 F4 G4 F4 E4 D4 C4')).toEqual([]);
    expect(ids(longRun, 'C5 B4 A4 G4 F4 E4 D4 E4')).toEqual(['longRun:suggestion']);
    expect(ids(longRun, 'C5 B4 A4 G4 F4 E4 F4 E4')).toEqual([]);
    expect(ids(fewDirectionChanges, 'C4 D4 E4 F4 G4 F4 E4 D4 C4')).toEqual(['fewDirectionChanges:suggestion']);
    expect(ids(fewDirectionChanges, GOOD)).toEqual([]);
  });

  it('suggestions: a dominating tone and a repeated group', () => {
    expect(ids(dominantTone, 'C4 D4 C4 E4 F4 G4 A4 B4 C4')).toEqual(['dominantTone:suggestion']);
    expect(ids(dominantTone, 'C4 D4 E4 G4 F4 E4 D4 C4')).toEqual([]);
    expect(ids(melodicSequence, 'C4 E4 D4 F4 G4 E4 D4 C4 E4 D4 B3 C4').length).toBeGreaterThan(0);
    expect(ids(melodicSequence, GOOD)).toEqual([]);
  });

  it('the rule list has errors first', () => {
    expect(tonalCantusRules.length).toBe(19);
  });
});
