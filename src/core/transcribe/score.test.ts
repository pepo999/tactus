import { describe, expect, it } from 'vitest';
import { key, parsePitchClass, formatPitch } from '..';
import type { GridItem } from './rhythm';
import { gridFor, layoutBars, normalizeItems, setLength, setPitch, stepsOfValue, toRest, valueOfSteps, valuesFor, writeNote } from './score';
import { signatureOf, spellMidi } from './spell';

const note = (start: number, length: number, midi: number): GridItem => ({ start, length, midi });
const C = key(parsePitchClass('C'), 'major');
const spelled = (midi: number, tonic: string, scale: 'major' | 'minor' = 'major'): string => formatPitch(spellMidi(midi, key(parsePitchClass(tonic), scale)));

describe('spellMidi', () => {
  it('spells the notes of the key as the key does', () => {
    expect(spelled(70, 'F')).toBe('Bb4');
    expect(spelled(66, 'D')).toBe('F#4');
    expect(spelled(63, 'Eb')).toBe('Eb4');
    expect(spelled(68, 'Ab')).toBe('Ab4');
  });
  it('spells chromatic notes with sharps in a sharp key and flats in a flat key', () => {
    expect(spelled(61, 'G')).toBe('C#4');
    expect(spelled(61, 'F')).toBe('Db4');
    expect(spelled(70, 'C')).toBe('Bb4');
    expect(spelled(66, 'C')).toBe('F#4');
  });
  it('keeps every MIDI number: spelling a note gives back the same sound, in every key', () => {
    for (const tonic of ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'F', 'Bb', 'Eb', 'Ab'])
      for (const scale of ['major', 'minor'] as const)
        for (let midi = 48; midi < 84; midi++) {
          const p = spellMidi(midi, key(parsePitchClass(tonic), scale));
          expect((p.octave + 1) * 12 + [0, 2, 4, 5, 7, 9, 11][p.step]! + p.alter).toBe(midi);
        }
  });
  it('has no signature for no key, and counts the signature of a key', () => {
    expect(signatureOf(undefined)).toBe(0);
    expect(signatureOf(key(parsePitchClass('D'), 'major'))).toBe(2);
    expect(signatureOf(key(parsePitchClass('F'), 'major'))).toBe(-1);
    expect(spellMidi(70, undefined).alter).toBe(-1);
  });
});

describe('editing the items', () => {
  const base = normalizeItems([note(0, 2, 60), note(2, 2, 62), note(4, 4, 64)]);
  it('changes a pitch, and a rest becomes a note', () => {
    expect(setPitch(base, 1, 65)[1]).toMatchObject({ midi: 65, length: 2 });
    const withRest = toRest(base, 1);
    expect(withRest[1]).toEqual({ start: 2, length: 2 });
    expect(setPitch(withRest, 1, 67)[1]).toMatchObject({ midi: 67 });
  });
  it('merges neighbouring rests and fills gaps', () => {
    expect(toRest(toRest(base, 1), 2)).toEqual([{ start: 0, length: 2, midi: 60 }, { start: 2, length: 6 }]);
    expect(normalizeItems([note(0, 1, 60), note(3, 1, 62)])).toEqual([note(0, 1, 60), { start: 1, length: 2 }, note(3, 1, 62)]);
  });
  it('shortens a note into a rest and lengthens it over what follows', () => {
    expect(setLength(base, 2, 2)).toEqual([note(0, 2, 60), note(2, 2, 62), note(4, 2, 64), { start: 6, length: 2 }]);
    const longer = setLength(base, 0, 3);
    expect(longer.map((i) => [i.start, i.length, i.midi])).toEqual([[0, 3, 60], [3, 1, 62], [4, 4, 64]]);
    expect(setLength(base, 0, 6).map((i) => [i.start, i.length])).toEqual([[0, 6], [6, 2]]);
  });
  it('writes a note of a chosen length on a rest', () => {
    const rested = toRest(base, 2);
    expect(writeNote(rested, 2, 67, 2).map((i) => [i.start, i.length, i.midi])).toEqual([[0, 2, 60], [2, 2, 62], [4, 2, 67], [6, 2, undefined]]);
  });
});

