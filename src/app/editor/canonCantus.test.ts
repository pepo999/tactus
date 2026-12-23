import { describe, expect, it } from 'vitest';
import { type CanonSpec, canonExerciseN, canonLayoutN, canonOrder, cantusIndex, CANTUS_PARTS, duration, key, midi, note, parsePitch, parsePitchClass, rest, type VoiceEvent } from '../../core';
import { CANON_EXAMPLES } from '../theory/canonExamples';
import { checkExercise } from '../../rules';
import { loadCanonWork, saveCanonWork } from '../work';
import { cantusEvents, newCanonState, newCantusFirmus, placeNote, playbackVoices, setSpec, staffOfVoice, toExercise, voiceOfStaff, type CanonEditorState } from './canon';
import { applyChoice, DEFAULT_CANON3_SPEC, DEFAULT_CANON4_SPEC, DEFAULT_CANON_CF_SPEC, DEFAULT_CANON_CF3_SPEC, offeredValues } from './canonChoices';
import { parseCanon, serializeCanon } from './serializeCanon';

const C = key(parsePitchClass('C'), 'major');
const make = (): CanonEditorState => newCanonState(DEFAULT_CANON_CF_SPEC, C, 7) as CanonEditorState;
const storage = () => {
  const items = new Map<string, string>();
  return { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => void items.set(k, v), removeItem: (k: string) => void items.delete(k) };
};
const mean = (state: CanonEditorState) => state.cantus!.reduce((sum, p) => sum + midi({ ...p }), 0) / state.cantus!.length;

/** Every writable cell filled with the same note: enough to build an exercise. */
function filled(state: CanonEditorState): CanonEditorState {
  let next = state;
  for (const voice of ['leader', 'follower'] as const)
    for (let bar = 0; bar < state.spec.bars; bar++)
      for (const cell of [0, 1]) next = placeNote(next, { voice, bar, cell }, 35);
  return next;
}

