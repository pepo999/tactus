import { describe, expect, it } from 'vitest';
import { key, metre, parsePitchClass } from '../../core';
import { generateHarmonyMelody, generateMeasuredMelody, melodyExercise, solveHarmony } from '../../generator';
import { checkHarmony } from '../../rules';
import {
  barCount,
  canSetValue,
  canTie,
  canTieOrnament,
  cellAt,
  clearCell,
  counterpointVoices,
  createEditor,
  eventIndexOf,
  placeNote,
  placeNoteWithValue,
  setValue,
  stripOrnaments,
  toExercise,
  toggleTie,
  withOrnaments,
  writeVoice,
  type CellRef,
  type EditorState,
} from './model';
import { parseEditorState, serializeEditor } from './serialize';

const tonality = key(parsePitchClass('C'), 'major');
const melody = generateMeasuredMelody(tonality, 0, 3, { metre: metre(4) })!;
const base = (ornaments: boolean): EditorState => createEditor(melodyExercise(melody), 1, { voices: 4, cantusVoice: 0, keepRegister: true, ...(ornaments ? { ornaments: true as const } : {}) });
const voice = 3; // the bass
const ref = (bar: number, cell = 0): CellRef => ({ voice, bar, cell });
const roundTrip = (state: EditorState) => parseEditorState(JSON.parse(JSON.stringify(serializeEditor(state))));
const C4 = 4 * 7;

describe('the value palette of Armonia with decorations', () => {
  it('is off by default: no values, no ties, as before', () => {
    let state = base(false);
    state = placeNote(state, ref(0), C4);
    expect(canSetValue(state, ref(0), 1)).toBe(false);
    expect(canTie(state, ref(0))).toBe(false);
    expect(state.ornaments).toBeUndefined();
  });

  it('allows a crotchet or a quaver in every beat but not in the final bar', () => {
    const state = base(true);
    expect(canSetValue(state, ref(0), 2)).toBe(true);
    expect(canSetValue(state, ref(0), 1)).toBe(true);
    expect(canSetValue(state, ref(0), 4)).toBe(false);
    expect(canSetValue(state, ref(barCount(state) - 1), 1)).toBe(false);
    expect(canSetValue(state, ref(barCount(state) - 1), 2)).toBe(false);
  });

  it('a quaver frees the second half of the beat as an empty cell, and a crotchet takes it back', () => {
    let state = placeNoteWithValue(base(true), ref(1), C4, 1);
    expect(state.tracks[2]?.[1]?.map((cell) => cell.content.kind)).toEqual(['note', 'empty']);
    state = placeNoteWithValue(state, ref(1, 1), C4 + 1, 1);
    expect(state.tracks[2]?.[1]?.map((cell) => cell.content.kind)).toEqual(['note', 'note']);
    state = setValue(state, ref(1), 2); // a crotchet overwrites the second quaver
    expect(state.tracks[2]?.[1]?.map((cell) => cell.content.kind)).toEqual(['note']);
    state = clearCell(placeNoteWithValue(base(true), ref(1), C4, 1), ref(1));
    expect(state.tracks[2]?.[1]).toHaveLength(1); // two empty quavers become an empty beat again
  });

  it('puts a note of the chosen value, falling back on the length of the empty cell', () => {
    let state = placeNoteWithValue(base(true), ref(1), C4, 1);
    state = placeNoteWithValue(state, ref(1, 1), C4 + 2, 2); // a crotchet does not fit the second half
    expect(state.tracks[2]?.[1]?.map((cell) => cell.duration.denominator)).toEqual([8, 8]);
  });
});

