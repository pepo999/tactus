import { describe, expect, it } from 'vitest';
import {
  canonExercise,
  canonLayout,
  deriveFollower,
  key,
  leaderNotes,
  parsePitch,
  parsePitchClass,
  toEvents,
  type CanonSpec,
  type Exercise,
  type TimedPitch,
  type Tonality,
  type VoiceEvent,
} from '../../core';
import { checkExercise, UnsupportedExerciseError } from '../check';
import { messageEn } from '../messages.en';
import { messageIt } from '../messages.it';
import { ruleBookFor } from '../ruleBook';
import { scoreExercise } from '../score';
import type { RuleId, Violation } from '../types';
import { canonRules } from './book';
import { canonStructure } from './structure';

const C = key(parsePitchClass('C'), 'major');
const SOURCE = { kind: 'generated', seed: 1 } as const;

const spec = (changes: Partial<CanonSpec> = {}): CanonSpec => ({
  interval: -7,
  transposition: 'tonal',
  scale: 1,
  delay: 16,
  bars: 10,
  coda: 1,
  ...changes,
});

/** Notes of the given lengths in eighths, one after the other. */
function line(text: string, lengths: number | number[] = 8, from = 0): TimedPitch[] {
  let start = from;
  return text.split(' ').map((name, index) => {
    const length = typeof lengths === 'number' ? lengths : (lengths[index] as number);
    const item = { start, length, pitch: parsePitch(name) };
    start += length;
    return item;
  });
}

/** A canon exercise: the leader's notes (the whole voice), the follower derived from them, then the follower's own notes. */
function build(s: CanonSpec, leader: TimedPitch[], followerFree: TimedPitch[], tonality: Tonality = C): Exercise {
  const layout = canonLayout(s);
  if (!layout) throw new Error('no layout');
  const leaderEvents = toEvents(leader, 0, layout.total);
  const derived = deriveFollower(leaderNotes(leaderEvents, layout), s, tonality, layout);
  if (!derived.ok) throw new Error('unrepresentable');
  return canonExercise(s, tonality, leaderEvents, toEvents([...derived.notes, ...followerFree], 0, layout.total), SOURCE);
}

const ids = (violations: readonly Violation[], ruleId: RuleId) => violations.filter((v) => v.ruleId === ruleId);
const reasons = (violations: readonly Violation[]) => ids(violations, 'canonStructure').map((v) => v.params.reason);
const errors = (violations: readonly Violation[]) => violations.filter((v) => v.severity === 'error');

/** A florid canon at the fifth above, a bar apart, with no errors (the leader is the lower voice). */
const FIFTH = spec({ interval: 4, delay: 8 });
const LEADER: [string, number][] = 'C5:2 A4:2 E4:8 G4:2 A4:2 B4:4 G4:4 F4:2 A4:1 G4:1 F4:2 E4:2 F4:2 G4:1 F4:1 E4:8 G4:2 A4:2 G4:4 B4:8 A4:2 G4:2 A4:4 G4:4 C5:8'
  .split(' ')
  .map((token) => [token.split(':')[0] as string, Number(token.split(':')[1])]);
const goodLeader = (): TimedPitch[] => line(LEADER.map(([name]) => name).join(' '), LEADER.map(([, length]) => length));
const goodCanon = (leader = goodLeader()) => build(FIFTH, leader, line('C5', 8, 72));

/** A leader in minims that ends on a semibreve C4: `names` are the notes before the last bar. */
const minims = (names: string, last = 'C4'): TimedPitch[] => [...line(names, 4), ...line(last, 8, 4 * names.split(' ').length)];
const WALK = 'E4 F4 G4 A4 G4 F4 E4 D4 E4 F4 G4 F4 E4 D4 C4 D4 E4 D4';

describe('a canon without mistakes', () => {
  it('has no errors and passes (fifth above, one bar apart)', () => {
    const ex = goodCanon();
    const found = checkExercise(ex, 'tonal');
    expect(errors(found)).toEqual([]);
    const score = scoreExercise(ex, found);
    expect(score.passed).toBe(true);
  });

  it('is only judged in the tonal setting', () => {
    const ex = goodCanon();
    expect(ruleBookFor('modal', ex)).toBeUndefined();
    expect(() => checkExercise(ex)).toThrow(UnsupportedExerciseError);
    expect(ruleBookFor('tonal', ex)?.rules.length).toBeGreaterThan(0);
  });

  it.each([
    ['octave below', spec({ delay: 8 })],
    ['inversion above, axis 5', spec({ inversion: { axis: 5, register: 'above' } })],
    ['augmentation', spec({ scale: 2, delay: 8 })],
    ['half a bar late', spec({ delay: 12 })],
  ] as const)('%s: the structure is right', (_name, s) => {
    const layout = canonLayout(s);
    if (!layout) throw new Error('no layout');
    const leader = minims(WALK);
    // the follower's own notes: after its canonic part, in minims up to the last bar
    const rest: TimedPitch[] = [];
    for (let at = layout.followerEnd; at < layout.total - 8; at += 4) rest.push({ start: at, length: 4, pitch: parsePitch('G3') });
    rest.push({ start: layout.total - 8, length: 8, pitch: parsePitch('C3') });
    const ex = build(s, leader, rest);
    expect(reasons(checkExercise(ex, 'tonal'))).toEqual([]);
  });
});