describe('canon over a given cantus firmus', () => {
  it('has a note for each bar, from the tonic to the tonic, in the bass', () => {
    const state = make();
    expect(state.cantus).toHaveLength(10);
    expect(state.cantus![0]!.step).toBe(0);
    expect(state.cantus![9]!.step).toBe(0);
    expect(mean(state)).toBeLessThan(55);
  });

  it('stands where its voice does among the staves', () => {
    for (const part of CANTUS_PARTS) {
      const spec = { ...DEFAULT_CANON_CF_SPEC, cantus: part };
      const at = part === 'soprano' ? 0 : part === 'bass' ? 2 : 1;
      expect(cantusIndex(spec)).toBe(at);
      const order = canonOrder(spec);
      expect([order.leader, ...order.followers, at].sort()).toEqual([0, 1, 2]);
      expect(voiceOfStaff(spec, at)).toBeUndefined();
    }
    expect(staffOfVoice(DEFAULT_CANON_CF_SPEC, 'follower')).toBe(0);
    expect(staffOfVoice(DEFAULT_CANON_CF_SPEC, 'leader')).toBe(1);
  });

  it('a new register moves the same melody, a new length gives another, and the button another seed', () => {
    const state = make();
    const soprano = setSpec(state, { cantus: 'soprano' })!;
    expect(soprano.cantus!.map((p) => p.step)).toEqual(state.cantus!.map((p) => p.step));
    expect(mean(soprano)).toBeGreaterThan(mean(state) + 10);
    expect(setSpec(state, { bars: 12 })!.cantus).toHaveLength(12);
    const another = newCantusFirmus(state, 11);
    expect(another.cantus).not.toEqual(state.cantus);
    expect(another.leader).toBe(state.leader);
  });

  it('is offered with every type, and with one more follower but not two', () => {
    expect(offeredValues(DEFAULT_CANON_CF_SPEC, 'cantus')).toEqual([...CANTUS_PARTS]);
    expect(offeredValues(DEFAULT_CANON_CF_SPEC, 'type')).toHaveLength(6);
    for (const type of offeredValues(DEFAULT_CANON_CF_SPEC, 'type')) expect(applyChoice(DEFAULT_CANON_CF_SPEC, 'type', type)?.cantus).toBe('bass');
    expect(canonLayoutN({ ...DEFAULT_CANON_CF_SPEC, delay: 8, more: [{ interval: -7, delay: 24 }] })).toBeDefined();
    expect(canonLayoutN({ ...DEFAULT_CANON_CF_SPEC, delay: 8, more: [{ interval: -7, delay: 16 }, { interval: 0, delay: 24 }] })).toBeUndefined();
  });

  it('is checked as three voices, and plays with the given one', () => {
    const state = filled(make());
    const exercise = toExercise(state)!;
    expect(exercise.voices).toHaveLength(3);
    expect(exercise.voices[2]!.role).toBe('cantusFirmus');
    const found = checkExercise(exercise, 'tonal');
    expect(found.some((v) => v.ruleId === 'canonStructure')).toBe(false);
    // the lines of the given voice are never judged: only what it sounds with the others
    for (const v of found) expect(v.notes.every((n) => n.voiceIndex === 2)).toBe(false);
    expect(playbackVoices(state, false).indexes).toHaveLength(3);
    expect(playbackVoices(state, true).indexes).toEqual([1]);
    expect(cantusEvents(state)).toHaveLength(10);
  });

  it('lets the two upper voices make a tritone in the diminished sixth chord of the cadence, and nowhere else', () => {
    const state = make();
    const events = (line: string) => line.split(' ').map((token) => {
      const [name, value] = token.split(':') as [string, string];
      const length = duration(parseInt(value, 10), 8);
      return name === 'R' ? rest(length) : note(parsePitch(name), length, value.endsWith('~'));
    });
    const overCantus = CANON_EXAMPLES.find(({ spec }) => spec.cantus)!;
    const [leader, follower] = overCantus.correct.map(events) as [VoiceEvent[], VoiceEvent[]];
    const upperDissonances = (penultimate: string) => {
      const cantus = events(`C3:8 D3:8 C3:8 B2:8 G3:8 F3:8 C4:8 B3:8 ${penultimate}:8 C4:8`);
      const ex = canonExerciseN(overCantus.spec, C, leader, [follower], { kind: 'generated', seed: state.seed }, cantus);
      return checkExercise(ex, 'tonal').filter((v) => v.severity === 'error' && v.notes.every((n) => n.voiceIndex < 2) && /issonance/.test(v.ruleId));
    };
    expect(upperDissonances('D4')).toEqual([]);
    expect(upperDissonances('G3').length).toBeGreaterThan(0);
  });

  it('is saved apart and read back', () => {
    const state = filled(make());
    expect(parseCanon(JSON.parse(JSON.stringify(serializeCanon(state))))).toEqual(state);
    const store = storage();
    saveCanonWork(store, state);
    expect(loadCanonWork(store, 3)?.cantus).toEqual(state.cantus);
    expect(loadCanonWork(store, 2)).toBeUndefined();
    expect(loadCanonWork(store, 4)).toBeUndefined();
    // a canon saved before the cantus firmus was a setting sits in its old slot
    const old = storage();
    old.setItem('counterpoint-trainer.canon.cf', JSON.stringify(serializeCanon(state)));
    expect(loadCanonWork(old, 3)?.cantus).toEqual(state.cantus);
    expect(parseCanon({ ...serializeCanon(state), cantus: state.cantus!.slice(1) })).toBeUndefined();
  });
});

