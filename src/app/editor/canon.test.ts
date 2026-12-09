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
  fromGenerated,
  generateFollower,
  isComplete,
  isWritable,
  leaderFrom,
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
    expect(s.generated).toBe(false);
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

describe('Genera', () => {
  it('needs the leader canonic part written', () => {
    const half = writeWhole(make(), LINE.slice(0, 5));
    const result = generateFollower(half);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('incomplete');
      expect(result.cells).toEqual([L(5), L(6), L(7)]);
    }
  });

  it('writes the follower an octave below, one bar later; the free stretch stays empty', () => {
    const result = generateFollower(writeWhole(make()));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const s = result.state;
    expect(s.generated).toBe(true);
    expect(s.stale).toBe(false);
    expect(LINE.map((_, i) => diatonicIndex(pitchOf(s, F(i + 1)) as Pitch))).toEqual(LINE.map((d) => d - 7));
    expect(cellAt(s, F(9))?.content.kind).toBe('empty');
    expect(cellAt(s, F(0))?.content.kind).toBe('rest');
    expect(isComplete(s)).toBe(false);
  });

  it('answers by contrary motion (inversion on the fifth axis, below)', () => {
    const s = writeWhole(make({ interval: 0, inversion: { axis: 5, register: 'below' } }), [28, 29, 30, 31, 32, 31, 30, 29]);
    const result = generateFollower(s);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // the tonic is answered by the fifth below (G3); the line goes the other way
    const answers = LINE.map((_, i) => diatonicIndex(pitchOf(result.state, F(i + 1)) as Pitch));
    expect(answers[0]).toBe(25);
    expect(answers[1]).toBe(24);
    expect(answers[4]).toBe(21);
  });

  it('answers in doubled values (augmentation) over fewer bars', () => {
    const base = make({ scale: 2 });
    expect(canonLayout(base.spec)?.leaderCanonic).toBe(32);
    const result = generateFollower(writeWhole(base, [28, 29, 30, 31]));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // each answer note is two semibreves, tied across the bar line
    expect(cellAt(result.state, F(1))?.content).toMatchObject({ kind: 'note', tiedToNext: true });
    expect(cellAt(result.state, F(2))?.content).toMatchObject({ kind: 'note', tiedToNext: false });
  });

  it('answers a half-bar delay with tied minims', () => {
    const result = generateFollower(writeWhole(make({ delay: 4 })));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.follower[0]?.map((c) => c.content.kind)).toEqual(['rest', 'note']);
    expect(cellAt(result.state, F(0, 1))?.content).toMatchObject({ kind: 'note', tiedToNext: true });
  });

  it('answers a retrograde canon with the leader reversed in time, the leader\'s last stretch free', () => {
    const s = writeWhole(make({ retrograde: true, delay: 8 }));
    expect(regionOf(s, L(7))).toBe('canonic');
    expect(regionOf(s, L(8))).toBe('free');
    const result = generateFollower(s);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const line = [...LINE].reverse().map((d) => d - 7);
    line.forEach((diatonic, index) => expect(pitchOf(result.state, F(index + 1))).toEqual({ step: diatonic % 7, alter: 0, octave: Math.floor(diatonic / 7) }));
    expect(result.state.generated).toBe(true);
    expect(regionOf(result.state, F(9))).toBe('free');
  });

  it('retrograde with no delay needs one more canonic note and is incomplete until it is written', () => {
    const s = writeWhole(make({ retrograde: true, delay: 0 }));
    expect(generateFollower(s)).toMatchObject({ ok: false, error: 'incomplete' });
    const full = placeNote(s, L(8), 28);
    const result = generateFollower(full);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(pitchOf(result.state, F(0))).toEqual(pitchOf(full, L(8)) && { ...(pitchOf(full, L(8)) as Pitch), octave: (pitchOf(full, L(8)) as Pitch).octave - 1 });
    // a change in the leader's canonic part makes the answer stale; a change in its free tail does not
    expect(placeNote(result.state, L(3), 33).stale).toBe(true);
    expect(placeNote(result.state, L(9), 30).stale).toBe(false);
  });

  it('reports a note whose answer needs a double accidental, and leaves the state alone', () => {
    let s = writeWhole(make({ interval: 4, transposition: 'real' }), [35, 36, 37, 38, 39, 38, 37, 36]); // C5 D5 E5 F5 G5 ...
    s = placeNote(s, L(2), 34); // B4
    s = setAccidental(s, L(2), 'sharp'); // B sharp: a real fifth above needs F double sharp
    const result = generateFollower(s);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe('unrepresentable');
      expect(result.cells).toEqual([L(2)]);
    }
    expect(s.generated).toBe(false);
  });

  it('reports a diminution that a quaver cannot answer', () => {
    let s = make({ level: 'florid', scale: 0.5, delay: 40 });
    for (let bar = 0; bar < 8; bar++) if (bar !== 3) s = writeBar(s, bar, [[28 + (bar % 3), 4], [29, 4]]);
    s = writeBar(s, 3, [[30, 4], [31, 2], [32, 1], [31, 1]]);
    const result = generateFollower(s);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe('off-grid');
  });
});

