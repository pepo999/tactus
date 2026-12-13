import { describe, expect, it } from 'vitest';
import { canonLayout, canonVoices, diatonicIndex, key, parsePitchClass, type CanonSpec, type Pitch } from '../../core';
import { generateCanon } from '../../generator';
import { checkExercise } from '../../rules';
import {
  boundaryMarks,
  canCheck,
  canSetValue,
  canTie,
  canonClefs,
  canonNotationEvents,
  cellAt,
  clearCell,
  eventIndexOf,
  filledCount,
  isComplete,
  isWritable,
  newCanonState,
  nextEmptyCell,
  placeNote,
  playbackVoices,
  refOfEventIndex,
  regionOf,
  setAccidental,
  setSpec,
  setValue,
  shiftNote,
  staffOfVoice,
  toExercise,
  toggleTie,
  toolbarFor,
  voiceOfStaff,
  type CanonCellRef,
  type CanonEditorState,
} from './canon';

const C = key(parsePitchClass('C'), 'major');
const A = key(parsePitchClass('A'), 'minor');

const spec = (changes: Partial<CanonSpec> = {}): CanonSpec => ({
  level: 'whole',
  interval: -7,
  transposition: 'tonal',
  retrograde: false,
  scale: 1,
  delay: 8,
  bars: 10,
  coda: 1,
  ...changes,
});

const make = (changes: Partial<CanonSpec> = {}, tonality = C): CanonEditorState => newCanonState(spec(changes), tonality, 7) as CanonEditorState;
const L = (bar: number, cell = 0): CanonCellRef => ({ voice: 'leader', bar, cell });
const F = (bar: number, cell = 0): CanonCellRef => ({ voice: 'follower', bar, cell });

/** C4 D4 E4 F4 G4 F4 E4 D4 on the first eight bars of the leader (semibreves). */
const LINE = [28, 29, 30, 31, 32, 31, 30, 29];

function writeWhole(state: CanonEditorState, line: readonly number[] = LINE): CanonEditorState {
  return line.reduce((s, diatonic, bar) => placeNote(s, L(bar), diatonic), state);
}

/** Writes a florid bar: each (diatonic, units) goes in the first empty cell of the bar. */
function writeBar(state: CanonEditorState, bar: number, notes: readonly (readonly [number, number])[]): CanonEditorState {
  return notes.reduce((s, [diatonic, units]) => {
    const index = (s.leader[bar] ?? []).findIndex((cell) => cell.content.kind === 'empty');
    return placeNote(s, L(bar, index), diatonic, units);
  }, state);
}

const pitchOf = (state: CanonEditorState, ref: CanonCellRef): Pitch | undefined => {
  const content = cellAt(state, ref)?.content;
  return content?.kind === 'note' ? content.pitch : undefined;
};

/** Fills every empty free cell of the whole level with a note. */
function fillFree(state: CanonEditorState, leaderLine: readonly number[], followerLine: readonly number[]): CanonEditorState {
  let s = state;
  let l = 0;
  let f = 0;
  for (const voice of ['leader', 'follower'] as const) {
    for (let bar = 0; bar < s.spec.bars; bar++) {
      for (let cell = 0; cell < (s[voice][bar] ?? []).length; cell++) {
        const ref = { voice, bar, cell };
        if (cellAt(s, ref)?.content.kind !== 'empty' || !isWritable(s, ref)) continue;
        s = placeNote(s, ref, voice === 'leader' ? (leaderLine[l++] as number) : (followerLine[f++] as number));
      }
    }
  }
  return s;
}

