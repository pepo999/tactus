/** Adding a dot to a note and taking it off, in the editors where the user chooses the note values. */
import { describe, expect, it } from 'vitest';
import { exercise, cantusFirmus, duration, key, metre, note, parsePitch, parsePitchClass } from '../../core';
import { generateMeasuredMelody, melodyExercise } from '../../generator';
import * as canon from './canon';
import { DEFAULT_CANON_SPEC } from './canonChoices';
import * as editor from './model';

const C = key(parsePitchClass('C'), 'major');

describe('the dot', () => {
  it('Armonia: wherever a dot can be added it can be taken off again, and the freed time is empty', () => {
    for (const beats of [3, 4] as const) {
      const melody = generateMeasuredMelody(C, 0, 3, { metre: metre(beats, 0) })!;
      const base = editor.withOrnaments(editor.createEditor(melodyExercise(melody), 1, { voices: 4, cantusVoice: 0, keepRegister: true }));
      let tried = 0;
      for (let bar = 0; bar < beats; bar++) {
        const ref = { bar, cell: 0, voice: 2 };
        for (const plain of [2, 4]) {
          if (!editor.canWriteUnits(base, ref, plain) || !editor.canWriteUnits(base, ref, plain * 1.5)) continue;
          tried++;
          const short = editor.placeHeld(base, ref, 28, plain);
          const dotted = editor.withUnits(short, ref, plain * 1.5);
          expect(editor.writtenUnits(dotted, ref), `${beats}/4, beat ${bar + 1}`).toBe(plain * 1.5);
          expect(editor.canWriteUnits(dotted, ref, plain)).toBe(true);
          expect(editor.emptyCount(editor.withUnits(dotted, ref, plain))).toBe(editor.emptyCount(short));
          expect(editor.writtenUnits(editor.withUnits(dotted, ref, plain), ref)).toBe(plain);
        }
      }
      expect(tried).toBeGreaterThan(2);
    }
  });

  it('canon: a dotted minim becomes a minim and back, and the note after it stays', () => {
    const at = { voice: 'leader', bar: 0, cell: 0 } as const;
    const units = (state: canon.CanonEditorState) => state.leader[0]!.map((cell) => [editor.unitsOfCell(cell), cell.content.kind]);
    let state = canon.setValue(canon.placeNote(canon.newCanonState(DEFAULT_CANON_SPEC, C, 1) as canon.CanonEditorState, at, 30, 4), at, 6);
    state = canon.placeNote(state, { ...at, cell: 1 }, 31, 2);
    expect(units(state)).toEqual([[6, 'note'], [2, 'note']]);
    expect(canon.canSetValue(state, at, 4)).toBe(true);
    const minim = canon.setValue(state, at, 4);
    expect(units(minim)).toEqual([[4, 'note'], [2, 'empty'], [2, 'note']]);
    expect(units(canon.setValue(minim, at, 6))).toEqual(units(state));
  });

  it('tonal fifth species in three voices: the same', () => {
    const cantus = exercise({ tonality: C, voices: [cantusFirmus(['C4', 'D4', 'E4', 'D4', 'C4'].map((p) => note(parsePitch(p), duration(1, 1))))], source: { kind: 'generated', seed: 1 } });
    const at = { voice: 0, bar: 1, cell: 0 };
    const units = (state: editor.EditorState) => state.tracks.map((track) => track[1]!.map((cell) => [editor.unitsOfCell(cell), cell.content.kind])).find((bar) => bar.length > 1);
    const base = editor.createEditor(cantus, 5, { voices: 3, cantusVoice: 2, active: 0, style: 'tonal' });
    const dotted = editor.placeNoteWithValue(base, at, 33, 6);
    expect(units(dotted)?.[0]).toEqual([6, 'note']);
    const minim = editor.setValue(dotted, at, 4);
    expect(units(minim)?.[0]).toEqual([4, 'note']);
    expect(units(editor.setValue(minim, at, 6))?.[0]).toEqual([6, 'note']);
  });
});
