import { describe, expect, it } from 'vitest';
import { diatonicIndex, key, parsePitchClass, type CanonSpec, type VoiceEvent } from '../../core';
import { checkExercise } from '../../rules';
import {
  canCheck,
  cellAt,
  eventIndexOf,
  isComplete,
  isWritable,
  newCanonState,
  placeNote,
  playbackVoices,
  setSpec,
  staffOfVoice,
  toExercise,
  voiceOfStaff,
  voicesOf,
  type CanonEditorState,
} from './canon';
import { DEFAULT_CANON3_SPEC, applyChoice, offeredValues } from './canonChoices';
import { parseCanon, serializeCanon } from './serializeCanon';

const C = key(parsePitchClass('C'), 'major');

/** Writes every cell the user writes (the leader and the free cells of the followers), with no thought for the rules. */
function written(): CanonEditorState {
  let state = newCanonState(DEFAULT_CANON3_SPEC, C, 1) as CanonEditorState;
  for (const voice of voicesOf(state.spec)) {
    const track = voice === 'leader' ? state.leader : voice === 'follower' ? state.follower : state.more[0]!;
    track.forEach((cells, bar) =>
      cells.forEach((_, cell) => {
        const ref = { voice, bar, cell };
        if (!isWritable(state, ref)) return;
        for (let i = cell; cellAt(state, { voice, bar, cell: i })?.content.kind === 'empty'; i++)
          state = placeNote(state, { voice, bar, cell: i }, diatonicIndex({ step: 0, alter: 0, octave: 4 }) + (bar % 3), bar === state.spec.bars - 1 ? 8 : 4);
      }),
    );
  }
  return state;
}

describe('the three-voice canon editor', () => {
  it('has three voices and a staff for each', () => {
    const state = newCanonState(DEFAULT_CANON3_SPEC, C, 1) as CanonEditorState;
    expect(voicesOf(state.spec)).toEqual(['leader', 'follower', 'follower2']);
    expect([0, 1, 2].map((staff) => staffOfVoice(state.spec, voiceOfStaff(state.spec, staff)))).toEqual([0, 1, 2]);
    expect(state.more).toHaveLength(1);
  });

  it('derives both followers from the leader and can be checked', () => {
    const state = written();
    expect(isComplete(state)).toBe(true);
    expect(canCheck(state)).toBe(true);
    const exercise = toExercise(state)!;
    expect(exercise.voices).toHaveLength(3);
    expect(checkExercise(exercise, 'tonal').some((v) => v.ruleId === 'canonStructure')).toBe(false);
    expect(playbackVoices(state, false).voices).toHaveLength(3);
    expect(playbackVoices(state, true).indexes).toEqual([staffOfVoice(state.spec, 'leader')]);
  });

  it('saves and loads, and a damaged slot is dropped', () => {
    const state = written();
    const saved = serializeCanon(state);
    expect(saved.version).toBe(2);
    expect(parseCanon(JSON.parse(JSON.stringify(saved)))).toEqual(state);
    expect(parseCanon({ ...JSON.parse(JSON.stringify(saved)), more: [] })).toBeUndefined();
    expect(parseCanon({ ...JSON.parse(JSON.stringify(saved)), version: 1 })).toBeUndefined();
  });

  it('goes from three voices to two and back, keeping the leader where it fits', () => {
    const state = written();
    const two = applyChoice(state.spec, 'type', 'similar') as CanonSpec;
    expect(two.more).toBeUndefined();
    const down = setSpec(state, { ...two, more: two.more })!;
    expect(down.more).toHaveLength(0);
    expect(down.leader.flat().some((cell) => cell.content.kind === 'note')).toBe(true);
    const up = setSpec(down, { ...DEFAULT_CANON3_SPEC })!;
    expect(up.more).toHaveLength(1);
  });

  it('offers every setup whose entries follow each other on whole bars', () => {
    expect(offeredValues(DEFAULT_CANON3_SPEC, 'place2')).toHaveLength(15);
    expect(offeredValues(DEFAULT_CANON3_SPEC, 'delay2').every((delay) => Number(delay) % 8 === 0)).toBe(true);
    expect(offeredValues(DEFAULT_CANON3_SPEC, 'coda')).toEqual([1, 2, 3, 4]);
  });
});