describe('creating', () => {
  it('lays out an empty whole-note canon: leader bars, entry rests, canonic and free cells', () => {
    const s = make();
    expect(s.leader).toHaveLength(10);
    expect(s.follower[0]?.map((c) => c.content.kind)).toEqual(['rest']);
    expect(s.follower[1]?.[0]?.content.kind).toBe('empty');
    expect(regionOf(s, F(0))).toBe('entry');
    expect(regionOf(s, F(1))).toBe('canonic');
    expect(regionOf(s, F(9))).toBe('free');
    expect(regionOf(s, L(7))).toBe('canonic');
    expect(regionOf(s, L(8))).toBe('free');
    expect(regionOf(s, L(30))).toBeUndefined();
    expect(s.overrides).toEqual([]);
    expect(canCheck(s)).toBe(false);
  });

  it('has no state for an impossible setup', () => {
    expect(newCanonState(spec({ delay: 0 }), C, 1)).toBeUndefined();
    expect(newCanonState(spec({ bars: 6 }), C, 1)).toBeUndefined();
  });

  it('splits the leader bar that holds the end of the canonic part (florid, delay of a minim)', () => {
    const s = make({ level: 'florid', delay: 4 });
    expect(canonLayout(s.spec)?.leaderCanonic).toBe(68);
    expect(s.leader[8]?.map((c) => c.duration.numerator * 8 / c.duration.denominator)).toEqual([4, 4]);
    expect(s.leader[7]).toHaveLength(1);
  });

  it('starts the follower free stretch with a half bar when its canonic part ends inside a bar', () => {
    const s = make({ delay: 4 });
    expect(canonLayout(s.spec)?.followerEnd).toBe(68);
    expect(s.follower[0]?.map((c) => c.content.kind)).toEqual(['rest', 'empty']);
    expect(s.follower[8]?.map((c) => c.content.kind)).toEqual(['empty', 'empty']);
    expect(regionOf(s, F(8, 0))).toBe('canonic');
    expect(regionOf(s, F(8, 1))).toBe('free');
  });
});

describe('writing the leader (whole notes)', () => {
  it('places, moves, alters and clears notes', () => {
    let s = placeNote(make(), L(0), 28);
    expect(pitchOf(s, L(0))).toEqual({ step: 0, alter: 0, octave: 4 });
    s = shiftNote(s, L(0), 1);
    expect(pitchOf(s, L(0))?.step).toBe(1);
    s = setAccidental(s, L(0), 'sharp');
    expect(pitchOf(s, L(0))?.alter).toBe(1);
    s = setAccidental(s, L(0), 'sharp'); // back to the key's own note
    expect(pitchOf(s, L(0))?.alter).toBe(0);
    s = clearCell(s, L(0));
    expect(cellAt(s, L(0))?.content.kind).toBe('empty');
    expect(filledCount(s)).toBe(1); // the follower's entry rest
  });

  it('spells as the key does', () => {
    const s = placeNote(make({}, key(parsePitchClass('D'), 'major')), L(0), 31); // F4 in D major is F sharp
    expect(pitchOf(s, L(0))?.alter).toBe(1);
    expect(pitchOf(placeNote(make({}, A), L(0), 32), L(0))?.alter).toBe(0);
  });

  it('does not write on the follower canonic part or the entry rests', () => {
    const s = make();
    expect(placeNote(s, F(1), 28)).toBe(s);
    expect(placeNote(s, F(0), 28)).toBe(s);
    expect(clearCell(s, F(0))).toBe(s);
  });

  it('refuses ties, values and rests in the whole level', () => {
    const s = placeNote(make(), L(0), 28);
    expect(canTie(s, L(0))).toBe(false);
    expect(canSetValue(s, L(0), 4)).toBe(false);
    expect(toolbarFor(s, L(0))).toEqual({ pitch: true, accidental: true, tie: false, value: false, clear: true });
  });

  it('finds the next empty cell', () => {
    const s = placeNote(make(), L(0), 28);
    expect(nextEmptyCell(s, L(0))).toEqual(L(1));
    expect(nextEmptyCell(make(), F(0))).toEqual(F(9)); // the follower's free cell: its canonic cells are not written by hand
  });
});