describe('ties between beats', () => {
  it('ties the last cell of a beat into the next, which takes the same pitch', () => {
    let state = placeNote(base(true), ref(1), C4 + 1);
    expect(canTieOrnament(state, ref(1))).toBe(true);
    state = toggleTie(state, ref(1));
    expect(cellAt(state, ref(1))?.content).toMatchObject({ kind: 'note', tiedToNext: true });
    expect(cellAt(state, ref(2))?.content).toMatchObject({ kind: 'note', pitch: { octave: 4, step: 1 }, tiedToNext: false });
    expect(toExercise(state)).toBeUndefined(); // the rest is still empty
  });

  it('moves a whole tie with its pitch and cuts it when the second note is cleared', () => {
    let state = toggleTie(placeNote(base(true), ref(1), C4 + 1), ref(1));
    state = placeNote(state, ref(2), C4 + 3);
    expect(cellAt(state, ref(1))?.content).toMatchObject({ pitch: { step: 3 } });
    state = clearCell(state, ref(2));
    expect(cellAt(state, ref(1))?.content).toMatchObject({ kind: 'note', tiedToNext: false });
  });

  it('refuses a tie from the first quaver of a beat, from the final bar, and an empty cell', () => {
    let state = placeNoteWithValue(base(true), ref(1), C4, 1);
    expect(canTie(state, ref(1, 0))).toBe(false);
    expect(canTie(state, ref(barCount(state) - 1))).toBe(false);
    expect(canTie(base(true), ref(1))).toBe(false);
    state = placeNoteWithValue(state, ref(1, 1), C4, 1);
    expect(canTie(state, ref(1, 1))).toBe(true);
  });

  it('allows a tie into the final bar and a chain over several beats', () => {
    let state = base(true);
    const last = barCount(state) - 1;
    state = toggleTie(placeNote(state, ref(last - 1), C4), ref(last - 1));
    expect(cellAt(state, ref(last))?.content).toMatchObject({ kind: 'note', tiedToNext: false });
    state = toggleTie(placeNote(state, ref(1), C4), ref(1));
    state = toggleTie(state, ref(2));
    expect(cellAt(state, ref(3))?.content.kind).toBe('note');
    // a note in a tie keeps its value until it is untied
    expect(canSetValue(state, ref(2), 1)).toBe(false);
  });

  it('changing a beat so that its tied-in note disappears cuts the tie', () => {
    let state = toggleTie(placeNote(base(true), ref(1), C4), ref(1));
    state = placeNoteWithValue(clearCell(state, ref(2)), ref(2), C4, 1);
    expect(cellAt(state, ref(1))?.content).toMatchObject({ tiedToNext: false });
  });
});

describe('switching the decorations off', () => {
  it('keeps the note on each beat, joins the beat, drops the ties', () => {
    let state = placeNoteWithValue(base(true), ref(1), C4, 1);
    state = placeNoteWithValue(state, ref(1, 1), C4 + 2, 1);
    state = toggleTie(placeNote(state, ref(2), C4 + 4), ref(2));
    const plain = withOrnaments(state, false);
    expect(plain.ornaments).toBeUndefined();
    expect(plain.tracks[2]?.[1]).toEqual([{ duration: expect.objectContaining({ numerator: 1, denominator: 4 }), content: { kind: 'note', pitch: { step: 0, alter: 0, octave: 4 }, tiedToNext: false } }]);
    expect(cellAt(plain, ref(2))?.content).toMatchObject({ tiedToNext: false });
    expect(cellAt(plain, ref(3))?.content).toMatchObject({ pitch: { step: 4 }, tiedToNext: false });
    expect(counterpointVoices(plain).every((v) => plain.tracks.every((t) => t.every((cells, bar) => cells.length === 1 || bar < 0)))).toBe(true);
  });

  it('is undone by going back to the state before (the screen records it in the history)', () => {
    const decorated = placeNoteWithValue(base(true), ref(1), C4, 1);
    const plain = withOrnaments(decorated, false);
    expect(decorated.tracks[2]?.[1]).toHaveLength(2); // the history keeps the state as it was
    expect(plain).not.toBe(decorated);
    expect(withOrnaments(plain, true).ornaments).toBe(true);
    expect(withOrnaments(plain, true).tracks).toEqual(plain.tracks); // switching on changes nothing on the page
  });

  it('changes nothing without real measures', () => {
    const old = createEditor(melodyExercise(generateHarmonyMelody(tonality, 0, 5)!), 1, { voices: 4, cantusVoice: 0, keepRegister: true });
    expect(withOrnaments(old, true)).toBe(old);
  });
});

