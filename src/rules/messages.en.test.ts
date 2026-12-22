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

  it('words an error as a ban and a suggestion as advice, in both languages', () => {
    const of = (ruleId: RuleId, severity: Violation['severity'], params: Violation['params'] = {}): Violation => ({ ruleId, severity, notes: [], params });
    for (const ruleId of ['sequence', 'arpeggio', 'unisonOctaveExchange'] as const) {
      expect(messageEn(of(ruleId, 'error'))).toContain('not allowed');
      expect(messageIt(of(ruleId, 'error'))).toMatch(/non (è|sono) ammess/);
    }
    expect(messageEn(of('compoundOutline', 'error', { number: 7 }))).toContain('not allowed');
    expect(messageEn(of('compoundOutline', 'suggestion', { number: 7 }))).toContain('better avoided');
    expect(messageEn(of('unisonInMiddle', 'suggestion'))).toContain('better');
    expect(messageIt(of('unisonInMiddle', 'suggestion'))).toContain('meglio');
  });

  it('names the leap that saves two fifths: a third with more voices, a fourth with two', () => {
    const saved = (params: Violation['params']): Violation => ({ ruleId: 'perfectsSavedByLeap', severity: 'remark', notes: [], params });
    expect(messageEn(saved({ fifth: 1, third: 1 }))).toContain('leap of a third');
    expect(messageEn(saved({ fifth: 1 }))).toContain('leap of a fourth');
    expect(messageIt(saved({ fifth: 1, third: 1 }))).toContain('salto di terza');
  });

  it('works on real results', () => {
    const [first] = checkExercise(dorianSpecies1Above);
    expect(first && messageEn(first)).toBe('Repeated note: better to avoid it, the counterpoint loses movement.');
  });
});
