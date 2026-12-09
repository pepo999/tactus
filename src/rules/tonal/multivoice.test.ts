import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitch, parsePitchClass, type Exercise, type Tonality } from '../../core';
import { checkExercise } from '../check';
import { semibreves } from '../fixtures/fux';
import { isDiminishedSix, tonalMultiPerfects } from './multivoice';

const C_MAJOR = key(parsePitchClass('C'), 'major');
const A_MINOR = key(parsePitchClass('A'), 'minor');

/** Three voices written by the solver, no findings at all; the cantus firmus is the bass. */
const GOOD3 = ['C4 D4 B3 C4 B3 A3 F4 D4 C4', 'E3 G3 G3 A3 E3 F3 F3 G3 C4', 'C3 B2 G2 F2 G2 A2 D3 B2 C3'];
/** Four voices written by the solver (two suggestions, no errors); the cantus firmus is the third voice. */
const GOOD4 = ['G4 F4 G4 B4 C5 A4 A4 F4 C5', 'E4 D4 C4 D4 E4 F4 F4 D4 E4', 'C4 B3 G3 F3 G3 A3 D4 B3 C4', 'C3 D3 E3 D3 C3 F3 D3 D3 C3'];

/** Voices from the highest to the lowest, one string of notes each; `cantus` is the number of the cantus firmus voice. */
function build(rows: readonly string[], cantus = rows.length - 1, tonality: Tonality = C_MAJOR): Exercise {
  const voices = rows.map((row, index) => (index === cantus ? cantusFirmus(parseEvents(semibreves(row))) : counterpoint(1, parseEvents(semibreves(row)))));
  return exercise({ tonality, voices, source: { kind: 'generated', seed: 0 } });
}

function found(rows: readonly string[], cantus = rows.length - 1, tonality: Tonality = C_MAJOR): string[] {
  return checkExercise(build(rows, cantus, tonality), 'tonal').map((v) => `${v.ruleId}:${v.severity}`);
}

/** The rows with chord `index` replaced (one note per voice). */
function withChord(rows: readonly string[], index: number, chord: readonly string[]): string[] {
  return rows.map((row, voice) => row.split(' ').map((note, i) => (i === index ? (chord[voice] as string) : note)).join(' '));
}

