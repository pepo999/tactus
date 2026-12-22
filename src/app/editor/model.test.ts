import { describe, expect, it } from 'vitest';
import {
  seededRandom,
  cantusFirmus,
  cantusFirmusOf,
  midi,
  diatonicIndex,
  exercise,
  formatEvent,
  key,
  modal,
  parseEvents,
  parsePitch,
  parsePitchClass,
  type Exercise,
  type Species,
  type Voice,
} from '../../core';
import { generateCantusFirmus, solveMulti, solveMultiSpecies, solveSpecies1, solveSpecies2, solveSpecies3, solveSpecies4, solveSpecies5 } from '../../generator';
import { newCantus } from '../../generator/jobs';
import { checkExercise } from '../../rules';
import { parseEditorState, serializeEditor } from './serialize';
import {
  barCount,
  canRest,
  canSetValue,
  canTie,
  counterpointVoices,
  voiceClefs,
  cellAt,
  clearCell,
  createEditor,
  eventIndexOf,
  filledCount,
  isComplete,
  notationEvents,
  placeNote,
  placeNoteWithValue,
  playbackVoices,
  refOfEventIndex,
  setAccidental,
  setRest,
  setValue,
  shiftNote,
  spell,
  toExercise,
  toggleTie,
  toVoice,
  unitsOfCell,
  writeVoice,
  type CellRef,
  type EditorState,
} from './model';

const CANTUS_TEXT = 'D4:1 F4:1 E4:1 D4:1 G4:1 F4:1 A4:1 G4:1 F4:1 E4:1 D4:1';
function cantusExercise(tonality = modal('dorian'), text = CANTUS_TEXT): Exercise {
  return exercise({ tonality, voices: [cantusFirmus(parseEvents(text))], source: { kind: 'generated', seed: 1 } });
}
const cantus = cantusExercise();
const d = (text: string) => diatonicIndex(parsePitch(text));
const at = (bar: number, cell = 0): CellRef => ({ bar, cell });

function contentOf(state: EditorState, ref: CellRef) {
  return cellAt(state, ref)?.content;
}
function pitchAt(state: EditorState, ref: CellRef): string | undefined {
  const content = contentOf(state, ref);
  return content?.kind === 'note' ? `${'CDEFGAB'[content.pitch.step]}${['b', '', '#'][content.pitch.alter + 1]}${content.pitch.octave}` : undefined;
}

describe('createEditor', () => {
  it.each<[Species, number[]]>([
    [1, [1, 1, 1]],
    [2, [2, 2, 1]],
    [3, [4, 4, 1]],
    [4, [2, 2, 1]],
    [5, [1, 1, 1]],
  ])('species %i has the cells of its rhythm (last bar one semibreve)', (species, perBar) => {
    const state = createEditor(cantusExercise(modal('dorian'), 'D4:1 F4:1 D4:1'), species, 'above');
    expect((state.tracks[0] ?? []).map((cells) => cells.length)).toEqual(perBar);
    expect(isComplete(state)).toBe(false);
    expect(filledCount(state)).toBe(0);
  });

  it('numbers the cells in order, like the events of the voice', () => {
    const state = createEditor(cantus, 3, 'above');
    expect(eventIndexOf(state, at(2, 1))).toBe(9);
    expect(refOfEventIndex(state, 9)).toMatchObject(at(2, 1));
    expect(refOfEventIndex(state, 999)).toBeUndefined();
  });
});

describe('placing notes', () => {
  const state = createEditor(cantus, 1, 'above');

  it('spells the note as the mode does', () => {
    expect(pitchAt(placeNote(state, at(0), d('B4')), at(0))).toBe('B4'); // Dorian on D: B natural
    const g = createEditor(cantusExercise(modal('dorian', parsePitchClass('G')), 'G4:1 A4:1 G4:1'), 1, 'above');
    expect(pitchAt(placeNote(g, at(0), d('B4')), at(0))).toBe('Bb4'); // Dorian on G: B flat
    expect(spell(g, d('F5')).alter).toBe(0);
  });

  it('moves a note up and down the staff', () => {
    const placed = placeNote(state, at(1), d('C5'));
    expect(pitchAt(shiftNote(placed, at(1), 1), at(1))).toBe('D5');
    expect(pitchAt(shiftNote(placed, at(1), -1), at(1))).toBe('B4');
    expect(shiftNote(state, at(1), 1)).toBe(state); // nothing to move in an empty cell
  });

  it('toggles sharp, flat and natural', () => {
    const placed = placeNote(state, at(1), d('C5'));
    const sharp = setAccidental(placed, at(1), 'sharp');
    expect(pitchAt(sharp, at(1))).toBe('C#5');
    expect(pitchAt(setAccidental(sharp, at(1), 'sharp'), at(1))).toBe('C5'); // again: back to the mode's own note
    expect(pitchAt(setAccidental(placed, at(1), 'flat'), at(1))).toBe('Cb5');
    expect(pitchAt(setAccidental(sharp, at(1), 'natural'), at(1))).toBe('C5');
  });

  it('empties a cell', () => {
    const placed = placeNote(state, at(1), d('C5'));
    expect(contentOf(clearCell(placed, at(1)), at(1))?.kind).toBe('empty');
  });

  it('ignores a cell that does not exist', () => {
    expect(placeNote(state, at(50), d('C5'))).toBe(state);
  });
});