describe('canonStructure', () => {
  it('reports a follower that differs from the exact answer in the step, and nothing else', () => {
    const ex = goodCanon();
    const follower = ex.voices[0]?.events.map((e) => ({ ...e })) as VoiceEvent[]; // the follower is the upper voice here
    const note = follower[2] as VoiceEvent & { kind: 'note' };
    follower[2] = { ...note, pitch: { ...note.pitch, step: ((note.pitch.step + 1) % 7) as typeof note.pitch.step } };
    const wrong = canonExercise(FIFTH, C, ex.voices[1]?.events as VoiceEvent[], follower, SOURCE);
    const found = checkExercise(wrong, 'tonal');
    expect(reasons(found)).toEqual(['follower']);
    expect(found).toHaveLength(1);
  });

  it('accepts a rest in the leader, answered by a rest', () => {
    const notes = goodLeader();
    const gone = notes.find((n) => n.start >= 16 && n.start % n.length === 0 && n.length >= 2) as TimedPitch;
    const ex = build(FIFTH, notes.filter((n) => n !== gone), line('C5', 8, 72));
    expect(reasons(checkExercise(ex, 'tonal'))).toEqual([]);
    expect(ex.voices[1]?.events.some((e) => e.kind === 'rest')).toBe(true);
  });

  it('reports a rest at the end of the penultimate bar', () => {
    const notes = goodLeader();
    const ex = build(FIFTH, notes.filter((n) => n.start + n.length <= 68 || n.start >= 72), line('C5', 8, 72));
    expect(reasons(checkExercise(ex, 'tonal'))).toEqual(['cadenceRest']);
  });

  it('reports a leader that does not follow the florid patterns (a semibreve before the last bar)', () => {
    const leader = [...line('C5', 8), ...line('E4', 4, 8), ...goodLeader().filter((n) => n.start >= 12)];
    expect(reasons(checkExercise(build(FIFTH, leader, line('C5', 8, 72)), 'tonal'))).toContain('leaderRhythm');
  });

  it('reports a leader tie that crosses the end of the imitated part', () => {
    // florid, delay one bar: the imitated part of the leader is bars 0-7, that is [0, 64)
    const s = spec({ delay: 8 });
    expect(canonLayout(s)?.leaderCanonic).toBe(64);
    const minims = Array.from({ length: 15 }, (_, i) => (i % 2 === 0 ? 'E4' : 'D4')).join(' ');
    const leader = [...line(minims, 4), { start: 60, length: 8, pitch: parsePitch('D4') }, ...line('E4', 4, 68), ...line('C4', 8, 72)];
    const ex = canonExercise(s, C, toEvents(leader, 0, 80), toEvents(line('C3', 8, 72), 0, 80), SOURCE);
    expect(reasons(canonStructure(ex))).toContain('boundary');
  });

  it('reports a leader quaver in a diminution before deriving anything', () => {
    const s = spec({ scale: 0.5, delay: 40, interval: 0 });
    const layout = canonLayout(s);
    expect(layout?.leaderCanonic).toBe(64);
    const bar = (text: string, lengths: number[], from: number) => line(text, lengths, from);
    const leader = [
      ...bar('E4 D4 E4', [4, 2, 2], 0),
      ...bar('F4 G4', [4, 4], 8),
      ...bar('E4 F4 G4 G4', [4, 2, 1, 1], 16),
      ...Array.from({ length: 6 }, (_, i) => bar('F4 E4', [4, 4], 24 + i * 8)).flat(),
      ...bar('D4 C4', [4, 4], 72),
    ];
    const events = toEvents(leader.filter((n) => n.start < 72), 0, 72);
    const ex = canonExercise(s, C, [...events, ...toEvents(line('C4', 8, 72), 72, 80)], toEvents(line('C4', 8, 72), 0, 80), SOURCE);
    expect(reasons(checkExercise(ex, 'tonal'))).toContain('quaverInDiminution');
  });

  it('reports a leader note whose answer needs a double accidental', () => {
    const s = spec({ transposition: 'real', interval: 1, delay: 16 });
    const layout = canonLayout(s);
    if (!layout) throw new Error('no layout');
    const leader = minims('E#4 D4 E4 F4 G4 F4 E4 D4 C4 D4 E4 D4 C4 D4 E4 F4 E4 D4');
    const leaderEvents = toEvents(leader, 0, layout.total);
    const ex = canonExercise(s, C, leaderEvents, toEvents(line('C3', 8, 72), 0, 80), SOURCE);
    expect(reasons(checkExercise(ex, 'tonal'))).toContain('unrepresentable');
  });

  it('reports a last bar of the follower that is not a semibreve', () => {
    const ex = build(FIFTH, goodLeader(), line('C5 C5', 4, 72));
    expect(reasons(checkExercise(ex, 'tonal'))).toContain('freeRhythm');
  });
});