describe('valuesFor', () => {
  it('writes whole bars as one value and a dotted minim from the start of 4/4', () => {
    expect(valuesFor(0, 4, 4, 1)).toEqual([4]);
    expect(valuesFor(0, 3, 4, 1)).toEqual([3]);
  });
  it('never crosses the middle of a 4/4 bar, nor a beat inside it', () => {
    expect(valuesFor(1, 2, 4, 1)).toEqual([1, 1]);
    expect(valuesFor(1, 3, 4, 1)).toEqual([1, 2]);
    expect(valuesFor(1, 1, 4, 2)).toEqual([1]);
    expect(valuesFor(1, 2, 4, 2)).toEqual([1, 1]); // quaver steps: a quaver at the offbeat then the next beat's
  });
  it('writes a dotted quaver and a semiquaver in a beat of semiquaver steps', () => {
    expect(valuesFor(0, 3, 4, 4)).toEqual([3]);
    expect(valuesFor(3, 1, 4, 4)).toEqual([1]);
  });
  it('lets a 3/4 bar be a dotted minim or a minim and a crotchet', () => {
    expect(valuesFor(0, 3, 3, 1)).toEqual([3]);
    expect(valuesFor(1, 2, 3, 1)).toEqual([2]);
  });
  it('always adds up to the length', () => {
    for (const [beats, perBeat] of [[4, 1], [4, 2], [4, 4], [3, 1], [3, 2], [3, 4]] as const)
      for (let offset = 0; offset < beats * perBeat; offset++)
        for (let length = 1; offset + length <= beats * perBeat; length++)
          expect(valuesFor(offset, length, beats, perBeat).reduce((a, b) => a + b, 0), `${beats}/${perBeat} ${offset}+${length}`).toBe(length);
  });
});

describe('layoutBars', () => {
  it('cuts a note over a bar line into tied pieces and completes the last bar with a rest', () => {
    const pieces = layoutBars(normalizeItems([note(0, 2, 60), note(2, 4, 62), note(6, 1, 64)]), 4, 1);
    expect(pieces.map((p) => [p.bar, p.offset, p.length, p.midi, p.tiedToNext])).toEqual([
      [0, 0, 2, 60, false],
      [0, 2, 2, 62, true],
      [1, 0, 2, 62, false],
      [1, 2, 1, 64, false],
      [1, 3, 1, undefined, false],
    ]);
  });
  it('gives at least one bar for no items and marks uncertain notes', () => {
    expect(layoutBars([], 4, 2).map((p) => [p.bar, p.length])).toEqual([[0, 8]]);
    expect(layoutBars([{ start: 0, length: 2, midi: 60, uncertain: true }], 3, 1)[0]!.uncertain).toBe(true);
  });
  it('keeps every piece inside its bar', () => {
    const items = normalizeItems([note(1, 7, 60), note(8, 3, 62), note(11, 6, 64)]);
    for (const [beats, perBeat] of [[4, 2], [3, 2], [4, 1]] as const) {
      const bar = beats * perBeat;
      for (const p of layoutBars(items, beats, perBeat)) expect(p.offset + p.length).toBeLessThanOrEqual(bar);
    }
    expect(C.kind).toBe('key');
  });
});

describe('the value of a note and its dot', () => {
  it('reads and writes every value on every grid', () => {
    for (const perBeat of [1, 2, 4] as const) {
      for (let index = 0; index <= 4; index++) {
        for (const dotted of [false, true]) {
          const steps = stepsOfValue({ index, dotted }, perBeat);
          if (Number.isInteger(steps)) expect(valueOfSteps(steps, perBeat)).toEqual({ index, dotted });
        }
      }
    }
    expect(valueOfSteps(5, 2)).toBeUndefined(); // a minim tied to a quaver
  });
  it('takes the dot off a dotted minim: a minim and a crotchet rest', () => {
    const items = [{ start: 0, length: 6, midi: 60 }, { start: 6, length: 2, midi: 62 }];
    expect(valueOfSteps(6, 2)).toEqual({ index: 1, dotted: true });
    expect(setLength(items, 0, stepsOfValue({ index: 1, dotted: false }, 2))).toEqual([{ start: 0, length: 4, midi: 60 }, { start: 4, length: 2 }, { start: 6, length: 2, midi: 62 }]);
  });
  it('uses a finer grid only when the dot needs it', () => {
    expect(gridFor({ index: 2, dotted: true }, 1)).toBe(2);
    expect(gridFor({ index: 2, dotted: true }, 2)).toBe(2);
    expect(gridFor({ index: 3, dotted: true }, 2)).toBe(4);
    expect(gridFor({ index: 4, dotted: true }, 2)).toBeUndefined();
  });
});
