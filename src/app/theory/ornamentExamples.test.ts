import { describe, expect, it } from 'vitest';
import { analysisLine, checkHarmony, scoreHarmony } from '../../rules';
import { ornamentExamples } from './ornamentExamples';

describe('the examples of the decorations page', () => {
  const { plain, decorated, wrong } = ornamentExamples();

  it('the plain one is correct at both levels', () => {
    expect(checkHarmony(plain)).toEqual([]);
    expect(checkHarmony(plain, { ornaments: true }).map((v) => `${v.severity}:${v.ruleId}`)).toEqual([]);
  });

  it('the decorated one has no finding and the same chords as the plain one', () => {
    expect(checkHarmony(decorated, { ornaments: true })).toEqual([]);
    expect(analysisLine(decorated, { ornaments: true })).toBe(analysisLine(plain));
    expect(scoreHarmony(decorated, [], { ornaments: true }).score).toBe(100);
  });

  it('the wrong one has exactly one error, an unexplained note in the tenor', () => {
    const errors = checkHarmony(wrong, { ornaments: true }).filter((v) => v.severity === 'error');
    expect(errors.map((v) => v.ruleId)).toEqual(['unexplainedNote']);
    expect(errors[0]?.notes).toEqual([{ voiceIndex: 2, eventIndex: 3 }]);
  });
});