describe('canonDissonance and the rules of two moving voices', () => {
  const florid = spec({ delay: 4 });
  /** Two voices, the first the upper one (the follower is above only when the interval is positive). */
  const pair = (upper: string, upperLengths: number[], lower: string, lowerLengths: number[], tieUpper: number[] = [], s: CanonSpec = florid): Exercise => {
    const make = (text: string, lengths: number[], ties: number[]): VoiceEvent[] =>
      text.split(' ').map((name, i) => ({ kind: 'note' as const, pitch: parsePitch(name), duration: { numerator: lengths[i] as number, denominator: 8 }, tiedToNext: ties.includes(i) }));
    return canonExercise({ ...s, interval: -7 }, C, make(upper, upperLengths, tieUpper), make(lower, lowerLengths, []), SOURCE);
  };
  const found = (ex: Exercise, id: RuleId): Violation[] => ids(canonRules.flatMap((rule) => rule(ex)), id);

  it('a dissonance struck by both voices at once is an error', () => {
    const ex = pair('D4 C4', [8, 8], 'C4 C3', [8, 8]);
    expect(found(ex, 'dissonance').map((v) => v.params.reason)).toContain('together');
  });

  it('a prepared suspension resolved by a step down is accepted', () => {
    const ex = pair('A4 F4 F4 E4 C5', [4, 4, 4, 4, 8], 'D3 C4 C4'.split(' ').slice(0, 2).concat('C4').join(' '), [8, 8, 8], [1]);
    expect(found(ex, 'dissonance')).toEqual([]);
    expect(found(ex, 'syncopation')).toEqual([]);
  });

  it('a suspension that is not prepared is an error on the downbeat', () => {
    const ex = pair('A4 F4 F4 E4 C5', [4, 4, 4, 4, 8], 'E3 C4 C4', [8, 8, 8], [1]);
    expect(found(ex, 'dissonance').map((v) => v.params.reason)).toContain('downbeat');
  });

  it('a suspension resolved upwards is an error', () => {
    const ex = pair('A4 F4 F4 G4 C5', [4, 4, 4, 4, 8], 'D3 C4 C4', [8, 8, 8], [1]);
    expect(found(ex, 'syncopation').map((v) => v.params.reason)).toContain('resolution');
  });

  it('a weak minim may be a passing or a neighbour note', () => {
    const passing = pair('E4 D4 C4', [4, 4, 8], 'C3 C3', [8, 8]);
    expect(found(passing, 'weakBeatDissonance')).toEqual([]);
    const neighbour = pair('E4 D4 E4 C4', [4, 4, 8, 8], 'C3 C3 C3', [8, 8, 8]);
    expect(found(neighbour, 'weakBeatDissonance')).toEqual([]);
  });

  it('hidden octaves by similar motion are reported, contrary motion is not', () => {
    const hidden = pair('A3 D4 G4 E4', [8, 8, 8, 8], 'C3 F3 G3 C3', [8, 8, 8, 8]);
    expect(found(hidden, 'hiddenOctaves')).not.toEqual([]);
    const contrary = pair('E4 B4 G4 E4', [8, 8, 8, 8], 'C3 F3 G3 C3', [8, 8, 8, 8]);
    expect(found(contrary, 'hiddenOctaves')).toEqual([]);
  });

  it('crossing is tolerated inside, once per stretch: a suggestion beyond a bar, only a remark at the unison', () => {
    const ex = pair('G4 C4 C4 G4', [8, 8, 8, 8], 'E4 G4 E4 C4', [8, 8, 8, 8]);
    const crossing = found(ex, 'voiceCrossing');
    expect(crossing).toHaveLength(1);
    expect(crossing[0]?.severity).toBe('suggestion');
    const unison = canonExercise(spec({ interval: 0 }), C, ex.voices[0]?.events as VoiceEvent[], ex.voices[1]?.events as VoiceEvent[], SOURCE);
    expect(found(unison, 'voiceCrossing')[0]?.severity).toBe('remark');
  });

  it('a unison in the middle is an error when both strike it on a downbeat, free when one voice holds it', () => {
    const both = pair('G4 E4 E4 C5', [8, 8, 8, 8], 'C3 E4 E3 C4', [8, 8, 8, 8]);
    expect(found(both, 'unisonInMiddle')).not.toEqual([]);
  });
});

