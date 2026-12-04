import { describe, expect, it } from 'vitest';
import { checkExercise } from './check';
import { dorianSpecies1Above } from './fixtures/fux';
import { intervalNameIt, messageIt } from './messages.it';
import type { RuleId, Violation } from './types';

describe('intervalNameIt', () => {
  it.each([
    ['perfect', 5, 'quinta giusta'],
    ['major', 6, 'sesta maggiore'],
    ['minor', 3, 'terza minore'],
    ['augmented', 4, 'quarta aumentata'],
    ['diminished', 5, 'quinta diminuita'],
    ['perfect', 1, 'unisono giusto'],
    ['augmented', 1, 'unisono aumentato'],
    ['major', 10, 'decima maggiore'],
  ] as const)('%s %i -> %s', (quality, number, expected) => {
    expect(intervalNameIt(quality, number)).toBe(expected);
  });
});

describe('messageIt', () => {
  it('explains a dissonance with the interval name', () => {
    const violation: Violation = {
      ruleId: 'dissonance',
      severity: 'error',
      notes: [],
      params: { quality: 'perfect', number: 4 },
    };
    expect(messageIt(violation)).toContain('Quarta giusta');
  });

  it('distinguishes a single repetition from three or more', () => {
    const base = { ruleId: 'repeatedNote' as const, severity: 'suggestion' as const, notes: [] };
    expect(messageIt({ ...base, params: { count: 2 } })).toContain('Nota ripetuta');
    expect(messageIt({ ...base, params: { count: 3 } })).toContain('3 volte');
  });

  it('has a non-empty message for every rule', () => {
    const ids: RuleId[] = [
      'species1Rhythm',
      'dissonance',
      'openingInterval',
      'closingInterval',
      'cadence',
      'parallelFifths',
      'parallelOctaves',
      'hiddenFifths',
      'hiddenOctaves',
      'leapIntoOctave',
      'unisonByLeap',
      'unisonInMiddle',
      'forbiddenLeap',
      'repeatedNote',
      'species2Rhythm',
      'species4Rhythm',
      'syncopation',
      'incompleteTriad',
      'species5Rhythm',
      'limpingCrotchets',
      'monotonousRhythm',
      'syncopatedSeventhBelow',
      'missedLigature',
      'weakBeatDissonance',
      'penultimateBar',
      'perfectsSavedByLeap',
      'weakBeatUnison',
      'cantusStart',
      'cantusEnding',
      'nonDiatonic',
      'cantusRange',
      'tooManyLeaps',
      'consecutiveImperfect',
      'leapNotRecovered',
      'consecutiveLeaps',
      'outlinedTritone',
      'multipleClimax',
      'voiceSpacing',
      'voiceCrossing',
    ];
    for (const ruleId of ids) {
      expect(messageIt({ ruleId, severity: 'error', notes: [], params: {} }).length).toBeGreaterThan(10);
    }
  });

  it('works on real results', () => {
    const [first] = checkExercise(dorianSpecies1Above);
    expect(first && messageIt(first)).toBe('Nota ripetuta: meglio evitarla, il contrappunto perde movimento.');
  });
});
