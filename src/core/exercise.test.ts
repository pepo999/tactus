import { describe, expect, it } from 'vitest';
import { cantusFirmusOf, exercise, type Source } from './exercise';
import { modal } from './tonality';
import { cantusFirmus, counterpoint, parseEvents } from './voice';

const source: Source = { kind: 'generated', seed: 42 };
const cf = cantusFirmus(parseEvents('D4:1 F4:1 E4:1 D4:1'));

describe('exercise', () => {
  it('accepts a cantus firmus with a counterpoint of the same length', () => {
    const cp = counterpoint(1, parseEvents('A4:1 A4:1 C5:1 D5:1'));
    const ex = exercise({ tonality: modal('dorian'), voices: [cp, cf], source });
    expect(cantusFirmusOf(ex)).toBe(cf);
  });

  it('accepts a cantus firmus alone', () => {
    expect(() => exercise({ tonality: modal('dorian'), voices: [cf], source })).not.toThrow();
  });

  it('accepts a published source with a location', () => {
    const published: Source = { kind: 'published', author: 'J. J. Fux', work: 'Gradus ad Parnassum', location: 'Fig. 5' };
    expect(exercise({ tonality: modal('dorian'), voices: [cf], source: published }).source).toEqual(published);
  });

  it('rejects an exercise without voices', () => {
    expect(() => exercise({ tonality: modal('dorian'), voices: [], source })).toThrow(RangeError);
  });

  it('rejects an exercise without a cantus firmus', () => {
    const cp = counterpoint(1, parseEvents('A4:1 A4:1 C5:1 D5:1'));
    expect(() => exercise({ tonality: modal('dorian'), voices: [cp], source })).toThrow(RangeError);
  });

  it('rejects two cantus firmus', () => {
    expect(() => exercise({ tonality: modal('dorian'), voices: [cf, cf], source })).toThrow(RangeError);
  });

  it('rejects voices of different lengths', () => {
    const short = counterpoint(1, parseEvents('A4:1 A4:1 D5:1'));
    expect(() => exercise({ tonality: modal('dorian'), voices: [short, cf], source })).toThrow(RangeError);
  });
});