describe('the live follower', () => {
  it('shows only the answers whose leader notes exist', () => {
    const half = writeWhole(make(), LINE.slice(0, 5));
    expect(LINE.slice(0, 5).map((_, i) => cellAt(half, F(i + 1))?.content.kind)).toEqual(['note', 'note', 'note', 'note', 'note']);
    expect(cellAt(half, F(6))?.content.kind).toBe('empty');
    expect(half.issue).toBeUndefined();
    expect(canCheck(half)).toBe(false);
    // an answer follows its note as soon as it is written, whatever the order
    const gap = placeNote(make(), L(3), 31);
    expect(cellAt(gap, F(4))?.content.kind).toBe('note');
    expect(cellAt(gap, F(1))?.content.kind).toBe('empty');
    expect(cellAt(clearCell(gap, L(3)), F(4))?.content.kind).toBe('empty');
  });

  it('writes the follower an octave below, one bar later; the free stretch stays empty', () => {
    const s = writeWhole(make());
    expect(LINE.map((_, i) => diatonicIndex(pitchOf(s, F(i + 1)) as Pitch))).toEqual(LINE.map((d) => d - 7));
    expect(cellAt(s, F(9))?.content.kind).toBe('empty');
    expect(cellAt(s, F(0))?.content.kind).toBe('rest');
    expect(isComplete(s)).toBe(false);
  });

  it('follows a change of the leader, also a moved or cleared note', () => {
    let s = writeWhole(make());
    s = shiftNote(s, L(2), 1);
    expect(diatonicIndex(pitchOf(s, F(3)) as Pitch)).toBe(31 - 7);
    s = clearCell(s, L(2));
    expect(cellAt(s, F(3))?.content.kind).toBe('empty');
  });

  it('answers by contrary motion (inversion on the fifth axis, below)', () => {
    const s = writeWhole(make({ interval: 0, inversion: { axis: 5, register: 'below' } }));
    // the tonic is answered by the fifth below (G3); the line goes the other way
    const answers = LINE.map((_, i) => diatonicIndex(pitchOf(s, F(i + 1)) as Pitch));
    expect(answers[0]).toBe(25);
    expect(answers[1]).toBe(24);
    expect(answers[4]).toBe(21);
  });

  it('shows nothing of an inversion until its first note is written', () => {
    const s = make({ interval: 0, inversion: { axis: 5, register: 'below' } });
    const later = placeNote(s, L(1), 29);
    expect(cellAt(later, F(2))?.content.kind).toBe('empty');
    expect(cellAt(placeNote(later, L(0), 28), F(2))?.content.kind).toBe('note');
  });

  it('answers in doubled values (augmentation) over fewer bars', () => {
    const base = make({ scale: 2 });
    expect(canonLayout(base.spec)?.leaderCanonic).toBe(32);
    const s = writeWhole(base, [28, 29, 30, 31]);
    // each answer note is two semibreves, tied across the bar line
    expect(cellAt(s, F(1))?.content).toMatchObject({ kind: 'note', tiedToNext: true });
    expect(cellAt(s, F(2))?.content).toMatchObject({ kind: 'note', tiedToNext: false });
  });

  it('answers a half-bar delay with tied minims', () => {
    const s = writeWhole(make({ delay: 4 }));
    expect(s.follower[0]?.map((c) => c.content.kind)).toEqual(['rest', 'note']);
    expect(cellAt(s, F(0, 1))?.content).toMatchObject({ kind: 'note', tiedToNext: true });
  });

  it('answers a florid leader with the same values', () => {
    let s = make({ level: 'florid' });
    s = writeBar(s, 1, [[28, 4], [30, 4]]);
    expect(s.follower[2]?.map((c) => [c.duration.numerator * 8 / c.duration.denominator, c.content.kind])).toEqual([[4, 'note'], [4, 'note']]);
  });

  it('shows a retrograde answer only when the leader canonic part is complete', () => {
    const s = writeWhole(make({ retrograde: true, delay: 8 }), LINE.slice(0, 7));
    expect(regionOf(s, L(7))).toBe('canonic');
    expect(regionOf(s, L(8))).toBe('free');
    expect(s.follower.flat().some((c) => c.content.kind === 'note')).toBe(false);
    const full = placeNote(s, L(7), LINE[7] as number);
    const line = [...LINE].reverse().map((d) => d - 7);
    line.forEach((diatonic, index) => expect(pitchOf(full, F(index + 1))).toEqual({ step: diatonic % 7, alter: 0, octave: Math.floor(diatonic / 7) }));
    expect(regionOf(full, F(9))).toBe('free');
    expect(cellAt(clearCell(full, L(4)), F(1))?.content.kind).toBe('empty');
  });

  it('retrograde with no delay needs one more canonic note', () => {
    const s = writeWhole(make({ retrograde: true, delay: 0 }));
    expect(s.follower.flat().some((c) => c.content.kind === 'note')).toBe(false);
    const full = placeNote(s, L(8), 28);
    expect(pitchOf(full, F(0))).toEqual({ ...(pitchOf(full, L(8)) as Pitch), octave: (pitchOf(full, L(8)) as Pitch).octave - 1 });
  });

  it('leaves a note whose answer needs a double accidental without answer, and says so', () => {
    let s = writeWhole(make({ interval: 4, transposition: 'real' }), [35, 36, 37, 38, 39, 38, 37, 36]); // C5 D5 E5 F5 G5 ...
    expect(s.issue).toBeUndefined();
    s = placeNote(s, L(2), 34); // B4
    s = setAccidental(s, L(2), 'sharp'); // B sharp: a real fifth above needs F double sharp
    expect(s.issue).toEqual({ error: 'unrepresentable', cells: [L(2)] });
    expect(cellAt(s, F(3))?.content.kind).toBe('empty');
    expect(cellAt(s, F(1))?.content.kind).toBe('note');
    expect(canCheck(s)).toBe(false);
    s = setAccidental(s, L(2), 'sharp'); // the key's own note again
    expect(s.issue).toBeUndefined();
    expect(cellAt(s, F(3))?.content.kind).toBe('note');
  });

  it('leaves a quaver of a diminution without answer, and says so', () => {
    let s = make({ level: 'florid', scale: 0.5, delay: 40 });
    for (let bar = 0; bar < 8; bar++) if (bar !== 3) s = writeBar(s, bar, [[28 + (bar % 3), 4], [29, 4]]);
    expect(s.issue).toBeUndefined();
    s = writeBar(s, 3, [[30, 4], [31, 2], [32, 1], [31, 1]]);
    expect(s.issue?.error).toBe('off-grid');
    expect(s.issue?.cells.length).toBeGreaterThan(0);
  });

  it('keeps the follower free cells while the leader changes', () => {
    let s = placeNote(writeWhole(make()), F(9), 25);
    s = shiftNote(s, L(7), 1);
    expect(pitchOf(s, F(9))).toEqual({ step: 4, alter: 0, octave: 3 });
  });
});

