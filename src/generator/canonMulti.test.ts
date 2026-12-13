import { describe, expect, it } from 'vitest';
import { canonExerciseN, canonLayoutN, key, parsePitchClass, type CanonSpec, type VoiceEvent } from '../core';
import { checkExercise } from '../rules';
import { generateMultiCanon } from './canonMulti';

const C = key(parsePitchClass('C'), 'major');
const three: CanonSpec = { level: 'whole', interval: -3, transposition: 'tonal', retrograde: false, scale: 1, delay: 8, bars: 10, coda: 1, more: [{ interval: -7, delay: 24 }] };

describe('generateMultiCanon', () => {
  const found = generateMultiCanon({ spec: three, tonality: C, seed: 1, deadline: Date.now() + 20_000 });

  it('finds a three-voice canon with no errors', () => {
    expect(found).toBeDefined();
    const errors = checkExercise(found!.exercise, 'tonal').filter((v) => v.severity === 'error');
    expect(errors).toEqual([]);
    expect(found!.followers).toHaveLength(2);
  });

  it('is deterministic for a seed', () => {
    const again = generateMultiCanon({ spec: three, tonality: C, seed: 1, deadline: Date.now() + 20_000 });
    expect(again?.leader).toEqual(found!.leader);
  });

  it('reports a follower that is not the answer as a structure error', () => {
    const spoiled = found!.followers.map((events) => [...events]);
    const second = spoiled[1] as VoiceEvent[];
    const at = second.findIndex((e) => e.kind === 'note');
    const event = second[at] as Extract<VoiceEvent, { kind: 'note' }>;
    second[at] = { ...event, pitch: { ...event.pitch, step: ((event.pitch.step + 1) % 7) as typeof event.pitch.step } };
    const exercise = canonExerciseN(three, C, found!.leader, spoiled, { kind: 'generated', seed: 1 });
    const errors = checkExercise(exercise, 'tonal').filter((v) => v.severity === 'error');
    expect(errors.some((v) => v.ruleId === 'canonStructure')).toBe(true);
  });

  it('judges the last chord of the three voices', () => {
    // the last note of every voice is a free coda note: a note outside the tonic triad in the last chord is an error
    for (const which of ['leader', 0, 1] as const) {
      const leader = [...found!.leader];
      const followers = found!.followers.map((events) => [...events]);
      const events = which === 'leader' ? leader : (followers[which] as VoiceEvent[]);
      const last = events.length - 1;
      const event = events[last] as Extract<VoiceEvent, { kind: 'note' }>;
      events[last] = { ...event, pitch: { ...event.pitch, step: 1 } };
      const errors = checkExercise(canonExerciseN(three, C, leader, followers, { kind: 'generated', seed: 1 }), 'tonal').filter((v) => v.severity === 'error');
      expect(errors.length, String(which)).toBeGreaterThan(0);
    }
  });

  it('has a layout of the expected shape', () => {
    expect(canonLayoutN(three)).toMatchObject({ followers: [{ start: 8 }, { start: 24 }] });
  });
});
