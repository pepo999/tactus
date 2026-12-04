import { describe, expect, it } from 'vitest';
import { cantusFirmus, exercise, modal, parseEvents, type Exercise, type Species } from '../../core';
import { solveMulti, solveSpecies1, solveSpecies2, solveSpecies3, solveSpecies4, solveSpecies5 } from '../../generator';
import { counterpointVoices, createEditor, placeNote, placeNoteWithValue, writeVoice, type EditorState } from './model';
import { parseEditorState, serializeEditor } from './serialize';

const cantus: Exercise = exercise({
  tonality: modal('dorian'),
  voices: [cantusFirmus(parseEvents('D4:1 F4:1 E4:1 D4:1 G4:1 F4:1 A4:1 G4:1 F4:1 E4:1 D4:1'))],
  source: { kind: 'generated', seed: 4 },
});
const roundTrip = (state: EditorState) => parseEditorState(JSON.parse(JSON.stringify(serializeEditor(state))));

describe('saving an editor state', () => {
  it('comes back identical after JSON, empty or half written', () => {
    const empty = createEditor(cantus, 1, 'above');
    expect(roundTrip(empty)).toEqual(empty);
    const some = placeNote(empty, { bar: 2, cell: 0 }, 30);
    expect(roundTrip(some)).toEqual(some);
  });

  const solvers = { 1: solveSpecies1, 2: solveSpecies2, 3: solveSpecies3, 4: solveSpecies4, 5: solveSpecies5 } as const;
  it.each([1, 2, 3, 4, 5] as const)('comes back identical for a solved species %i exercise', (species: Species) => {
    const solution = solvers[species]({ cantus, position: 'below', seed: 2 });
    let state = createEditor(cantus, species, 'below');
    state = writeVoice(state, solution?.exercise.voices[1] as never);
    expect(roundTrip(state)).toEqual(state);
  });

  it('comes back identical in three and four voices', () => {
    for (const voices of [3, 4] as const) {
      let state = createEditor(cantus, 1, { voices, cantusVoice: 1 });
      const solution = solveMulti({ cantus, voices, cantusVoice: 1, seed: 1 });
      for (const voice of counterpointVoices(state)) state = writeVoice(state, solution?.exercise.voices[voice] as never, voice);
      expect(roundTrip(state)).toEqual(state);
    }
  }, 120_000);

  it('keeps the active voice of a second species exercise with more voices', () => {
    const state = placeNote(createEditor(cantus, 2, { voices: 3, cantusVoice: 1, active: 2 }), { voice: 2, bar: 0, cell: 1 }, 25);
    const back = roundTrip(state);
    expect(back).toEqual(state);
    expect(back?.active).toBe(2);
    const fifth = placeNoteWithValue(createEditor(cantus, 5, { voices: 3, cantusVoice: 1, active: 2 }), { voice: 2, bar: 0, cell: 0 }, 25, 4);
    expect(roundTrip(fifth)).toEqual(fifth);
    // another voice may not have note values of its own
    const forged = JSON.parse(JSON.stringify(serializeEditor(fifth)));
    forged.tracks[0][0] = [forged.tracks[0][0][0], forged.tracks[0][0][0]].map((cell: any) => ({ ...cell, duration: { numerator: 1, denominator: 2 } }));
    expect(parseEditorState(forged)).toBeUndefined();
    // saves from before the active voice existed still open (first species)
    const old = JSON.parse(JSON.stringify(serializeEditor(createEditor(cantus, 1, { voices: 3, cantusVoice: 1 }))));
    delete old.active;
    expect(parseEditorState(old)?.active).toBe(0);
    old.active = 1; // the cantus firmus cannot be the active voice
    expect(parseEditorState(old)).toBeUndefined();
  });

  it('refuses data that is not what the editor makes', () => {
    const good = JSON.parse(JSON.stringify(serializeEditor(createEditor(cantus, 2, 'above'))));
    expect(parseEditorState(good)).toBeDefined();
    const bad = (change: (copy: any) => void) => {
      const copy = JSON.parse(JSON.stringify(good));
      change(copy);
      return parseEditorState(copy);
    };
    expect(parseEditorState(undefined)).toBeUndefined();
    expect(parseEditorState('text')).toBeUndefined();
    expect(bad((c) => (c.version = 99))).toBeUndefined();
    expect(bad((c) => (c.species = 7))).toBeUndefined();
    expect(bad((c) => (c.voices = 3))).toBeUndefined(); // species 2 has no three-voice form
    expect(bad((c) => (c.tonality = { kind: 'mode', mode: 'nope', final: { step: 1, alter: 0 } }))).toBeUndefined();
    expect(bad((c) => c.cantus.pop())).toBeUndefined(); // bars no longer match
    expect(bad((c) => (c.tracks[0][1][0].content = { kind: 'note', pitch: { step: 9, alter: 0, octave: 4 }, tiedToNext: false }))).toBeUndefined();
    expect(bad((c) => (c.tracks[0][1][0].duration = { numerator: 1, denominator: 1 }))).toBeUndefined(); // not the species rhythm
    expect(bad((c) => (c.tracks[0][1] = null))).toBeUndefined();
  });
});