describe('the accidentals of the follower', () => {
  const written = (): CanonEditorState => writeWhole(make());

  it('can be changed on a canonic note only, and nothing else of it', () => {
    expect(setAccidental(make(), F(1), 'sharp')).toEqual(make());
    const s = written();
    expect(toolbarFor(s, F(2))).toEqual({ pitch: false, accidental: true, tie: false, value: false, clear: false });
    expect(setAccidental(s, F(2), 'flat')).not.toBe(s);
    expect(shiftNote(s, F(2), 1)).toBe(s);
    expect(clearCell(s, F(2))).toBe(s);
    expect(placeNote(s, F(2), 30)).toBe(s);
  });

  it('stay when the leader changes elsewhere, and go back with the note they were set on', () => {
    let s = setAccidental(written(), F(2), 'sharp');
    expect(pitchOf(s, F(2))?.alter).toBe(1);
    s = placeNote(s, L(8), 28); // the free tail
    s = shiftNote(s, L(6), 1); // another note of the leader
    expect(pitchOf(s, F(2))?.alter).toBe(1);
    expect(s.overrides).toHaveLength(1);
    s = shiftNote(s, L(1), 1); // the note this answers: its derived pitch changes
    expect(pitchOf(s, F(2))?.alter).toBe(0);
    expect(s.overrides).toHaveLength(0);
  });

  it('are dropped when set back to the derived pitch, and when the options change the answer', () => {
    let s = setAccidental(written(), F(2), 'sharp');
    s = setAccidental(s, F(2), 'sharp');
    expect(s.overrides).toHaveLength(0);
    s = setAccidental(s, F(2), 'sharp');
    const changed = setSpec(s, { interval: 4 }) as CanonEditorState;
    expect(changed.overrides).toHaveLength(0);
  });

  it('change the whole tied note', () => {
    const s = setAccidental(writeWhole(make({ delay: 4 })), F(0, 1), 'sharp');
    expect(pitchOf(s, F(0, 1))?.alter).toBe(1);
    expect(pitchOf(s, F(1, 0))?.alter).toBe(1);
    expect(s.overrides).toHaveLength(1);
  });
});

describe('checking', () => {
  it('builds the exercise when complete, keeping the accidentals the user changed (they are remarks)', () => {
    let s = fillFree(writeWhole(make()), [28, 27], [21]);
    expect(isComplete(s)).toBe(true);
    s = setAccidental(s, F(3), 'sharp');
    expect(canCheck(s)).toBe(true);
    const exercise = toExercise(s);
    expect(exercise).toBeDefined();
    expect(exercise?.canon).toEqual(s.spec);
    const found = checkExercise(exercise!, 'tonal');
    expect(found.some((v) => v.ruleId === 'canonAlteration' && v.severity === 'remark')).toBe(true);
    expect(found.some((v) => v.ruleId === 'canonStructure')).toBe(false);
  });

  it('has no exercise while a cell is empty or a leader note has no answer', () => {
    expect(toExercise(make())).toBeUndefined();
    expect(toExercise(writeWhole(make()))).toBeUndefined();
    const full = fillFree(writeWhole(make({ interval: 4, transposition: 'real' }), [35, 36, 37, 38, 39, 38, 37, 36]), [35, 34], [28]);
    const broken = setAccidental(placeNote(full, L(2), 34), L(2), 'sharp');
    expect(toExercise(broken)).toBeUndefined();
  });
});

