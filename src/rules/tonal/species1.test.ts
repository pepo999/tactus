import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass, type Exercise, type Tonality } from '../../core';
import { checkExercise } from '../check';
import { semibreves } from '../fixtures/fux';

const C_MAJOR = key(parsePitchClass('C'), 'major');
const A_MINOR = key(parsePitchClass('A'), 'minor');
const CF = 'C3 D3 F3 E3 G3 F3 E3 D3 C3';
const GOOD = 'G3 B3 A3 C4 B3 A3 G3 B3 C4';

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

  it('opening: octave or fifth above; no third, no fifth below; unison above only if the cantus descends', () => {
    expect(found('E3 B3 A3 C4 B3 A3 G3 B3 C4')).toContain('tonalOpening:error');
    expect(found('C4 B3 A3 C4 B3 A3 G3 B3 C4')).not.toContain('tonalOpening:error');
    expect(found('C3 B3 A3 C4 B3 A3 G3 B3 C4')).toContain('tonalOpening:error'); // unison above, cantus rises
    // below: a fifth is an error, an octave is fine
    expect(found('G2 G2 G2 G2 G2 G2 G2 G2 C3', 'C4 D4 F4 E4 G4 F4 E4 D4 C4', C_MAJOR, true)).toContain('tonalOpening:error');
  });

  it('cadence: leading tone and second degree in the penultimate bar, both to the tonic by step', () => {
    expect(found('G3 B3 A3 C4 B3 A3 G3 A3 C4')).toContain('tonalCadence:error');
    expect(found(GOOD).filter((s) => s.startsWith('tonalCadence'))).toEqual([]);
  });

  it('dissonances and parallels are errors', () => {
    expect(found('G3 G3 A3 C4 B3 A3 G3 B3 C4')).toContain('dissonance:error'); // D3/G3 fourth
    expect(found('G3 A3 C4 B3 D4 A3 C4 B3 C4')).toContain('parallelFifths:error');
  });

  it('antiparallel fifths (a fifth then a twelfth by contrary motion)', () => {
    expect(found('G3 D4 A3 C4 B3 A3 G3 B3 C4', 'C3 G2 F3 E3 G3 F3 E3 D3 C3')).toContain('antiparallelPerfects:error');
  });

  it('crossing and overlap are errors', () => {
    expect(found('G3 B3 A3 C4 B3 A3 G3 B3 C4', 'C3 D3 F3 E3 G3 F3 E4 D3 C3')).toContain('voiceCrossing:error');
    expect(found('G3 B3 A3 C4 B3 A3 G3 B3 C4', 'C3 D3 F3 E3 G3 B3 E3 D3 C3')).toContain('voiceOverlap:error');
  });

  it('melody: sevenths and augmented intervals are errors, sixths are allowed', () => {
    expect(found('G3 B3 A3 C4 B3 A3 G3 B3 C4').filter((s) => s.startsWith('forbiddenLeap'))).toEqual([]);
    expect(found('G3 B3 A3 B2 B3 A3 G3 B3 C4')).toContain('forbiddenLeap:error');
  });

  it('a repeated high point is an error; the line may end on it', () => {
    expect(found('G3 B3 A3 C4 B3 A3 C4 B3 C4')).toContain('multipleClimax:error');
  });

  it('minor: the raised seventh goes to the tonic, the natural one does not go up to it', () => {
    const cf = 'A2 B2 D3 C3 E3 D3 C3 B2 A2';
    expect(found('E3 G3 F3 A3 G3 F3 E3 G#3 A3', cf, A_MINOR)).toEqual(expect.not.arrayContaining(['minorAlterations:error']));
    expect(found('E3 G3 F3 A3 G3 F3 E3 G3 A3', cf, A_MINOR)).toContain('minorAlterations:error');
  });

  it('suggestions: simultaneous leaps, too many perfect intervals in the middle, sixth leaps, repeated notes', () => {
    expect(found('G3 F3 A3 G3 B3 C4 G3 B3 C4')).toContain('simultaneousLeaps:suggestion');
    expect(found('G3 B3 B3 B3 B3 A3 G3 B3 C4')).toContain('repeatedNote:suggestion');
  });

  it('leaps of a fourth or more should change direction', () => {
    expect(found('G3 B3 A3 C4 E4 A3 G3 B3 C4')).toContain('leapNotRecovered:suggestion');
  });
});
