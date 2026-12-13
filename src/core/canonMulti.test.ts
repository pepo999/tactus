import { describe, expect, it } from 'vitest';
import {
  canonExerciseN,
  canonLayout,
  canonLayoutN,
  canonOrder,
  canonVoices,
  deriveFollower,
  deriveFollowers,
  followerCount,
  followerView,
  layoutView,
  toEvents,
  type CanonSpec,
  type TimedPitch,
} from './canon';
import { formatPitch, parsePitch } from './pitch';
import { key, parsePitchClass } from './tonality';

const C_MAJOR = key(parsePitchClass('C'), 'major');
const SOURCE = { kind: 'generated', seed: 1 } as const;

const spec = (changes: Partial<CanonSpec> = {}): CanonSpec => ({
  level: 'whole',
  interval: 4,
  transposition: 'tonal',
  retrograde: false,
  scale: 1,
  delay: 8,
  bars: 10,
  coda: 1,
  ...changes,
});

/** Gauldin's kind: entries one and two bars apart, so after 1 and 3 bars. */
const three = (changes: Partial<CanonSpec> = {}): CanonSpec => spec({ interval: -3, delay: 8, more: [{ interval: -7, delay: 24 }], ...changes });

function timed(text: string, length = 8): TimedPitch[] {
  return text.split(' ').map((name, index) => ({ start: index * length, length, pitch: parsePitch(name) }));
}

describe('canon in three voices: layout', () => {
  it('has one follower less than voices and the same layout as the two-voice canon for one follower', () => {
    expect(followerCount(spec())).toBe(1);
    expect(followerCount(three())).toBe(2);
    const layout = canonLayoutN(spec());
    const old = canonLayout(spec());
    expect(layout).toBeDefined();
    expect(layout?.leaderCanonic).toBe(old?.leaderCanonic);
    expect(layout?.followers).toEqual([{ start: old?.followerStart, end: old?.followerEnd }]);
  });

  it('puts the end of the leader at what the last entry allows (10 bars, one bar of coda, entries after 1 and 3 bars)', () => {
    const layout = canonLayoutN(three());
    expect(layout).toEqual({ total: 80, codaStart: 72, leaderCanonic: 48, followers: [{ start: 8, end: 56 }, { start: 24, end: 72 }] });
  });

  it('accepts a longer coda than two bars in three voices', () => {
    expect(canonLayoutN(three({ coda: 3 }))?.leaderCanonic).toBe(32);
    expect(canonLayoutN(three({ coda: 5 }))).toBeUndefined();
  });

  it('refuses setups that are not canons of this kind', () => {
    expect(canonLayoutN(three({ more: [{ interval: -7, delay: 8 }] }))).toBeUndefined(); // not later than the first
    expect(canonLayoutN(three({ more: [{ interval: -7, delay: 20 }] }))).toBeUndefined(); // not a whole bar
    expect(canonLayoutN(three({ retrograde: true }))).toBeUndefined();
    expect(canonLayoutN(three({ scale: 2 }))).toBeUndefined();
    expect(canonLayoutN(three({ delay: 4 }))).toBeUndefined();
    expect(canonLayoutN(three({ more: [{ interval: -7, delay: 24 }, { interval: 4, delay: 32 }, { interval: 0, delay: 40 }] }))).toBeUndefined(); // five voices
    expect(canonLayoutN(three({ bars: 8, coda: 2, more: [{ interval: -7, delay: 48 }] }))).toBeUndefined(); // leader's canonic part too short
  });

  it('gives each follower the two-voice layout of its own entry', () => {
    const layout = canonLayoutN(three()) as NonNullable<ReturnType<typeof canonLayoutN>>;
    expect(layoutView(layout, 1)).toEqual({ total: 80, leaderCanonic: 48, followerStart: 24, followerEnd: 72, codaStart: 72 });
    expect(followerView(three(), 1)).toMatchObject({ interval: -7, delay: 24, scale: 1, retrograde: false });
    expect(followerView(three(), 0).more).toBeUndefined();
  });
});

describe('canon in three voices: answers and order', () => {
  it('derives every follower from the leader, not from the other follower', () => {
    const s = three();
    const layout = canonLayoutN(s) as NonNullable<ReturnType<typeof canonLayoutN>>;
    const leader = timed('C4 D4 E4 F4 G4 A4');
    const [first, second] = deriveFollowers(leader, s, C_MAJOR, layout);
    const alone = deriveFollower(leader, followerView(s, 1), C_MAJOR, layoutView(layout, 1));
    expect(first?.ok && second?.ok).toBe(true);
    expect(second).toEqual(alone);
    expect(first?.ok && first.notes.map((n) => formatPitch(n.pitch)).join(' ')).toBe('G3 A3 B3 C4 D4 E4');
    expect(second?.ok && second.notes.map((n) => `${formatPitch(n.pitch)}@${n.start}`).join(' ')).toBe('C3@24 D3@32 E3@40 F3@48 G3@56 A3@64');
  });

  it('orders the staves by the setup: leader first at a tie, then by interval', () => {
    expect(canonOrder(spec({ interval: 0 }))).toEqual({ leader: 0, followers: [1] });
    expect(canonOrder(spec({ interval: 4 }))).toEqual({ leader: 1, followers: [0] });
    expect(canonOrder(three())).toEqual({ leader: 0, followers: [1, 2] });
    expect(canonOrder(spec({ interval: 4, delay: 8, more: [{ interval: -7, delay: 24 }] }))).toEqual({ leader: 1, followers: [0, 2] });
    expect(canonOrder(spec({ interval: -7, delay: 8, more: [{ interval: 0, delay: 24 }] }))).toEqual({ leader: 0, followers: [2, 1] });
    expect(canonOrder(spec({ interval: 0, delay: 8, more: [{ interval: 0, delay: 24 }] }))).toEqual({ leader: 0, followers: [1, 2] });
  });

  it('agrees with canonVoices for two voices', () => {
    for (const interval of [-7, -3, 0, 2, 4, 7]) {
      const s = spec({ interval });
      const { leader, follower } = canonVoices(s);
      expect(canonOrder(s)).toEqual({ leader, followers: [follower] });
    }
  });

  it('puts an inverted follower where its answer to the tonic lies', () => {
    const above = canonOrder(spec({ inversion: { axis: 3, register: 'above' }, delay: 8 }));
    const below = canonOrder(spec({ inversion: { axis: 3, register: 'below' }, delay: 8 }));
    expect(above).toEqual({ leader: 1, followers: [0] });
    expect(below).toEqual({ leader: 0, followers: [1] });
  });

  it('builds the exercise with the voices in that order and checks their number', () => {
    const s = three();
    const events = toEvents(timed('C4 D4 E4 F4 G4 A4 G4 F4 E4 C4'), 0, 80);
    const lower = toEvents([], 0, 80);
    const built = canonExerciseN(s, C_MAJOR, events, [lower, lower], SOURCE);
    expect(built.voices).toHaveLength(3);
    expect(() => canonExerciseN(s, C_MAJOR, events, [lower], SOURCE)).toThrow(RangeError);
  });
});
