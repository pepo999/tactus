import { describe, expect, it } from 'vitest';
import type { Violation } from '../rules/types';
import { groupFindings, harmonyPlaces } from './findingGroups';

const found = (severity: Violation['severity'], text: string, bar: number) =>
  ({ ruleId: 'voiceSpacing', severity, notes: [{ voiceIndex: 0, eventIndex: bar }], params: { text } }) as Violation;

describe('groupFindings', () => {
  it('merges equal texts of the same severity, in order of first appearance', () => {
    const groups = groupFindings(
      [found('suggestion', 'a', 0), found('suggestion', 'b', 1), found('suggestion', 'a', 2), found('remark', 'a', 3)],
      (violation) => String(violation.params.text),
    );
    expect(groups.map((group) => [group.severity, group.message, group.violations.length])).toEqual([
      ['suggestion', 'a', 2],
      ['suggestion', 'b', 1],
      ['remark', 'a', 1],
    ]);
  });
});

describe('harmonyPlaces', () => {
  const words = { bar: 'Bar', bars: 'Bars', beat: 'beat', secondQuaver: 'second quaver' };
  const at = (params: Record<string, number>) => ({ ruleId: 'missingThird', severity: 'error', notes: [], params }) as Violation;

  it('writes one place in full and several as bar.beat, in order', () => {
    expect(harmonyPlaces([at({ bar: 3, beat: 2 })], words)).toBe('Bar 3, beat 2');
    expect(harmonyPlaces([at({ bar: 5, beat: 1, half: 2 }), at({ bar: 0, beat: 4 }), at({ bar: 8, beat: 0 })], words)).toBe('Bars 0.4, 5.1 (second quaver), 8');
    expect(harmonyPlaces([at({})], words)).toBe('');
  });
});
