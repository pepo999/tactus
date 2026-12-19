import { describe, expect, it } from 'vitest';
import { cantusFirmus, cantusFirmusOf, exercise, formatEvent, key, parseEvents, parsePitchClass, type Exercise, type Tonality } from '../core';
import { semibreves } from '../rules/fixtures/fux';
import { checkCantusFirmusIn } from '../rules/ruleBook';
import { checkExercise } from '../rules';
import { generateCantusFirmus } from './cantusFirmus';
import { solveSpecies1 } from './solver';
import { hasSpecies5Solution, solveSpecies5 } from './solver5';
import { hasSpecies2Solution, hasSpecies3Solution, hasSpecies4Solution, solveSpecies2, solveSpecies3, solveSpecies4 } from './solver2';

const KEYS: Tonality[] = [
  key(parsePitchClass('C'), 'major'),
  key(parsePitchClass('G'), 'major'),
  key(parsePitchClass('Eb'), 'major'),
  key(parsePitchClass('A'), 'minor'),
  key(parsePitchClass('D'), 'minor'),
  key(parsePitchClass('F#'), 'minor'),
];

function text(ex: Exercise): string {
  return cantusFirmusOf(ex).events.map(formatEvent).join(' ');
}

describe('tonal cantus firmus generator and species 1 solver', () => {
  it('generates cantus firmi with no findings and a first-species solution above and below', () => {
    for (const tonality of KEYS) {
      for (const seed of [1, 2, 3]) {
        const length = 8 + ((seed * 3) % 7);
        const cantus = generateCantusFirmus({ tonality, length, seed, style: 'tonal' });
        expect(checkCantusFirmusIn('tonal', cantus), text(cantus)).toEqual([]);
        for (const position of ['above', 'below'] as const) {
          const solution = solveSpecies1({ cantus, position, seed, style: 'tonal' });
          expect(solution, `${text(cantus)} ${position}`).toBeDefined();
          const errors = checkExercise(solution!.exercise, 'tonal').filter((v) => v.severity === 'error');
          expect(errors, text(cantus)).toEqual([]);
        }
      }
    }
  }, 120_000);

  it('is reproducible', () => {
    const options = { tonality: KEYS[0]!, length: 10, seed: 5, style: 'tonal' as const };
    expect(text(generateCantusFirmus(options))).toBe(text(generateCantusFirmus(options)));
  });
});

describe('tonal species 2 solver', () => {
  it('writes a second-species counterpoint with no errors above and below', () => {
    for (const tonality of KEYS.slice(0, 4)) {
      for (const position of ['above', 'below'] as const) {
        // not every cantus firmus can take this species: the app only offers one that can
        const cantus = [11, 12, 13, 14]
          .map((seed) => generateCantusFirmus({ tonality, length: 9, seed, style: 'tonal' }))
          .find((candidate) => hasSpecies2Solution(candidate, position, 'tonal'))!;
        expect(cantus, `no cantus firmus ${position}`).toBeDefined();
        const solution = solveSpecies2({ cantus, position, seed: 3, style: 'tonal' });
        expect(solution, `${text(cantus)} ${position}`).toBeDefined();
        const errors = checkExercise(solution!.exercise, 'tonal').filter((v) => v.severity === 'error');
        expect(errors, `${text(cantus)} ${position}`).toEqual([]);
      }
    }
  }, 300_000);
});

describe('tonal species 3 solver', () => {
  it('writes a third-species counterpoint with no errors above and below', () => {
    for (const tonality of [KEYS[0]!, KEYS[1]!, KEYS[3]!, KEYS[4]!]) {
      for (const position of ['above', 'below'] as const) {
        // not every cantus firmus can take this species: the app only offers one that can
        const cantus = [11, 12, 13, 14]
          .map((seed) => generateCantusFirmus({ tonality, length: 9, seed, style: 'tonal' }))
          .find((candidate) => hasSpecies3Solution(candidate, position, 'tonal'))!;
        expect(cantus, `no cantus firmus ${position}`).toBeDefined();
        const solution = solveSpecies3({ cantus, position, seed: 3, style: 'tonal' });
        expect(solution, `${text(cantus)} ${position}`).toBeDefined();
        const errors = checkExercise(solution!.exercise, 'tonal').filter((v) => v.severity === 'error');
        expect(errors, `${text(cantus)} ${position}`).toEqual([]);
      }
    }
  }, 300_000);
});

describe('tonal species 4 and 5 solvers: the final suspension (noFinalSuspension, an error when the cantus firmus allows it)', () => {
  // the cantus firmus ends E D C: over the D the tonic can be prepared above (a sixth over the E) and below (a third under it)
  const cantus = exercise({ tonality: KEYS[0]!, voices: [cantusFirmus(parseEvents(semibreves('C4 D4 F4 E4 G4 A4 G4 E4 D4 C4')))], source: { kind: 'generated', seed: 0 } });
  it('writes the dissonant suspension in the penultimate bar, above and below', () => {
    for (const position of ['above', 'below'] as const) {
      for (const solve of [solveSpecies4, solveSpecies5]) {
        const solution = solve({ cantus, position, seed: 3, style: 'tonal' });
        expect(solution, `${solve.name} ${position}`).toBeDefined();
        const errors = checkExercise(solution!.exercise, 'tonal').filter((v) => v.severity === 'error');
        expect(errors, `${solve.name} ${position}`).toEqual([]);
      }
    }
  }, 300_000);
});

describe('tonal species 4 solver', () => {
  it('writes a fourth-species counterpoint with no errors above and below', () => {
    for (const tonality of [KEYS[0]!, KEYS[1]!, KEYS[3]!, KEYS[4]!]) {
      const cantus = generateCantusFirmus({ tonality, length: 9, seed: 11, style: 'tonal' });
      for (const position of ['above', 'below'] as const) {
        const solution = solveSpecies4({ cantus, position, seed: 3, style: 'tonal' });
        expect(solution, `${text(cantus)} ${position}`).toBeDefined();
        const errors = checkExercise(solution!.exercise, 'tonal').filter((v) => v.severity === 'error');
        expect(errors, `${text(cantus)} ${position}`).toEqual([]);
        expect(hasSpecies4Solution(cantus, position, 'tonal')).toBe(true);
      }
    }
  }, 300_000);
});

describe('tonal species 5 solver', () => {
  it('writes a florid counterpoint with no errors above and below', () => {
    for (const tonality of [KEYS[0]!, KEYS[2]!, KEYS[3]!, KEYS[5]!]) {
      const cantus = generateCantusFirmus({ tonality, length: 9, seed: 11, style: 'tonal' });
      for (const position of ['above', 'below'] as const) {
        const solution = solveSpecies5({ cantus, position, seed: 3, style: 'tonal' });
        expect(solution, `${text(cantus)} ${position}`).toBeDefined();
        const errors = checkExercise(solution!.exercise, 'tonal').filter((v) => v.severity === 'error');
        expect(errors, `${text(cantus)} ${position}`).toEqual([]);
        expect(hasSpecies5Solution(cantus, position, 'tonal')).toBe(true);
      }
    }
  }, 300_000);
});
