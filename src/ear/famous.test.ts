import { describe, expect, it } from 'vitest';
import { midi, scalePitchClasses } from '../core';
import { FAMOUS_MELODIES, famousMelody } from './famous';

describe('famous melodies', () => {
  it('have unique ids and say where they come from', () => {
    expect(new Set(FAMOUS_MELODIES.map((m) => m.id)).size).toBe(FAMOUS_MELODIES.length);
    for (const m of FAMOUS_MELODIES) expect(m.origin.length).toBeGreaterThan(10);
  });

  it('have a key whose scale can be written, and pitches in a singable range', () => {
    for (const entry of FAMOUS_MELODIES) {
      const melody = famousMelody(entry);
      expect(() => scalePitchClasses(melody.tonality), entry.id).not.toThrow();
      for (const pitch of melody.pitches) {
        const number = midi(pitch);
        expect(number, entry.id).toBeGreaterThanOrEqual(55);
        expect(number, entry.id).toBeLessThanOrEqual(84);
      }
    }
  });

  it('read into one pitch for each note value, in whole bars (the first may be an upbeat)', () => {
    for (const entry of FAMOUS_MELODIES) {
      const melody = famousMelody(entry);
      expect(melody.pitches).toHaveLength(melody.values.length);
      const barLengths = melody.rhythm.map((bar) => bar.reduce((a, b) => a + b, 0));
      const full = barLengths[1] ?? barLengths[0]!;
      for (const length of barLengths.slice(1, -1)) expect(length).toBe(full);
      expect(barLengths[0]).toBeLessThanOrEqual(full);
      expect(barLengths.at(-1)).toBeLessThanOrEqual(full);
    }
  });
});
