import { describe, expect, it } from 'vitest';
import { chargedSuggestions } from './score';
import type { Violation } from './types';
import type { Exercise } from '../core';

const quarter = { duration: { numerator: 1, denominator: 4 } };
const exercise = { voices: [{ events: Array.from({ length: 8 }, () => quarter) }] } as unknown as Exercise;
const found = (ruleId: string, eventIndex: number, severity = 'suggestion'): Violation => ({ ruleId, severity, notes: [{ voiceIndex: 0, eventIndex }], params: {} }) as unknown as Violation;

describe('chargedSuggestions', () => {
  it('counts one kind once in a bar, different kinds and bars apart', () => {
    expect(chargedSuggestions(exercise, [found('voiceSpacing', 0), found('voiceSpacing', 1), found('voiceSpacing', 3), found('voiceSpacing', 4), found('voiceCrossing', 0), found('voiceSpacing', 5, 'error')])).toBe(3);
  });
});
