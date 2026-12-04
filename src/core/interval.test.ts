import { describe, expect, it } from 'vitest';
import { directionBetween, intervalBetween, isCompound, simpleNumber, type Quality } from './interval';
import { parsePitch } from './pitch';

function interval(from: string, to: string) {
  return intervalBetween(parsePitch(from), parsePitch(to));
}

describe('intervalBetween: ascending, from C4', () => {
  it.each<[string, Quality, number]>([
    ['C4', 'perfect', 1],
    ['D4', 'major', 2],
    ['E4', 'major', 3],
    ['F4', 'perfect', 4],
    ['G4', 'perfect', 5],
    ['A4', 'major', 6],
    ['B4', 'major', 7],
    ['C5', 'perfect', 8],
    ['D5', 'major', 9],
    ['C6', 'perfect', 15],
  ])('C4 -> %s is %s %i', (to, quality, number) => {
    expect(interval('C4', to)).toMatchObject({ quality, number });
  });

  it.each<[string, Quality, number]>([
    ['Db4', 'minor', 2],
    ['Eb4', 'minor', 3],
    ['F#4', 'augmented', 4],
    ['Gb4', 'diminished', 5],
    ['G#4', 'augmented', 5],
    ['Ab4', 'minor', 6],
    ['Bb4', 'minor', 7],
    ['C#4', 'augmented', 1],
    ['Cb5', 'diminished', 8],
  ])('C4 -> %s is %s %i', (to, quality, number) => {
    expect(interval('C4', to)).toMatchObject({ quality, number });
  });
});

describe('directionBetween', () => {
  it('reports ascending, descending and unison', () => {
    expect(directionBetween(parsePitch('C4'), parsePitch('G4'))).toBe('ascending');
    expect(directionBetween(parsePitch('G4'), parsePitch('C4'))).toBe('descending');
    expect(directionBetween(parsePitch('C4'), parsePitch('C4'))).toBe('unison');
  });

  it('uses sounding height for same-letter pitches', () => {
    expect(directionBetween(parsePitch('C4'), parsePitch('C#4'))).toBe('ascending');
    expect(directionBetween(parsePitch('C#4'), parsePitch('C4'))).toBe('descending');
  });

  it('follows the diatonic position when spelling inverts the sounding height', () => {
    expect(directionBetween(parsePitch('B#3'), parsePitch('Cb4'))).toBe('ascending');
  });
});

describe('intervalBetween: symmetry', () => {
  it('is the same in both directions', () => {
    expect(interval('G4', 'C4')).toEqual({ quality: 'perfect', number: 5 });
    expect(interval('E4', 'C4')).toEqual(interval('C4', 'E4'));
    expect(interval('Eb4', 'C4')).toMatchObject({ quality: 'minor', number: 3 });
    expect(interval('E4', 'C#4')).toMatchObject({ quality: 'minor', number: 3 });
    expect(interval('E4', 'Db4')).toMatchObject({ quality: 'augmented', number: 2 });
    expect(interval('C#4', 'C4')).toEqual({ quality: 'augmented', number: 1 });
  });
});

describe('intervalBetween: spelling matters', () => {
  it('distinguishes enharmonic intervals', () => {
    expect(interval('C4', 'G#4')).toMatchObject({ quality: 'augmented', number: 5 });
    expect(interval('C4', 'Ab4')).toMatchObject({ quality: 'minor', number: 6 });
  });

  it('handles intervals whose sounding size is inverted by spelling', () => {
    // B#3 sounds as C4 (60); Cb4 sounds as B3 (59): a diminished second, one semitone *down*.
    expect(interval('B#3', 'Cb4')).toMatchObject({ quality: 'doublyDiminished', number: 2 });
  });

  it('works across non-C starting notes (Fux modes)', () => {
    expect(interval('D4', 'A4')).toMatchObject({ quality: 'perfect', number: 5 });
    expect(interval('E4', 'B4')).toMatchObject({ quality: 'perfect', number: 5 });
    expect(interval('B3', 'F4')).toMatchObject({ quality: 'diminished', number: 5 });
    expect(interval('F4', 'B4')).toMatchObject({ quality: 'augmented', number: 4 });
    expect(interval('D4', 'F4')).toMatchObject({ quality: 'minor', number: 3 });
    expect(interval('A3', 'F4')).toMatchObject({ quality: 'minor', number: 6 });
  });

  it('works across octave boundaries', () => {
    expect(interval('B3', 'D4')).toMatchObject({ quality: 'minor', number: 3 });
    expect(interval('A3', 'E4')).toMatchObject({ quality: 'perfect', number: 5 });
  });
});

describe('simpleNumber / isCompound', () => {
  it.each([
    [1, 1],
    [5, 5],
    [7, 7],
    [8, 8],
    [9, 2],
    [10, 3],
    [14, 7],
    [15, 8],
    [16, 2],
  ])('number %i folds to %i', (number, expected) => {
    expect(simpleNumber({ quality: 'perfect', number })).toBe(expected);
  });

  it('flags only intervals larger than an octave as compound', () => {
    expect(isCompound(interval('C4', 'C5'))).toBe(false);
    expect(isCompound(interval('C4', 'D5'))).toBe(true);
  });
});
