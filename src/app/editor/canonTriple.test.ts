import { describe, expect, it } from 'vitest';
import { barLength, canonLayoutN, durationEquals, duration, key, parsePitchClass, addDurations, type CanonSpec } from '../../core';
import { checkExercise } from '../../rules';
import { buildNotation } from '../notation/model';
import {
  canCheck, canonNotationEvents, canRest, canSetValue, canTie, cellAt, isComplete, isWritable, newCanonState, placeNote, playbackVoices, repeatedBars, setRest, setSpec, setValue, toExercise, toggleTie, voicesOf,
  type CanonCellRef, type CanonEditorState, type CanonVoice,
} from './canon';
import { applyChoice, CANON_TYPES, DEFAULT_CANON3_SPEC, DEFAULT_CANON4_SPEC, DEFAULT_CANON_SPEC, offeredValues, typeOf, valueOf } from './canonChoices';
import { unitsOfCell } from './model';
import { parseCanon, serializeCanon } from './serializeCanon';

const C = key(parsePitchClass('C'), 'major');
const inThree = (spec: CanonSpec): CanonSpec => applyChoice(spec, 'metre', '3/4') as CanonSpec;
const LEADER = (bar: number, cell: number): CanonCellRef => ({ voice: 'leader', bar, cell });
const trackOf = (state: CanonEditorState, voice: CanonVoice) => (voice === 'leader' ? state.leader : voice === 'follower' ? state.follower : state.more[voice === 'follower2' ? 0 : 1]!);

/** A small repeatable random generator. */
function dice(seed: number): (sides: number) => number {
  let a = seed;
  return (sides) => {
    a = (a * 1103515245 + 12345) % 2147483648;
    return Math.floor((a / 2147483648) * sides);
  };
}

/** Fills every cell the user may write with random notes, values, rests and ties. */
function scribble(state: CanonEditorState, seed: number): CanonEditorState {
  const roll = dice(seed);
  let now = state;
  for (const voice of voicesOf(state.spec)) {
    for (let bar = 0; bar < state.spec.bars; bar++) {
      for (let cell = 0; cell < (trackOf(now, voice)[bar]?.length ?? 0); cell++) {
        const ref = { voice, bar, cell };
        if (!isWritable(now, ref) || cellAt(now, ref)?.content.kind !== 'empty') continue;
        const values = [8, 6, 4, 3, 2, 1].filter((units) => canSetValue(now, ref, units));
        if (roll(8) === 0 && canRest(now, ref, 2)) now = setRest(now, ref, 2);
        else now = placeNote(now, ref, 28 + roll(6), values[roll(values.length)] ?? 2);
        if (cellAt(now, ref)?.content.kind === 'empty') now = placeNote(now, ref, 30, unitsOfCell(cellAt(now, ref)!));
        if (roll(3) === 0 && canTie(now, ref)) now = toggleTie(now, ref);
      }
    }
  }
  return now;
}

const SETUPS: [string, CanonSpec][] = [
  ...CANON_TYPES.map((type): [string, CanonSpec] => [type, applyChoice(inThree(DEFAULT_CANON_SPEC), 'type', type) as CanonSpec]),
  ['retrograde by two bars', applyChoice(applyChoice(inThree(DEFAULT_CANON_SPEC), 'type', 'retrograde') as CanonSpec, 'unit', 2) as CanonSpec],
  ['infinite in four', applyChoice(DEFAULT_CANON_SPEC, 'infinite', 'yes') as CanonSpec],
  ['infinite', applyChoice(inThree(DEFAULT_CANON_SPEC), 'infinite', 'yes') as CanonSpec],
  ['three voices', inThree(DEFAULT_CANON3_SPEC)],
  ['four voices', inThree(DEFAULT_CANON4_SPEC)],
];

const TRIPLE = SETUPS.filter(([, spec]) => spec.metre);