describe('rests', () => {
  it('are allowed only at the very start, and not in first species', () => {
    expect(canRest(createEditor(cantus, 1, 'above'), at(0))).toBe(false);
    for (const species of [2, 3, 4, 5] as const) {
      const state = createEditor(cantus, species, 'above');
      expect(canRest(state, at(0, 0)), `species ${species}`).toBe(true);
      expect(canRest(state, at(0, 1)), `species ${species}`).toBe(false);
      expect(canRest(state, at(1, 0)), `species ${species}`).toBe(false);
    }
    const state = createEditor(cantus, 2, 'above');
    expect(contentOf(setRest(state, at(0)), at(0))?.kind).toBe('rest');
    expect(setRest(state, at(1))).toBe(state);
  });
});

describe('ties', () => {
  const state = createEditor(cantus, 4, 'above');
  const ready = placeNote(state, at(1, 1), d('A4'));

  it('exist only in fourth and fifth species, from the second minim to the next bar', () => {
    expect(canTie(ready, at(1, 1))).toBe(true);
    expect(canTie(placeNote(state, at(1, 0), d('A4')), at(1, 0))).toBe(false); // first minim
    expect(canTie(state, at(1, 1))).toBe(false); // nothing there yet
    for (const species of [1, 2, 3] as const) {
      const other = placeNote(createEditor(cantus, species, 'above'), at(1, species === 1 ? 0 : 1), d('A4'));
      expect(canTie(other, at(1, species === 1 ? 0 : 1)), `species ${species}`).toBe(false);
    }
  });

  it('in tonal second species only into the penultimate bar, with the counterpoint above (Dubois)', () => {
    const above = createEditor(cantus, 2, { voices: 2, cantusVoice: 1, style: 'tonal' });
    const below = createEditor(cantus, 2, { voices: 2, cantusVoice: 0, style: 'tonal' });
    // 11 bars: the third-last is bar 8
    const ready = placeNote(above, at(8, 1), d('A4'));
    expect(canTie(ready, at(8, 1))).toBe(true);
    expect(pitchAt(toggleTie(ready, at(8, 1)), at(9, 0))).toBe('A4');
    expect(canTie(placeNote(above, at(7, 1), d('A4')), at(7, 1))).toBe(false);
    expect(canTie(placeNote(below, at(8, 1), d('A3')), at(8, 1))).toBe(false);
  });

  it('are not allowed into the last bar', () => {
    // 11 bars: a tie from bar 8 goes into bar 9, but one from bar 9 would go into the last bar
    expect(canTie(placeNote(state, at(8, 1), d('A4')), at(8, 1))).toBe(true);
    expect(canTie(placeNote(state, at(9, 1), d('A4')), at(9, 1))).toBe(false);
  });

  it('give the next cell the same note, and move together', () => {
    const tied = toggleTie(ready, at(1, 1));
    expect(pitchAt(tied, at(2, 0))).toBe('A4');
    const moved = placeNote(tied, at(2, 0), d('G4')); // moving the second half moves the first too
    expect(pitchAt(moved, at(1, 1))).toBe('G4');
    expect(pitchAt(moved, at(2, 0))).toBe('G4');
    const up = shiftNote(moved, at(1, 1), 1);
    expect(pitchAt(up, at(2, 0))).toBe('A4');
  });

  it('are removed again, and cut when a tied cell is emptied', () => {
    const tied = toggleTie(ready, at(1, 1));
    const untied = toggleTie(tied, at(1, 1));
    expect((contentOf(untied, at(1, 1)) as { tiedToNext: boolean }).tiedToNext).toBe(false);
    expect(pitchAt(untied, at(2, 0))).toBe('A4'); // the note stays
    const cut = clearCell(tied, at(2, 0));
    expect((contentOf(cut, at(1, 1)) as { tiedToNext: boolean }).tiedToNext).toBe(false);
  });

  it('never leave a tie that ends in a different note', () => {
    const tied = toggleTie(ready, at(1, 1));
    for (const state of [clearCell(tied, at(2, 0)), placeNote(tied, at(2, 0), d('C5')), shiftNote(tied, at(1, 1), -1)]) {
      for (let bar = 0; bar < barCount(state); bar++) {
        const content = contentOf(state, at(bar, 1));
        if (content?.kind === 'note' && content.tiedToNext) expect(pitchAt(state, at(bar + 1, 0))).toBe(pitchAt(state, at(bar, 1)));
      }
    }
  });
});