describe('three voices imitating over a given cantus firmus', () => {
  const make3 = (spec = DEFAULT_CANON_CF3_SPEC): CanonEditorState => newCanonState(spec, C, 7) as CanonEditorState;

  it('puts the given voice in its own place among four staves', () => {
    const expected = { soprano: 0, alto: 1, tenor: 2, bass: 3 } as const;
    for (const part of CANTUS_PARTS) {
      const spec = { ...DEFAULT_CANON_CF3_SPEC, cantus: part };
      expect(cantusIndex(spec)).toBe(expected[part]);
      const order = canonOrder(spec);
      expect([order.leader, ...order.followers, expected[part]].sort()).toEqual([0, 1, 2, 3]);
      expect(voiceOfStaff(spec, expected[part])).toBeUndefined();
    }
  });

  it('is checked as four voices and plays with the given one', () => {
    let state = make3();
    for (const voice of ['leader', 'follower', 'follower2'] as const) for (let bar = 0; bar < state.spec.bars; bar++) for (const cell of [0, 1]) state = placeNote(state, { voice, bar, cell }, 35);
    const exercise = toExercise(state)!;
    expect(exercise.voices).toHaveLength(4);
    expect(exercise.voices[3]!.role).toBe('cantusFirmus');
    const found = checkExercise(exercise, 'tonal');
    expect(found.some((v) => v.ruleId === 'canonStructure')).toBe(false);
    for (const v of found) expect(v.notes.every((n) => n.voiceIndex === 3)).toBe(false);
    expect(playbackVoices(state, false).indexes).toHaveLength(4);
  });

  it('every type, every register and every key gives a setup that can be changed', () => {
    for (const part of CANTUS_PARTS) {
      const state = setSpec(make3(), { cantus: part })!;
      expect(state.cantus).toHaveLength(10);
      expect(state.more).toHaveLength(1);
      expect(offeredValues(state.spec, 'delay2').length).toBeGreaterThan(0);
    }
    expect(setSpec(make3(), { bars: 12 })!.cantus).toHaveLength(12);
  });

  it('is saved in a slot of its own', () => {
    const state = make3();
    expect(parseCanon(JSON.parse(JSON.stringify(serializeCanon(state))))).toEqual(state);
    const store = storage();
    saveCanonWork(store, state);
    expect(loadCanonWork(store, 4)?.cantus).toEqual(state.cantus);
    expect(loadCanonWork(store, 3)).toBeUndefined();
  });
});

describe('the cantus firmus as a setting of the canon', () => {
  it('takes the place of the last follower, and gives it back', () => {
    for (const [without, withIt] of [[DEFAULT_CANON3_SPEC, DEFAULT_CANON_CF_SPEC], [DEFAULT_CANON4_SPEC, DEFAULT_CANON_CF3_SPEC]] as const) {
      expect(offeredValues(without, 'withCantus')).toEqual(['no', 'yes']);
      const on = applyChoice(without, 'withCantus', 'yes')!;
      expect(on.cantus).toBe('bass');
      expect(on.more?.length ?? 0).toBe(withIt.more?.length ?? 0);
      const off = applyChoice(on, 'withCantus', 'no')!;
      expect(off.cantus).toBeUndefined();
      expect(off.more?.length).toBe(without.more?.length);
      expect(canonLayoutN(off)).toBeDefined();
    }
  });

  it('is not offered with two voices, and a retrograde canon can still become a three-voice one', () => {
    expect(offeredValues(applyChoice(DEFAULT_CANON_CF_SPEC, 'type', 'retrograde')!, 'withCantus')).toEqual(['no', 'yes']);
    expect(offeredValues({ interval: -7, transposition: 'tonal', scale: 1, delay: 8, bars: 10, coda: 1 }, 'withCantus')).toEqual([]);
    const retro = applyChoice(DEFAULT_CANON_CF_SPEC, 'type', 'retrograde')!;
    const three = applyChoice(retro, 'withCantus', 'no')!;
    expect(three.retrograde).toBeUndefined();
    expect(three.more).toHaveLength(1);
  });

  it('changes the editor state: the cantus firmus appears and the staves follow', () => {
    const state = newCanonState(DEFAULT_CANON3_SPEC, C, 7) as CanonEditorState;
    // as the screen passes it: the fields that may be absent are given explicitly
    const change = (spec: CanonSpec) => ({ ...spec, inversion: spec.inversion, more: spec.more, retrograde: spec.retrograde, cantus: spec.cantus });
    const on = setSpec(state, change(applyChoice(state.spec, 'withCantus', 'yes')!))!;
    expect(on.cantus).toHaveLength(10);
    expect(on.more).toHaveLength(0);
    const off = setSpec(on, change(applyChoice(on.spec, 'withCantus', 'no')!))!;
    expect(off.cantus).toBeUndefined();
    expect(off.more).toHaveLength(1);
  });
});