describe('the florid level', () => {
  it('writes values with the palette and frees the rest of the bar', () => {
    let s = make({ level: 'florid' });
    s = placeNote(s, L(1), 28, 4);
    expect(s.leader[1]?.map((c) => [c.duration.numerator * 8 / c.duration.denominator, c.content.kind])).toEqual([[4, 'note'], [4, 'empty']]);
    s = placeNote(s, L(1, 1), 29, 2);
    expect(s.leader[1]?.map((c) => c.duration.numerator * 8 / c.duration.denominator)).toEqual([4, 2, 2]);
    s = clearCell(s, L(1, 1));
    expect(s.leader[1]).toHaveLength(2); // the empty time is one minim again
  });

  it('does not allow a quaver on the first crotchet, nor a value that no pattern completes', () => {
    const s = make({ level: 'florid' });
    expect(canSetValue(s, L(1), 1)).toBe(false);
    expect(canSetValue(s, L(1), 4)).toBe(true);
    expect(canSetValue(s, L(9), 4)).toBe(false); // the last bar is a semibreve
  });

  it('changes the value of a note', () => {
    let s = placeNote(make({ level: 'florid' }), L(1), 28, 4);
    expect(canSetValue(s, L(1), 2)).toBe(true);
    s = setValue(s, L(1), 2);
    expect(s.leader[1]?.[0]?.duration).toEqual({ numerator: 1, denominator: 4 });
    expect(toolbarFor(s, L(1)).value).toBe(true);
  });

  it('never lets a note cross the end of the canonic part', () => {
    const s = make({ level: 'florid', delay: 4 }); // the canonic part ends in the middle of bar 8
    const placed = placeNote(s, L(8, 0), 28, 8); // a semibreve would cross it (and the cell is a minim)
    expect(placed.leader[8]?.map((c) => c.content.kind)).toEqual(['note', 'empty']);
    expect(canSetValue(placed, L(8, 0), 8)).toBe(false);
    expect(canSetValue(placed, L(8, 0), 2)).toBe(true);
  });

  it('ties a weak minim into the next bar, which takes the same note', () => {
    let s = make({ level: 'florid' });
    s = placeNote(s, L(1), 28, 4);
    s = placeNote(s, L(1, 1), 30, 4);
    expect(canTie(s, L(1, 1))).toBe(true);
    s = toggleTie(s, L(1, 1));
    expect(cellAt(s, L(1, 1))?.content).toMatchObject({ kind: 'note', tiedToNext: true });
    expect(pitchOf(s, L(2, 0))).toEqual(pitchOf(s, L(1, 1)));
    s = shiftNote(s, L(1, 1), 1); // the tied notes move together
    expect(pitchOf(s, L(2, 0))).toEqual(pitchOf(s, L(1, 1)));
    s = toggleTie(s, L(1, 1));
    expect(cellAt(s, L(1, 1))?.content).toMatchObject({ tiedToNext: false });
    expect(cellAt(s, L(2, 0))?.content.kind).toBe('note');
  });

  it('refuses a tie across the end of the canonic part, and a tie in the last bars', () => {
    let s = make({ level: 'florid' }); // the canonic part ends with bar 7
    s = placeNote(s, L(7), 28, 4);
    s = placeNote(s, L(7, 1), 30, 4);
    expect(canTie(s, L(7, 1))).toBe(false);
    let t = make({ level: 'florid' });
    t = placeNote(t, L(8), 28, 4);
    t = placeNote(t, L(8, 1), 30, 4);
    expect(canTie(t, L(8, 1))).toBe(false); // into the last bar
  });

  it('cuts a tie when the next bar changes', () => {
    let s = make({ level: 'florid' });
    s = placeNote(s, L(1), 28, 4);
    s = placeNote(s, L(1, 1), 30, 4);
    s = toggleTie(s, L(1, 1));
    s = clearCell(s, L(2, 0));
    expect(cellAt(s, L(1, 1))?.content).toMatchObject({ kind: 'note', tiedToNext: false });
  });

  it('edits the half bar of the follower free stretch with the half-bar patterns only', () => {
    const s = make({ level: 'florid', scale: 2, delay: 12 });
    const layout = canonLayout(s.spec);
    expect(layout).toMatchObject({ leaderCanonic: 28, followerEnd: 68 });
    expect(regionOf(s, F(8, 1))).toBe('free');
    const placed = placeNote(s, F(8, 1), 21, 2);
    expect(placed.follower[8]?.map((c) => [c.duration.numerator * 8 / c.duration.denominator, c.content.kind])).toEqual([[4, 'empty'], [2, 'note'], [2, 'empty']]);
    expect(canSetValue(s, F(8, 1), 8)).toBe(false);
    expect(canSetValue(s, F(8, 1), 1)).toBe(false);
  });
});

