import { describe, expect, it } from 'vitest';
import { key, midi, parsePitchClass, VOICE_RANGES } from '../core';
import { checkHarmony, scoreHarmony } from '../rules';
import { famousHarmonyMelodies, generateHarmonyMelody, harmonizable, solveHarmony } from './harmony';

const C_MAJOR = key(parsePitchClass('C'), 'major');
const A_MINOR = key(parsePitchClass('A'), 'minor');

describe('generated melodies for harmony', () => {
  it('end 2-1 or 7-1 on the tonic, stay in the range of the voice and are the same for the same seed', () => {
    for (let voice = 0; voice < 4; voice++) {
      for (let seed = 0; seed < 20; seed++) {
        const melody = generateHarmonyMelody(C_MAJOR, voice, seed);
        expect(melody).toBeDefined();
        const notes = (melody?.pitches ?? []).map(midi);
        const [low, high] = VOICE_RANGES[voice] as readonly [number, number];
        expect(Math.min(...notes)).toBeGreaterThanOrEqual(low);
        expect(Math.max(...notes)).toBeLessThanOrEqual(high);
        expect(notes.at(-1)! % 12).toBe(0);
        expect([2, 11]).toContain(notes.at(-2)! % 12);
      }
    }
    expect(generateHarmonyMelody(A_MINOR, 0, 5)).toEqual(generateHarmonyMelody(A_MINOR, 0, 5));
  });
});

describe('harmonizing a melody', () => {
  it('writes the other voices with no errors, in the right voice, for every voice and both modes', () => {
    for (const tonality of [C_MAJOR, A_MINOR]) {
      for (let voice = 0; voice < 4; voice++) {
        for (let seed = 1; seed <= 6; seed++) {
          const melody = generateHarmonyMelody(tonality, voice, seed)!;
          const solved = solveHarmony({ melody, seed, deadline: Date.now() + 8000 });
          expect(solved, `${tonality.kind === 'key' ? tonality.scale : ''} voice ${voice} seed ${seed}`).toBeDefined();
          const found = checkHarmony(solved!.exercise);
          expect(found.filter((v) => v.severity === 'error')).toEqual([]);
          expect(scoreHarmony(solved!.exercise, found).passed).toBe(true);
          expect(solved!.exercise.voices[voice]?.role).toBe('cantusFirmus');
        }
      }
    }
  });

  it('finds out whether a melody can be harmonized', () => {
    expect(harmonizable(generateHarmonyMelody(C_MAJOR, 0, 3)!)).toBe(true);
  });
});

describe('famous melodies for harmony', () => {
  it('has some for the soprano, and most of them can be harmonized (the app keeps only those that can)', () => {
    const melodies = famousHarmonyMelodies(0);
    expect(melodies.length).toBeGreaterThan(20);
    const start = Date.now();
    const ok = melodies.filter((melody) => harmonizable(melody, Date.now() + 3000)).length;
    console.log(`soprano: ${ok}/${melodies.length} harmonizable, ${Date.now() - start} ms`);
    expect(ok).toBeGreaterThan(melodies.length / 2);
  });

  it('counts how many fit each voice', () => {
    const counts = [0, 1, 2, 3].map((voice) => famousHarmonyMelodies(voice).length);
    console.log('famous melodies per voice (S A T B):', counts.join(' '));
    expect(counts.every((n) => n > 0)).toBe(true);
  });
});
