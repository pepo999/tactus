import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass, type Exercise, type Tonality } from '../../core';
import { checkExercise } from '../check';
import { semibreves } from '../fixtures/fux';
import { lineRange, tritoneRelation } from './dubois';
import { tonalForbiddenLeap } from './species1';

const C_MAJOR = key(parsePitchClass('C'), 'major');
const A_MINOR = key(parsePitchClass('A'), 'minor');
const CF = 'C3 D3 F3 E3 G3 F3 E3 D3 C3';
const GOOD = 'C4 B3 A3 C4 B3 C4 E4 B3 C4';

/** Counterpoint above (default) or below the cantus firmus. */
function build(cp: string, cf = CF, tonality: Tonality = C_MAJOR, below = false): Exercise {
  const upper = below ? cantusFirmus(parseEvents(semibreves(cf))) : counterpoint(1, parseEvents(semibreves(cp)));
  const lower = below ? counterpoint(1, parseEvents(semibreves(cp))) : cantusFirmus(parseEvents(semibreves(cf)));
  return exercise({ tonality, voices: [upper, lower], source: { kind: 'generated', seed: 0 } });
}

function found(cp: string, cf = CF, tonality: Tonality = C_MAJOR, below = false): string[] {
  return checkExercise(build(cp, cf, tonality, below), 'tonal').map((v) => `${v.ruleId}:${v.severity}`);
}

describe('tonal species 1, two voices', () => {
  it('a well-formed exercise has no findings', () => {
    expect(found(GOOD)).toEqual([]);
  });

  it('opening: a unison, fifth or octave, on either side', () => {
    expect(found('E3 B3 A3 C4 B3 C4 E4 B3 C4')).toContain('tonalOpening:error');
    expect(found('C3 B3 A3 C4 B3 C4 E4 B3 C4')).not.toContain('tonalOpening:error');
    expect(found('G3 B3 A3 C4 B3 C4 E4 B3 C4')).not.toContain('tonalOpening:error');
    expect(found('A2 G2 G2 G2 G2 G2 G2 G2 C3', 'C4 D4 F4 E4 G4 F4 E4 D4 C4', C_MAJOR, true)).toContain('tonalOpening:error');
  });

  it('cadence: the dominant harmony in the penultimate bar', () => {
    expect(found('C4 B3 A3 C4 B3 C4 E4 F3 C4')).toContain('tonalCadence:error');
    expect(found(GOOD).filter((s) => s.startsWith('tonalCadence'))).toEqual([]);
  });

  it('dissonances and parallels are errors', () => {
    expect(found('G3 G3 A3 C4 B3 A3 G3 B3 C4')).toContain('dissonance:error'); // D3/G3 fourth
    expect(found('G3 A3 C4 B3 D4 A3 C4 B3 C4')).toContain('parallelFifths:error');
  });

  it('antiparallel fifths (a fifth then a twelfth by contrary motion)', () => {
    expect(found('G3 D4 A3 C4 B3 A3 G3 B3 C4', 'C3 G2 F3 E3 G3 F3 E3 D3 C3')).toContain('antiparallelPerfects:error');
  });

  it('crossing: an error in the first and last bar, tolerated briefly inside; overlap a suggestion', () => {
    expect(found(GOOD, 'C3 D3 F3 E3 G3 F3 G4 D3 C3')).toContain('voiceCrossing:remark');
    expect(found('G2 G2 A2 B2 C3 A2 G2 B2 C3')).toContain('voiceCrossing:error');
    // the lower voice rises above the upper voice's last note without crossing it (into a crossing the overlap is not reported)
    expect(found(GOOD, 'C3 D3 F3 E3 G3 C4 E3 D3 C3')).toContain('voiceOverlap:suggestion');
  });

  it('melody: sevenths, augmented intervals and major sixths are errors', () => {
    expect(found('G3 B3 A3 C4 B3 A3 G3 B3 C4').filter((s) => s.startsWith('forbiddenLeap'))).toEqual([]);
    expect(found('G3 B3 A3 B2 B3 A3 G3 B3 C4')).toContain('forbiddenLeap:error');
  });

  it('melody: exactly the intervals of Dubois rule 2 (m2, M2, m3, M3, P4, P5, m6 both ways, P8)', () => {
    const leaps = (cp: string) => tonalForbiddenLeap(build(cp, CF)).map((v) => `${v.params.quality}${v.params.number}`);
    // allowed: up and down
    expect(leaps('C4 D4 C4 Eb4 C4 E4 C4 F4 C4')).toEqual([]);
    expect(leaps('C4 G4 C4 Ab4 C4 C5 Ab4 C4 C4')).toEqual([]);
    // forbidden: major sixth, minor and major seventh, ninth, augmented fourth, diminished fifth, augmented second, diminished fourth
    expect(leaps('C4 A4 C4 Bb4 C4 B4 C4 D5 C4')).toEqual(['major6', 'major6', 'minor7', 'minor7', 'major7', 'major7', 'major9', 'major9']);
    expect(leaps('F4 B4 F4 B3 Ab3 B3 G#3 C4 C4')).toEqual(['augmented4', 'augmented4', 'diminished5', 'augmented2', 'augmented2', 'diminished4']);
  });

  it('a repeated high point is a suggestion; the line may end on it', () => {
    expect(found('G3 B3 A3 C4 B3 A3 C4 B3 C4')).toContain('multipleClimax:suggestion');
  });

  it('minor: the raised seventh goes to the tonic, the natural one does not go up to it', () => {
    const cf = 'A2 B2 D3 C3 E3 D3 C3 B2 A2';
    expect(found('E3 G3 F3 A3 G3 F3 E3 G#3 A3', cf, A_MINOR)).toEqual(expect.not.arrayContaining(['minorAlterations:suggestion']));
    expect(found('E3 G3 F3 A3 G3 F3 E3 G3 A3', cf, A_MINOR)).toContain('minorAlterations:suggestion');
  });

  it('minor: the natural seventh may rise to the tonic where another voice has it in the same or a neighbouring bar', () => {
    const natural7 = (cp: string, cf: string) => found(cp, cf, A_MINOR, true).includes('minorAlterations:suggestion');
    // the counterpoint (below) has G natural rising to A in bar 8; the cantus firmus has its G in bar 8, 7 or 6
    const cp = 'A2 B2 C3 D3 E3 D3 C3 G2 A2';
    expect(natural7(cp, 'A4 D4 E4 F4 G3 A3 E4 G4 A4')).toBe(false);
    expect(natural7(cp, 'A4 D4 E4 F4 E4 F4 G4 E4 A4')).toBe(false);
    expect(natural7(cp, 'A4 D4 E4 F4 E4 G4 F4 E4 A4')).toBe(true);
  });

  it('a semibreve may be heard twice, not three times', () => {
    expect(found('C4 B3 B3 C4 B3 C4 E4 B3 C4').filter((s) => s.startsWith('repeatedNote'))).toEqual([]);
    expect(found('G3 B3 B3 B3 B3 A3 G3 B3 C4')).toContain('repeatedNote:error');
  });

  it('leaps of a fourth or more should change direction', () => {
    expect(found('G3 B3 A3 C4 E4 A3 G3 B3 C4')).toContain('leapNotRecovered:suggestion');
  });
});

