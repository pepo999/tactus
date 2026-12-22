import { describe, expect, it } from 'vitest';
import { key, parsePitchClass, type CanonSpec } from '../../core';
import { cellAt, newCanonState, placeNote, setAccidental, shiftNote, type CanonEditorState } from './canon';
import { parseCanon, serializeCanon } from './serializeCanon';
import { CANON_STORAGE_KEY, loadCanonWork, saveCanonWork } from '../work';
import type { KeyValueStorage } from '../settings';

const C = key(parsePitchClass('C'), 'major');
const spec = (changes: Partial<CanonSpec> = {}): CanonSpec => ({ interval: -7, transposition: 'tonal', scale: 1, delay: 8, bars: 10, coda: 1, ...changes });
const make = (changes: Partial<CanonSpec> = {}): CanonEditorState => newCanonState(spec(changes), C, 11) as CanonEditorState;
const roundTrip = (state: CanonEditorState) => parseCanon(JSON.parse(JSON.stringify(serializeCanon(state))));
const written = (state: CanonEditorState): CanonEditorState =>
  [28, 29, 30, 31, 32, 31, 30, 29].reduce((s, d, bar) => placeNote(placeNote(s, { voice: 'leader', bar, cell: 0 }, d, 4), { voice: 'leader', bar, cell: 1 }, d, 4), state);
const generated = (state: CanonEditorState): CanonEditorState => written(state);
const damaged = (change: (data: any) => void) => {
  const data = JSON.parse(JSON.stringify(serializeCanon(generated(make()))));
  change(data);
  return parseCanon(data);
};