describe('fifth species: choosing the note values', () => {
  const state = createEditor(cantus, 5, 'above');
  const sizes = (editor: EditorState, bar: number) => (editor.tracks[0]?.[bar] ?? []).map((cell) => unitsOfCell(cell));
  const kinds = (editor: EditorState, bar: number) => (editor.tracks[0]?.[bar] ?? []).map((cell) => cell.content.kind[0]).join('');

  it('starts every bar as one empty stretch', () => {
    expect(sizes(state, 1)).toEqual([8]);
    expect(sizes(state, barCount(state) - 1)).toEqual([8]);
    expect(isComplete(state)).toBe(false);
  });

  it('puts a note of the chosen value and leaves the rest of the bar empty', () => {
    const minim = placeNoteWithValue(state, at(1), d('A4'), 4);
    expect(sizes(minim, 1)).toEqual([4, 4]);
    expect(kinds(minim, 1)).toBe('ne');
    const crotchet = placeNoteWithValue(minim, at(1, 1), d('G4'), 2);
    expect(sizes(crotchet, 1)).toEqual([4, 2, 2]);
    const done = placeNoteWithValue(crotchet, at(1, 2), d('F4'), 2);
    expect(kinds(done, 1)).toBe('nnn');
  });

  it('refuses a value that no florid pattern allows there, and uses the length of the gap instead', () => {
    // a quaver may only come at the second or fourth crotchet: at the start the cell keeps its length
    const first = placeNoteWithValue(state, at(1), d('A4'), 1);
    expect(sizes(first, 1)).toEqual([8]);
    expect(canSetValue(state, at(1), 1)).toBe(false);
    expect(canSetValue(state, at(1), 4)).toBe(true);
    // in the last bar only a semibreve
    const last = barCount(state) - 1;
    expect(canSetValue(state, at(last), 4)).toBe(false);
    expect(canSetValue(state, at(last), 8)).toBe(true);
  });

  it('allows a pair of quavers on the second crotchet', () => {
    let current = placeNoteWithValue(state, at(1), d('A4'), 2);
    expect(sizes(current, 1)).toEqual([2, 2, 4]);
    expect(canSetValue(current, at(1, 1), 1)).toBe(true);
    current = placeNoteWithValue(current, at(1, 1), d('G4'), 1);
    expect(sizes(current, 1)).toEqual([2, 1, 1, 4]);
    expect(canSetValue(current, at(1, 2), 1)).toBe(true);
    expect(canSetValue(current, at(1, 2), 2)).toBe(false); // a lone quaver cannot be a crotchet
  });

  it('changes a value later: shorter frees time, longer overwrites what follows', () => {
    const full = placeNoteWithValue(placeNoteWithValue(state, at(1), d('A4'), 4), at(1, 1), d('G4'), 4);
    const shorter = setValue(full, at(1), 2);
    expect(sizes(shorter, 1)).toEqual([2, 2, 4]);
    expect(kinds(shorter, 1)).toBe('nen');
    const longer = setValue(shorter, at(1), 4);
    expect(sizes(longer, 1)).toEqual([4, 4]);
    expect(kinds(longer, 1)).toBe('nn');
    const over = setValue(longer, at(1), 8);
    expect(sizes(over, 1)).toEqual([8]);
    expect(pitchAt(over, at(1))).toBe('A4');
  });

  it('keeps every bar the same length as the metre, whatever is done (property)', () => {
    const random = seededRandom(21);
    let current = state;
    for (let step = 0; step < 400; step++) {
      const bar = Math.floor(random.next() * barCount(current));
      const cells = current.tracks[0]?.[bar] ?? [];
      const ref = at(bar, Math.floor(random.next() * cells.length));
      const units = [8, 4, 2, 1][Math.floor(random.next() * 4)] as number;
      const action = Math.floor(random.next() * 5);
      if (action === 0) current = placeNoteWithValue(current, ref, 28 + Math.floor(random.next() * 8), units);
      else if (action === 1) current = setValue(current, ref, units);
      else if (action === 2) current = clearCell(current, ref);
      else if (action === 3) current = toggleTie(current, ref);
      else current = setRest(current, ref, units);
      for (let b = 0; b < barCount(current); b++) {
        const row = sizes(current, b);
        expect(row.reduce((x, y) => x + y, 0)).toBe(8);
      }
    }
    // whatever was written, the editor never produced a rhythm error once it is complete
    for (let bar = 0; bar < barCount(current); bar++) {
      let filled = current;
      for (let n = 0; n < 8; n++) {
        const cells = filled.tracks[0]?.[bar] ?? [];
        const emptyIndex = cells.findIndex((cell) => cell.content.kind === 'empty');
        if (emptyIndex < 0) break;
        filled = placeNoteWithValue(filled, at(bar, emptyIndex), 28, 8);
      }
      current = filled;
    }
    const built = toExercise(current);
    expect(built).toBeDefined();
    expect(checkExercise(built as Exercise).filter((v) => v.ruleId === 'species5Rhythm')).toEqual([]);
  });

  it('allows a rest only at the very start, as a minim or a crotchet', () => {
    expect(canRest(state, at(0))).toBe(true);
    expect(canRest(state, at(1))).toBe(false);
    const rest = setRest(state, at(0), 2);
    expect(sizes(rest, 0)).toEqual([2, 2, 4]);
    expect(kinds(rest, 0)).toBe('ree');
    expect(setRest(state, at(1), 4)).toBe(state);
    expect(canSetValue(rest, at(0), 8)).toBe(false); // a semibreve rest is not allowed
    expect(sizes(setValue(rest, at(0), 4), 0)).toEqual([4, 4]);
  });

  it('allows a tie only from a weak-half minim, into a minim or a crotchet, and makes the minim in the empty next bar', () => {
    const half = placeNoteWithValue(placeNoteWithValue(state, at(1), d('A4'), 4), at(1, 1), d('G4'), 4);
    expect(canTie(half, at(1, 1))).toBe(true);
    expect(canTie(half, at(1, 0))).toBe(false);
    const tied = toggleTie(half, at(1, 1));
    expect(sizes(tied, 2)).toEqual([4, 4]);
    expect(pitchAt(tied, at(2, 0))).toBe('G4');
    const crotchet = setValue(tied, at(2, 0), 2); // the end of a tie may become a crotchet: the tie stays
    expect(sizes(crotchet, 2)[0]).toBe(2);
    expect((contentOf(crotchet, at(1, 1)) as { tiedToNext: boolean }).tiedToNext).toBe(true);
    const cut = clearCell(tied, at(2, 0));
    expect((contentOf(cut, at(1, 1)) as { tiedToNext: boolean }).tiedToNext).toBe(false);
    // into a crotchet too (Fux ties minims to crotchets in his florid examples), but not into a quaver
    const other = placeNoteWithValue(half, at(2), d('F4'), 2);
    expect(canTie(other, at(1, 1))).toBe(true);
    // a crotchet is never tied over the barline
    const short = placeNoteWithValue(placeNoteWithValue(placeNoteWithValue(state, at(1), d('A4'), 4), at(1, 1), d('G4'), 2), at(1, 2), d('F4'), 2);
    expect(canTie(short, at(1, 2))).toBe(false);
  });
});

