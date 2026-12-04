import { describe, expect, it } from 'vitest';
import {
  formatPitchClass,
  key,
  modal,
  parsePitchClass,
  scalePitchClasses,
  tonicOf,
  type Tonality,
} from './tonality';

function scale(tonality: Tonality): string {
  return scalePitchClasses(tonality).map(formatPitchClass).join(' ');
}

const pc = parsePitchClass;

describe('modes on their natural final', () => {
  it.each([
    ['dorian', 'D E F G A B C'],
    ['phrygian', 'E F G A B C D'],
    ['lydian', 'F G A B C D E'],
    ['mixolydian', 'G A B C D E F'],
    ['aeolian', 'A B C D E F G'],
    ['ionian', 'C D E F G A B'],
  ] as const)('%s: %s', (mode, expected) => {
    expect(scale(modal(mode))).toBe(expected);
  });
});

describe('transposed modes', () => {
  it('dorian on G has one flat', () => {
    expect(scale(modal('dorian', pc('G')))).toBe('G A Bb C D E F');
  });

  it('phrygian on A has one flat', () => {
    expect(scale(modal('phrygian', pc('A')))).toBe('A Bb C D E F G');
  });
});

describe('keys', () => {
  it.each([
    [key(pc('C'), 'major'), 'C D E F G A B'],
    [key(pc('G'), 'major'), 'G A B C D E F#'],
    [key(pc('F'), 'major'), 'F G A Bb C D E'],
    [key(pc('Eb'), 'major'), 'Eb F G Ab Bb C D'],
    [key(pc('F#'), 'major'), 'F# G# A# B C# D# E#'],
    [key(pc('A'), 'minor'), 'A B C D E F G'],
    [key(pc('E'), 'minor'), 'E F# G A B C D'],
    [key(pc('C'), 'minor'), 'C D Eb F G Ab Bb'],
  ])('%o', (tonality, expected) => {
    expect(scale(tonality)).toBe(expected);
  });

  it('rejects tonalities that need double accidentals', () => {
    expect(() => scalePitchClasses(key(pc('D#'), 'major'))).toThrow(RangeError);
  });
});

describe('tonicOf', () => {
  it('returns the final of a mode or the tonic of a key', () => {
    expect(tonicOf(modal('phrygian'))).toEqual(pc('E'));
    expect(tonicOf(key(pc('Bb'), 'major'))).toEqual(pc('Bb'));
  });
});

describe('parsePitchClass', () => {
  it.each(['C', 'F#', 'Bb'])('round-trips %s', (text) => {
    expect(formatPitchClass(parsePitchClass(text))).toBe(text);
  });

  it.each(['', 'H', 'C4', 'c', 'C##'])('rejects "%s"', (text) => {
    expect(() => parsePitchClass(text)).toThrow(SyntaxError);
  });
});
