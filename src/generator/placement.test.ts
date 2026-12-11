import { describe, expect, it } from 'vitest';
import { cantusDrift, cantusFirmusOf, key, midi, parsePitchClass, placeCantus, type Exercise } from '../core';
import { generateCantusFirmus } from './cantusFirmus';

describe('two voices: the register of the cantus firmus and its direction', () => {
  const line = generateCantusFirmus({ tonality: key(parsePitchClass('C'), 'major'), length: 10, seed: 1 });
  const mean = (exercise: Exercise): number => {
    const pitches = cantusFirmusOf(exercise).events.flatMap((event) => (event.kind === 'note' ? [midi(event.pitch)] : []));
    return pitches.reduce((sum, value) => sum + value, 0) / pitches.length;
  };

  it('puts a cantus firmus in the lower voice in the bass clef and one in the upper voice in the treble clef', () => {
    expect(Math.abs(mean(placeCantus(line, 2, 1)) - 50)).toBeLessThanOrEqual(6);
    expect(Math.abs(mean(placeCantus(line, 2, 0)) - 67)).toBeLessThanOrEqual(6);
  });

  it('measures where a cantus firmus is heading, whatever the octave', () => {
    expect(cantusDrift(placeCantus(line, 2, 1))).toBeCloseTo(cantusDrift(line), 5);
  });

  it('is positive for a line that climbs and negative for one that sinks', () => {
    const drifts = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((seed) => cantusDrift(generateCantusFirmus({ tonality: key(parsePitchClass('D'), 'minor'), length: 10, seed })));
    expect(Math.max(...drifts)).toBeGreaterThan(0);
    expect(Math.min(...drifts)).toBeLessThan(0);
  });
});
