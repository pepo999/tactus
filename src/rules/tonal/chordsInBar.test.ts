import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, duration, exercise, key, note, parsePitch, parsePitchClass, type Exercise } from '../../core';
import { chordsInBar } from './dubois';

const whole = duration(1, 1);
const crotchet = duration(1, 4);

/** A counterpoint in crotchets above a cantus firmus in semibreves, in C major; the last bar of each voice is a semibreve. */
function written(cantus: string, ...bars: string[]): Exercise {
  const events = bars.flatMap((bar) => {
    const names = bar.split(' ');
    return names.map((name) => note(parsePitch(name), names.length === 1 ? whole : crotchet));
  });
  return exercise({
    tonality: key(parsePitchClass('C'), 'major'),
    voices: [counterpoint(3, events), cantusFirmus(cantus.split(' ').map((name) => note(parsePitch(name), whole)))],
    source: { kind: 'generated', seed: 1 },
  });
}

const reasons = (e: Exercise) => chordsInBar(e).map((v) => v.params.reason);

describe('the chords of a bar', () => {
  it('accepts one chord with passing notes', () => {
    expect(reasons(written('C4 D4 C4', 'C5 D5 E5 F5', 'F5 E5 D5 B4', 'C5'))).toEqual([]);
  });

  it('refuses two chords in the first bar', () => {
    // G over C is leapt to A: C E G, then A with C
    expect(reasons(written('C4 D4 C4', 'E5 G5 E5 A4', 'F5 E5 D5 B4', 'C5'))).toEqual(['first']);
  });

  it('accepts two chords of two crotchets each inside the piece', () => {
    expect(reasons(written('C4 E4 D4 C4', 'C5 D5 E5 F5', 'G5 E5 C5 E5', 'F5 D5 B4 D5', 'C5'))).toEqual([]);
  });

  it('refuses a change of chord on the fourth crotchet', () => {
    // over F: F A C, then D leapt to on the last crotchet
    expect(reasons(written('C4 F4 D4 C4', 'C5 D5 E5 G5', 'A5 F5 C5 D5', 'B4 D5 F5 D5', 'C5'))).toEqual(['split']);
  });

  it('refuses two chords in the penultimate bar', () => {
    expect(reasons(written('C4 D4 C4', 'C5 D5 E5 G5', 'F5 D5 B4 G4', 'C5'))).toEqual([]);
    expect(reasons(written('C4 D4 C4', 'C5 D5 E5 G5', 'F5 D5 B4 D5', 'C5'))).toEqual([]);
    expect(reasons(written('C4 D4 C4', 'C5 D5 E5 G5', 'A4 F5 B4 D5', 'C5'))).toEqual(['penultimate']);
  });
});
