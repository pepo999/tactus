/**
 * Dubois' own complete examples against the tonal rule book. A master's solution should have no errors; where it has some, the
 * case is an open doubt in docs/rule-check.md and the expected errors are written here, so a rule change shows up at once.
 */
import { describe, expect, it } from 'vitest';
import { checkExercise } from './check';
import { duboisExercise, SPECIES1, SPECIES2, SPECIES3, SPECIES4, SPECIES5, type DuboisExample } from './fixtures/dubois';

const errors = (example: DuboisExample) =>
  checkExercise(duboisExercise(example), 'tonal')
    .filter((v) => v.severity === 'error')
    .map((v) => v.ruleId)
    .sort();

describe('Dubois, first species, two voices (PDF 14)', () => {
  it.each(SPECIES1.map((e) => [e.name, e] as const))('%s has no errors', (_, example) => {
    expect(errors(example)).toEqual([]);
  });
});

/** Errors still found in his second-species examples (a key section the fixture lacks). */
const OPEN_SPECIES2: Record<string, string[]> = {
  // G# of the modulation to A (no key section here)
  'A: D major, above': ['tonalNonDiatonic', 'tonalNonDiatonic'],
  'B: D major, below': ['tonalNonDiatonic'],
};

describe('Dubois, second species, two voices (PDF 16)', () => {
  it.each(SPECIES2.map((e) => [e.name, e] as const))('%s: only the errors of the open doubts', (name, example) => {
    expect(errors(example)).toEqual([...(OPEN_SPECIES2[name] ?? [])].sort());
  });
});

/** Errors still found in his third-species examples (a key section the fixture lacks). */
const OPEN_SPECIES3: Record<string, string[]> = {
};

describe('Dubois, third species, two voices (PDF 19)', () => {
  it.each(SPECIES3.map((e) => [e.name, e] as const))('%s: only the errors of the open doubts', (name, example) => {
    expect(errors(example)).toEqual([...(OPEN_SPECIES3[name] ?? [])].sort());
  });
});

/** Errors still found in his fourth-species examples (a key section the fixture lacks). */
const OPEN_SPECIES4: Record<string, string[]> = {
  // F sharp of the passage through G major (bars 6-7; no key section here)
  'A: C major, above': ['tonalNonDiatonic'],
  "A': C major, above (Oppure)": ['tonalNonDiatonic'],
};

describe('Dubois, fourth species, two voices (PDF 22)', () => {
  it.each(SPECIES4.map((e) => [e.name, e] as const))('%s: only the errors of the open doubts', (name, example) => {
    expect(errors(example)).toEqual([...(OPEN_SPECIES4[name] ?? [])].sort());
  });
});

/** Errors still found in his fifth-species examples (a key section the fixture lacks). */
const OPEN_SPECIES5: Record<string, string[]> = {
};

describe('Dubois, fifth species, two voices (PDF 25)', () => {
  it.each(SPECIES5.map((e) => [e.name, e] as const))('%s: only the errors of the open doubts', (name, example) => {
    expect(errors(example)).toEqual([...(OPEN_SPECIES5[name] ?? [])].sort());
  });
});