describe('the follower out of date', () => {
  const generated = (): CanonEditorState => {
    const result = generateFollower(writeWhole(make()));
    if (!result.ok) throw new Error('no follower');
    return result.state;
  };

  it('is stale after any change of the leader canonic part, and cannot be checked', () => {
    const s = generated();
    for (const changed of [placeNote(s, L(3), 33), shiftNote(s, L(2), 1), setAccidental(s, L(1), 'flat'), clearCell(s, L(4))]) {
      expect(changed.stale).toBe(true);
      expect(canCheck(changed)).toBe(false);
    }
  });

  it('is not stale for a change in the free tail, or a no-op', () => {
    const s = generated();
    expect(placeNote(s, L(8), 28).stale).toBe(false);
    expect(placeNote(s, L(9), 28).stale).toBe(false);
    expect(clearCell(s, L(30))).toBe(s);
  });

  it('is up to date again after Genera, which resets the accidentals', () => {
    let s = generated();
    s = setAccidental(s, F(2), 'sharp');
    expect(pitchOf(s, F(2))?.alter).toBe(1);
    s = shiftNote(s, L(7), 1);
    expect(s.stale).toBe(true);
    const again = generateFollower(s);
    expect(again.ok).toBe(true);
    if (!again.ok) return;
    expect(again.state.stale).toBe(false);
    expect(pitchOf(again.state, F(2))?.alter).toBe(0);
  });

  it('keeps the follower free cells through Genera', () => {
    let s = placeNote(generated(), F(9), 25);
    s = shiftNote(s, L(7), 1);
    const again = generateFollower(s);
    expect(again.ok && pitchOf(again.state, F(9))).toEqual({ step: 4, alter: 0, octave: 3 });
  });

  it('lets the accidental of a canonic follower note change only after Genera, and nothing else', () => {
    const before = writeWhole(make());
    expect(setAccidental(before, F(1), 'sharp')).toBe(before);
    let s = generated();
    expect(toolbarFor(s, F(2))).toEqual({ pitch: false, accidental: true, tie: false, value: false, clear: false });
    expect(setAccidental(s, F(2), 'flat')).not.toBe(s);
    expect(shiftNote(s, F(2), 1)).toBe(s);
    expect(clearCell(s, F(2))).toBe(s);
    expect(placeNote(s, F(2), 30)).toBe(s);
    s = shiftNote(s, L(0), 1); // stale: no more accidentals on the old answer
    expect(setAccidental(s, F(2), 'flat')).toBe(s);
    expect(toolbarFor(s, F(2)).accidental).toBe(false);
  });

  it('changes the whole tied note when its accidental changes', () => {
    const result = generateFollower(writeWhole(make({ delay: 4 })));
    if (!result.ok) throw new Error('no follower');
    const s = setAccidental(result.state, F(0, 1), 'sharp');
    expect(pitchOf(s, F(0, 1))?.alter).toBe(1);
    expect(pitchOf(s, F(1, 0))?.alter).toBe(1);
  });
});

