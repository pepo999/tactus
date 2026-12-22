import { describe, expect, it } from 'vitest';
import { canonLayout, canonVoices, diatonicIndex, key, parsePitchClass, type CanonSpec, type Pitch } from '../../core';
import { checkExercise } from '../../rules';
import {
  boundaryMarks,
  canCheck,
  canSetValue,
  canRest,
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
  endlessVoices,
  repeatedBars,
  playbackVoices,
  refOfEventIndex,
  regionOf,
  setAccidental,
  setRest,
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
import { parseCanon, serializeCanon } from './serializeCanon';

const C = key(parsePitchClass('C'), 'major');
const A = key(parsePitchClass('A'), 'minor');

const spec = (changes: Partial<CanonSpec> = {}): CanonSpec => ({
  interval: -7,
  transposition: 'tonal',
  scale: 1,
  delay: 8,
  bars: 10,
  coda: 1,
  ...changes,
});

const make = (changes: Partial<CanonSpec> = {}, tonality = C): CanonEditorState => newCanonState(spec(changes), tonality, 7) as CanonEditorState;
const L = (bar: number, cell = 0): CanonCellRef => ({ voice: 'leader', bar, cell });
const F = (bar: number, cell = 0): CanonCellRef => ({ voice: 'follower', bar, cell });

/** C4 D4 E4 F4 G4 F4 E4 D4 on the first eight bars of the leader (two equal minims a bar). */
const LINE = [28, 29, 30, 31, 32, 31, 30, 29];

function writeLine(state: CanonEditorState, line: readonly number[] = LINE): CanonEditorState {
  return line.reduce((s, diatonic, bar) => placeNote(placeNote(s, L(bar), diatonic, 4), L(bar, 1), diatonic, 4), state);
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

/** Fills every empty free cell: minims, a semibreve in the last bar. */
function fillFree(state: CanonEditorState, leaderPitch: number, followerPitch: number): CanonEditorState {
  let s = state;
  for (const voice of ['leader', 'follower'] as const) {
    for (let bar = 0; bar < s.spec.bars; bar++) {
      for (let cell = 0; cell < (s[voice][bar] ?? []).length; cell++) {
        const ref = { voice, bar, cell };
        if (cellAt(s, ref)?.content.kind !== 'empty' || !isWritable(s, ref)) continue;
        s = placeNote(s, ref, voice === 'leader' ? leaderPitch : followerPitch, bar === s.spec.bars - 1 ? 8 : 4);
      }
    }
  }
  return s;
}

describe('creating', () => {
  it('lays out an empty canon: leader bars, entry rests, canonic and free cells', () => {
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

  it('splits the leader bar that holds the end of the canonic part (delay of a minim)', () => {
    const s = make({ delay: 4 });
    expect(canonLayout(s.spec)?.leaderCanonic).toBe(68);
    expect(s.leader[8]?.map((c) => c.duration.numerator * 8 / c.duration.denominator)).toEqual([4, 4]);
    expect(s.leader[7]).toHaveLength(1);
  });

  it('starts the follower free stretch with a half bar when its canonic part ends inside a bar', () => {
    const s = make({ scale: 2, delay: 12 });
    expect(canonLayout(s.spec)?.followerEnd).toBe(68);
    expect(s.follower[1]?.map((c) => c.content.kind)).toEqual(['rest', 'empty']);
    expect(s.follower[8]?.map((c) => c.content.kind)).toEqual(['empty', 'empty']);
    expect(regionOf(s, F(8, 0))).toBe('canonic');
    expect(regionOf(s, F(8, 1))).toBe('free');
  });
});

describe('writing the leader', () => {
  it('places, moves, alters and clears notes', () => {
    let s = placeNote(make(), L(0), 28, 4);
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
    const s = placeNote(make({}, key(parsePitchClass('D'), 'major')), L(0), 31, 4); // F4 in D major is F sharp
    expect(pitchOf(s, L(0))?.alter).toBe(1);
    expect(pitchOf(placeNote(make({}, A), L(0), 32, 4), L(0))?.alter).toBe(0);
  });

  it('does not write on the follower canonic part or the entry rests', () => {
    const s = make();
    expect(placeNote(s, F(1), 28, 4)).toBe(s);
    expect(placeNote(s, F(0), 28, 4)).toBe(s);
    expect(clearCell(s, F(0))).toBe(s);
  });

  it('finds the next empty cell', () => {
    const s = placeNote(make(), L(0), 28, 4);
    expect(nextEmptyCell(s, L(0))).toEqual(L(0, 1));
    expect(nextEmptyCell(make(), F(0))).toEqual(F(9)); // the follower's free cell: its canonic cells are not written by hand
  });
});

describe('the live follower', () => {
  it('shows only the answers whose leader notes exist', () => {
    const half = writeLine(make(), LINE.slice(0, 5));
    expect(LINE.slice(0, 5).map((_, i) => cellAt(half, F(i + 1))?.content.kind)).toEqual(['note', 'note', 'note', 'note', 'note']);
    expect(cellAt(half, F(6))?.content.kind).toBe('empty');
    expect(half.issue).toBeUndefined();
    expect(canCheck(half)).toBe(false);
    // an answer follows its note as soon as it is written, whatever the order
    const gap = placeNote(make(), L(3), 31, 4);
    expect(cellAt(gap, F(4))?.content.kind).toBe('note');
    expect(cellAt(gap, F(1))?.content.kind).toBe('empty');
    expect(cellAt(clearCell(gap, L(3)), F(4))?.content.kind).toBe('empty');
  });

  it('writes the follower an octave below, one bar later; the free stretch stays empty', () => {
    const s = writeLine(make());
    expect(LINE.map((_, i) => diatonicIndex(pitchOf(s, F(i + 1)) as Pitch))).toEqual(LINE.map((d) => d - 7));
    expect(cellAt(s, F(9))?.content.kind).toBe('empty');
    expect(cellAt(s, F(0))?.content.kind).toBe('rest');
    expect(isComplete(s)).toBe(false);
  });

  it('follows a change of the leader, also a moved or cleared note', () => {
    let s = writeLine(make());
    s = shiftNote(s, L(2), 1);
    expect(diatonicIndex(pitchOf(s, F(3)) as Pitch)).toBe(31 - 7);
    s = clearCell(s, L(2));
    expect(cellAt(s, F(3))?.content.kind).toBe('empty');
  });

  it('answers by contrary motion (inversion on the fifth axis, below)', () => {
    const s = writeLine(make({ interval: 0, inversion: { axis: 5, register: 'below' } }));
    // the tonic is answered by the fifth below (G3); the line goes the other way
    const answers = LINE.map((_, i) => diatonicIndex(pitchOf(s, F(i + 1)) as Pitch));
    expect(answers[0]).toBe(25);
    expect(answers[1]).toBe(24);
    expect(answers[4]).toBe(21);
  });

  it('shows nothing of an inversion until its first note is written', () => {
    const s = make({ interval: 0, inversion: { axis: 5, register: 'below' } });
    const later = placeNote(s, L(1), 29, 4);
    expect(cellAt(later, F(2))?.content.kind).toBe('empty');
    expect(cellAt(placeNote(later, L(0), 28, 4), F(2))?.content.kind).toBe('note');
  });

  it('answers in doubled values (augmentation) over fewer bars', () => {
    const base = make({ scale: 2 });
    expect(canonLayout(base.spec)?.leaderCanonic).toBe(32);
    const s = writeLine(base, [28, 29, 30, 31]);
    // each minim is answered by a semibreve
    expect(s.follower[1]?.map((c) => c.content.kind)).toEqual(['note']);
    expect(s.follower[2]?.map((c) => c.content.kind)).toEqual(['note']);
  });

  it('answers half a bar later across the beats', () => {
    const s = writeLine(make({ delay: 4 }));
    expect(s.follower[0]?.map((c) => c.content.kind)).toEqual(['rest', 'note']);
    expect(cellAt(s, F(1, 0))?.content.kind).toBe('note');
  });

  it('answers with the same values', () => {
    let s = make();
    s = writeBar(s, 1, [[28, 4], [30, 4]]);
    expect(s.follower[2]?.map((c) => [c.duration.numerator * 8 / c.duration.denominator, c.content.kind])).toEqual([[4, 'note'], [4, 'note']]);
  });

  it('leaves a note whose answer needs a double accidental without answer, and says so', () => {
    let s = writeLine(make({ interval: 4, transposition: 'real' }), [35, 36, 37, 38, 39, 38, 37, 36]); // C5 D5 E5 F5 G5 ...
    expect(s.issue).toBeUndefined();
    s = placeNote(s, L(2), 34, 4); // B4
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
    let s = make({ scale: 0.5, delay: 40 });
    for (let bar = 0; bar < 8; bar++) if (bar !== 3) s = writeBar(s, bar, [[28 + (bar % 3), 4], [29, 4]]);
    expect(s.issue).toBeUndefined();
    s = writeBar(s, 3, [[30, 4], [31, 2], [32, 1], [31, 1]]);
    expect(s.issue?.error).toBe('off-grid');
    expect(s.issue?.cells.length).toBeGreaterThan(0);
  });

  it('keeps the follower free cells while the leader changes', () => {
    let s = placeNote(writeLine(make()), F(9), 25, 8);
    s = shiftNote(s, L(7), 1);
    expect(pitchOf(s, F(9))).toEqual({ step: 4, alter: 0, octave: 3 });
  });
});

describe('the accidentals of the follower', () => {
  const written = (): CanonEditorState => writeLine(make());

  it('can be changed on a canonic note only, and nothing else of it', () => {
    expect(setAccidental(make(), F(1), 'sharp')).toEqual(make());
    const s = written();
    expect(toolbarFor(s, F(2))).toEqual({ pitch: false, accidental: true, tie: false, value: false, rest: false, clear: false });
    expect(setAccidental(s, F(2), 'flat')).not.toBe(s);
    expect(shiftNote(s, F(2), 1)).toBe(s);
    expect(clearCell(s, F(2))).toBe(s);
    expect(placeNote(s, F(2), 30, 4)).toBe(s);
  });

  it('stay when the leader changes elsewhere, and go back with the note they were set on', () => {
    let s = setAccidental(written(), F(2), 'sharp');
    expect(pitchOf(s, F(2))?.alter).toBe(1);
    s = placeNote(s, L(8), 28, 4); // the free tail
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
    let tied = placeNote(placeNote(make(), L(1), 28, 4), L(1, 1), 30, 4);
    tied = toggleTie(tied, L(1, 1));
    const s = setAccidental(tied, F(2, 1), 'sharp');
    expect(pitchOf(s, F(2, 1))?.alter).toBe(1);
    expect(pitchOf(s, F(3, 0))?.alter).toBe(1);
    expect(s.overrides).toHaveLength(1);
  });
});

describe('checking', () => {
  it('builds the exercise when complete, keeping the accidentals the user changed (they are remarks)', () => {
    let s = fillFree(writeLine(make()), 28, 21);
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
    expect(toExercise(writeLine(make()))).toBeUndefined();
    const full = fillFree(writeLine(make({ interval: 4, transposition: 'real' }), [35, 36, 37, 38, 39, 38, 37, 36]), 35, 28);
    const broken = setAccidental(placeNote(full, L(2), 34, 4), L(2), 'sharp');
    expect(toExercise(broken)).toBeUndefined();
  });
});

describe('note values and ties', () => {
  it('writes values with the palette and frees the rest of the bar', () => {
    let s = make();
    s = placeNote(s, L(1), 28, 4);
    expect(s.leader[1]?.map((c) => [c.duration.numerator * 8 / c.duration.denominator, c.content.kind])).toEqual([[4, 'note'], [4, 'empty']]);
    s = placeNote(s, L(1, 1), 29, 2);
    expect(s.leader[1]?.map((c) => c.duration.numerator * 8 / c.duration.denominator)).toEqual([4, 2, 2]);
    s = clearCell(s, L(1, 1));
    expect(s.leader[1]).toHaveLength(2); // the empty time is one minim again
  });

  it('does not allow a quaver on the first crotchet, nor a value that no pattern completes', () => {
    const s = make();
    expect(canSetValue(s, L(1), 1)).toBe(false);
    expect(canSetValue(s, L(1), 4)).toBe(true);
    expect(canSetValue(s, L(9), 4)).toBe(false); // the last bar is a semibreve
  });

  it('changes the value of a note', () => {
    let s = placeNote(make(), L(1), 28, 4);
    expect(canSetValue(s, L(1), 2)).toBe(true);
    s = setValue(s, L(1), 2);
    expect(s.leader[1]?.[0]?.duration).toEqual({ numerator: 1, denominator: 4 });
    expect(toolbarFor(s, L(1)).value).toBe(true);
  });

  it('never lets a note cross the end of the canonic part', () => {
    const s = make({ delay: 4 }); // the canonic part ends in the middle of bar 8
    const placed = placeNote(s, L(8, 0), 28, 8); // a semibreve would cross it (and the cell is a minim)
    expect(placed.leader[8]?.map((c) => c.content.kind)).toEqual(['note', 'empty']);
    expect(canSetValue(placed, L(8, 0), 8)).toBe(false);
    expect(canSetValue(placed, L(8, 0), 2)).toBe(true);
  });

  it('ties a weak minim into the next bar, which takes the same note', () => {
    let s = make();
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
    let s = make(); // the canonic part ends with bar 7
    s = placeNote(s, L(7), 28, 4);
    s = placeNote(s, L(7, 1), 30, 4);
    expect(canTie(s, L(7, 1))).toBe(false);
    let t = make();
    t = placeNote(t, L(8), 28, 4);
    t = placeNote(t, L(8, 1), 30, 4);
    expect(canTie(t, L(8, 1))).toBe(false); // into the last bar
  });

  it('cuts a tie when the next bar changes', () => {
    let s = make();
    s = placeNote(s, L(1), 28, 4);
    s = placeNote(s, L(1, 1), 30, 4);
    s = toggleTie(s, L(1, 1));
    s = clearCell(s, L(2, 0));
    expect(cellAt(s, L(1, 1))?.content).toMatchObject({ kind: 'note', tiedToNext: false });
  });

  it('edits the half bar of the follower free stretch with the half-bar patterns only', () => {
    const s = make({ scale: 2, delay: 12 });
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
    const before = writeLine(make());
    const changed = setSpec(before, { interval: 4 });
    expect(changed?.leader).toEqual(before.leader);
    expect(diatonicIndex(pitchOf(changed!, F(1)) as Pitch)).toBe(28 + 4);
    expect(setSpec(before, { interval: -7 })).toBe(before);
  });

  it('rebuilds the follower and keeps the leader where it still fits when the layout changes', () => {
    const before = writeLine(make());
    const changed = setSpec(placeNote(before, L(8), 27, 4), { delay: 16 });
    expect(changed?.follower[1]?.[0]?.content.kind).toBe('rest');
    expect(changed?.follower[2]?.[0]?.content.kind).toBe('note');
    expect(pitchOf(changed!, L(0))).toEqual(pitchOf(before, L(0)));
    expect(pitchOf(changed!, L(8))).toEqual(pitchOf(before, L(8)) ?? { step: 6, alter: 0, octave: 3 });
  });

  it('clears the cells that fall outside the new layout', () => {
    let s = writeLine(make());
    s = writeBar(make(), 1, [[28, 4]]);
    const shorter = setSpec(s, { bars: 8 }) as CanonEditorState;
    expect(shorter.leader).toHaveLength(8);
    expect(pitchOf(shorter, L(1))).toEqual({ step: 0, alter: 0, octave: 4 });
    const last = setSpec(placeNote(make(), L(9), 28, 8), { bars: 9 }) as CanonEditorState;
    expect(last.leader).toHaveLength(9);
    // bar 9 of the old exercise was its last; in the shorter one bar 8 is the last and it was empty
    expect(cellAt(last, L(8))?.content.kind).toBe('empty');
  });

  it('keeps the follower free notes that sit in the same place', () => {
    const s = placeNote(writeLine(make()), F(9), 25, 8);
    const changed = setSpec(s, { delay: 16 }) as CanonEditorState; // the follower is free from bar 9 again? no: ends earlier
    const layout = canonLayout(changed.spec);
    expect(layout?.followerEnd).toBe(72);
    expect(pitchOf(changed, F(9))).toEqual({ step: 4, alter: 0, octave: 3 });
  });

  it('starts an empty sheet for another key, and refuses an impossible setup', () => {
    const s = writeLine(make());
    const other = setSpec(s, {}, A) as CanonEditorState;
    expect(other.leader.flat().every((c) => c.content.kind === 'empty')).toBe(true);
    expect(setSpec(s, { delay: 0 })).toBeUndefined();
    expect(setSpec(s, { bars: 20 })).toBeUndefined();
  });

  it('turns the inversion on and off', () => {
    const s = writeLine(make());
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
    const s = make();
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
    const half = boundaryMarks(make({ scale: 2, delay: 12 }));
    expect(half.followerEnd).toMatchObject({ time: 68, bar: 8, offset: 4, cell: F(8, 1) });
  });

  it('shows empty cells as placeholders and plays them as rests', () => {
    const s = placeNote(make(), L(0), 28, 4);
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
    expect(canonClefs(writeLine(make())).follower).toBe('bass');
  });
});

describe('retrograde and counter-time', () => {
  const pitches = (state: CanonEditorState, voice: 'leader' | 'follower') =>
    canonNotationEvents(state, voice).map((e) => (e.kind === 'note' ? e.pitch.step : e.kind));

  it('the follower sings the bar backwards', () => {
    let state = make({ retrograde: 1 });
    state = placeNote(state, L(0, 0), 35, 4);
    state = placeNote(state, L(0, 1), 36, 4);
    expect(pitches(state, 'follower').slice(0, 3)).toEqual(['rest', 1, 0]);
  });

  it('no tie leaves a retrograde stretch', () => {
    let state = make({ retrograde: 1 });
    state = placeNote(state, L(0, 0), 35, 4);
    state = placeNote(state, L(0, 1), 36, 4);
    expect(canTie(state, L(0, 1))).toBe(false);
    let plain = make();
    plain = placeNote(plain, L(0, 0), 35, 4);
    plain = placeNote(plain, L(0, 1), 36, 4);
    expect(canTie(plain, L(0, 1))).toBe(true);
    // switching to a retrograde answer cuts the tie that crosses the stretch
    const tied = toggleTie(plain, L(0, 1));
    const turned = setSpec(tied, { retrograde: 1 })!;
    expect(cellAt(turned, L(0, 1))?.content).toMatchObject({ tiedToNext: false });
  });

  it('in counter-time the answer enters after three crotchets and the imitated part ends on a crotchet', () => {
    let state = make({ delay: 6 });
    state = placeNote(state, L(0, 0), 35, 4);
    const follower = canonNotationEvents(state, 'follower');
    const first = follower.findIndex((e) => e.kind === 'note');
    const before = follower.slice(0, first).reduce((sum, e) => sum + (e.duration.numerator * 8) / e.duration.denominator, 0);
    expect(before).toBe(6);
    expect(boundaryMarks(state).leaderEnd.time).toBe(66);
  });
});

describe('rests', () => {
  const kind = (state: CanonEditorState, ref: CanonCellRef) => cellAt(state, ref)?.content.kind;

  it('are written in the leader and repeated by the follower', () => {
    const s = setRest(writeLine(make()), L(2), 4);
    expect(kind(s, L(2))).toBe('rest');
    expect(kind(s, F(3))).toBe('rest');
    expect(kind(s, F(3, 1))).toBe('note');
    expect(pitchOf(clearCell(s, L(2)), L(2))).toBeUndefined();
    expect(kind(clearCell(s, L(2)), F(3))).toBe('empty');
  });

  it('may last a crotchet or a whole bar, and change value', () => {
    let s = setRest(make(), L(1), 2);
    expect(s.leader[1]?.[0]).toMatchObject({ content: { kind: 'rest' } });
    expect(kind(s, L(1, 1))).toBe('empty');
    s = setValue(s, L(1), 8);
    expect(s.leader[1]).toHaveLength(1);
    expect(s.follower[2]).toHaveLength(1);
    expect(kind(s, F(2))).toBe('rest');
  });

  it('are not written at the cadence, in the last bar or in the imitated follower', () => {
    const s = make();
    expect(canRest(s, L(9), 8)).toBe(false);
    expect(setRest(s, L(8), 8).leader[8]).not.toHaveLength(1); // falls back on a shorter one
    const half = placeNote(s, L(8), 28, 4);
    // the second half of the penultimate bar: only its first crotchet may be silent
    expect(setRest(half, L(8, 1), 4).leader[8]?.map((c) => c.content.kind)).toEqual(['note', 'rest', 'empty']);
    expect(canRest(s, F(3), 4)).toBe(false);
  });

  it('may open the leader, also of an inversion', () => {
    const s = setRest(writeLine(make({ interval: 0, inversion: { axis: 5, register: 'below' } })), L(0), 4);
    expect(kind(s, F(1))).toBe('rest');
    expect(kind(s, F(1, 1))).toBe('note');
  });

  it('come back from a save, for every scale', () => {
    for (const changes of [{}, { scale: 2 as const }, { scale: 0.5 as const, delay: 40 }, { retrograde: 1 as const }]) {
      const s = setRest(setRest(make(changes), L(1), 2), L(0), 4);
      expect(kind(s, L(0))).toBe('rest');
      expect(parseCanon(JSON.parse(JSON.stringify(serializeCanon(s))))).toEqual(s);
    }
  });
});

describe('an infinite canon', () => {
  const endless = (changes: Partial<CanonSpec> = {}): CanonEditorState => make({ infinite: true, coda: 0, ...changes });

  it('brings the leader and its answers back to their beginning', () => {
    const s = writeLine(endless({ bars: 10 }), [28, 29, 30, 31, 32, 31, 30, 29, 28]);
    expect(regionOf(s, L(9))).toBe('return');
    expect(isWritable(s, L(9))).toBe(false);
    expect(pitchOf(s, L(9))).toEqual(pitchOf(s, L(0)));
    expect(isComplete(s)).toBe(true); // nothing else to write
    const moved = shiftNote(s, L(0), 1);
    expect(pitchOf(moved, L(9))).toEqual(pitchOf(moved, L(0)));
    const ex = toExercise(s);
    expect(ex && checkExercise(ex, 'tonal').filter((v) => v.ruleId === 'canonStructure')).toEqual([]);
  });

  it('works with several answers, whose accidentals come back too', () => {
    const three = endless({ interval: 0, bars: 10, more: [{ interval: -7, delay: 16 }] });
    const s = writeLine(three);
    expect(isComplete(s)).toBe(true);
    const f = (bar: number): CanonCellRef => ({ voice: 'follower', bar, cell: 0 });
    expect(regionOf(s, f(9))).toBe('return');
    const sharp = setAccidental(s, f(1), 'sharp');
    expect(pitchOf(sharp, f(1))?.alter).toBe(1);
    expect(pitchOf(sharp, f(9))?.alter).toBe(1);
    const other = setAccidental(s, { voice: 'follower2', bar: 3, cell: 0 }, 'sharp');
    expect(pitchOf(other, { voice: 'follower2', bar: 3, cell: 0 })?.alter).toBe(1); // the third voice keeps its own
    expect(pitchOf(shiftNote(other, L(5), 1), { voice: 'follower2', bar: 3, cell: 0 })?.alter).toBe(1);
    const ex = toExercise(sharp);
    expect(ex && checkExercise(ex, 'tonal').filter((v) => v.ruleId === 'canonStructure')).toEqual([]);
  });

  it('never has a last bar: ties and rests go up to the end of the round', () => {
    const s = writeLine(endless({ bars: 10 }), [28, 29, 30, 31, 32, 31, 30, 29, 28]);
    expect(canTie(s, L(8, 1))).toBe(false); // it would cross into the return
    expect(canRest(s, L(8, 1), 4)).toBe(true);
    expect(canSetValue(s, L(8), 8)).toBe(false);
  });

  it('is sung on for the playback and repeats from the last entry', () => {
    const s = writeLine(endless({ interval: 0, bars: 10, more: [{ interval: -7, delay: 16 }] }));
    expect(repeatedBars(s)).toEqual({ from: 2, to: 10 });
    expect(repeatedBars(make())).toBeUndefined();
    const { voices } = playbackVoices(s, false);
    const lengths = endlessVoices(s, voices, 2).map((v) => v.events.reduce((sum, e) => sum + e.duration.numerator / e.duration.denominator, 0));
    expect(lengths).toEqual([26, 26, 26]);
  });

  it('comes back from a save, and a changed return is refused', () => {
    const s = writeLine(endless({ bars: 10 }));
    const data = JSON.parse(JSON.stringify(serializeCanon(s)));
    expect(parseCanon(data)).toEqual(s);
    data.leader[9][0].content.pitch.step = 5;
    expect(parseCanon(data)).toBeUndefined();
  });

  it('can be switched on and off without losing the leader', () => {
    const plain = writeLine(make());
    const on = setSpec(plain, { infinite: true, coda: 0 }) as CanonEditorState;
    expect(pitchOf(on, L(9))).toEqual(pitchOf(on, L(0)));
    const off = setSpec(on, { infinite: undefined, coda: 1 }) as CanonEditorState;
    expect(pitchOf(off, L(3))).toEqual(pitchOf(plain, L(3)));
    expect(isWritable(off, L(9))).toBe(true);
  });
});