describe('the options', () => {
  it('keeps the leader and derives the follower again when the answer changes but the layout does not', () => {
    const before = writeWhole(make());
    const changed = setSpec(before, { interval: 4 });
    expect(changed?.leader).toEqual(before.leader);
    expect(diatonicIndex(pitchOf(changed!, F(1)) as Pitch)).toBe(28 + 4);
    expect(setSpec(before, { interval: -7 })).toBe(before);
  });

  it('rebuilds the follower and keeps the leader where it still fits when the layout changes', () => {
    const before = writeWhole(make());
    const changed = setSpec(placeNote(before, L(8), 27), { delay: 16 });
    expect(changed?.follower[1]?.[0]?.content.kind).toBe('rest');
    expect(changed?.follower[2]?.[0]?.content.kind).toBe('note');
    expect(pitchOf(changed!, L(0))).toEqual(pitchOf(before, L(0)));
    expect(pitchOf(changed!, L(8))).toEqual(pitchOf(before, L(8)) ?? { step: 6, alter: 0, octave: 3 });
  });

  it('clears the cells that fall outside the new layout', () => {
    let s = writeWhole(make());
    s = writeBar(make({ level: 'florid' }), 1, [[28, 4]]);
    const shorter = setSpec(s, { bars: 8 }) as CanonEditorState;
    expect(shorter.leader).toHaveLength(8);
    expect(pitchOf(shorter, L(1))).toEqual({ step: 0, alter: 0, octave: 4 });
    const last = setSpec(placeNote(make(), L(9), 28), { bars: 9 }) as CanonEditorState;
    expect(last.leader).toHaveLength(9);
    // bar 9 of the old exercise was its last; in the shorter one bar 8 is the last and it was empty
    expect(cellAt(last, L(8))?.content.kind).toBe('empty');
  });

  it('keeps the follower free notes that sit in the same place', () => {
    const s = placeNote(writeWhole(make()), F(9), 25);
    const changed = setSpec(s, { delay: 16 }) as CanonEditorState; // the follower is free from bar 9 again? no: ends earlier
    const layout = canonLayout(changed.spec);
    expect(layout?.followerEnd).toBe(72);
    expect(pitchOf(changed, F(9))).toEqual({ step: 4, alter: 0, octave: 3 });
  });

  it('starts an empty sheet for another level or key, and refuses an impossible setup', () => {
    const s = writeWhole(make());
    const florid = setSpec(s, { level: 'florid' }) as CanonEditorState;
    expect(florid.spec.level).toBe('florid');
    expect(florid.leader.flat().every((c) => c.content.kind === 'empty')).toBe(true);
    const other = setSpec(s, {}, A) as CanonEditorState;
    expect(other.leader.flat().every((c) => c.content.kind === 'empty')).toBe(true);
    expect(setSpec(s, { delay: 0 })).toBeUndefined();
    expect(setSpec(s, { bars: 20 })).toBeUndefined();
  });

  it('turns the inversion on and off', () => {
    const s = writeWhole(make());
    const inverted = setSpec(s, { inversion: { axis: 3, register: 'above' } }) as CanonEditorState;
    expect(inverted.spec.inversion).toEqual({ axis: 3, register: 'above' });
    const back = setSpec(inverted, { inversion: undefined }) as CanonEditorState;
    expect(back.spec.inversion).toBeUndefined();
    expect(back.spec).toEqual(s.spec);
  });
});