describe('checking', () => {
  it('builds the exercise when complete, keeping the accidentals the user changed (they are remarks)', () => {
    const result = generateFollower(writeWhole(make()));
    if (!result.ok) throw new Error('no follower');
    let s = fillFree(result.state, [28, 27], [21]);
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

  it('has no exercise while the follower is missing or stale', () => {
    expect(toExercise(make())).toBeUndefined();
    const result = generateFollower(writeWhole(make()));
    if (!result.ok) throw new Error('no follower');
    const stale = shiftNote(fillFree(result.state, [28, 27], [21]), L(0), 1);
    expect(toExercise(stale)).toBeUndefined();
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
  it('keeps the leader and marks the follower stale when the answer changes but the layout does not', () => {
    const result = generateFollower(writeWhole(make()));
    if (!result.ok) throw new Error('no follower');
    const changed = setSpec(result.state, { interval: 4 });
    expect(changed?.stale).toBe(true);
    expect(changed?.generated).toBe(true);
    expect(changed?.leader).toEqual(result.state.leader);
    expect(canCheck(changed!)).toBe(false);
    expect(setSpec(result.state, { interval: -7 })).toBe(result.state);
  });

  it('rebuilds the follower and keeps the leader where it still fits when the layout changes', () => {
    const result = generateFollower(writeWhole(make()));
    if (!result.ok) throw new Error('no follower');
    const changed = setSpec(placeNote(result.state, L(8), 27), { delay: 16 });
    expect(changed?.generated).toBe(false);
    expect(changed?.stale).toBe(false);
    expect(changed?.follower[1]?.[0]?.content.kind).toBe('rest');
    expect(changed?.follower[2]?.[0]?.content.kind).toBe('empty');
    expect(pitchOf(changed!, L(0))).toEqual(pitchOf(result.state, L(0)));
    expect(pitchOf(changed!, L(8))).toEqual(pitchOf(result.state, L(8)) ?? { step: 6, alter: 0, octave: 3 });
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
    const result = generateFollower(writeWhole(make()));
    if (!result.ok) throw new Error('no follower');
    const s = placeNote(result.state, F(9), 25);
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
    expect(canonClefs(make())).toEqual({ leader: 'treble', follower: 'bass' });
    expect(canonClefs(make({ interval: 4 }))).toEqual({ leader: 'treble', follower: 'treble' });
    const result = generateFollower(writeWhole(make()));
    if (!result.ok) throw new Error('no follower');
    expect(canonClefs(result.state).follower).toBe('bass');
  });
});

describe('a generated canon', () => {
  it('loads as a finished exercise that checks without errors (whole notes)', () => {
    const solution = generateCanon({ spec: spec(), tonality: C, seed: 3 });
    expect(solution).toBeDefined();
    const s = fromGenerated(solution!) as CanonEditorState;
    expect(s).toBeDefined();
    expect(s.generated && !s.stale).toBe(true);
    expect(isComplete(s)).toBe(true);
    expect(canCheck(s)).toBe(true);
    expect(checkExercise(toExercise(s)!, 'tonal').filter((v) => v.severity === 'error')).toEqual([]);
    // Genera on the loaded leader gives the same follower notes
    const again = generateFollower(s);
    expect(again.ok && again.state.follower).toEqual(s.follower);
  });

  it('loads a florid one as well', () => {
    const solution = generateCanon({ spec: spec({ level: 'florid' }), tonality: A, seed: 1 });
    expect(solution).toBeDefined();
    const s = fromGenerated(solution!) as CanonEditorState;
    expect(canCheck(s)).toBe(true);
    expect(checkExercise(toExercise(s)!, 'tonal').filter((v) => v.severity === 'error')).toEqual([]);
    const again = generateFollower(s);
    expect(again.ok && again.state.follower).toEqual(s.follower);
  });
});

describe('leaderFrom', () => {
  it('keeps the leader of the canonic part and leaves the rest empty', () => {
    const solution = generateCanon({ spec: { level: 'whole', interval: -7, transposition: 'tonal', retrograde: false, scale: 1, delay: 8, bars: 8, coda: 1 }, tonality: key({ step: 0, alter: 0 }, 'major'), seed: 3 });
    expect(solution).toBeDefined();
    const state = leaderFrom(solution as NonNullable<typeof solution>);
    expect(state?.generated).toBe(false);
    expect(state?.leader.flat().filter((cell) => cell.content.kind === 'note').length).toBe(6);
    expect(state?.follower.flat().every((cell) => cell.content.kind !== 'note')).toBe(true);
  });
});
