import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass, type Exercise } from '../../core';
import { checkExercise } from '../check';
import { semibreves } from '../fixtures/fux';
import type { Rule } from '../types';
import { augmentedOutline, compoundOutline, repeatedFigure, separatedPerfects, thirdAcrossBar, unisonNeighbour } from './dubois';
import { antiparallelPerfects, tonalNonDiatonicLine, tonalPerfectMotion } from './species1';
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

  it('a diminished fifth and then a perfect one: saved off the first beat, an error on it (Dubois, third species rule 5)', () => {
    // Dubois' "cattivo": B-F on the second crotchet, A-E on the next downbeat
    expect(run(separatedPerfects, 'G4 F4 E4 D4 E4:1', 'B3 A3')).toContain('separatedFifths:error');
    // Dubois' "buono": B-F on the fourth crotchet, C-G on the second crotchet of the next bar
    expect(run(separatedPerfects, 'G4 D4 G4 F4 E4 G4 A4 B4', 'B3 C4')).toEqual([]);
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

describe('the same figure again at once', () => {
  it('two crotchets twice in one bar are flagged, across the barline they are not', () => {
    expect(run(repeatedFigure, 'C5 D5 C5 D5', 'C4')).toEqual(['repeatedFigure:suggestion']);
    expect(run(repeatedFigure, 'F5 F6 E6 D6 C6 D6 C6 A5', 'A3 A2')).toEqual([]);
  });

  it('three crotchets taken up again over the barline are not flagged (Dubois, four voices, PDF 53)', () => {
    expect(run(repeatedFigure, 'E5 F5 G5 E5 F5 G5 F5 E5', 'C4 C4')).toEqual([]);
  });

  it('a bar repeated in the next one is flagged', () => {
    expect(run(repeatedFigure, 'C5 D5 E5 D5 C5 D5 E5 D5', 'C4 C4')).toEqual(['repeatedFigure:suggestion']);
  });
});

describe('chromatic notes (Dubois rule 3; third species rule 10)', () => {
  it('only a chromatic lower neighbour in crotchets is allowed', () => {
    expect(run(tonalNonDiatonicLine, 'D5 C#5 D5 E5', 'C4')).toEqual([]);
    expect(run(tonalNonDiatonicLine, 'D5 Eb5 D5 E5', 'C4')).toEqual(['tonalNonDiatonic:error']); // upper neighbour
    expect(run(tonalNonDiatonicLine, 'C5 C#5 D5 E5', 'C4')).toEqual(['tonalNonDiatonic:error']); // passing note
    expect(run(tonalNonDiatonicLine, 'D5:1 C#5:1 D5:1', 'C4 A3 C4')).toEqual(['tonalNonDiatonic:error']); // semibreves
  });
});

describe('melodic outlines (Dubois rule 12)', () => {
  it('a seventh or ninth by two leaps the same way: an error in short values, a suggestion in semibreves', () => {
    expect(run(compoundOutline, 'G4 C5 F5 E5', 'C4')).toEqual(['compoundOutline:error']);
    expect(run(compoundOutline, 'G4:1 D5:1 F5:1', 'C4 B3 A3')).toEqual(['compoundOutline:suggestion']);
    expect(run(compoundOutline, 'G4 C5 E5 D5', 'C4')).toEqual([]); // a sixth
  });

  it('an augmented fourth or fifth in one direction, unless it goes on by semitone up or step down', () => {
    expect(run(augmentedOutline, 'F4:1 A4:1 B4:1 A4:1', 'C4 F3 G3 F3')).toEqual(['augmentedOutline:suggestion']);
    expect(run(augmentedOutline, 'F4:1 A4:1 B4:1 C5:1', 'C4 F3 G3 C4')).toEqual([]);
    expect(run(augmentedOutline, 'B4:1 A4:1 G4:1 F4:1 A4:1', 'G3 F3 E3 D3 F3')).toEqual(['augmentedOutline:suggestion']);
    expect(run(augmentedOutline, 'B4:1 A4:1 G4:1 F4:1 E4:1', 'G3 F3 E3 D3 C3')).toEqual([]);
    expect(run(augmentedOutline, 'C4:1 E4:1 G#4:1 E4:1', 'A2 A2 E3 A2')).toEqual(['augmentedOutline:suggestion']);
    expect(run(augmentedOutline, 'C4:1 E4:1 G#4:1 A4:1', 'A2 A2 E3 A2')).toEqual([]);
    // Dubois' "good" G sharp E D C: the fourth G sharp-D goes on down by step.
    expect(run(augmentedOutline, 'G#4:1 E4:1 D4:1 C4:1', 'E3 C3 B2 A2')).toEqual([]);
  });
});

describe('a third across the barline in crotchets (Dubois rule 23)', () => {
  it('a third that goes on in the same direction is a suggestion, also into a longer note', () => {
    expect(run(thirdAcrossBar, 'A4 B4 C5 D5 F5 E5 D5 C5', 'F4 D4')).toEqual(['thirdLeapAcrossBar:suggestion']);
    expect(run(thirdAcrossBar, 'A4 B4 C5 D5 F5:1', 'F4 D4')).toEqual(['thirdLeapAcrossBar:suggestion']);
    expect(run(thirdAcrossBar, 'F5 E5 D5 C5 A4:1', 'A4 F4')).toEqual(['thirdLeapAcrossBar:suggestion']);
  });
  it('a third that turns back, or a step, is fine', () => {
    expect(run(thirdAcrossBar, 'A4 B4 C5 E5 C5:1', 'F4 A4')).toEqual([]);
    expect(run(thirdAcrossBar, 'A4 B4 C5 D5 E5:1', 'F4 C5')).toEqual([]);
  });
});
