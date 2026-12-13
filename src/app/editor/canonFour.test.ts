import { describe, expect, it } from 'vitest';
import { diatonicIndex, isCanonOffered, key, parsePitchClass, type VoiceEvent } from '../../core';
import { checkExercise } from '../../rules';
import { generateMultiCanon } from '../../generator/canonMulti';
import { canCheck, cellAt, eventIndexOf, isComplete, isWritable, newCanonState, placeNote, staffOfVoice, toExercise, voiceOfStaff, voicesOf, type CanonEditorState } from './canon';
import { DEFAULT_CANON4_SPEC, applyChoice, offeredValues } from './canonChoices';
import { parseCanon, serializeCanon } from './serializeCanon';

const C = key(parsePitchClass('C'), 'major');

function written(): CanonEditorState {
  const found = generateMultiCanon({ spec: DEFAULT_CANON4_SPEC, tonality: C, seed: 1, deadline: Date.now() + 20_000 });
  expect(found).toBeDefined();
  let state = newCanonState(DEFAULT_CANON4_SPEC, C, 1) as CanonEditorState;
  const events: Record<string, VoiceEvent[]> = { leader: found!.leader, follower: found!.followers[0] as VoiceEvent[], follower2: found!.followers[1] as VoiceEvent[], follower3: found!.followers[2] as VoiceEvent[] };
  for (const voice of voicesOf(state.spec)) {
    const track = voice === 'leader' ? state.leader : voice === 'follower' ? state.follower : voice === 'follower2' ? state.more[0]! : state.more[1]!;
    track.forEach((cells, bar) =>
      cells.forEach((_, cell) => {
        const ref = { voice, bar, cell };
        if (!isWritable(state, ref) || cellAt(state, ref)?.content.kind !== 'empty') return;
        const event = (events[voice] as VoiceEvent[])[eventIndexOf(state, ref)] as Extract<VoiceEvent, { kind: 'note' }>;
        state = placeNote(state, ref, diatonicIndex(event.pitch));
      }),
    );
  }
  return state;
}

describe('the four-voice canon editor', () => {
  it('is offered, has four voices and a staff for each', () => {
    expect(isCanonOffered(DEFAULT_CANON4_SPEC)).toBe(true);
    const state = newCanonState(DEFAULT_CANON4_SPEC, C, 1) as CanonEditorState;
    expect(voicesOf(state.spec)).toEqual(['leader', 'follower', 'follower2', 'follower3']);
    expect([0, 1, 2, 3].map((staff) => staffOfVoice(state.spec, voiceOfStaff(state.spec, staff)))).toEqual([0, 1, 2, 3]);
    expect(state.more).toHaveLength(2);
  });

  it('derives the three followers from the leader and checks without errors', () => {
    const state = written();
    expect(isComplete(state)).toBe(true);
    expect(canCheck(state)).toBe(true);
    const exercise = toExercise(state)!;
    expect(exercise.voices).toHaveLength(4);
    expect(checkExercise(exercise, 'tonal').filter((v) => v.severity === 'error')).toEqual([]);
  });

  it('is saved and read back', () => {
    const state = written();
    const back = parseCanon(JSON.parse(JSON.stringify(serializeCanon(state))));
    expect(back).toBeDefined();
    expect(back!.more).toHaveLength(2);
    expect(JSON.stringify(toExercise(back!)?.voices)).toBe(JSON.stringify(toExercise(state)?.voices));
  });

  it('only offers the rounds at the unison, and moves to them when the voices change', () => {
    expect(offeredValues(DEFAULT_CANON4_SPEC, 'delay3')).toEqual(expect.arrayContaining([24, 48]));
    const two = applyChoice(DEFAULT_CANON4_SPEC, 'voices', 2);
    expect(two?.more).toBeUndefined();
    const four = applyChoice(two!, 'voices', 4);
    expect(four?.more).toHaveLength(2);
    expect(applyChoice(DEFAULT_CANON4_SPEC, 'delay', 16)?.more?.map((f) => f.delay)).toEqual([32, 48]);
  });
});