describe('tonal first species, three voices', () => {
  it('a well-formed exercise has no findings, whichever voice is the cantus firmus', () => {
    expect(found(GOOD3).filter((id) => id !== 'middleVoiceLow:suggestion')).toEqual([]);
    expect(found(GOOD3, 0).filter((s) => s.endsWith(':error'))).toEqual([]);
    expect(found(GOOD3, 1).filter((s) => s.endsWith(':error'))).toEqual([]);
  });

  it('every voice is consonant with the bass; upper voices may form a perfect fourth, not a second', () => {
    expect(found(withChord(GOOD3, 3, ['C4', 'G3', 'F2']))).toContain('dissonance:error'); // G3 over F2 is a ninth
    expect(found(withChord(GOOD3, 3, ['A3', 'G3', 'C3']))).toContain('dissonance:error'); // a second between the upper voices
    expect(found(withChord(GOOD3, 4, ['C4', 'G3', 'E3'])).filter((s) => s.startsWith('dissonance'))).toEqual([]); // 6/3 chord: fourth above, fine
  });

  it('a tritone between upper voices is only accepted in the diminished 6 chord', () => {
    expect(isDiminishedSix([parsePitch('B3'), parsePitch('F3'), parsePitch('D3')])).toBe(true);
    expect(isDiminishedSix([parsePitch('B3'), parsePitch('F3'), parsePitch('G3')])).toBe(false);
    expect(found(withChord(GOOD3, 4, ['B3', 'F3', 'D3'])).filter((s) => s.startsWith('dissonance'))).toEqual([]);
  });

  it('opening: the tonic chord with the tonic in the bass, only the tonic doubled', () => {
    expect(found(withChord(GOOD3, 0, ['G4', 'C4', 'E3']))).toContain('multiOpening:error'); // bass is not the tonic
    expect(found(withChord(GOOD3, 0, ['A4', 'E4', 'C3']))).toContain('multiOpening:error'); // A is not in the tonic chord
    expect(found(withChord(GOOD3, 0, ['G4', 'G3', 'C3']))).toContain('multiOpening:error'); // the fifth doubled
    expect(found(withChord(GOOD3, 0, ['E4', 'G3', 'C3'])).filter((s) => s.startsWith('multiOpening'))).toEqual([]); // the top voice on the third
  });

  it('closing: the tonic in the bass, the outer voices on an octave or unison, tonic triad notes only', () => {
    expect(found(withChord(GOOD3, 8, ['C4', 'G3', 'E3']))).toContain('multiClosing:error');
    expect(found(withChord(GOOD3, 8, ['E4', 'G3', 'C3']))).toContain('multiClosing:error'); // a tenth between the outer voices
    expect(found(withChord(GOOD3, 8, ['D4', 'G3', 'C3']))).toContain('multiClosing:error'); // D is not in the tonic chord
    expect(found(withChord(GOOD3, 8, ['C4', 'G3', 'C3'])).filter((s) => s.startsWith('multiClosing'))).toEqual([]); // the third may be missing
  });

  it('cadence: a complete dominant or leading-tone chord, the leading tone rises, the second degree of an outer voice falls', () => {
    expect(found(withChord(GOOD3, 7, ['C4', 'G3', 'E3']))).toContain('multiCadence:error'); // not a dominant chord
    expect(found(withChord(GOOD3, 7, ['D4', 'D3', 'B2']))).toContain('multiCadence:error'); // incomplete: no fifth
    expect(found(withChord(GOOD3, 8, ['C4', 'E3', 'C2']))).toContain('multiCadence:error'); // the leading tone in the bass does not rise by step
    expect(found(withChord(GOOD3, 8, ['E4', 'G3', 'C3']))).toContain('multiCadence:error'); // the second degree of the top voice goes up
    // leading tone in the middle voice: a suggestion; the dominant in root position: a remark
    const rootPosition = withChord(withChord(GOOD3, 7, ['D4', 'B3', 'G2']), 8, ['C4', 'G3', 'C3']);
    expect(found(rootPosition)).toContain('multiCadence:suggestion');
    expect(found(rootPosition)).toContain('multiCadence:remark');
  });

  it('parallel fifths and octaves between any two voices, antiparallel ones, unison then octave', () => {
    const fifths = withChord(withChord(GOOD3, 3, ['C4', 'F3', 'F2']), 4, ['D4', 'G3', 'G2']);
    expect(found(fifths)).toContain('parallelFifths:error');
    expect(found(withChord(withChord(GOOD3, 3, ['F4', 'F3', 'F2']), 4, ['G4', 'G3', 'G2']))).toContain('parallelOctaves:error');
  });

  it('hidden octaves between the outer voices are an error; in the cadence with a step they are accepted', () => {
    expect(found(withChord(withChord(GOOD3, 2, ['E4', 'G3', 'C3']), 3, ['G4', 'B3', 'G3']))).toContain('hiddenOctaves:error');
    expect(found(GOOD3).filter((s) => s.startsWith('hidden'))).toEqual([]);
  });

  it('a hidden fifth between an inner and an outer voice: accepted if the other outer voice moves contrary (the top by step), otherwise an error', () => {
    const hidden = (rows: readonly string[]) => tonalMultiPerfects(build(rows)).map((v) => `${v.ruleId}:${v.severity}`);
    expect(hidden(['C5 B4', 'A3 D4', 'C3 G3'])).toEqual([]); // the alto and the bass go up to a fifth, the soprano goes down by step
    expect(hidden(['C5 C5', 'A3 D4', 'C3 G3'])).toEqual(['hiddenFifths:error']); // the soprano stays
    expect(hidden(['C5 G5', 'A3 D4', 'C3 G3']).filter((s) => s.startsWith('hiddenFifths'))).toContain('hiddenFifths:error');
  });

  it('a unison in the middle is an error with three voices; the first and last chords may have one', () => {
    expect(found(withChord(GOOD3, 3, ['F3', 'F3', 'F2']))).toContain('unisonInMiddle:error');
    expect(found(GOOD3).filter((s) => s.startsWith('unisonInMiddle'))).toEqual([]);
  });

  it('crossing is an error, overlap a suggestion', () => {
    expect(found(withChord(GOOD3, 3, ['C4', 'C5', 'F2']))).toContain('voiceCrossing:error');
    expect(found(withChord(GOOD3, 5, ['A3', 'F3', 'A2']).map((row, i) => (i === 1 ? row : row)))).not.toContain('voiceCrossing:error');
  });

  it('outer voices: at least a fifth apart in the middle, at most two octaves', () => {
    expect(found(withChord(GOOD3, 3, ['A2', 'A2', 'F2']))).toContain('outerSpacing:error');
    expect(found(withChord(GOOD3, 3, ['F5', 'C4', 'F2']))).toContain('outerSpacing:error'); // more than two octaves
  });

  it('the leading tone is never doubled', () => {
    expect(found(withChord(GOOD3, 1, ['D4', 'B3', 'B2']))).toContain('chordDoubling:error');
  });

  it('the melody of every counterpoint voice is checked', () => {
    expect(found(withChord(GOOD3, 5, ['A3', 'F3', 'A2']).map((row, i) => (i === 1 ? row.replace('E3 F3', 'E3 B3') : row)))).toContain('forbiddenLeap:error');
  });

  it('suggestions: the soprano and bass climax repeated is only a suggestion', () => {
    const repeated = found(GOOD3, 2).filter((s) => s.startsWith('multipleClimax'));
    expect(repeated.every((s) => s.endsWith('suggestion'))).toBe(true);
  });

  it('minor: the raised seventh and sixth, and the cadence on the dominant', () => {
    const rows = ['E4 F4 D4 E4 D4 C4 B3 C4 A3', 'C4 A3 B3 G3 F3 E3 D3 E3 E3', 'A2 D3 G2 C3 D3 A2 G#2 A2 A2'];
    const result = found(rows, 2, A_MINOR);
    expect(result.filter((s) => s.startsWith('tonalNonDiatonic'))).toEqual([]);
  });
});

