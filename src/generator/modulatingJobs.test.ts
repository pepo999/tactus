import { describe, expect, it } from 'vitest';
import { cantusFirmusOf, modal, modulates, parsePitchClass } from '../core';
import { checkExercise } from '../rules';
import { newCantus, solutionFor, type CantusJob } from './jobs';

const job = (tonic: string, scale: 'major' | 'minor', species: 1 | 2 | 3 | 4 | 5, voices: 2 | 3, cantusVoice: number, seed: number): CantusJob => ({
  kind: 'cantus',
  // the app writes major and minor as the Ionian and Aeolian modes
  tonality: scale === 'major' ? modal('ionian', parsePitchClass(tonic)) : modal('aeolian', parsePitchClass(tonic)),
  length: 11,
  seed,
  voices,
  cantusVoice,
  species,
  active: voices === 2 ? (cantusVoice === 1 ? 0 : 1) : 0,
  style: 'tonal',
  modulate: true,
});

describe('modulating cantus firmus through the jobs', () => {
  const cases: [string, 'major' | 'minor', 1 | 2 | 3 | 4 | 5, 2 | 3, number][] = [
    ['C', 'major', 1, 2, 1],
    ['G', 'major', 2, 2, 0],
    ['C', 'major', 3, 2, 1],
    ['A', 'minor', 4, 2, 0],
    ['A', 'minor', 1, 2, 1],
    ['C', 'major', 1, 3, 2],
    ['C', 'major', 2, 3, 2],
  ];
  it.each(cases)('%s %s species %i, %i voices: a cantus firmus that modulates and a solution without errors', (tonic, scale, species, voices, cantusVoice) => {
    const j = job(tonic, scale, species, voices, cantusVoice, 3);
    const cantus = newCantus(j);
    expect(modulates(cantus)).toBe(true);
    expect(cantusFirmusOf(cantus).events.length).toBe(11);
    const solved = solutionFor({ ...j, kind: 'solution', cantus, seed: 5 });
    expect(solved).toBeDefined();
    expect(checkExercise((solved as NonNullable<typeof solved>).exercise, 'tonal').filter((v) => v.severity === 'error')).toEqual([]);
    expect(modulates((solved as NonNullable<typeof solved>).exercise)).toBe(true);
  }, 200_000);
});