describe('for the screen', () => {
  it('orders the staves with the higher voice first', () => {
    const below = make();
    expect(canonVoices(below.spec)).toEqual({ leader: 0, follower: 1 });
    expect([staffOfVoice(below.spec, 'leader'), staffOfVoice(below.spec, 'follower')]).toEqual([0, 1]);
    const above = make({ interval: 4 });
    expect([staffOfVoice(above.spec, 'leader'), staffOfVoice(above.spec, 'follower')]).toEqual([1, 0]);
    expect([voiceOfStaff(above.spec, 0), voiceOfStaff(above.spec, 1)]).toEqual(['follower', 'leader']);
  });

  it('maps cells to events and back', () => {
    const s = make({ level: 'florid' });
    const placed = placeNote(s, L(2), 28, 4);
    const index = eventIndexOf(placed, L(2, 1));
    expect(index).toBe(3);
    expect(refOfEventIndex(placed, 'leader', index)).toEqual(L(2, 1));
    expect(refOfEventIndex(placed, 'leader', 999)).toBeUndefined();
  });

  it('marks where the canonic parts end', () => {
    const s = make();
    const marks = boundaryMarks(s);
    expect(marks.leaderEnd).toMatchObject({ time: 64, bar: 8, offset: 0, cell: L(8) });
    expect(marks.followerStart).toMatchObject({ time: 8, bar: 1, cell: F(1) });
    expect(marks.followerEnd).toMatchObject({ time: 72, cell: F(9) });
    const half = boundaryMarks(make({ delay: 4 }));
    expect(half.followerEnd).toMatchObject({ time: 68, bar: 8, offset: 4, cell: F(8, 1) });
  });

  it('shows empty cells as placeholders and plays them as rests', () => {
    const s = placeNote(make(), L(0), 28);
    const events = canonNotationEvents(s, 'leader');
    expect(events[0]?.kind).toBe('note');
    expect(events[1]?.kind).toBe('ghost');
    const { voices, indexes } = playbackVoices(s, false);
    expect(voices).toHaveLength(2);
    expect(indexes).toEqual([0, 1]);
    expect(playbackVoices(s, true).indexes).toEqual([0]);
    expect(playbackVoices(make({ interval: 4 }), true).indexes).toEqual([1]);
  });

  it('picks the clefs by the notes, or by the interval while empty', () => {
    expect(canonClefs(make())).toEqual({ leader: 'treble', follower: 'bass', more: [] });
    expect(canonClefs(make({ interval: 4 }))).toEqual({ leader: 'treble', follower: 'treble', more: [] });
    expect(canonClefs(writeWhole(make())).follower).toBe('bass');
  });
});

/** Writes the leader of a whole-note solution into an empty sheet, and its free follower cells. */
function load(solution: NonNullable<ReturnType<typeof generateCanon>>): CanonEditorState {
  let s = newCanonState(solution.exercise.canon as CanonSpec, solution.exercise.tonality, 3) as CanonEditorState;
  const write = (state: CanonEditorState, ref: CanonCellRef, event: (typeof solution.leader)[number]): CanonEditorState => {
    if (event.kind !== 'note') return state;
    const placed = placeNote(state, ref, diatonicIndex(event.pitch));
    const alter = pitchOf(placed, ref)?.alter;
    return alter === event.pitch.alter ? placed : setAccidental(placed, ref, event.pitch.alter === 0 ? 'natural' : event.pitch.alter === 1 ? 'sharp' : 'flat');
  };
  solution.leader.forEach((event, bar) => (s = write(s, L(bar), event)));
  solution.follower.forEach((event, bar) => {
    if (isWritable(s, F(bar))) s = write(s, F(bar), event);
  });
  return s;
}

describe('a generated canon written into the editor', () => {
  it('has the follower the generator made and checks without errors (whole notes)', () => {
    const solution = generateCanon({ spec: spec(), tonality: C, seed: 3 });
    expect(solution).toBeDefined();
    const s = load(solution!);
    expect(isComplete(s)).toBe(true);
    expect(canCheck(s)).toBe(true);
    solution!.follower.forEach((event, bar) => {
      if (event.kind === 'note') expect(pitchOf(s, F(bar))).toEqual(event.pitch);
    });
    expect(checkExercise(toExercise(s)!, 'tonal').filter((v) => v.severity === 'error')).toEqual([]);
  });
});
