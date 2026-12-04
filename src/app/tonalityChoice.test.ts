import { describe, expect, it } from 'vitest';
import { key, modal, parsePitchClass } from '../core';
import { MODE_CHOICES, choiceOf, randomChoice, samePitchClass, tonalityOf, tonicsFor } from './tonalityChoice';

describe('tonality choice', () => {
  it('builds modes and keys from the two settings', () => {
    expect(tonalityOf('aeolian', parsePitchClass('A'))).toEqual(modal('aeolian', parsePitchClass('A')));
    expect(choiceOf(key(parsePitchClass('A'), 'minor'))).toEqual({ mode: 'aeolian', tonic: parsePitchClass('A') });
    expect(choiceOf(key(parsePitchClass('C'), 'major')).mode).toBe('ionian');
  });

  it('reads the settings back from a tonality', () => {
    const tonality = modal('dorian', parsePitchClass('G'));
    const { mode, tonic } = choiceOf(tonality);
    expect(tonalityOf(mode, tonic)).toEqual(tonality);
  });

  it('offers only tonics whose scale can be written', () => {
    for (const mode of MODE_CHOICES) {
      const tonics = tonicsFor(mode);
      expect(tonics.length).toBeGreaterThan(3);
      for (const tonic of tonics) expect(() => tonalityOf(mode, tonic)).not.toThrow();
    }
    expect(tonicsFor('dorian').some((t) => samePitchClass(t, parsePitchClass('D')))).toBe(true);
  });

  it('offers C♯ and F♯, never D♭, and leaves out the modes that would need a double sharp', () => {
    const has = (mode: Parameters<typeof tonicsFor>[0], text: string) => tonicsFor(mode).some((t) => samePitchClass(t, parsePitchClass(text)));
    expect(has('ionian', 'C#')).toBe(true); // seven sharps
    expect(has('ionian', 'F#')).toBe(true); // six sharps
    expect(has('aeolian', 'F#')).toBe(true);
    expect(has('aeolian', 'Ab')).toBe(true); // seven flats
    for (const mode of MODE_CHOICES) expect(has(mode, 'Db')).toBe(false);
    expect(has('aeolian', 'G#')).toBe(false); // its raised seventh would be F double sharp
    expect(has('dorian', 'G#')).toBe(false);
  });

  it('is reproducible and varied', () => {
    expect(randomChoice(7)).toEqual(randomChoice(7));
    const seen = new Set<string>();
    for (let seed = 0; seed < 200; seed++) {
      const { mode, tonic } = randomChoice(seed);
      expect(tonicsFor(mode).some((t) => samePitchClass(t, tonic))).toBe(true);
      seen.add(`${mode}${tonic.step}${tonic.alter}`);
    }
    expect(seen.size).toBeGreaterThan(20);
  });

  it('prefers the common modes', () => {
    const counts: Record<string, number> = {};
    for (let seed = 0; seed < 500; seed++) counts[randomChoice(seed).mode] = (counts[randomChoice(seed).mode] ?? 0) + 1;
    expect(counts.ionian ?? 0).toBeGreaterThan(counts.lydian ?? 0);
    expect(counts.aeolian ?? 0).toBeGreaterThan(counts.phrygian ?? 0);
  });
});

describe('every offered tonality', () => {
  it('gives a cantus firmus with a solution and a staff', async () => {
    const { generateCantusFirmus, solveSpecies1 } = await import('../generator');
    const { buildNotation } = await import('./notation/model');
    const failures: string[] = [];
    for (const mode of MODE_CHOICES) {
      for (const tonic of tonicsFor(mode)) {
        const tonality = tonalityOf(mode, tonic);
        try {
          const cantus = generateCantusFirmus({ tonality, length: 9, seed: 3 });
          if (!solveSpecies1({ cantus, position: 'above', seed: 1 })) failures.push(`${mode} ${tonic.step}${tonic.alter}: no solution`);
          buildNotation([{ events: cantus.voices[0]!.events, clef: 'treble' }], tonality);
        } catch (error) {
          failures.push(`${mode} ${tonic.step}${tonic.alter}: ${(error as Error).message}`);
        }
      }
    }
    expect(failures).toEqual([]);
  }, 120_000);
});