describe('tonal fifth species: the editor follows the tonal patterns and ties', () => {
  const tonal = createEditor(cantus, 5, { voices: 2, cantusVoice: 1, style: 'tonal' });
  const modalState = createEditor(cantus, 5, 'above');
  const quarters = (editor: EditorState, bar: number): EditorState =>
    [0, 1, 2, 3].reduce((current, cell) => placeNoteWithValue(current, at(bar, cell), d('A4'), 2), editor);

  it('offers the dotted minim with more voices, from the first beat, followed by a crotchet or two quavers (rule-check.md, S5-2)', () => {
    expect(canSetValue(modalState, at(1), 6)).toBe(false);
    // two voices: an error (severity audit), so not offered
    expect(canSetValue(tonal, at(1), 6)).toBe(false);
    const three = createEditor(cantus, 5, { voices: 3, cantusVoice: 2, active: 0, style: 'tonal' });
    expect(canSetValue(three, at(1), 6)).toBe(true);
    const dotted = placeNoteWithValue(three, at(1), d('A4'), 6);
    const sizes = (editor: EditorState, bar: number) => (editor.tracks[0]?.[bar] ?? []).map((cell) => unitsOfCell(cell));
    expect(sizes(dotted, 1)).toEqual([6, 2]);
    const crotchet = placeNoteWithValue(dotted, at(1, 1), d('G4'), 2);
    expect(sizes(crotchet, 1)).toEqual([6, 2]);
    expect(canSetValue(crotchet, at(1, 1), 1)).toBe(true);
    // not from the second crotchet
    const first = placeNoteWithValue(tonal, at(1), d('A4'), 2);
    expect(canSetValue(first, at(1, 1), 6)).toBe(false);
  });

  it('a crotchet tied from the bar before can become a minim, taking the next crotchet, and the tie stays', () => {
    const halves = placeNoteWithValue(placeNoteWithValue(tonal, at(1), d('A4'), 4), at(1, 1), d('G4'), 4);
    const filled = quarters(halves, 2);
    const tied = toggleTie(filled, at(1, 1));
    expect(canSetValue(tied, at(2, 0), 4)).toBe(true);
    const longer = setValue(tied, at(2, 0), 4);
    expect((longer.tracks[0]?.[2] ?? []).map((cell) => unitsOfCell(cell))).toEqual([4, 2, 2]);
    expect((contentOf(longer, at(1, 1)) as { tiedToNext: boolean }).tiedToNext).toBe(true);
    expect(pitchAt(longer, at(2, 0))).toBe('G4');
  });

  it('has no semibreve before the last bar', () => {
    expect(canSetValue(tonal, at(1), 8)).toBe(false);
    expect(canSetValue(modalState, at(1), 8)).toBe(true);
    expect(canSetValue(tonal, at(barCount(tonal) - 1), 8)).toBe(true);
  });

  it('allows one pair of quavers in a bar, not two', () => {
    let current = placeNoteWithValue(tonal, at(1), d('A4'), 2);
    current = placeNoteWithValue(current, at(1, 1), d('G4'), 1);
    expect(canSetValue(current, at(1, 2), 1)).toBe(true);
    current = placeNoteWithValue(current, at(1, 2), d('F4'), 1);
    expect((current.tracks[0]?.[1] ?? []).map((cell) => unitsOfCell(cell))).toEqual([2, 1, 1, 4]);
    expect(canSetValue(current, at(1, 3), 2)).toBe(true);
    expect(canSetValue(current, at(1, 3), 1)).toBe(false);
  });

  it('ties the fourth crotchet to a crotchet, and a minim to a crotchet', () => {
    const full = quarters(tonal, 1);
    expect(canTie(full, at(1, 3))).toBe(true);
    expect(canTie(quarters(modalState, 1), at(1, 3))).toBe(false);
    const tied = toggleTie(full, at(1, 3));
    expect((tied.tracks[0]?.[2] ?? []).map((cell) => unitsOfCell(cell))).toEqual([2, 2, 4]);
    expect(pitchAt(tied, at(2, 0))).toBe('A4');
    const half = placeNoteWithValue(placeNoteWithValue(tonal, at(1), d('A4'), 4), at(1, 1), d('G4'), 4);
    const crotchetNext = placeNoteWithValue(half, at(2), d('F4'), 2);
    expect(canTie(crotchetNext, at(1, 1))).toBe(true);
    expect(canTie(placeNoteWithValue(modalState, at(2), d('F4'), 2), at(1, 1))).toBe(false);
  });

  it('keeps the style when saved and read back', () => {
    expect(parseEditorState(serializeEditor(tonal))?.style).toBe('tonal');
    expect(parseEditorState(serializeEditor(modalState))?.style).toBeUndefined();
  });
});

