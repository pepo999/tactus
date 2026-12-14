import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, duration, exercise, key, note, parsePitch, parsePitchClass, rest } from '../../core';
import { canRest, cellAt, clearCell, createEditor, filledCount, placeNote, writeVoice, type CellRef, type EditorState } from './model';
import { parseEditorState, serializeEditor } from './serialize';

const cantus = exercise({
  tonality: key(parsePitchClass('C'), 'major'),
  voices: [cantusFirmus('C4 D4 E4 F4 E4 D4 C4'.split(' ').map((name) => note(parsePitch(name), duration(1, 1))))],
  source: { kind: 'generated', seed: 1 },
});
const first: CellRef = { voice: 0, bar: 0, cell: 0 };
const make = (species: 2 | 3 | 4 | 5, style?: 'tonal'): EditorState =>
  createEditor(cantus, species, { voices: 2, cantusVoice: 1, ...(style ? { style } : {}) });
const kind = (state: EditorState) => cellAt(state, first)?.content.kind;

describe('the opening rest of the tonal second, third and fourth species', () => {
  it('is on the sheet from the start and cannot be changed', () => {
    for (const species of [2, 3, 4] as const) {
      const state = make(species, 'tonal');
      expect(kind(state)).toBe('rest');
      expect(filledCount(state)).toBe(0);
      expect(canRest(state, first)).toBe(false);
      expect(placeNote(state, first, 35)).toBe(state);
      expect(clearCell(state, first)).toEqual(state);
    }
  });

  it('is not forced in the modal setting nor in the florid species', () => {
    expect(kind(make(2))).toBe('empty');
    expect(kind(make(5, 'tonal'))).toBe('empty');
  });

  it('is put back in a saved exercise that had a note there', () => {
    const saved = JSON.parse(JSON.stringify(serializeEditor(make(2, 'tonal'))));
    saved.tracks[0][0][0].content = { kind: 'note', pitch: { step: 0, alter: 0, octave: 5 }, tiedToNext: false };
    expect(kind(parseEditorState(saved)!)).toBe('rest');
  });

  it('stays when a solution is written', () => {
    const written = writeVoice(make(2, 'tonal'), counterpoint(2, [rest(duration(1, 2))]), 0);
    expect(kind(written)).toBe('rest');
  });
});
