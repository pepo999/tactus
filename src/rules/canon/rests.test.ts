import { describe, expect, it } from 'vitest';
import { canonExercise, canonLayout, deriveFollower, key, parsePitch, parsePitchClass, toEvents, type CanonSpec, type TimedPitch } from '../../core';
import { canonRests } from './rests';

const C = key(parsePitchClass('C'), 'major');
const SPEC: CanonSpec = { interval: -7, transposition: 'tonal', scale: 1, delay: 8, bars: 10, coda: 1 };

/** Minims on every half bar but those that start in one of the `gaps` [from, to). */
function canon(gaps: readonly (readonly [number, number])[], followerGaps: readonly (readonly [number, number])[] = [], spec = SPEC, extra: readonly TimedPitch[] = []) {
  const layout = canonLayout(spec);
  if (!layout) throw new Error('no layout');
  const inside = (at: number, list: readonly (readonly [number, number])[]) => list.some(([a, b]) => at >= a && at < b);
  const total = layout.total;
  const last = (list: TimedPitch[], pitch: string) => list.push({ start: total - 8, length: 8, pitch: parsePitch(pitch) });
  const leader: TimedPitch[] = [];
  for (let at = 0; at < total - 8; at += 4) if (!inside(at, gaps)) leader.push({ start: at, length: 4, pitch: parsePitch(at % 8 === 0 ? 'C4' : 'E4') });
  last(leader, 'C4');
  const derived = deriveFollower(leader.filter((n) => n.start < layout.leaderCanonic), spec, C, layout);
  if (!derived.ok) throw new Error('no answer');
  const free: TimedPitch[] = [];
  for (let at = layout.followerEnd; at < total - 8; at += 4) if (!inside(at, followerGaps)) free.push({ start: at, length: 4, pitch: parsePitch('C3') });
  last(free, 'C3');
  return canonExercise(spec, C, toEvents(leader, 0, total), toEvents([...derived.notes, ...free, ...extra].sort((a, b) => a.start - b.start), 0, total), { author: 'test', work: 'test' } as never);
}
const reasons = (ex: ReturnType<typeof canon>) => canonRests(ex).map((v) => v.params.reason);

describe('the rests of a canon', () => {
  it('are free up to two and a half bars', () => {
    expect(reasons(canon([]))).toEqual([]);
    expect(reasons(canon([[20, 24]]))).toEqual([]);
    expect(reasons(canon([[0, 8]]))).toEqual([]); // the leader begins on a rest: nobody has begun yet
  });
  it('must not silence every voice at once', () => {
    expect(reasons(canon([[20, 32]]))).toEqual(['silence']); // the answer rests from 28
    expect(reasons(canon([[20, 28]]))).toEqual([]); // the answer rests when the leader is back
  });
  it('must not be too long', () => {
    expect(reasons(canon([[0, 12]]))).toContain('opening');
    expect(reasons(canon([[16, 40]]))).toContain('long');
    expect(reasons(canon([[16, 36]]))).not.toContain('long');
  });
  it('count in the free part of a follower too', () => {
    const spec = { ...SPEC, bars: 14, coda: 4 } as CanonSpec;
    expect(canonLayout(spec)?.followerEnd).toBe(80);
    expect(reasons(canon([], [[80, 100]], spec))).toEqual([]);
    const late = { start: 102, length: 2, pitch: parsePitch('G3') }; // it sounds at the cadence
    expect(reasons(canon([], [[80, 104]], spec, [late]))).toContain('long');
  });
});
