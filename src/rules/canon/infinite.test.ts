import { describe, expect, it } from 'vitest';
import { canonExerciseN, canonLayoutN, deriveFollower, followerView, key, layoutView, leaderNotes, parsePitchClass, toEvents, unrollVoice, type CanonSpec, type Exercise, type VoiceEvent } from '../../core';
import { checkExercise } from '..';
import { CANON_TWO, duboisCanon } from '../fixtures/dubois';
import type { Violation } from '../types';
import { lengthOf } from './clock';

const C = key(parsePitchClass('C'), 'major');
const SOURCE = { kind: 'generated' as const, seed: 0 };

/** Notes in the short form of the Dubois fixtures. */
const read = (text: string): VoiceEvent[] => [...(duboisCanon({ name: 'x', tonic: 'C', mode: 'major', voices: [text] }).voices[0]?.events ?? [])];

/** An infinite canon from the leader's round: everything else follows from it. */
function endlessCanon(round: string, spec: Partial<CanonSpec> = {}): Exercise {
  const events = read(round);
  const length = events.reduce((sum, e) => sum + lengthOf(e), 0) / 8;
  const base: CanonSpec = { interval: -4, transposition: 'tonal', scale: 1, delay: 8, bars: 0, coda: 0, infinite: true, ...spec };
  const lastDelay = Math.max(base.delay, ...(base.more ?? []).map((f) => f.delay));
  const full: CanonSpec = { ...base, bars: length + lastDelay / 8 };
  const layoutN = canonLayoutN(full);
  if (!layoutN) throw new Error('no layout');
  const leader = unrollVoice(events, 0, layoutN.leaderCanonic, layoutN.total).events;
  const followers = layoutN.followers.map((f, k) => {
    const layout = layoutView(layoutN, k);
    const derived = deriveFollower(leaderNotes(leader, layout), followerView(full, k), C, layout);
    if (!derived.ok) throw new Error('no answer');
    return unrollVoice(toEvents(derived.notes, 0, f.end), f.start, layoutN.leaderCanonic, layoutN.total).events;
  });
  return canonExerciseN(full, C, leader, followers, SOURCE);
}
const errors = (ex: Exercise): Violation[] => checkExercise(ex, 'tonal').filter((v) => v.severity === 'error');
const ids = (found: readonly Violation[]) => found.map((v) => (v.ruleId === 'canonStructure' ? `structure:${String(v.params.reason)}` : v.ruleId));

/** Dubois' round (PDF 84), from the bar where both his voices go round. */
const DUBOIS = 'C5_4 E5_4 | D5_4 C5_4 | B4_2 C5_2 D5_2 E5_1 F5_1 | G5_6 F5_2 | E5_2 F5_1 G5_1 A5_2 G5_2 | F5_6 E5_2 | D5_2 E5_2 D5_2 C5_2 | B4_6 A4_2 | G4_2 R_2 G4_4';

describe('the infinite canon', () => {
  it("Dubois' own example goes round without errors", () => {
    expect(CANON_TWO.some((e) => e.name === 'Infinite canon, C major')).toBe(true);
    expect(ids(errors(endlessCanon(DUBOIS)))).toEqual([]);
  });

  it('has no cadence, no closing and no semibreve at the end', () => {
    const found = ids(checkExercise(endlessCanon(DUBOIS), 'tonal'));
    for (const id of ['tonalCadence', 'closingInterval', 'multiClosing', 'multiCadence']) expect(found).not.toContain(id);
  });

  it('hears the passage back to the beginning', () => {
    // the last bar now leaps to the first note by a seventh
    const broken = DUBOIS.replace('G4_2 R_2 G4_4', 'G4_2 A4_2 D4_4');
    const found = errors(endlessCanon(broken));
    expect(ids(found)).toContain('forbiddenLeap');
    const leap = found.find((v) => v.ruleId === 'forbiddenLeap') as Violation;
    expect(leap.notes.map((n) => n.voiceIndex)).toContain(0);
  });

  it('counts every passage once, with notes that are on the sheet', () => {
    const ex = endlessCanon(DUBOIS.replace('D5_4 C5_4', 'D5_4 G4_4'));
    const found = checkExercise(ex, 'tonal');
    for (const v of found) for (const n of v.notes) expect(ex.voices[n.voiceIndex]?.events[n.eventIndex]).toBeDefined();
    const keys = found.map((v) => `${v.ruleId}:${v.notes.map((n) => `${n.voiceIndex}.${n.eventIndex}`).join()}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('must return to its beginning', () => {
    const ex = endlessCanon(DUBOIS);
    const voices = ex.voices.map((voice, v) => (v === 0 ? { ...voice, events: [...voice.events.slice(0, -2), voice.events.at(-1) as VoiceEvent, voice.events.at(-2) as VoiceEvent] } : voice));
    expect(ids(checkExercise({ ...ex, voices }, 'tonal'))).toEqual(['structure:return']);
  });

  it('goes round in three and four voices too (a round at the unison)', () => {
    const three = 'E4_4 A4_4 | D4_4 B4_4 | G4_4 F4_4 | D5_4 D4_4 | G4_4 A4_4 | B4_4 B4_4';
    expect(ids(errors(endlessCanon(three, { interval: 0, delay: 16, more: [{ interval: 0, delay: 32 }] })))).toEqual([]);
    const four = 'C4_4 B3_4 | C4_4 B3_4 | G4_4 G4_4 | E4_4 B4_4 | E4_4 B3_4 | E4_4 G4_4 | G4_4 D5_4 | C5_4 G4_4';
    expect(ids(errors(endlessCanon(four, { interval: 0, delay: 16, more: [{ interval: 0, delay: 32 }, { interval: 0, delay: 48 }] })))).toEqual([]);
    // a wrong note is heard wherever the round brings it
    expect(errors(endlessCanon(three.replace('G4_4 F4_4', 'C4_4 F4_4'), { interval: 0, delay: 16, more: [{ interval: 0, delay: 32 }] })).length).toBeGreaterThan(0);
  });

  it.each([
    ['a coda', { coda: 1 }],
    ['a half-bar entry', { delay: 4 }],
    ['an augmentation', { scale: 2 as const }],
    ['a retrograde', { retrograde: 1 as const }],
    ['a given cantus firmus', { cantus: 'bass' as const }],
  ])('has no layout with %s', (_name, change) => {
    const spec: CanonSpec = { interval: 0, transposition: 'tonal', scale: 1, delay: 8, bars: 10, coda: 0, infinite: true };
    expect(canonLayoutN(spec)).toBeDefined();
    expect(canonLayoutN({ ...spec, ...change })).toBeUndefined();
  });
});