describe('results', () => {
  it('has no voice until every cell is filled, and shows the empty cells as placeholders', () => {
    const state = placeNote(createEditor(cantus, 1, 'above'), at(0), d('A4'));
    expect(toVoice(state)).toBeUndefined();
    expect(toExercise(state)).toBeUndefined();
    const events = notationEvents(state);
    expect(events[0]?.kind).toBe('note');
    expect(events[1]?.kind).toBe('ghost');
  });

  it('plays what is written in its place, and the cantus firmus on request', () => {
    const state = placeNote(createEditor(cantus, 2, 'below'), at(1, 1), d('A3'));
    const both = playbackVoices(state, true);
    const alone = playbackVoices(state, false);
    expect(both.indexes).toEqual([0, 1]);
    expect(alone.indexes).toEqual([1]); // below: the counterpoint is the second voice
    expect(both.voices[1]?.events.map(formatEvent).slice(0, 4)).toEqual(['R:1/2', 'R:1/2', 'R:1/2', 'A3:1/2']);
  });
});

const fill = writeVoice;

describe('writing a whole exercise', () => {
  const solvers = { 1: solveSpecies1, 2: solveSpecies2, 3: solveSpecies3, 4: solveSpecies4, 5: solveSpecies5 } as const;

  it.each([1, 2, 3, 4, 5] as const)('species %i: the editor builds exactly what the solver found', (species) => {
    // the editor puts the cantus firmus in the register of its voice, so the solver works on that one
    let state = createEditor(cantus, species, 'above');
    const solution = solvers[species]({ cantus: state.cantus, position: 'above', seed: 3 });
    expect(solution).toBeDefined();
    const counterpointVoice = solution?.exercise.voices[0] as Voice;
    state = fill(state, counterpointVoice);
    expect(isComplete(state)).toBe(true);
    const built = toExercise(state) as Exercise;
    expect(built.voices[0]?.events.map(formatEvent)).toEqual(counterpointVoice.events.map(formatEvent));
    expect(checkExercise(built).filter((v) => v.severity === 'error')).toEqual([]);
    expect(cantusFirmusOf(built).events).toHaveLength(11);
  });
});