describe('saving the decorations', () => {
  it('comes back identical, with quavers and ties', () => {
    let state = placeNoteWithValue(base(true), ref(1), C4, 1);
    state = placeNoteWithValue(state, ref(1, 1), C4 + 1, 1);
    state = toggleTie(placeNote(state, ref(2), C4 + 4), ref(2));
    const back = roundTrip(state);
    expect(back).toEqual(state);
    expect(back?.ornaments).toBe(true);
  });

  it('writes a plain solution and a decorated one the same way', () => {
    const solved = solveHarmony({ melody });
    expect(solved).toBeDefined();
    let state = base(true);
    for (const v of counterpointVoices(state)) state = writeVoice(state, solved!.exercise.voices[v] as never, v);
    expect(roundTrip(state)).toEqual(state);
    expect(checkHarmony(toExercise(state)!, { ornaments: true }).filter((v) => v.severity === 'error')).toEqual([]);
  });

  it('does not write the flag for a plain exercise, and an old save loads', () => {
    const saved = serializeEditor(base(false));
    expect('ornaments' in saved).toBe(false);
    expect(parseEditorState(JSON.parse(JSON.stringify(saved)))).toEqual(base(false));
  });

  it('drops a damaged ornamented save', () => {
    const plain = JSON.parse(JSON.stringify(serializeEditor(base(true)))) as Record<string, any>;
    expect(parseEditorState({ ...plain, ornaments: 'yes' })).toBeUndefined();
    expect(parseEditorState({ ...plain, species: 2 })).toBeUndefined();
    expect(parseEditorState({ ...plain, metre: undefined })).toBeUndefined();
    const bad = (change: (tracks: any[][][]) => void) => {
      const copy = JSON.parse(JSON.stringify(plain)) as Record<string, any>;
      change(copy.tracks);
      return parseEditorState(copy);
    };
    // a beat of three cells, a minim in a beat, a rest, the final bar split
    const note = (octave: number) => ({ duration: { numerator: 1, denominator: 8 }, content: { kind: 'note', pitch: { step: 0, alter: 0, octave }, tiedToNext: false } });
    expect(bad((t) => (t[0]![1] = [note(4), note(4), note(4)] as never))).toBeUndefined();
    expect(bad((t) => (t[0]![1]![0]!.duration = { numerator: 1, denominator: 2 } as never))).toBeUndefined();
    expect(bad((t) => (t[0]![1]![0]!.content = { kind: 'rest' } as never))).toBeUndefined();
    expect(bad((t) => (t[0]![t[0]!.length - 1] = [note(4), note(4)] as never))).toBeUndefined();
    // a tie into an empty cell, and a tie between different pitches
    expect(bad((t) => (t[0]![1]![0]!.content = { kind: 'note', pitch: { step: 0, alter: 0, octave: 4 }, tiedToNext: true } as never))).toBeUndefined();
    expect(
      bad((t) => {
        t[0]![1]![0]!.content = { kind: 'note', pitch: { step: 0, alter: 0, octave: 4 }, tiedToNext: true } as never;
        t[0]![2]![0]!.content = { kind: 'note', pitch: { step: 1, alter: 0, octave: 4 }, tiedToNext: false } as never;
      }),
    ).toBeUndefined();
    // a tie out of the final bar
    expect(bad((t) => (t[0]![t[0]!.length - 1]![0]!.content = { kind: 'note', pitch: { step: 0, alter: 0, octave: 4 }, tiedToNext: true } as never))).toBeUndefined();
  });

  it('refuses decorations in a counterpoint exercise or one without measures', () => {
    const saved = JSON.parse(JSON.stringify(serializeEditor(base(true)))) as Record<string, any>;
    expect(parseEditorState({ ...saved, voices: 3, cantusVoice: 0 })).toBeUndefined();
  });

  it('stripOrnaments of a plain state is the same shape', () => {
    const plain = base(false);
    expect(stripOrnaments(plain).tracks).toEqual(plain.tracks);
    expect(eventIndexOf(plain, ref(2))).toBe(2);
  });
});
