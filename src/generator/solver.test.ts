import { describe, expect, it } from 'vitest';
import {
  cantusFirmus,
  exercise,
  formatEvent,
  key,
  modal,
  parseEvents,
  parsePitchClass,
  type Exercise,
  type Mode,
  type Tonality,
} from '../core';
import { checkExercise, counterpointIndices, hasErrors } from '../rules';
import { CANTUS, semibreves } from '../rules/fixtures/fux';
import { generateCantusFirmus } from './cantusFirmus';
import { hasSpecies1Solution, solveSpecies1, type CounterpointPosition } from './solver';

function cantusOnly(pitches: string, tonality: Tonality): Exercise {
  return exercise({
    tonality,
    voices: [cantusFirmus(parseEvents(semibreves(pitches)))],
    source: { kind: 'generated', seed: 0 },
  });
}

function counterpointText(ex: Exercise): string {
  const [index] = counterpointIndices(ex);
  return (ex.voices[index ?? 0]?.events ?? []).map(formatEvent).join(' ');
}

const POSITIONS: CounterpointPosition[] = ['above', 'below'];

describe("solveSpecies1 on Fux's cantus firmi", () => {
  for (const [mode, pitches] of Object.entries(CANTUS)) {
    for (const position of POSITIONS) {
      it(`${mode}, counterpoint ${position}: finds a solution without errors`, () => {
        const solution = solveSpecies1({ cantus: cantusOnly(pitches, modal(mode as Mode)), position });
        expect(solution).toBeDefined();
        const violations = checkExercise(solution!.exercise);
        expect(hasErrors(violations)).toBe(false);
        if (solution!.strict) expect(violations).toEqual([]);
      });
    }
  }
});

describe('solveSpecies1', () => {
  it('places the counterpoint on the requested side', () => {
    const cantus = cantusOnly(CANTUS.dorian, modal('dorian'));
    expect(solveSpecies1({ cantus, position: 'above' })!.exercise.voices[0]?.role).toBe('counterpoint');
    expect(solveSpecies1({ cantus, position: 'below' })!.exercise.voices[1]?.role).toBe('counterpoint');
  });

  it('keeps the source of the cantus firmus', () => {
    const cantus = generateCantusFirmus({ tonality: modal('aeolian'), length: 10, seed: 3 });
    expect(solveSpecies1({ cantus, position: 'above' })!.exercise.source).toEqual(cantus.source);
  });

  it('is reproducible and varies with the seed', () => {
    const cantus = cantusOnly(CANTUS.dorian, modal('dorian'));
    const a = counterpointText(solveSpecies1({ cantus, position: 'above', seed: 1 })!.exercise);
    const b = counterpointText(solveSpecies1({ cantus, position: 'above', seed: 1 })!.exercise);
    expect(a).toBe(b);
    const all = new Set(
      [1, 2, 3, 4, 5, 6].map((seed) => counterpointText(solveSpecies1({ cantus, position: 'above', seed })!.exercise)),
    );
    expect(all.size).toBeGreaterThan(1);
  });

  it('returns undefined when no counterpoint is possible (cantus firmus not ending on the tonic)', () => {
    expect(solveSpecies1({ cantus: cantusOnly('D4 F4 E4 F4', modal('dorian')), position: 'above' })).toBeUndefined();
  });

  it('rejects a cantus firmus with rests', () => {
    const withRest = exercise({
      tonality: modal('dorian'),
      voices: [cantusFirmus(parseEvents('D4:1 R:1 D4:1'))],
      source: { kind: 'generated', seed: 0 },
    });
    expect(() => solveSpecies1({ cantus: withRest, position: 'above' })).toThrow(RangeError);
  });

  it('hasSpecies1Solution agrees with solveSpecies1', () => {
    const impossible = cantusOnly('D4 F4 E4 F4', modal('dorian'));
    expect(hasSpecies1Solution(impossible, 'above')).toBe(false);
    expect(hasSpecies1Solution(cantusOnly(CANTUS.dorian, modal('dorian')), 'below')).toBe(true);
  });

  // Property test: generated cantus firmi are always solvable, and the solutions pass the checker.
  it('solves generated cantus firmi in modes and keys, with valid solutions', () => {
    const tonalities: Tonality[] = [
      modal('dorian'),
      modal('phrygian'),
      modal('mixolydian'),
      key(parsePitchClass('G'), 'major'),
      key(parsePitchClass('D'), 'minor'),
    ];
    for (const tonality of tonalities) {
      for (const seed of [11, 22]) {
        const cantus = generateCantusFirmus({ tonality, length: 10, seed });
        for (const position of POSITIONS) {
          const solution = solveSpecies1({ cantus, position, seed });
          expect(solution).toBeDefined();
          expect(hasErrors(checkExercise(solution!.exercise))).toBe(false);
        }
      }
    }
  });
});