describe('the canon in 3/4', () => {
  it('is a choice for two, three and four voices, and keeps the entries in bars', () => {
    for (const spec of [DEFAULT_CANON_SPEC, DEFAULT_CANON3_SPEC, DEFAULT_CANON4_SPEC]) {
      expect(offeredValues(spec, 'metre')).toEqual(['4/4', '3/4']);
      expect(valueOf(spec, 'metre')).toBe('4/4');
      const triple = inThree(spec);
      expect(triple.delay / 6).toBe(spec.delay / 8);
      expect(applyChoice(triple, 'metre', '4/4')).toEqual(spec);
    }
  });

  it.each(TRIPLE)('every value offered has a layout and stays in three: %s', (_name, spec) => {
    expect(canonLayoutN(spec)).toBeDefined();
    for (const field of ['type', 'infinite', 'transposition', 'bars', 'coda', 'place', 'axis', 'delay', 'delay2', 'delay3', 'unit'] as const) {
      for (const value of offeredValues(spec, field)) {
        const next = applyChoice(spec, field, value);
        expect(next && canonLayoutN(next), `${field} ${value}`).toBeDefined();
        expect(next?.metre).toBe('3/4');
      }
    }
  });

  it('keeps the type of each setup', () => {
    for (const type of CANON_TYPES) expect(typeOf(applyChoice(inThree(DEFAULT_CANON_SPEC), 'type', type) as CanonSpec)).toBe(type);
  });

  it('is not offered with a cantus firmus, and adding one goes back to 4/4', () => {
    const withCantus = applyChoice(inThree(DEFAULT_CANON3_SPEC), 'withCantus', 'yes') as CanonSpec;
    expect(withCantus.metre).toBeUndefined();
    expect(canonLayoutN(withCantus)).toBeDefined();
    expect(offeredValues(withCantus, 'metre')).toEqual([]);
  });

  it.each(SETUPS)('whatever is written is a well-formed canon and comes back from the saved work: %s', (_name, spec) => {
    for (let seed = 1; seed <= 12; seed++) {
      const state = scribble(newCanonState(spec, C, seed) as CanonEditorState, seed * 7919);
      expect(state.leader.every((cells) => cells.reduce((sum, cell) => sum + unitsOfCell(cell), 0) === barLength(spec))).toBe(true);
      const saved = parseCanon(JSON.parse(JSON.stringify(serializeCanon(state))));
      expect(saved, `seed ${seed}`).toEqual(state);
      const { voices } = playbackVoices(state, false);
      for (const voice of voices) {
        const length = voice.events.map((event) => event.duration).reduce((a, b) => addDurations(a, b));
        expect(durationEquals(length, duration(spec.bars * barLength(spec), 8))).toBe(true);
      }
      buildNotation(voicesOf(spec).map((voice) => ({ events: canonNotationEvents(state, voice) })), C, { measureLength: duration(barLength(spec), 8), numberMeasures: true });
      if (state.issue) continue; // a quaver in a diminution
      expect(isComplete(state)).toBe(true);
      expect(canCheck(state)).toBe(true);
      const found = checkExercise(toExercise(state)!, 'tonal');
      // the rhythm the editor lets through is one the rules accept; where a rest stands is the rules' business
      expect(found.filter((v) => v.ruleId === 'canonStructure').map((v) => v.params.reason).filter((r) => r !== 'leaderRest' && r !== 'cadenceRest')).toEqual([]);
    }
  });

  it('writes the values of a bar of three', () => {
    const state = newCanonState(inThree(DEFAULT_CANON_SPEC), C, 1) as CanonEditorState;
    expect(barLength(state.spec)).toBe(6);
    expect([8, 6, 4, 3, 2, 1].filter((units) => canSetValue(state, LEADER(0, 0), units))).toEqual([6, 4, 3, 2, 1]);
    const dotted = placeNote(state, LEADER(0, 0), 30, 3);
    expect(dotted.leader[0]!.map(unitsOfCell)[0]).toBe(3);
    // after a dotted crotchet only its quaver fits
    expect([6, 4, 3, 2, 1].filter((units) => canSetValue(dotted, LEADER(0, 1), units))).toEqual([1]);
    expect(dotted.follower[1]!.map(unitsOfCell)[0]).toBe(3);
    // the last bar is one dotted minim
    expect([6, 4, 3, 2, 1].filter((units) => canSetValue(state, LEADER(9, 0), units))).toEqual([6]);
    // a whole bar of rest, and a crotchet rest
    expect(setRest(state, LEADER(0, 0), 6).leader[0]!.map(unitsOfCell)).toEqual([6]);
    expect(unitsOfCell(setRest(state, LEADER(0, 0), 4).leader[0]![0]!)).toBe(2);
  });

  it('changing the metre empties the sheet, and other choices keep it', () => {
    const state = placeNote(newCanonState(DEFAULT_CANON_SPEC, C, 1) as CanonEditorState, LEADER(0, 0), 30, 4);
    const triple = setSpec(state, inThree(state.spec)) as CanonEditorState;
    expect(triple.leader.flat().every((cell) => cell.content.kind === 'empty')).toBe(true);
    const note = placeNote(triple, LEADER(0, 0), 30, 4);
    expect(cellAt(setSpec(note, { interval: -4 }) as CanonEditorState, LEADER(0, 0))?.content.kind).toBe('note');
  });

  it('repeats whole bars when it is infinite', () => {
    const state = newCanonState(applyChoice(inThree(DEFAULT_CANON_SPEC), 'infinite', 'yes') as CanonSpec, C, 1) as CanonEditorState;
    expect(repeatedBars(state)).toEqual({ from: 1, to: 10 });
  });
});

describe('the dotted minim of a canon in four', () => {
  it('is written, answered and saved', () => {
    const state = setValue(placeNote(newCanonState(DEFAULT_CANON_SPEC, C, 1) as CanonEditorState, LEADER(0, 0), 30, 4), LEADER(0, 0), 6);
    expect(state.leader[0]!.map(unitsOfCell)).toEqual([6, 2]);
    expect(state.follower[1]!.map(unitsOfCell)[0]).toBe(6);
    expect(parseCanon(JSON.parse(JSON.stringify(serializeCanon(state))))).toEqual(state);
  });

  it('a canon that enters inside a bar comes back too, ties of the answer included', () => {
    for (const delay of [4, 12]) {
      for (let seed = 1; seed <= 8; seed++) {
        const roll = dice(seed);
        let state = newCanonState({ ...DEFAULT_CANON_SPEC, delay }, C, seed) as CanonEditorState;
        for (let bar = 0; bar < 7; bar++) for (let cell = 0; cell < state.leader[bar]!.length; cell++) if (cellAt(state, LEADER(bar, cell))?.content.kind === 'empty') state = placeNote(state, LEADER(bar, cell), 28 + roll(6), [8, 6, 4, 2][roll(4)] as number);
        expect(parseCanon(JSON.parse(JSON.stringify(serializeCanon(state))))).toEqual(state);
      }
    }
  });
});
