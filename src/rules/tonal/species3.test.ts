import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass, type Exercise } from '../../core';
import { checkExercise } from '../check';
import { semibreves } from '../fixtures/fux';
import type { Rule } from '../types';
import {
  climaxBeat,
  fifthLeaps,
  perfectDownbeatRun,
  tonalMultipleClimax3,
  tonalSpecies3Perfects,
  tonalUnisonInMiddle3,
  tonalWeakBeatDissonance3,
  unbalancedLeap,
} from './species3';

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

  it('a neighbour note is fine on crotchets 2 and 4, a suggestion on crotchet 3', () => {
    expect(run(tonalWeakBeatDissonance3, 'C5 D5 C5 E5', 'C4')).toEqual([]);
    expect(run(tonalWeakBeatDissonance3, 'C5 E5 D5 E5', 'C4')).toEqual(['neighborOnThirdBeat:suggestion']);
  });

  it('a double neighbour that comes back to the note of the downbeat is fine', () => {
    expect(run(tonalWeakBeatDissonance3, 'C5 D5 B4 C5', 'C4')).toEqual([]);
    expect(run(tonalWeakBeatDissonance3, 'C5 B4 D5 C5', 'C4')).toEqual([]);
  });

  it('a double neighbour that does not come back is an error', () => {
    expect(run(tonalWeakBeatDissonance3, 'C5 D5 B4 G4', 'C4')).toContain('weakBeatDissonance:error');
  });

  it('the cambiata and its mirror are fine', () => {
    expect(run(tonalWeakBeatDissonance3, 'C5 B4 G4 A4', 'C4')).toEqual([]);
    expect(run(tonalWeakBeatDissonance3, 'E4 F4 A4 G4', 'C4')).toEqual([]);
  });

  it('a cambiata that is not followed by a step the other way is an error', () => {
    expect(run(tonalWeakBeatDissonance3, 'C5 B4 G4 E4', 'C4')).toContain('weakBeatDissonance:error');
  });

  it('a skipped passing note is a remark', () => {
    expect(run(tonalWeakBeatDissonance3, 'G4 B4 C5 E5', 'C4')).toEqual(['skippedPassingTone:remark']);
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
    expect(run(tonalSpecies3Perfects, 'C5 E5 B4 G4 A4 F4 D4 F4', 'C4 D4')).toContain('parallelFifths:error');
  });

  it('fifths with one note between them are an error', () => {
    expect(run(tonalSpecies3Perfects, 'C5 E5 G4 E4 A4 F4 D4 F4', 'C4 D4')).toContain('parallelFifths:error');
  });

  it('fifths with two notes between them are an error only if one is reached by a leap', () => {
    expect(run(tonalSpecies3Perfects, 'E4 G4 E4 F4 A4 F4 D4 F4', 'C4 D4')).toContain('parallelFifths:error');
    expect(run(tonalSpecies3Perfects, 'F4 G4 E4 B4 A4 F4 D4 F4', 'C4 D4')).not.toContain('parallelFifths:error');
  });

  it('fifths on two downbeats with three notes between them are allowed', () => {
    expect(run(tonalSpecies3Perfects, 'G4 E4 D5 B4 A4 F4 D4 F4', 'C4 D4')).toEqual([]);
  });

  it('a fifth reached in similar motion on a downbeat is an error', () => {
    expect(run(tonalSpecies3Perfects, 'E4 G4 B4 D4 A4 F4 D4 F4', 'C4 D4')).toContain('hiddenFifths:error');
  });

  it('the same perfect interval on more than two downbeats in a row is a suggestion', () => {
    expect(run(perfectDownbeatRun, 'G4 E4 D5 B4 A4 F4 E5 C5 B4 G4 E4 G4 C5:1', 'C4 D4 E4 C4')).toContain('perfectDownbeatRun:suggestion');
    expect(run(perfectDownbeatRun, 'G4 E4 D5 B4 A4 F4 D4 F4 C5:1', 'C4 D4 E4')).toEqual([]);
  });
});

describe('tonal species 3: unisons and the line', () => {
  it('a unison on a downbeat in the middle is an error, on another crotchet a remark', () => {
    expect(run(tonalUnisonInMiddle3, 'E5 G5 E5 G5 C4 E4 G4 E4 C5:1', 'C4 C4 C4')).toContain('unisonInMiddle:error');
    expect(run(tonalUnisonInMiddle3, 'E5 C4 E5 G5 E4 G4 E4 G4 C5:1', 'C4 C4 C4')).toEqual(['weakBeatUnison:remark']);
  });

  it('more than two leaps of a fifth or more are a suggestion', () => {
    expect(run(fifthLeaps, 'C4 G4 C4 G4 C5:1', 'C4 C4')).toEqual(['fifthLeaps:suggestion']);
    expect(run(fifthLeaps, 'C4 G4 C4 D4 E4 F4 G4 A4', 'C4 C4')).toEqual([]);
  });

  it('a leap that goes on after three stepwise notes is a suggestion', () => {
    expect(run(unbalancedLeap, 'C4 D4 E4 G4', 'C4')).toEqual(['unbalancedLeap:suggestion']);
    expect(run(unbalancedLeap, 'C4 D4 E4 C4', 'C4')).toEqual([]);
    expect(run(unbalancedLeap, 'C4 D4 E4 E3', 'C4')).toEqual([]);
  });

  it('a high point decorated by a neighbour note counts once, repeated later it is an error', () => {
    expect(run(tonalMultipleClimax3, 'E4 G4 F4 G4 E4 D4 C4 D4 C4:1', 'C4 C4 C4')).toEqual([]);
    expect(run(tonalMultipleClimax3, 'E4 G4 F4 E4 D4 C4 D4 G4 C4:1', 'C4 C4 C4')).toEqual(['multipleClimax:error']);
  });

  it('a high point on a weak crotchet is a remark', () => {
    expect(run(climaxBeat, 'C4 G4 E4 D4 C4 D4 E4 C4 C4:1', 'C4 C4 C4')).toEqual(['climaxBeat:remark']);
    expect(run(climaxBeat, 'C4 E4 G4 E4 C4 D4 E4 C4 C4:1', 'C4 C4 C4')).toEqual([]);
  });
});