describe('writing a whole tonal florid exercise', () => {
  it('the editor builds exactly what the tonal solver found, for several cantus firmi and both positions', () => {
    for (const [tonic, scale, seed] of [['C', 'major', 4], ['A', 'minor', 5], ['D', 'minor', 6]] as const) {
      const tonalCantus = generateCantusFirmus({ tonality: key(parsePitchClass(tonic), scale), length: 10, seed, style: 'tonal' });
      for (const position of ['above', 'below'] as const) {
        const arrangement = { voices: 2 as const, cantusVoice: position === 'above' ? 1 : 0, style: 'tonal' as const };
        const editor = createEditor(tonalCantus, 5, arrangement);
        const solution = solveSpecies5({ cantus: editor.cantus, position, seed: 3, style: 'tonal' });
        expect(solution).toBeDefined();
        const voiceIndex = position === 'above' ? 0 : 1;
        const written = solution?.exercise.voices[voiceIndex] as Voice;
        const state = fill(editor, written);
        expect(isComplete(state)).toBe(true);
        const built = toExercise(state) as Exercise;
        expect(built.voices[voiceIndex]?.events.map(formatEvent)).toEqual(written.events.map(formatEvent));
        expect(checkExercise(built, 'tonal').filter((v) => v.severity === 'error')).toEqual([]);
      }
    }
  }, 120_000);
});

describe('writing a whole tonal florid exercise in three and four voices', () => {
  it.each([
    [3, 1, 0, 'C', 'major', 4],
    [3, 2, 1, 'A', 'minor', 5],
    [4, 1, 3, 'D', 'minor', 6],
  ] as const)('%i voices, cantus firmus in voice %i, active voice %i: the editor builds exactly what the tonal solver found', (voices, cantusVoice, active, tonic, scale, seed) => {
    const tonalCantus = newCantus({ kind: 'cantus', tonality: key(parsePitchClass(tonic), scale), length: 9, seed, style: 'tonal', voices, cantusVoice, species: 5, active });
    const solution = solveMultiSpecies({ cantus: tonalCantus, voices, cantusVoice, active, species: 5, seed: 2, style: 'tonal' });
    expect(solution).toBeDefined();
    let state = createEditor(tonalCantus, 5, { voices, cantusVoice, active, style: 'tonal' });
    for (const voice of counterpointVoices(state)) state = fill(state, solution?.exercise.voices[voice] as Voice, voice);
    expect(isComplete(state)).toBe(true);
    const built = toExercise(state) as Exercise;
    built.voices.forEach((voice, index) => expect(voice.events.map(formatEvent), `voice ${index}`).toEqual(solution?.exercise.voices[index]?.events.map(formatEvent)));
    expect(checkExercise(built, 'tonal').filter((v) => v.severity === 'error')).toEqual([]);
  }, 120_000);
});