describe('saving a canon', () => {
  it('comes back identical: empty, half written, complete and altered', () => {
    const empty = make();
    expect(roundTrip(empty)).toEqual(empty);
    const some = placeNote(empty, { voice: 'leader', bar: 3, cell: 0 }, 30, 4);
    expect(roundTrip(some)).toEqual(some);
    const done = generated(make());
    expect(roundTrip(done)).toEqual(done);
    const altered = setAccidental(done, { voice: 'follower', bar: 2, cell: 0 }, 'sharp');
    expect(roundTrip(altered)).toEqual(altered);
    const moved = shiftNote(altered, { voice: 'leader', bar: 0, cell: 0 }, 1);
    expect(roundTrip(moved)).toEqual(moved);
  });

  it('comes back identical for the other setups', () => {
    for (const changes of [{ delay: 4 }, { scale: 2 as const }, { interval: 0, inversion: { axis: 5 as const, register: 'below' as const } }]) {
      const state = make(changes);
      expect(roundTrip(state)).toEqual(state);
    }
  });

  it('drops damaged data and never throws', () => {
    for (const bad of [undefined, null, 5, 'x', [], {}, { version: 2 }]) expect(parseCanon(bad)).toBeUndefined();
    expect(damaged((d) => (d.version = 9))).toBeUndefined();
    expect(damaged((d) => (d.spec.level = 'whole'))).toBeUndefined(); // an old semibreve canon
    expect(damaged((d) => (d.spec.retrograde = true))).toBeUndefined(); // an old crab canon
    expect(damaged((d) => (d.spec.level = 'florid'))).toBeDefined(); // an old florid one loads
    expect(damaged((d) => (d.spec.delay = 0))).toBeUndefined(); // no layout
    expect(damaged((d) => (d.spec.scale = 3))).toBeUndefined();
    expect(damaged((d) => (d.spec.inversion = { axis: 2, register: 'above' }))).toBeUndefined();
    expect(damaged((d) => (d.tonality = { kind: 'mode', mode: 'dorian', final: { step: 1, alter: 0 } }))).toBeUndefined();
    expect(damaged((d) => (d.tonality = { kind: 'key', scale: 'major', tonic: { step: 9, alter: 0 } }))).toBeUndefined();
    expect(damaged((d) => (d.seed = -1))).toBeUndefined();
    expect(damaged((d) => (d.leader = d.leader.slice(1)))).toBeUndefined();
    expect(damaged((d) => (d.leader[0] = []))).toBeUndefined();
    expect(damaged((d) => (d.leader[0][0].duration = { numerator: 1, denominator: 4 }))).toBeUndefined(); // the bar does not add up
    expect(damaged((d) => (d.leader[0][0].content = { kind: 'rest' }))).toBeUndefined(); // the answer has a note where the leader now rests
    expect(damaged((d) => (d.leader[0][0].content.pitch.alter = 3))).toBeUndefined();
    expect(damaged((d) => (d.leader[0][0].content.tiedToNext = 'no'))).toBeUndefined();
  });

  it('drops a follower that is not the answer to the leader, or that is not where the layout says', () => {
    expect(damaged((d) => (d.follower[3][0].content.pitch.step = (d.follower[3][0].content.pitch.step + 1) % 7))).toBeUndefined();
    expect(damaged((d) => (d.follower[0][0].content = { kind: 'empty' }))).toBeUndefined(); // the entry rest
    expect(damaged((d) => (d.follower[2][0].content = { kind: 'empty' }))).toBeUndefined(); // an answer is missing
    expect(damaged((d) => (d.follower[2][0].content = { kind: 'rest' }))).toBeUndefined();
    const partial = JSON.parse(JSON.stringify(serializeCanon(placeNote(make(), { voice: 'leader', bar: 0, cell: 0 }, 28, 4))));
    partial.follower[3][0].content = { kind: 'note', pitch: { step: 0, alter: 0, octave: 3 }, tiedToNext: false };
    expect(parseCanon(partial)).toBeUndefined(); // an answer whose leader note is not written
  });

  it('accepts a changed accidental (an override), and reads old saves of the "Genera" time', () => {
    const changed = damaged((d) => (d.follower[3][0].content.pitch.alter = 1));
    expect(changed?.overrides).toHaveLength(1);
    // saved when the follower was out of date or never generated: derived again, whatever it held
    const old = damaged((d) => ((d.leader[3][0].content.pitch.step = 5), (d.stale = true), (d.generated = true)));
    expect(old).toBeDefined();
    expect(cellAt(old as CanonEditorState, { voice: 'follower', bar: 4, cell: 0 })?.content).toMatchObject({ kind: 'note', pitch: { step: 5, octave: 3 } });
    expect(damaged((d) => ((d.generated = false), (d.stale = false), (d.follower[2][0].content = { kind: 'empty' })))).toBeDefined();
    // up-to-date old saves carry the two flags and still load
    expect(damaged((d) => ((d.generated = true), (d.stale = false)))).toBeDefined();
  });

  it('refuses ties where the editor makes none', () => {
    expect(damaged((d) => (d.leader[1][0].content.tiedToNext = true))).toBeUndefined(); // a tie inside the bar
    const florid = JSON.parse(JSON.stringify(serializeCanon(make())));
    florid.generated = false; // an old save: the follower is derived again, only the ties are in question
    florid.leader[1] = [
      { duration: { numerator: 1, denominator: 2 }, content: { kind: 'note', pitch: { step: 0, alter: 0, octave: 4 }, tiedToNext: false } },
      { duration: { numerator: 1, denominator: 2 }, content: { kind: 'note', pitch: { step: 1, alter: 0, octave: 4 }, tiedToNext: true } },
    ];
    expect(parseCanon(florid)).toBeUndefined(); // the next bar is empty
    florid.leader[2] = [
      { duration: { numerator: 1, denominator: 2 }, content: { kind: 'note', pitch: { step: 2, alter: 0, octave: 4 }, tiedToNext: false } },
      { duration: { numerator: 1, denominator: 2 }, content: { kind: 'empty' } },
    ];
    expect(parseCanon(florid)).toBeUndefined(); // a different pitch
    florid.leader[2][0].content.pitch.step = 1;
    expect(parseCanon(florid)).toBeDefined();
  });
});

function fakeStorage(initial: Record<string, string> = {}): KeyValueStorage & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (name: string) => data[name] ?? null,
    setItem: (name: string, value: string) => {
      data[name] = value;
    },
  } as KeyValueStorage & { data: Record<string, string> };
}

describe('the canon slot', () => {
  it('saves and loads the state', () => {
    const storage = fakeStorage();
    expect(loadCanonWork(storage)).toBeUndefined();
    const state = generated(make());
    expect(saveCanonWork(storage, state)).toBe(true);
    expect(storage.data[CANON_STORAGE_KEY]).toBeDefined();
    expect(loadCanonWork(storage)).toEqual(state);
    expect(cellAt(loadCanonWork(storage) as CanonEditorState, { voice: 'follower', bar: 1, cell: 0 })?.content.kind).toBe('note');
  });

  it('drops a damaged slot, and says when the storage refuses', () => {
    expect(loadCanonWork(fakeStorage({ [CANON_STORAGE_KEY]: '{not json' }))).toBeUndefined();
    expect(loadCanonWork(fakeStorage({ [CANON_STORAGE_KEY]: '{"version":1}' }))).toBeUndefined();
    const refusing = {
      getItem: () => null,
      setItem: () => {
        throw new Error('full');
      },
    } as unknown as KeyValueStorage;
    expect(saveCanonWork(refusing, make())).toBe(false);
  });
});
