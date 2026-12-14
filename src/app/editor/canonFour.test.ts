import { describe, expect, it } from 'vitest';
import { diatonicIndex, canonLayoutN, key, parsePitchClass } from '../../core';
import { checkExercise } from '../../rules';
import { canCheck, cellAt, isComplete, isWritable, newCanonState, placeNote, staffOfVoice, toExercise, voiceOfStaff, voicesOf, type CanonEditorState } from './canon';
import { DEFAULT_CANON4_SPEC, applyChoice, offeredValues } from './canonChoices';
import { parseCanon, serializeCanon } from './serializeCanon';

const C = key(parsePitchClass('C'), 'major');

/** A leader (and free cells) written without any thought for the rules: a canon needs no solver, only the correction. */
function written(): CanonEditorState {
  let state = newCanonState(DEFAULT_CANON4_SPEC, C, 1) as CanonEditorState;
  for (const voice of voicesOf(state.spec)) {
    const track = voice === 'leader' ? state.leader : voice === 'follower' ? state.follower : voice === 'follower2' ? state.more[0]! : state.more[1]!;
    track.forEach((cells, bar) =>
      cells.forEach((_, cell) => {
        if (!isWritable(state, { voice, bar, cell })) return;
        for (let i = cell; cellAt(state, { voice, bar, cell: i })?.content.kind === 'empty'; i++)
          state = placeNote(state, { voice, bar, cell: i }, diatonicIndex({ step: 0, alter: 0, octave: 4 }) + (bar % 3), bar === state.spec.bars - 1 ? 8 : 4);
      }),
    );
  }
  return state;
}

describe('the four-voice canon editor', () => {
  it('has a layout, four voices and a staff for each', () => {
    expect(canonLayoutN(DEFAULT_CANON4_SPEC)).toBeDefined();
    const state = newCanonState(DEFAULT_CANON4_SPEC, C, 1) as CanonEditorState;
    expect(voicesOf(state.spec)).toEqual(['leader', 'follower', 'follower2', 'follower3']);
    expect([0, 1, 2, 3].map((staff) => staffOfVoice(state.spec, voiceOfStaff(state.spec, staff)))).toEqual([0, 1, 2, 3]);
    expect(state.more).toHaveLength(2);
  });

  it('derives the three followers from the leader and can be checked', () => {
    const state = written();
    expect(isComplete(state)).toBe(true);
    expect(canCheck(state)).toBe(true);
    const exercise = toExercise(state)!;
    expect(exercise.voices).toHaveLength(4);
    expect(checkExercise(exercise, 'tonal').length).toBeGreaterThan(0);
  });

  it('is saved and read back', () => {
    const state = written();
    const back = parseCanon(JSON.parse(JSON.stringify(serializeCanon(state))));
    expect(back).toBeDefined();
    expect(back!.more).toHaveLength(2);
    expect(JSON.stringify(toExercise(back!)?.voices)).toBe(JSON.stringify(toExercise(state)?.voices));
  });

  it('moves between types', () => {
    expect(offeredValues(DEFAULT_CANON4_SPEC, 'delay3')).toEqual(expect.arrayContaining([24, 48]));
    const two = applyChoice(DEFAULT_CANON4_SPEC, 'type', 'similar');
    expect(two?.more).toBeUndefined();
    const four = applyChoice(two!, 'type', 'four');
    expect(four?.more).toHaveLength(2);
    expect(applyChoice(DEFAULT_CANON4_SPEC, 'delay', 16)?.more?.map((f) => f.delay)).toEqual([24, 32]);
  });
});