describe('three and four voices', () => {
  const arrangements = [
    { voices: 3, cantusVoice: 0 },
    { voices: 3, cantusVoice: 1 },
    { voices: 4, cantusVoice: 1 },
  ] as const;

  it('write only the voices that are not the cantus firmus', () => {
    const state = createEditor(cantus, 1, { voices: 4, cantusVoice: 2 });
    expect(counterpointVoices(state)).toEqual([0, 1, 3]);
    expect(state.tracks).toHaveLength(3);
    expect(isComplete(state)).toBe(false);
  });

  it('give every voice its clef by place (soprano and alto treble, tenor and bass bass), the cantus firmus too', () => {
    expect(voiceClefs(createEditor(cantus, 1, { voices: 3, cantusVoice: 1 }))).toEqual(['treble', 'treble', 'bass']);
    expect(voiceClefs(createEditor(cantus, 1, { voices: 4, cantusVoice: 0 }))).toEqual(['treble', 'treble', 'bass', 'bass']);
    expect(voiceClefs(createEditor(cantus, 1, { voices: 4, cantusVoice: 3 }))).toEqual(['treble', 'treble', 'bass', 'bass']);
  });

  it('puts the cantus firmus in the register of its voice, by whole octaves only', () => {
    const mean = (state: ReturnType<typeof createEditor>) => {
      const pitches = cantusFirmusOf(state.cantus).events.flatMap((event) => (event.kind === 'note' ? [midi(event.pitch)] : []));
      return pitches.reduce((sum, value) => sum + value, 0) / pitches.length;
    };
    const bass = createEditor(cantus, 1, { voices: 4, cantusVoice: 3 });
    const soprano = createEditor(cantus, 1, { voices: 4, cantusVoice: 0 });
    // the bass may sit an octave higher than the nearest one when that keeps every note inside the bass's range
    expect(Math.abs(mean(bass) - 45)).toBeLessThanOrEqual(8);
    expect(Math.abs(mean(soprano) - 67)).toBeLessThanOrEqual(6);
    expect((mean(soprano) - mean(bass)) % 12).toBeCloseTo(0);
    expect(createEditor(bass.cantus, 1, { voices: 4, cantusVoice: 3 }).cantus).toEqual(bass.cantus);
  });

  it('take any species, with an active voice that is not the cantus firmus', () => {
    for (const species of [2, 3, 4, 5] as const) expect(() => createEditor(cantus, species, { voices: 3, cantusVoice: 0, active: 1 })).not.toThrow();
    expect(() => createEditor(cantus, 2, { voices: 3, cantusVoice: 0, active: 0 })).toThrow(RangeError);
  });

  describe('second species, one active voice', () => {
    const arrangement = { voices: 3, cantusVoice: 1, active: 2 } as const;
    const cantus = generateCantusFirmus({ tonality: modal('dorian'), length: 9, seed: 1 });
    const base = createEditor(cantus, 2, arrangement);
    const bars = barCount(base);

    it('gives the active voice minims and the other voices semibreves', () => {
      expect(base.active).toBe(2);
      expect(base.tracks[1]?.[0]).toHaveLength(2);
      expect(base.tracks[1]?.[bars - 1]).toHaveLength(1);
      expect(base.tracks[0]?.every((cells) => cells.length === 1)).toBe(true);
    });

    it('chooses the first voice written when no active voice is given', () => {
      expect(createEditor(cantus, 2, { voices: 3, cantusVoice: 1 }).active).toBe(0);
    });

    it('refuses an active voice that is the cantus firmus', () => {
      expect(() => createEditor(cantus, 2, { voices: 3, cantusVoice: 1, active: 1 })).toThrow(RangeError);
    });

    it('allows a rest only in the active voice', () => {
      expect(canRest(base, { voice: 2, bar: 0, cell: 0 })).toBe(true);
      expect(canRest(base, { voice: 0, bar: 0, cell: 0 })).toBe(false);
    });

    it('allows a tie only into the penultimate bar, in the active voice', () => {
      let state = placeNote(base, { voice: 2, bar: bars - 3, cell: 1 }, d('A3'));
      expect(canTie(state, { voice: 2, bar: bars - 3, cell: 1 })).toBe(true);
      state = placeNote(state, { voice: 2, bar: 2, cell: 1 }, d('A3'));
      expect(canTie(state, { voice: 2, bar: 2, cell: 1 })).toBe(false);
      const other = placeNote(base, { voice: 0, bar: bars - 3, cell: 0 }, d('A4'));
      expect(canTie(other, { voice: 0, bar: bars - 3, cell: 0 })).toBe(false);
      const tied = toggleTie(placeNote(base, { voice: 2, bar: bars - 3, cell: 1 }, d('A3')), { voice: 2, bar: bars - 3, cell: 1 });
      expect(cellAt(tied, { voice: 2, bar: bars - 2, cell: 0 })?.content.kind).toBe('note');
    });

    it('tonal second species in more voices has no tie into the penultimate bar', () => {
      const tonal = createEditor(cantus, 2, { ...arrangement, style: 'tonal' });
      const state = placeNote(tonal, { voice: 2, bar: bars - 3, cell: 1 }, d('A3'));
      expect(canTie(state, { voice: 2, bar: bars - 3, cell: 1 })).toBe(false);
    });

    it('gives the active voice crotchets in third species, with no ties', () => {
      const third = createEditor(cantus, 3, arrangement);
      expect(third.tracks[1]?.[0]).toHaveLength(4);
      expect(third.tracks[1]?.[bars - 1]).toHaveLength(1);
      expect(third.tracks[0]?.every((cells) => cells.length === 1)).toBe(true);
      const written = placeNote(third, { voice: 2, bar: bars - 3, cell: 3 }, d('A3'));
      expect(canTie(written, { voice: 2, bar: bars - 3, cell: 3 })).toBe(false);
      expect(canRest(third, { voice: 2, bar: 0, cell: 0 })).toBe(true);
    });

    it('lets the active voice tie in fourth species, and only that voice', () => {
      const fourth = createEditor(cantus, 4, arrangement);
      const note = placeNote(fourth, { voice: 2, bar: 1, cell: 1 }, d('A3'));
      expect(canTie(note, { voice: 2, bar: 1, cell: 1 })).toBe(true);
      expect(canRest(fourth, { voice: 2, bar: 0, cell: 0 })).toBe(true);
      const other = placeNote(fourth, { voice: 0, bar: 1, cell: 0 }, d('A4'));
      expect(canTie(other, { voice: 0, bar: 1, cell: 0 })).toBe(false);
    });

    it('lets the active voice choose its note values in fifth species, and only that voice', () => {
      const fifth = createEditor(cantus, 5, arrangement);
      const mine = { voice: 2, bar: 1, cell: 0 };
      const theirs = { voice: 0, bar: 1, cell: 0 };
      expect(canSetValue(placeNoteWithValue(fifth, mine, d('A3'), 8), mine, 4)).toBe(true);
      const other = placeNoteWithValue(fifth, theirs, d('A4'), 4);
      expect(cellAt(other, theirs)?.duration).toEqual(cellAt(fifth, theirs)?.duration); // a semibreve, whatever value was asked
      expect(canSetValue(other, theirs, 4)).toBe(false);
      const split = placeNoteWithValue(fifth, mine, d('A3'), 4);
      expect(split.tracks[1]?.[1]).toHaveLength(2);
    });

    it('tonal fifth species: a crotchet rest on the first or third crotchet inside the line, not next to another rest', () => {
      const modal = createEditor(cantus, 5, arrangement);
      const tonal = createEditor(cantus, 5, { ...arrangement, style: 'tonal' });
      // bar 1: a crotchet note, then the rest on the second crotchet is refused, on the third accepted
      let state = placeNoteWithValue(tonal, { voice: 2, bar: 1, cell: 0 }, d('A3'), 2);
      expect(canRest(state, { voice: 2, bar: 1, cell: 1 })).toBe(false);
      state = placeNoteWithValue(state, { voice: 2, bar: 1, cell: 1 }, d('B3'), 2);
      const third = { voice: 2, bar: 1, cell: 2 };
      expect(canRest(state, third)).toBe(true);
      const rested = setRest(state, third);
      expect(cellAt(rested, third)?.content.kind).toBe('rest');
      expect(cellAt(rested, third)?.duration).toEqual({ numerator: 1, denominator: 4 });
      // the first crotchet of a bar too; not right after another rest
      const downbeat = { voice: 2, bar: 2, cell: 0 };
      expect(canRest(rested, downbeat)).toBe(true);
      expect(canRest(rested, { voice: 2, bar: 1, cell: 3 })).toBe(false);
      // not in the modal setting, nor with two voices
      expect(canRest(placeNoteWithValue(modal, { voice: 2, bar: 1, cell: 0 }, d('A3'), 4), { voice: 2, bar: 1, cell: 1 })).toBe(false);
      const two = createEditor(cantus, 5, { voices: 2, cantusVoice: 1, style: 'tonal' });
      expect(canRest(two, { voice: 0, bar: 1, cell: 0 })).toBe(false);
    });

    it('is not allowed to tie with two voices in second species', () => {
      const two = placeNote(createEditor(cantus, 2, 'above'), { bar: bars - 3, cell: 1 }, d('A4'));
      expect(canTie(two, { bar: bars - 3, cell: 1 })).toBe(false);
    });

    it('builds exactly what the solver found, and the rules accept it', () => {
      const solution = solveMultiSpecies({ cantus, voices: 3, cantusVoice: 1, active: 2, species: 2, seed: 1 });
      expect(solution).toBeDefined();
      let state = base;
      for (const voice of counterpointVoices(state)) state = fill(state, solution?.exercise.voices[voice] as Voice, voice);
      expect(isComplete(state)).toBe(true);
      const built = toExercise(state) as Exercise;
      built.voices.forEach((voice, index) => {
        expect(voice.events.map(formatEvent), `voice ${index}`).toEqual(solution?.exercise.voices[index]?.events.map(formatEvent));
      });
      expect(checkExercise(built).filter((v) => v.severity === 'error')).toEqual([]);
    }, 120_000);
  });

  it('keep the voices apart when writing', () => {
    let state = createEditor(cantus, 1, { voices: 3, cantusVoice: 2 });
    state = placeNote(state, { voice: 1, bar: 0, cell: 0 }, d('A3'));
    expect(cellAt(state, { voice: 0, bar: 0, cell: 0 })?.content.kind).toBe('empty');
    expect(cellAt(state, { voice: 1, bar: 0, cell: 0 })?.content.kind).toBe('note');
    expect(filledCount(state)).toBe(1);
    state = clearCell(state, { voice: 1, bar: 0, cell: 0 });
    expect(filledCount(state)).toBe(0);
  });

  it.each(arrangements)('the editor builds exactly what the solver found (%o)', ({ voices, cantusVoice }) => {
    const solution = solveMulti({ cantus, voices, cantusVoice, seed: 2 });
    expect(solution).toBeDefined();
    let state = createEditor(cantus, 1, { voices, cantusVoice });
    for (const voice of counterpointVoices(state)) state = fill(state, solution?.exercise.voices[voice] as Voice, voice);
    expect(isComplete(state)).toBe(true);
    const built = toExercise(state) as Exercise;
    expect(built.voices).toHaveLength(voices);
    built.voices.forEach((voice, index) => {
      expect(voice.events.map(formatEvent), `voice ${index}`).toEqual(solution?.exercise.voices[index]?.events.map(formatEvent));
    });
    expect(checkExercise(built).filter((v) => v.severity === 'error')).toEqual([]);
  }, 120_000);

  it('play every voice, or only the ones written', () => {
    const state = createEditor(cantus, 1, { voices: 3, cantusVoice: 1 });
    expect(playbackVoices(state, true).indexes).toEqual([0, 1, 2]);
    expect(playbackVoices(state, false).indexes).toEqual([0, 2]);
    expect(notationEvents(state, 2)).toHaveLength(11);
  });
});
