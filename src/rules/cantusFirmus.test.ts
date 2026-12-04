import { describe, expect, it } from 'vitest';
import {
  cantusFirmus,
  exercise,
  key,
  modal,
  parseEvents,
  parsePitchClass,
  type Exercise,
  type Tonality,
} from '../core';
import {
  cantusEnding,
  cantusForbiddenLeap,
  cantusRange,
  cantusRepeatedNote,
  cantusStart,
  checkCantusFirmus,
  nonDiatonic,
  raisedLeadingTone,
  tooManyLeaps,
} from './cantusFirmus';
import { CANTUS, semibreves } from './fixtures/fux';
import type { Rule } from './types';

function cf(pitches: string, tonality: Tonality = modal('dorian')): Exercise {
  return exercise({
    tonality,
    voices: [cantusFirmus(parseEvents(semibreves(pitches)))],
    source: { kind: 'generated', seed: 0 },
  });
}

function ids(rule: Rule, ex: Exercise): string[] {
  return rule(ex).map((v) => `${v.ruleId}/${v.severity}`);
}

describe("Fux's cantus firmi", () => {
  it.each(Object.entries(CANTUS))('%s has no errors', (mode, pitches) => {
    const violations = checkCantusFirmus(cf(pitches, modal(mode as keyof typeof CANTUS)));
    expect(violations.filter((v) => v.severity === 'error')).toEqual([]);
  });
});

describe('raisedLeadingTone', () => {
  it('raises the seventh a whole tone below the tonic', () => {
    expect(raisedLeadingTone(modal('dorian'))).toEqual(parsePitchClass('C#'));
    expect(raisedLeadingTone(modal('mixolydian'))).toEqual(parsePitchClass('F#'));
    expect(raisedLeadingTone(modal('aeolian'))).toEqual(parsePitchClass('G#'));
    expect(raisedLeadingTone(key(parsePitchClass('D'), 'minor'))).toEqual(parsePitchClass('C#'));
    expect(raisedLeadingTone(key(parsePitchClass('Bb'), 'minor'))).toEqual(parsePitchClass('A'));
  });

  it('is not needed when the seventh is already a half step below', () => {
    expect(raisedLeadingTone(modal('ionian'))).toBeUndefined();
    expect(raisedLeadingTone(modal('lydian'))).toBeUndefined();
    expect(raisedLeadingTone(key(parsePitchClass('G'), 'major'))).toBeUndefined();
  });

  it('is not used in Phrygian', () => {
    expect(raisedLeadingTone(modal('phrygian'))).toBeUndefined();
  });
});

describe('cantusStart', () => {
  it('accepts the tonic', () => {
    expect(ids(cantusStart, cf('D4 E4 D4'))).toEqual([]);
  });

  it('flags another note', () => {
    expect(ids(cantusStart, cf('A3 E4 D4'))).toEqual(['cantusStart/error']);
  });
});

describe('cantusEnding', () => {
  it('accepts 2 -> 1', () => {
    expect(ids(cantusEnding, cf('D4 F4 E4 D4'))).toEqual([]);
  });

  it('accepts the raised leading tone 7 -> 1', () => {
    expect(ids(cantusEnding, cf('D4 F4 C#4 D4'))).toEqual([]);
  });

  it('flags the unraised seventh (whole step from below)', () => {
    expect(ids(cantusEnding, cf('D4 F4 C4 D4'))).toEqual(['cantusEnding/error']);
  });

  it('flags an ending by leap', () => {
    expect(ids(cantusEnding, cf('D4 F4 A4 D4'))).toEqual(['cantusEnding/error']);
  });

  it('flags an ending not on the tonic', () => {
    expect(ids(cantusEnding, cf('D4 F4 E4 F4'))).toEqual(['cantusEnding/error']);
  });

  it('accepts the Phrygian 2 -> 1 (F -> E)', () => {
    expect(ids(cantusEnding, cf('E4 G4 F4 E4', modal('phrygian')))).toEqual([]);
  });
});

describe('nonDiatonic', () => {
  it('flags a note outside the mode', () => {
    expect(ids(nonDiatonic, cf('D4 F#4 E4 D4'))).toEqual(['nonDiatonic/error']);
  });

  it('allows the raised leading tone just before the final', () => {
    expect(ids(nonDiatonic, cf('D4 E4 C#4 D4'))).toEqual([]);
  });

  it('flags the raised leading tone elsewhere', () => {
    expect(ids(nonDiatonic, cf('D4 C#4 E4 D4'))).toEqual(['nonDiatonic/error']);
  });

  it('works in keys', () => {
    expect(ids(nonDiatonic, cf('E4 F#4 G4 F#4 E4', key(parsePitchClass('E'), 'minor')))).toEqual([]);
    expect(ids(nonDiatonic, cf('E4 F4 E4', key(parsePitchClass('E'), 'minor')))).toEqual(['nonDiatonic/error']);
  });
});

describe('cantusRange', () => {
  it('accepts an octave', () => {
    expect(ids(cantusRange, cf('D4 A4 D5 C5 D4'))).toEqual([]);
  });

  it('flags more than an octave', () => {
    expect(ids(cantusRange, cf('D4 A4 E5 D5 D4'))).toEqual(['cantusRange/error']);
  });
});

describe('melodic rules on the cantus firmus', () => {
  it('flags forbidden leaps as errors', () => {
    expect(ids(cantusForbiddenLeap, cf('D4 B4 A4 D4'))).toEqual(['forbiddenLeap/error']);
  });

  it('flags a repeated note as an error (not a suggestion as in the counterpoint)', () => {
    expect(ids(cantusRepeatedNote, cf('D4 E4 E4 D4'))).toEqual(['repeatedNote/error']);
  });
});

describe('tooManyLeaps', () => {
  it('allows a third of the moves as leaps', () => {
    expect(ids(tooManyLeaps, cf('D4 F4 E4 D4'))).toEqual([]);
  });

  it('flags more', () => {
    expect(ids(tooManyLeaps, cf('D4 F4 A4 G4'))).toEqual(['tooManyLeaps/suggestion']);
  });
});
