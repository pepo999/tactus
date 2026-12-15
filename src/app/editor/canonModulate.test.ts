import { describe, expect, it } from 'vitest';
import { key, parsePitchClass } from '../../core';
import { checkExercise } from '../../rules';
import { newCanonState, placeNote, setAccidental, toExercise, type CanonEditorState } from './canon';
import { applyChoice, DEFAULT_CANON_SPEC } from './canonChoices';
import { parseCanon, serializeCanon } from './serializeCanon';

const C = key(parsePitchClass('C'), 'major');
const outsideKey = (modulate: boolean): number => {
  let state = newCanonState(modulate ? { ...DEFAULT_CANON_SPEC, modulate: true } : DEFAULT_CANON_SPEC, C, 3) as CanonEditorState;
  for (const voice of ['leader', 'follower'] as const)
    for (let bar = 0; bar < state.spec.bars; bar++) for (const cell of [0, 1]) state = placeNote(state, { voice, bar, cell }, 35 + ((bar + cell) % 2));
  // the leader's note in bar 2 sharpened: F sharp is the leading tone of G major, a related key
  const ref = { voice: 'leader' as const, bar: 2, cell: 0 };
  state = setAccidental(state, ref, 'sharp');
  const exercise = toExercise(state);
  if (!exercise) return -1;
  return checkExercise(exercise, 'tonal').filter((v) => v.ruleId === 'tonalNonDiatonic' && v.notes.some((n) => n.voiceIndex === 0 || n.voiceIndex === 1)).length;
};

describe('canon that may modulate', () => {
  it('keeps the setting through other choices and the save', () => {
    const on = applyChoice(DEFAULT_CANON_SPEC, 'modulate', 'yes')!;
    expect(on.modulate).toBe(true);
    expect(applyChoice(on, 'bars', 12)!.modulate).toBe(true);
    expect(applyChoice(on, 'modulate', 'no')!.modulate).toBeUndefined();
    const state = newCanonState(on, C, 1) as CanonEditorState;
    expect(parseCanon(serializeCanon(state))?.spec.modulate).toBe(true);
  });

  it('does not call a note of a related key an error', () => {
    expect(outsideKey(false)).toBeGreaterThan(0);
    expect(outsideKey(true)).toBe(0);
  });
});
