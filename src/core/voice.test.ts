import { describe, expect, it } from 'vitest';
import { duration, formatDuration } from './duration';
import { cantusFirmus, counterpoint, eventOffsets, parseEvents, totalDuration } from './voice';

describe('voice construction', () => {
  it('creates a cantus firmus and a counterpoint voice', () => {
    expect(cantusFirmus(parseEvents('D4:1 F4:1 E4:1 D4:1')).role).toBe('cantusFirmus');
    const cp = counterpoint(2, parseEvents('R:1/2 A4:1/2 F4:1/2 G4:1/2 A4:1'));
    expect(cp).toMatchObject({ role: 'counterpoint', species: 2 });
  });

  it('rejects an empty voice', () => {
    expect(() => cantusFirmus([])).toThrow(RangeError);
  });

  it('accepts ties between notes of the same pitch (species 4)', () => {
    expect(() => counterpoint(4, parseEvents('R:1/2 A4:1/2~ A4:1/2 G4:1/2~ G4:1/2 F#4:1/2 G4:1'))).not.toThrow();
  });

  it.each([
    ['a tie on the last note', 'D4:1 E4:1~'],
    ['a tie to a different pitch', 'D4:1/2~ E4:1/2'],
    ['a tie to an enharmonic spelling', 'C#4:1/2~ Db4:1/2'],
    ['a tie to a rest', 'D4:1/2~ R:1/2'],
  ])('rejects %s', (_label, text) => {
    expect(() => counterpoint(4, parseEvents(text))).toThrow(RangeError);
  });
});

describe('timing', () => {
  it('derives offsets from the durations', () => {
    const voice = counterpoint(2, parseEvents('R:1/2 A4:1/2 F4:1 G4:1/4 A4:3/4'));
    expect(eventOffsets(voice).map(formatDuration)).toEqual(['0', '1/2', '1', '2', '9/4']);
  });

  it('sums the total duration', () => {
    expect(totalDuration(cantusFirmus(parseEvents('D4:1 F4:1 E4:1 D4:1')))).toEqual(duration(4, 1));
    expect(totalDuration(counterpoint(3, parseEvents('D4:1/4 E4:1/4 F4:1/4 G4:1/4')))).toEqual(duration(1, 1));
  });
});