describe('the melodic rules and the echoes', () => {
  it('a leader mistake is reported once, with the leader and the follower notes', () => {
    const ex = build(spec({ delay: 16 }), minims('G4 A4 G4 E4 C4 B4 G4 E4 D4 C4 D4 E4 D4 C4 D4 E4 D4 B3'), line('C3', 8, 72));
    const leaps = ids(checkExercise(ex, 'tonal'), 'forbiddenLeap');
    expect(leaps).toHaveLength(1);
    expect(new Set(leaps[0]?.notes.map((n) => n.voiceIndex))).toEqual(new Set([0, 1]));
    expect(leaps[0]?.notes).toHaveLength(4);
  });

  it('an interval changed by the tonal answer is a finding of the follower alone', () => {
    // a fourth above, tonal: F -> B (an augmented fourth), so the fifth F-C of the leader becomes the diminished B-F
    const s = spec({ interval: 3, delay: 8, bars: 8 });
    const ex = build(s, minims('C4 D4 E4 F4 C5 B4 A4 G4 A4 G4 F4 E4 D4 D4'), line('C4', 8, 56));
    const leaps = ids(checkExercise(ex, 'tonal'), 'forbiddenLeap');
    expect(leaps.length).toBeGreaterThan(0);
    expect(leaps.every((v) => v.notes.every((n) => n.voiceIndex === 0))).toBe(true);
  });
});

describe('what a canon adds', () => {
  it('the leader starts on the first, third or fifth degree', () => {
    const wrongStart = goodLeader().map((n, i) => (i === 0 ? { ...n, pitch: parsePitch('D5') } : n));
    expect(ids(checkExercise(goodCanon(wrongStart), 'tonal'), 'canonLeaderStart')).toHaveLength(1);
    expect(ids(checkExercise(goodCanon(), 'tonal'), 'canonLeaderStart')).toEqual([]);
  });

  it('an accidental changed on the follower is a remark (no score change) and the structure still holds', () => {
    const ex = goodCanon();
    const follower = ex.voices[0]?.events.map((e) => ({ ...e })) as VoiceEvent[]; // the follower is the upper voice here
    const index = follower.findIndex((e) => e.kind === 'note');
    const note = follower[index] as VoiceEvent & { kind: 'note' };
    follower[index] = { ...note, pitch: { ...note.pitch, alter: 1 } };
    const altered = canonExercise(FIFTH, C, ex.voices[1]?.events as VoiceEvent[], follower, SOURCE);
    const found = checkExercise(altered, 'tonal');
    expect(reasons(found)).toEqual([]);
    const remarks = ids(found, 'canonAlteration');
    expect(remarks).toHaveLength(1);
    expect(remarks[0]?.severity).toBe('remark');
    const withoutRemark = found.filter((v) => v.ruleId !== 'canonAlteration');
    expect(scoreExercise(altered, found).score).toBe(scoreExercise(altered, withoutRemark).score);
  });
});

describe('messages', () => {
  const base = { severity: 'error' as const, notes: [] };
  const reasonList = ['layout', 'rhythm', 'cadenceRest', 'leaderRhythm', 'boundary', 'stretch', 'quaverInDiminution', 'unrepresentable', 'follower', 'freeRhythm'];
  it.each(reasonList)('canonStructure %s has a message in both languages', (reason) => {
    const v: Violation = { ...base, ruleId: 'canonStructure', params: { reason } };
    expect(messageIt(v).length).toBeGreaterThan(10);
    expect(messageEn(v).length).toBeGreaterThan(10);
  });
  it('the other new texts exist', () => {
    const extra: Violation[] = [
      { ...base, ruleId: 'canonLeaderStart', params: {} },
      ...['silence', 'opening', 'long'].map((reason) => ({ ...base, ruleId: 'canonRest' as const, params: { reason } })),
      { ...base, ruleId: 'canonAlteration', params: { from: 'F♯', to: 'F' } },
      { ...base, ruleId: 'dissonance', params: { reason: 'together', quality: 'major', number: 2 } },
      { ...base, ruleId: 'dissonance', params: { reason: 'downbeat', quality: 'major', number: 2 } },
      { ...base, ruleId: 'syncopation', params: { reason: 'resolution', canon: 1, quality: 'perfect', number: 4 } },
    ];
    for (const v of extra) {
      expect(messageIt(v).length).toBeGreaterThan(10);
      expect(messageEn(v).length).toBeGreaterThan(10);
    }
    expect(messageIt(extra[4] as Violation)).toContain('F♯');
  });
});
