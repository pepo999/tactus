import { describe, expect, it } from 'vitest';
import { cantusFirmus, exercise, key, parseEvents, parsePitchClass, type Exercise, type Species } from '../../core';
import { checkExercise, scoreExercise } from '../../rules';
import { counterpoint } from '../../core';
import { cellAt, counterpointVoices, createEditor, setAccidental, isComplete, isFixedRest, placeNote, placeNoteWithValue, speciesOfVoice, toExercise, writeVoice } from './model';
import { parseEditorState, serializeEditor } from './serialize';

const cantus: Exercise = exercise({
  tonality: key(parsePitchClass('C'), 'major'),
  voices: [cantusFirmus(parseEvents('C3:1 A2:1 G2:1 E3:1 D3:1 F3:1 E3:1 D3:1 C3:1'))],
  source: { kind: 'generated', seed: 1 },
});
const mixed: Species[] = [3, 2, 1];
const arrangement = { voices: 3 as const, cantusVoice: 2, active: 0, style: 'tonal' as const, mixed };

describe('mixed species in the editor', () => {
  it('gives each voice its own species and its own bar shape, and a fixed opening rest to every voice that moves', () => {
    const state = createEditor(cantus, 3, arrangement);
    expect(counterpointVoices(state)).toEqual([0, 1]);
    expect(speciesOfVoice(state, 0)).toBe(3);
    expect(speciesOfVoice(state, 1)).toBe(2);
    expect(state.tracks[0]?.[0]).toHaveLength(4);
    expect(state.tracks[1]?.[0]).toHaveLength(2);
    expect(isFixedRest(state, { voice: 0, bar: 0, cell: 0 })).toBe(true);
    expect(isFixedRest(state, { voice: 1, bar: 0, cell: 0 })).toBe(true);
    expect(state.tracks[0]?.[0]?.[0]?.content.kind).toBe('rest');
    expect(state.tracks[1]?.[0]?.[0]?.content.kind).toBe('rest');
  });

  it('is saved and read back, and a damaged list is refused', () => {
    const state = placeNote(createEditor(cantus, 3, arrangement), { voice: 1, bar: 1, cell: 0 }, 30);
    const saved = JSON.parse(JSON.stringify(serializeEditor(state)));
    expect(parseEditorState(saved)).toEqual(state);
    expect(parseEditorState({ ...saved, mixed: [3, 1, 1] })).toBeUndefined();
    expect(parseEditorState({ ...saved, mixed: [3, 2] })).toBeUndefined();
    expect(parseEditorState({ ...saved, mixed: [3, 2, 2] })).toBeUndefined();
  });

  it('makes an exercise the mixed rule book can judge once complete', () => {
    let state = createEditor(cantus, 3, arrangement);
    expect(toExercise(state)).toBeUndefined();
    const top = parseEvents('R:1/4 E4:1/4 F4:1/4 G4:1/4 ' + 'E4:1/4 F4:1/4 G4:1/4 A4:1/4 '.repeat(7) + 'G4:1');
    const middle = parseEvents('R:1/2 G3:1/2 ' + 'A3:1/2 C4:1/2 '.repeat(7) + 'C4:1');
    state = writeVoice(state, counterpoint(3, top), 0);
    state = writeVoice(state, counterpoint(2, middle), 1);
    expect(isComplete(state)).toBe(true);
    const made = toExercise(state);
    expect(made).toBeDefined();
    const violations = checkExercise(made as Exercise, 'tonal');
    expect(violations.length).toBeGreaterThan(0); // an arbitrary pair of lines is not a good exercise
    expect(() => scoreExercise(made as Exercise, violations)).not.toThrow();
  });
});

describe('modulation saved with the exercise', () => {
  const home = key(parsePitchClass('C'), 'major');
  const withSections = (sections: { bar: number; tonality: ReturnType<typeof key> }[]): Exercise =>
    exercise({ tonality: home, voices: cantus.voices, source: cantus.source, sections });
  const g = key(parsePitchClass('G'), 'major');

  it('keeps the key sections through saving, and through making the exercise', () => {
    const modulating = withSections([{ bar: 0, tonality: home }, { bar: 3, tonality: g }, { bar: 6, tonality: home }]);
    const state = createEditor(modulating, 1, { voices: 2, cantusVoice: 1, style: 'tonal' });
    const saved = JSON.parse(JSON.stringify(serializeEditor(state)));
    expect(saved.sections).toHaveLength(3);
    expect(parseEditorState(saved)).toEqual(state);
    expect(state.cantus.sections).toHaveLength(3);
  });

  it('refuses sections that are not related keys, or that are saved in a modal exercise', () => {
    const state = createEditor(withSections([{ bar: 0, tonality: home }, { bar: 3, tonality: g }]), 1, { voices: 2, cantusVoice: 1, style: 'tonal' });
    const saved = JSON.parse(JSON.stringify(serializeEditor(state)));
    const far = { bar: 3, tonality: { kind: 'key', scale: 'major', tonic: { step: 3, alter: 1 } } };
    expect(parseEditorState({ ...saved, sections: [saved.sections[0], far] })).toBeUndefined();
    const { style: _s, ...modal } = saved;
    expect(parseEditorState(modal)).toBeUndefined();
  });

  it('spells a tapped note in the key of its bar', () => {
    const modulating = withSections([{ bar: 0, tonality: home }, { bar: 3, tonality: g }, { bar: 6, tonality: home }]);
    const state = createEditor(modulating, 1, { voices: 2, cantusVoice: 1, style: 'tonal' });
    const F = 4 * 7 + 3; // the F of the fourth octave on the staff
    const alterAt = (bar: number) => {
      const content = cellAt(placeNote(state, { bar, cell: 0 }, F), { bar, cell: 0 })?.content;
      return content?.kind === 'note' ? content.pitch.alter : undefined;
    };
    expect(alterAt(1)).toBe(0); // F in C major
    expect(alterAt(4)).toBe(1); // F sharp in G major
    expect(alterAt(7)).toBe(0); // back in C major
    // the sharp button switches between the sign and the key's own note, per bar
    const placed = placeNote(state, { bar: 4, cell: 0 }, F);
    const natural = setAccidental(placed, { bar: 4, cell: 0 }, 'natural');
    expect((cellAt(natural, { bar: 4, cell: 0 })?.content as { pitch: { alter: number } }).pitch.alter).toBe(0);
    expect((cellAt(setAccidental(natural, { bar: 4, cell: 0 }, 'sharp'), { bar: 4, cell: 0 })?.content as { pitch: { alter: number } }).pitch.alter).toBe(1);
  });
});

describe('a semibreve in a florid voice', () => {
  const state = (species: Species[]) => createEditor(cantus, 5, { ...arrangement, mixed: species });
  it('is offered with two florid voices only, and saved', () => {
    const ref = { voice: 0, bar: 2, cell: 0 };
    // one florid voice: a shorter value is written instead
    expect(placeNoteWithValue(state([5, 2, 1]), ref, 35, 8).tracks[0]?.[2]?.length).toBeGreaterThan(1);
    const written = placeNoteWithValue(state([5, 5, 1]), ref, 35, 8);
    expect(written.tracks[0]?.[2]).toHaveLength(1);
    expect(written.tracks[0]?.[2]?.[0]?.content.kind).toBe('note');
    expect(parseEditorState(JSON.parse(JSON.stringify(serializeEditor(written))))).toEqual(written);
  });
});