describe('two voices in imitation and a free voice over a given cantus firmus', () => {
  const four = { ...DEFAULT_CANON4_SPEC };
  const withFree = (): CanonSpec => applyChoice(applyChoice(four, 'withCantus', 'yes')!, 'free', 'yes')!;

  it('is a setting that takes the place of the second follower', () => {
    const on = withFree();
    expect(on.cantus).toBe('bass');
    expect(on.more).toEqual([{ interval: 8, delay: 0, free: true }]);
    expect(canonLayoutN(on)?.followers).toHaveLength(2);
    expect(offeredValues(on, 'free')).toEqual(['no', 'yes']);
    expect(offeredValues(four, 'free')).toEqual([]);
    expect(offeredValues(on, 'place2')).toEqual([8, -8]);
    const below = applyChoice(on, 'place2', -8)!;
    expect(below.more?.[0]).toEqual({ interval: -8, delay: 0, free: true });
    const back = applyChoice(on, 'free', 'no')!;
    expect(back.more?.[0]?.free).toBeUndefined();
    expect(back.cantus).toBe('bass');
    // without the cantus firmus the free voice goes too
    const plain = applyChoice(on, 'withCantus', 'no')!;
    expect(plain.cantus).toBeUndefined();
    expect(plain.more?.some((f) => f.free)).toBeFalsy();
    expect(plain.more).toHaveLength(2);
    // a free voice needs the cantus firmus and exactly one follower
    const { cantus: _dropped, ...noCantus } = on;
    expect(canonLayoutN(noCantus)).toBeUndefined();
  });

  it('is written by the user from the first bar, and checked as four voices', () => {
    const spec = withFree();
    let state = newCanonState(spec, C, 7) as CanonEditorState;
    expect(state.more).toHaveLength(1);
    expect(state.more[0]!.flat().every((c) => c.content.kind === 'empty')).toBe(true);
    for (const voice of ['leader', 'follower2'] as const) for (let bar = 0; bar < spec.bars; bar++) for (const cell of [0, 1]) state = placeNote(state, { voice, bar, cell }, 35);
    expect(state.more[0]!.flat().some((c) => c.content.kind === 'note')).toBe(true);
    for (let bar = 0; bar < spec.bars; bar++) for (const cell of [0, 1]) state = placeNote(state, { voice: 'follower', bar, cell }, 35);
    const exercise = toExercise(state)!;
    expect(exercise).toBeDefined();
    expect(exercise.voices).toHaveLength(4);
    const found = checkExercise(exercise, 'tonal');
    expect(found.some((v) => v.ruleId === 'canonStructure')).toBe(false);
    // the free voice is judged like any other line: a leap of a seventh in it is reported on its own staff
    const free = staffOfVoice(state.spec, 'follower2');
    const leapy = placeNote(placeNote(state, { voice: 'follower2', bar: 3, cell: 0 }, 28), { voice: 'follower2', bar: 3, cell: 1 }, 41);
    const leaps = checkExercise(toExercise(leapy)!, 'tonal').filter((v) => v.ruleId === 'forbiddenLeap' && v.notes.some((n) => n.voiceIndex === free));
    expect(leaps.length).toBeGreaterThan(0);
  });

  it('is saved and read back', () => {
    const state = newCanonState(withFree(), C, 7) as CanonEditorState;
    expect(parseCanon(JSON.parse(JSON.stringify(serializeCanon(state))))).toEqual(state);
    const store = storage();
    saveCanonWork(store, state);
    expect(loadCanonWork(store, 4)?.spec.more?.[0]?.free).toBe(true);
  });
});