describe('the tritone false relation (Dubois rule 4)', () => {
  const reasons = (cp: string, cf: string, tonality: Tonality = C_MAJOR, below = false) => tritoneRelation(build(cp, cf, tonality, below)).map((v) => v.params.reason);
  it('V to IV between the outer voices: the leading tone must rise to the tonic, not go to another note of IV', () => {
    expect(reasons('B3 A3', 'G3 F3')).toEqual(['fifthToFourth']);
    expect(reasons('B3 C4', 'G3 F3')).toEqual([]);
    expect(reasons('G3 F3', 'B3 A3', C_MAJOR, true)).toEqual(['fifthToFourth']); // the counterpoint is the bass
    expect(reasons('G#4 F4', 'E3 D3', A_MINOR)).toEqual(['fifthToFourth']); // both modes
    expect(reasons('G#4 A4', 'E3 D3', A_MINOR)).toEqual([]);
    // Dubois' own first-species example: B-D over G-F is V to ii 6, not V to IV
    expect(reasons('B4 D5', 'G3 F3')).toEqual([]);
  });
  it('IV to iii in major: the upper voice must not go to the leading tone; in minor it may', () => {
    expect(reasons('A3 B3', 'F3 E3')).toEqual(['fourthToThird']);
    expect(reasons('A3 G3', 'F3 E3')).toEqual([]);
    expect(reasons('F4 G#4', 'D3 C3', A_MINOR)).toEqual([]);
  });
});

describe('the range of a line (Dubois rule 11)', () => {
  const range = (cp: string) => lineRange(build(cp, CF)).map((v) => `${v.ruleId}:${v.severity}`);
  it('an eleventh is fine, a twelfth is a suggestion', () => {
    expect(range('C4 E4 G4 C5 F5 D5 B4 G4 C4')).toEqual([]);
    expect(range('C4 E4 G4 C5 G5 D5 B4 G4 C4')).toEqual(['lineRange:suggestion']);
  });
});