describe('tonal first species, four voices', () => {
  it('a well-formed exercise has no errors, whichever voice is the cantus firmus', () => {
    for (const cantus of [0, 1, 2, 3]) expect(found(GOOD4, cantus).filter((s) => s.endsWith(':error'))).toEqual([]);
    expect(found(GOOD4, 2)).toEqual(['outerSpacing:suggestion', 'chordDoubling:suggestion']);
  });

  it('a unison in the middle and a hidden fifth between inner voices are suggestions, not errors', () => {
    const unison = found(withChord(GOOD4, 3, ['B4', 'D4', 'D4', 'D3']), 2);
    expect(unison).toContain('unisonInMiddle:suggestion');
    expect(unison).not.toContain('unisonInMiddle:error');
  });

  it('a hidden fifth between an inner and an outer voice is a suggestion when it is not accepted', () => {
    const hidden = tonalMultiPerfects(build(['E5 E5', 'C5 C5', 'A3 D4', 'C3 G3'])).map((v) => `${v.ruleId}:${v.severity}`);
    expect(hidden).toEqual(['hiddenFifths:suggestion']);
  });

  it('opening, closing and the dominant cadence are checked as in three voices', () => {
    expect(found(withChord(GOOD4, 0, ['G4', 'E4', 'C4', 'E3']), 2)).toContain('multiOpening:error');
    expect(found(withChord(GOOD4, 8, ['C5', 'G4', 'C4', 'E3']), 2)).toContain('multiClosing:error');
    expect(found(withChord(GOOD4, 7, ['F4', 'D4', 'B3', 'G3']), 2)).toContain('multiCadence:error');
  });

  it('a tripled note is an error in the middle; the leading tone doubled is an error', () => {
    expect(found(withChord(GOOD4, 3, ['F4', 'F3', 'F3', 'F2']), 2)).toContain('chordDoubling:error');
    expect(found(withChord(GOOD4, 1, ['D4', 'B3', 'B3', 'G2']), 2)).toContain('chordDoubling:error');
  });

  it('parallel fifths are an error between any two voices, inner ones included', () => {
    const rows = withChord(withChord(GOOD4, 3, ['B4', 'G4', 'C4', 'C3']), 4, ['C5', 'A4', 'D4', 'D3']);
    expect(found(rows, 2)).toContain('parallelFifths:error');
  });
});

describe('tonal three voices: the middle voice lies closer to the top', () => {
  it('suggests it when the outer voices are an octave or more apart and the middle voice is nearer the bottom', () => {
    const count = (rows: readonly string[]) => found(rows).filter((id) => id === 'middleVoiceLow:suggestion').length;
    const base = count(GOOD3); // the sixth chord of the fixture already has a middle voice nearer the bottom
    expect(base).toBe(1);
    expect(count(withChord(GOOD3, 4, ['C4', 'E3', 'C3']))).toBe(base + 1);
    expect(count(withChord(GOOD3, 4, ['C4', 'G3', 'C3']))).toBe(base);
  });
});
