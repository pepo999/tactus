import { describe, expect, it } from 'vitest';
import { key } from '../../core';
import { canonClefs, flipCanonClef, keepCanonClefs, newCanonState, setSpec, staffOfVoice, toExercise } from './canon';
import { DEFAULT_CANON3_SPEC, DEFAULT_CANON_CF3_SPEC, DEFAULT_CANON_SPEC } from './canonChoices';
import { parseCanon, serializeCanon } from './serializeCanon';

const C = key({ step: 0, alter: 0 }, 'major');

describe('the clefs of a canon', () => {
  it('swaps one staff, whichever voice it holds, and swaps it back', () => {
    for (const spec of [DEFAULT_CANON_SPEC, DEFAULT_CANON3_SPEC, DEFAULT_CANON_CF3_SPEC]) {
      const state = newCanonState(spec, C, 1)!;
      const list = (s: typeof state) => { const { leader, follower, more, cantus } = canonClefs(s); return [leader, follower, ...more, ...(cantus ? [cantus] : [])]; };
      for (let staff = 0; staff < list(state).length; staff++) {
        const flipped = flipCanonClef(state, staff);
        expect(list(flipped).filter((clef, i) => clef !== list(state)[i]).length, `staff ${staff}`).toBe(1);
        expect(toExercise(flipped)).toEqual(toExercise(state));
        expect(canonClefs(flipCanonClef(flipped, staff))).toEqual(canonClefs(state));
      }
    }
  });
  it('is kept by undo, by a change of the settings and by the saved work', () => {
    const state = newCanonState(DEFAULT_CANON_SPEC, C, 1)!;
    const flipped = flipCanonClef(state, staffOfVoice(state.spec, 'leader'));
    const wanted = canonClefs(flipped).leader;
    expect(canonClefs(keepCanonClefs(state, flipped)).leader).toBe(wanted);
    expect(canonClefs(setSpec(flipped, { bars: flipped.spec.bars === 12 ? 11 : 12 })!).leader).toBe(wanted);
    const saved = JSON.parse(JSON.stringify(serializeCanon(flipped)));
    expect(canonClefs(parseCanon(saved)!).leader).toBe(wanted);
    expect(parseCanon({ ...saved, clefs: { leader: 'alto' } })).toBeUndefined();
  });
});
