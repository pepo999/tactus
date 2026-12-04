import { describe, expect, it } from 'vitest';
import { cantusFirmus, exercise, formatEvent, modal, parseEvents, type Exercise, type Mode } from '../core';
import { checkExercise, counterpointIndices, hasErrors } from '../rules';
import { CANTUS, semibreves } from '../rules/fixtures/fux';
import { generateCantusFirmus } from './cantusFirmus';
import { hasSpecies2Solution, solveSpecies2, solveSpecies3, solveSpecies4 } from './solver2';

function cantusOnly(pitches: string, mode: Mode): Exercise {
  return exercise({
    tonality: modal(mode),
    voices: [cantusFirmus(parseEvents(semibreves(pitches)))],
    source: { kind: 'generated', seed: 0 },
  });
}

function counterpointText(ex: Exercise): string {
  const [index] = counterpointIndices(ex);
  return (ex.voices[index ?? 0]?.events ?? []).map(formatEvent).join(' ');
}

describe("solveSpecies2 on Fux's cantus firmi", () => {
  for (const [mode, pitches] of Object.entries(CANTUS)) {
    for (const position of ['above', 'below'] as const) {
      it(`${mode}, counterpoint ${position}: finds a solution without errors`, () => {
        const solution = solveSpecies2({ cantus: cantusOnly(pitches, mode as Mode), position });
        expect(solution).toBeDefined();
        const violations = checkExercise(solution!.exercise);
        expect(hasErrors(violations)).toBe(false);
        if (solution!.strict) expect(violations.filter((v) => v.severity === 'suggestion')).toEqual([]);
      });
    }
  }
});

describe('solveSpecies2', () => {
  const cantus = cantusOnly(CANTUS.dorian, 'dorian');

  it('is reproducible and varies with the seed', () => {
    const a = solveSpecies2({ cantus, position: 'above', seed: 1 })!;
    expect(counterpointText(solveSpecies2({ cantus, position: 'above', seed: 1 })!.exercise)).toBe(counterpointText(a.exercise));
    const texts = new Set([1, 2, 3, 4, 5].map((seed) => counterpointText(solveSpecies2({ cantus, position: 'above', seed })!.exercise)));
    expect(texts.size).toBeGreaterThan(1);
  });

  it('reports whether a solution exists', () => {
    expect(hasSpecies2Solution(cantus, 'below')).toBe(true);
  });

  it('solves generated cantus firmi in several modes, above and below', () => {
    for (const [seed, mode] of (['dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian'] as const).entries()) {
      const generated = generateCantusFirmus({ tonality: modal(mode), length: 10, seed });
      for (const position of ['above', 'below'] as const) {
        const solution = solveSpecies2({ cantus: generated, position, seed });
        expect(solution, `${mode} ${position}`).toBeDefined();
        expect(hasErrors(checkExercise(solution!.exercise))).toBe(false);
      }
    }
  }, 60_000);
});

describe('solveSpecies3', () => {
  for (const [mode, pitches] of Object.entries(CANTUS)) {
    for (const position of ['above', 'below'] as const) {
      it(`${mode}, counterpoint ${position}: finds a solution without errors`, () => {
        const solution = solveSpecies3({ cantus: cantusOnly(pitches, mode as Mode), position });
        expect(solution).toBeDefined();
        const violations = checkExercise(solution!.exercise);
        expect(hasErrors(violations)).toBe(false);
        expect(solution!.exercise.voices.find((v) => v.role === 'counterpoint')).toMatchObject({ species: 3 });
      });
    }
  }
});

describe('solveSpecies3 on generated cantus firmi', () => {
  it('is reproducible and solves generated cantus firmi above and below', () => {
    const cantus = generateCantusFirmus({ tonality: modal('dorian'), length: 9, seed: 5 });
    const a = solveSpecies3({ cantus, position: 'above', seed: 2 })!;
    expect(counterpointText(solveSpecies3({ cantus, position: 'above', seed: 2 })!.exercise)).toBe(counterpointText(a.exercise));
    for (const position of ['above', 'below'] as const) {
      const solution = solveSpecies3({ cantus, position, seed: 1 });
      expect(solution).toBeDefined();
      expect(hasErrors(checkExercise(solution!.exercise))).toBe(false);
    }
  }, 30_000);
});

describe('solveSpecies4', () => {
  for (const [mode, pitches] of Object.entries(CANTUS)) {
    for (const position of ['above', 'below'] as const) {
      it(`${mode}, counterpoint ${position}: finds a solution without errors`, () => {
        const solution = solveSpecies4({ cantus: cantusOnly(pitches, mode as Mode), position });
        expect(solution).toBeDefined();
        const violations = checkExercise(solution!.exercise);
        expect(hasErrors(violations)).toBe(false);
        expect(solution!.exercise.voices.find((v) => v.role === 'counterpoint')).toMatchObject({ species: 4 });
      });
    }
  }

  it('uses ligatures (tied notes) and is reproducible', () => {
    const cantus = generateCantusFirmus({ tonality: modal('dorian'), length: 9, seed: 5 });
    const a = solveSpecies4({ cantus, position: 'above', seed: 2 })!;
    expect(counterpointText(solveSpecies4({ cantus, position: 'above', seed: 2 })!.exercise)).toBe(counterpointText(a.exercise));
    expect(counterpointText(a.exercise)).toContain('~');
  });

  it('solves generated cantus firmi above and below', () => {
    for (const [seed, mode] of (['dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian'] as const).entries()) {
      const generated = generateCantusFirmus({ tonality: modal(mode), length: 10, seed });
      for (const position of ['above', 'below'] as const) {
        const solution = solveSpecies4({ cantus: generated, position, seed });
        expect(solution, `${mode} ${position}`).toBeDefined();
        expect(hasErrors(checkExercise(solution!.exercise))).toBe(false);
      }
    }
  }, 60_000);
});
