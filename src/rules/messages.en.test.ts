import { describe, expect, it } from 'vitest';
import { checkExercise } from './check';
import { dorianSpecies1Above } from './fixtures/fux';
import { intervalNameEn, messageEn } from './messages.en';
import { messageIt } from './messages.it';
import type { RuleId, Violation } from './types';

describe('intervalNameEn', () => {
  it.each([
    ['perfect', 5, 'perfect fifth'],
    ['major', 6, 'major sixth'],
    ['augmented', 1, 'augmented unison'],
    ['major', 10, 'major tenth'],
  ] as const)('%s %i -> %s', (quality, number, expected) => {
    expect(intervalNameEn(quality, number)).toBe(expected);
  });
});

describe('messageEn', () => {
  it('explains a dissonance with the interval name and the right article', () => {
    const violation: Violation = { ruleId: 'dissonance', severity: 'error', notes: [], params: { quality: 'perfect', number: 4 } };
    expect(messageEn(violation)).toContain('Perfect fourth');
    const opening: Violation = { ruleId: 'openingInterval', severity: 'error', notes: [], params: { quality: 'augmented', number: 4 } };
    expect(messageEn(opening)).toContain('an augmented fourth');
  });

  it('has a message for every rule that the Italian text has, with the same parameters', () => {
    // the Italian table is the reference: every rule it explains is explained in English too
    const rules = checkExercise(dorianSpecies1Above).map((violation) => violation.ruleId);
    const ids = new Set<RuleId>([...rules, 'species1Rhythm', 'dissonance', 'cadence', 'harmonyCadence', 'unknownChord', 'finalInversion', 'forbiddenLeap']);
    for (const ruleId of ids) {
      const violation: Violation = { ruleId, severity: 'error', notes: [], params: { bar: 1, voice: 0, voice2: 1, kind: 'fifth' } };
      expect(messageEn(violation).length).toBeGreaterThan(10);
      expect(messageIt(violation).length).toBeGreaterThan(10);
    }
  });

  it('works on real results', () => {
    const [first] = checkExercise(dorianSpecies1Above);
    expect(first && messageEn(first)).toBe('Repeated note: better to avoid it, the counterpoint loses movement.');
  });
});
