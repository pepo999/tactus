import { describe, expect, it } from 'vitest';
import { key, metre, parsePitchClass } from '../../core';
import { generateMeasuredMelody, melodyExercise } from '../../generator';
import { buildNotation, metreOptions } from '../notation/model';
import { canHold, canWriteUnits, cellAt, clearHeld, createEditor, heldCells, holdNote, joinRepeated, notationEvents, placeHeld, placeNote, writtenUnits, type CellRef, withOrnaments, withUnits, type EditorState } from './model';
import { parseEditorState, serializeEditor } from './serialize';

const C4 = 4 * 7;
const at = (bar: number, voice = 2): CellRef => ({ bar, cell: 0, voice });
function base(beats: 3 | 4, upbeat = 0): EditorState {
  const melody = generateMeasuredMelody(key(parsePitchClass('C'), 'major'), 0, 3, { metre: metre(beats, upbeat) })!;
  return createEditor(melodyExercise(melody), 1, { voices: 4, cantusVoice: 0, keepRegister: true });
}

describe('long notes of the written voices in Armonia', () => {
  it('writes a minim, a dotted minim and a semibreve in 4/4, inside the bar', () => {
    const state = base(4);
    for (const beats of [2, 3, 4]) {
      const held = placeHeld(state, at(0), C4, beats * 2);
      expect(writtenUnits(held, at(0))).toBe(beats * 2);
      expect(heldCells(held, at(1)).map((ref) => ref.bar)).toEqual(Array.from({ length: beats }, (_, i) => i));
    }
    expect(canHold(state, at(3), 2)).toBe(false); // over the bar line
    expect(canHold(state, at(1), 4)).toBe(false);
  });

  it('writes minims on beats 1 and 2 of 3/4, and a dotted minim', () => {
    const state = base(3);
    expect([canHold(state, at(0), 2), canHold(state, at(1), 2), canHold(state, at(2), 2), canHold(state, at(0), 3), canHold(state, at(0), 4)]).toEqual([true, true, false, true, false]);
    const held = holdNote(placeNote(state, at(1), C4), at(1), 2);
    const drawn = buildNotation([{ events: notationEvents(held, 2), clef: 'bass' }], held.cantus.tonality, metreOptions(metre(3)));
    expect(JSON.stringify(drawn)).toContain('"h"');
  });

  it('shortens and deletes a held note, and moves it as one', () => {
    const held = placeHeld(base(4), at(0), C4, 6);
    const moved = placeNote(held, at(0), C4 + 1);
    expect([0, 1, 2].map((bar) => (cellAt(moved, at(bar))?.content as { pitch: { step: number } }).pitch.step)).toEqual([1, 1, 1]);
    const short = holdNote(held, at(0), 1);
    expect([0, 1, 2].map((bar) => cellAt(short, at(bar))?.content.kind)).toEqual(['note', 'empty', 'empty']);
    expect(cellAt(short, at(0))?.content).toMatchObject({ tiedToNext: false });
    const cleared = clearHeld(held, at(1));
    expect([0, 1, 2].map((bar) => cellAt(cleared, at(bar))?.content.kind)).toEqual(['empty', 'empty', 'empty']);
  });

  it('joins the repeated notes of a solution inside a bar', () => {
    let state = base(4);
    for (const bar of [0, 1, 2, 3, 4]) state = placeNote(state, at(bar), C4);
    const joined = joinRepeated(state);
    expect(writtenUnits(joined, at(0))).toBe(8);
    expect(heldCells(joined, at(4)).map((ref) => ref.bar)).toEqual([4]);
  });

  describe('the dotted crotchet', () => {
    const free = (beats: 3 | 4 = 4) => withOrnaments(base(beats));
    const dotted = () => placeHeld(free(), at(0), C4, 3);
    const quaver: CellRef = { bar: 1, cell: 1, voice: 2 };

    it('takes a beat and the first quaver of the next one, inside the bar', () => {
      expect(writtenUnits(dotted(), at(0))).toBe(3);
      expect(heldCells(dotted(), at(1))).toEqual([at(0), at(1)]);
      expect([0, 1, 2, 3].map((bar) => canWriteUnits(free(), at(bar), 3))).toEqual([true, true, true, false]);
      expect([0, 1, 2].map((bar) => canWriteUnits(free(3), at(bar), 3))).toEqual([true, true, false]);
      expect(canWriteUnits(base(4), at(0), 3)).toBe(false); // an exercise without quavers
    });

    it('is drawn as one note, followed by a quaver', () => {
      const state = placeHeld(dotted(), quaver, C4 + 1, 2); // only a quaver fits there
      expect(writtenUnits(state, quaver)).toBe(1);
      const drawn = buildNotation([{ events: notationEvents(state, 2), clef: 'bass' }], state.cantus.tonality, metreOptions(metre(4)));
      const items = drawn.voices[0]!.measures[0]!;
      expect(items.slice(0, 2).map((item) => [item.code, item.dots ?? 0, item.tiedToNext ?? false])).toEqual([['q', 1, false], ['8', 0, false]]);
      expect(items[0]?.covers).toEqual([0, 1]);
    });

    it('gets and loses its dot, and keeps the quaver after it when it is shortened', () => {
      const state = placeHeld(dotted(), quaver, C4 + 1, 1);
      const short = withUnits(state, at(0), 2);
      expect(writtenUnits(short, at(0))).toBe(2);
      expect(cellAt(short, at(1))?.content.kind).toBe('empty');
      expect(cellAt(short, quaver)?.content).toMatchObject({ pitch: { step: 1 } });
      expect(withUnits(short, at(0), 3)).toEqual(state);
      expect(writtenUnits(withUnits(state, at(0), 4), at(0))).toBe(4);
      expect(writtenUnits(withUnits(state, at(0), 1), at(0))).toBe(1);
      expect(withUnits(dotted(), at(0), 2)).toEqual(placeNote(free(), at(0), C4)); // the empty beat is whole again
    });

    it('moves and is deleted as one note', () => {
      const moved = placeNote(dotted(), at(0), C4 + 1);
      expect([at(0), at(1)].map((ref) => cellAt(moved, ref)?.content)).toMatchObject([{ pitch: { step: 1 } }, { pitch: { step: 1 } }]);
      expect(clearHeld(dotted(), at(1))).toEqual(free());
    });

    it('is saved and read back', () => {
      expect(parseEditorState(serializeEditor(dotted()))).toEqual(dotted());
    });
  });

  it('is saved and read back', () => {
    const held = placeHeld(base(3), at(0), C4, 6);
    const again = parseEditorState(serializeEditor(held));
    expect(again?.tracks).toEqual(held.tracks);
  });
});
