import { describe, expect, it } from 'vitest';
import {
  cantusFirmusOf,
  formatEvent,
  key,
  modal,
  parsePitchClass,
  tonicOf,
  type Exercise,
  type Mode,
  type Tonality,
} from '../core';
import { checkCantusFirmus } from '../rules';
import { generateCantusFirmus, MAX_CANTUS_LENGTH, MIN_CANTUS_LENGTH } from './cantusFirmus';
import { hasSpecies1Solution } from './solver';

const MODES: Mode[] = ['dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian', 'ionian'];
const TONALITIES: Tonality[] = [
  ...MODES.map((mode) => modal(mode)),
  modal('dorian', parsePitchClass('G')),
  key(parsePitchClass('C'), 'major'),
  key(parsePitchClass('Eb'), 'major'),
  key(parsePitchClass('A'), 'minor'),
  key(parsePitchClass('F#'), 'minor'),
];

function text(ex: Exercise): string {
  return cantusFirmusOf(ex).events.map(formatEvent).join(' ');
}

describe('generateCantusFirmus', () => {
  it('is reproducible: same seed, same melody', () => {
    const options = { tonality: modal('dorian'), length: 11, seed: 1234 };
    expect(text(generateCantusFirmus(options))).toBe(text(generateCantusFirmus(options)));
  });

  it('gives different melodies for different seeds', () => {
    const melodies = new Set(
      Array.from({ length: 10 }, (_, seed) => text(generateCantusFirmus({ tonality: modal('dorian'), length: 11, seed }))),
    );
    expect(melodies.size).toBeGreaterThan(5);
  });

  it('records the seed as the source', () => {
    expect(generateCantusFirmus({ tonality: modal('lydian'), length: 10, seed: 7 }).source).toEqual({
      kind: 'generated',
      seed: 7,
    });
  });

  it('has the requested length, starts and ends on the tonic', () => {
    const ex = generateCantusFirmus({ tonality: modal('mixolydian'), length: 12, seed: 5 });
    const events = cantusFirmusOf(ex).events;
    expect(events).toHaveLength(12);
    const tonic = tonicOf(ex.tonality);
    for (const event of [events[0], events.at(-1)]) {
      expect(event?.kind === 'note' && event.pitch.step === tonic.step && event.pitch.alter === tonic.alter).toBe(true);
    }
  });

  it.each([MIN_CANTUS_LENGTH - 1, MAX_CANTUS_LENGTH + 1, 10.5])('rejects length %d', (length) => {
    expect(() => generateCantusFirmus({ tonality: modal('dorian'), length, seed: 0 })).toThrow(RangeError);
  });

  // Property test (CLAUDE.md): every generated cantus firmus passes the full validation.
  it('produces only cantus firmi with no errors and no suggestions, in every mode and key and length', () => {
    let count = 0;
    for (const tonality of TONALITIES) {
      for (let length = MIN_CANTUS_LENGTH; length <= MAX_CANTUS_LENGTH; length++) {
        for (let seed = 0; seed < 3; seed++) {
          const ex = generateCantusFirmus({ tonality, length, seed: seed * 7919 + length });
          expect(checkCantusFirmus(ex), text(ex)).toEqual([]);
          expect(hasSpecies1Solution(ex, 'above'), text(ex)).toBe(true);
          expect(hasSpecies1Solution(ex, 'below'), text(ex)).toBe(true);
          count++;
        }
      }
    }
    expect(count).toBe(TONALITIES.length * 7 * 3);
  }, 60_000);
});
