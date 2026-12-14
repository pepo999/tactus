import { describe, expect, it } from 'vitest';
import { canonExerciseN, canonLayoutN, canonOrder, cantusIndex, CANTUS_PARTS, duration, key, midi, note, parsePitch, parsePitchClass, rest, type VoiceEvent } from '../../core';
import { CANON_EXAMPLES } from '../theory/canonExamples';
import { checkExercise } from '../../rules';
import { loadCanonWork, saveCanonWork } from '../work';
import { cantusEvents, newCanonState, newCantusFirmus, placeNote, playbackVoices, setSpec, staffOfVoice, toExercise, voiceOfStaff, type CanonEditorState } from './canon';
import { applyChoice, DEFAULT_CANON_CF_SPEC, offeredValues } from './canonChoices';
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

  it('is offered with every type, but not with more followers', () => {
    expect(offeredValues(DEFAULT_CANON_CF_SPEC, 'cantus')).toEqual([...CANTUS_PARTS]);
    expect(offeredValues(DEFAULT_CANON_CF_SPEC, 'type')).toHaveLength(6);
    for (const type of offeredValues(DEFAULT_CANON_CF_SPEC, 'type')) expect(applyChoice(DEFAULT_CANON_CF_SPEC, 'type', type)?.cantus).toBe('bass');
    expect(canonLayoutN({ ...DEFAULT_CANON_CF_SPEC, delay: 8, more: [{ interval: -7, delay: 24 }] })).toBeUndefined();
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
    const [leader, follower] = CANON_EXAMPLES.at(-1)!.correct.map(events) as [VoiceEvent[], VoiceEvent[]];
    const upperDissonances = (penultimate: string) => {
      const cantus = events(`C3:8 D3:8 C3:8 B2:8 G3:8 F3:8 C4:8 B3:8 ${penultimate}:8 C4:8`);
      const ex = canonExerciseN(CANON_EXAMPLES.at(-1)!.spec, C, leader, [follower], { kind: 'generated', seed: state.seed }, cantus);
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
    expect(loadCanonWork(store, 2, true)?.cantus).toEqual(state.cantus);
    expect(loadCanonWork(store, 2)).toBeUndefined();
    expect(parseCanon({ ...serializeCanon(state), cantus: state.cantus!.slice(1) })).toBeUndefined();
  });
});
