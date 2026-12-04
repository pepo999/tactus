import { describe, expect, it } from 'vitest';
import { comparePitch, formatPitch, midi, parsePitch, pitch, pitchEquals } from './pitch';

describe('parsePitch / formatPitch', () => {
  it.each(['C4', 'F#3', 'Bb5', 'A0', 'G#-1'])('round-trips %s', (text) => {
    expect(formatPitch(parsePitch(text))).toBe(text);
  });

  it('parses components correctly', () => {
    expect(parsePitch('F#3')).toEqual({ step: 3, alter: 1, octave: 3 });
    expect(parsePitch('Bb5')).toEqual({ step: 6, alter: -1, octave: 5 });
  });

  it.each(['', 'H4', 'C', '4C', 'C##4', 'c4', 'C 4', 'Cb'])('rejects "%s"', (text) => {
    expect(() => parsePitch(text)).toThrow(SyntaxError);
  });

  it('rejects non-integer octaves in the constructor', () => {
    expect(() => pitch(0, 0, 4.5)).toThrow(RangeError);
  });
});

describe('midi', () => {
  it.each([
    ['C4', 60],
    ['A4', 69],
    ['C#4', 61],
    ['Db4', 61],
    ['B3', 59],
    ['Cb4', 59],
    ['B#3', 60],
    ['C-1', 0],
  ])('%s -> %i', (text, expected) => {
    expect(midi(parsePitch(text))).toBe(expected);
  });
});

describe('equality and ordering', () => {
  it('distinguishes enharmonic spellings in pitchEquals', () => {
    expect(pitchEquals(parsePitch('C#4'), parsePitch('C#4'))).toBe(true);
    expect(pitchEquals(parsePitch('C#4'), parsePitch('Db4'))).toBe(false);
  });

  it('orders by sounding height', () => {
    expect(comparePitch(parsePitch('C4'), parsePitch('D4'))).toBeLessThan(0);
    expect(comparePitch(parsePitch('B3'), parsePitch('C4'))).toBeLessThan(0);
    expect(comparePitch(parsePitch('C5'), parsePitch('C4'))).toBeGreaterThan(0);
    expect(comparePitch(parsePitch('E4'), parsePitch('E4'))).toBe(0);
  });

  it('breaks enharmonic ties by spelling', () => {
    expect(comparePitch(parsePitch('C#4'), parsePitch('Db4'))).toBeLessThan(0);
  });
});
