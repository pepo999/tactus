import { describe, expect, it } from 'vitest';
import { cantusFirmus, diatonicIndex, exercise, modal, parseEvents, parsePitch, type Exercise } from '../../core';
import { counterpointClefFor, type NotationEvent } from '../notation/model';
import type { NotationGeometry } from '../notation/render';
import { clefTapped } from './hit';
import { createEditor, defaultClefs, flipClef, keepClefs, placeNote, toExercise, voiceClefs, type EditorState } from './model';
import { parseEditorState, serializeEditor } from './serialize';

const make = (text: string): Exercise => exercise({ tonality: modal('dorian'), voices: [cantusFirmus(parseEvents(text))], source: { kind: 'generated', seed: 1 } });
const high = make('D4:1 F4:1 E4:1 D4:1 G4:1 F4:1 A4:1 G4:1 F4:1 E4:1 D4:1');
const low = make('D2:1 F2:1 E2:1 D2:1 G2:1 F2:1 A2:1 G2:1 F2:1 E2:1 D2:1');
const notes = (text: string): NotationEvent[] => parseEvents(text).map((event) => ({ kind: 'note', pitch: (event as { pitch: ReturnType<typeof parsePitch> }).pitch, duration: event.duration }) as NotationEvent);

describe('the clef a counterpoint starts in', () => {
  it('follows where the line will lie: a high cantus firmus gives treble above and a very low one bass', () => {
    expect(counterpointClefFor(notes('D4:1 F4:1 A4:1'), 'above')).toBe('treble');
    expect(counterpointClefFor(notes('D2:1 F2:1 A2:1'), 'above')).toBe('bass');
  });

  it('uses bass under a cantus firmus in the middle of the staff when the counterpoint is below', () => {
    expect(counterpointClefFor(notes('D4:1 F4:1 A4:1'), 'below')).toBe('bass');
  });

  it('gives each voice of a two-voice exercise a clef', () => {
    const state = createEditor(low, 1, 'above');
    expect(defaultClefs(state)).toHaveLength(2);
  });
});

describe('swapping a clef', () => {
  it('changes only the clef: the notes and the exercise stay exactly the same', () => {
    let state = createEditor(high, 1, 'above');
    state = placeNote(state, { bar: 1, cell: 0 }, diatonicIndex(parsePitch('A4')));
    const before = voiceClefs(state);
    const flipped = flipClef(state, 0);
    expect(voiceClefs(flipped)[0]).not.toBe(before[0]);
    expect(voiceClefs(flipped)[1]).toBe(before[1]);
    expect(flipped.tracks).toBe(state.tracks);
    expect(toExercise(flipped)).toEqual(toExercise(state));
    expect(voiceClefs(flipClef(flipped, 0))).toEqual(before);
  });

  it('survives undo (the clefs of the current state are kept) and the saved work', () => {
    const state = flipClef(createEditor(high, 1, 'above'), 0);
    const older = createEditor(high, 1, 'above');
    expect(keepClefs(older, state).clefs).toEqual(state.clefs);
    expect(keepClefs(older, older)).toBe(older);
    const back = parseEditorState(JSON.parse(JSON.stringify(serializeEditor(state)))) as EditorState;
    expect(back.clefs).toEqual(state.clefs);
    expect(parseEditorState(JSON.parse(JSON.stringify(serializeEditor(older))))?.clefs).toBeUndefined();
  });

  it('is dropped when the saved clefs are not two valid clefs', () => {
    const saved = JSON.parse(JSON.stringify(serializeEditor(flipClef(createEditor(high, 1, 'above'), 0))));
    expect(parseEditorState({ ...saved, clefs: ['treble'] })).toBeUndefined();
    expect(parseEditorState({ ...saved, clefs: ['treble', 'alto'] })).toBeUndefined();
  });
});

describe('tapping a clef', () => {
  const bar = (voiceIndex: number, measureIndex: number, left: number) => ({
    voiceIndex, measureIndex, systemIndex: 0, clef: 'treble' as const, left, right: left + 100, notesLeft: left + 60, notesRight: left + 90, topLineY: 10 + voiceIndex * 100, lineSpacing: 10,
  });
  const geometry = { width: 400, height: 200, notes: [], bars: [bar(0, 0, 8), bar(1, 0, 8), bar(0, 1, 108), bar(1, 1, 108)] } as NotationGeometry;

  it('finds the voice whose clef is under the finger', () => {
    expect(clefTapped(geometry, 20, 30)).toBe(0);
    expect(clefTapped(geometry, 20, 130)).toBe(1);
  });

  it('ignores taps on the notes, on later bars and between the staves', () => {
    expect(clefTapped(geometry, 70, 30)).toBeUndefined();
    expect(clefTapped(geometry, 120, 30)).toBeUndefined();
    expect(clefTapped(geometry, 20, 80)).toBeUndefined();
  });
});
