import { describe, expect, it } from 'vitest';
import { duration, key, modal, note, parseEvents, parsePitch, parsePitchClass, diatonicIndex } from '../../core';
import {
  buildNotation,
  clefFor,
  diatonicAtY,
  durationCode,
  keySignatureFor,
  measureNumbersFor,
  vexKey,
  yForDiatonic,
  yForPitch,
} from './model';

const dorian = modal('dorian');

describe('keySignatureFor', () => {
  it.each([
    ['Dorian on D', modal('dorian'), 'C'],
    ['Phrygian on E', modal('phrygian'), 'C'],
    ['Dorian on G', modal('dorian', parsePitchClass('G')), 'F'],
    ['Ionian on C', modal('ionian'), 'C'],
    ['D major', key(parsePitchClass('D'), 'major'), 'D'],
    ['A minor', key(parsePitchClass('A'), 'minor'), 'C'],
    ['C minor', key(parsePitchClass('C'), 'minor'), 'Eb'],
    ['Eb major', key(parsePitchClass('Eb'), 'major'), 'Eb'],
    ['F# minor', key(parsePitchClass('F#'), 'minor'), 'A'],
  ])('%s', (_name, tonality, expected) => {
    expect(keySignatureFor(tonality)).toBe(expected);
  });
});

describe('clefFor', () => {
  it('chooses by where the notes lie, and treble for an empty voice', () => {
    expect(clefFor(parseEvents('D5:1 C5:1 E5:1'))).toBe('treble');
    expect(clefFor(parseEvents('D3:1 F3:1 E3:1'))).toBe('bass');
    expect(clefFor(parseEvents('R:1'))).toBe('treble');
    expect(clefFor([])).toBe('treble');
  });
});

describe('durationCode and vexKey', () => {
  it('map plain durations and pitches', () => {
    expect(durationCode({ numerator: 1, denominator: 1 })).toBe('w');
    expect(durationCode({ numerator: 2, denominator: 4 })).toBe('h');
    expect(durationCode({ numerator: 1, denominator: 8 })).toBe('8');
    expect(durationCode({ numerator: 3, denominator: 4 })).toBeUndefined();
    expect(vexKey(parsePitch('F#4'))).toBe('f/4');
  });
});

describe('buildNotation', () => {
  it('splits voices into measures of one whole note', () => {
    const model = buildNotation(
      [{ events: parseEvents('D4:1 F4:1 E4:1') }, { events: parseEvents('A4:1/2 B4:1/2 C5:1 D5:1 E5:1') }],
      dorian,
    );
    expect(model.measureCount).toBe(4);
    expect(model.voices[0]?.measures.map((m) => m.length)).toEqual([1, 1, 1, 0]);
    expect(model.voices[1]?.measures.map((m) => m.map((i) => i.code))).toEqual([['h', 'h'], ['w'], ['w'], ['w']]);
    expect(model.keySignature).toBe('C');
  });

  it('shows at least the requested number of measures', () => {
    expect(buildNotation([{ events: [] }], dorian, { measureCount: 5 }).voices[0]?.measures).toHaveLength(5);
  });

  it('writes an accidental that the key signature does not give, and not again in the same bar', () => {
    // Dorian on D, no signature: C# is an accidental, repeated C# in the bar is not, B natural is not.
    const model = buildNotation([{ events: parseEvents('C#5:1/4 C#5:1/4 C5:1/4 C5:1/4'), clef: 'treble' }], dorian, {
      measureLength: { numerator: 1, denominator: 1 },
    });
    const items = model.voices[0]?.measures.flat() ?? [];
    expect(items.map((i) => i.accidental)).toEqual(['#', undefined, 'n', undefined]);
  });

  it('starts each bar again from the key signature', () => {
    const model = buildNotation([{ events: parseEvents('C#5:1 C#5:1') }], dorian);
    expect(model.voices[0]?.measures.map((m) => m[0]?.accidental)).toEqual(['#', '#']);
  });

  it('does not write the accidentals the key signature already gives', () => {
    // G Dorian: signature F (one flat, Bb). Bb is plain, B natural needs a sign.
    const g = modal('dorian', parsePitchClass('G'));
    const model = buildNotation([{ events: parseEvents('Bb4:1 B4:1') }], g);
    expect(model.voices[0]?.measures.map((m) => m[0]?.accidental)).toEqual([undefined, 'n']);
  });

  it('marks ties and does not repeat the accidental of a tied note', () => {
    const model = buildNotation([{ events: parseEvents('C#5:1/2 C#5:1/2~ C#5:1/2 D5:1/2 E5:1') }], dorian);
    const [first, second, third] = model.voices[0]?.measures.flat() ?? [];
    expect(first?.tiedToNext).toBe(false);
    expect(second?.tiedToNext).toBe(true);
    expect(third?.tiedFromPrevious).toBe(true);
    expect(third?.accidental).toBeUndefined();
  });

  it('rejects an event that crosses a barline', () => {
    expect(() => buildNotation([{ events: parseEvents('D4:1/2 E4:1') }], dorian)).toThrow(RangeError);
  });

  it('keeps rests as items', () => {
    const model = buildNotation([{ events: parseEvents('R:1/2 D4:1/2 E4:1') }], dorian);
    expect(model.voices[0]?.measures[0]?.map((i) => i.kind)).toEqual(['rest', 'note']);
  });
});

describe('staff geometry', () => {
  it('puts the lines where they belong', () => {
    // treble: F5 is the top line, E4 the bottom line (4 lines of 10 px below the top one)
    expect(yForPitch('treble', parsePitch('F5'), 100, 10)).toBe(100);
    expect(yForPitch('treble', parsePitch('E4'), 100, 10)).toBe(140);
    // bass: A3 top line, G2 bottom line
    expect(yForPitch('bass', parsePitch('A3'), 100, 10)).toBe(100);
    expect(yForPitch('bass', parsePitch('G2'), 100, 10)).toBe(140);
  });

  it('reads a position back, snapping to the nearest line or space', () => {
    for (const text of ['C4', 'D4', 'G4', 'B4', 'A5', 'C6']) {
      const d = diatonicIndex(parsePitch(text));
      const y = yForDiatonic('treble', d, 100, 10);
      expect(diatonicAtY('treble', y, 100, 10)).toBe(d);
      expect(diatonicAtY('treble', y + 2, 100, 10)).toBe(d);
      expect(diatonicAtY('treble', y - 2, 100, 10)).toBe(d);
    }
  });
});

describe('dotted notes and an upbeat', () => {
  it('writes a dotted crotchet and splits the bars after a short first bar', () => {
    const model = buildNotation(
      [{ events: [note(parsePitch('G4'), duration(1, 4)), note(parsePitch('C5'), duration(3, 8)), note(parsePitch('D5'), duration(1, 8)), note(parsePitch('E5'), duration(1, 2))] }],
      modal('ionian', parsePitchClass('C')),
      { firstMeasureLength: duration(1, 4) },
    );
    const bars = model.voices[0]!.measures;
    expect(bars.map((bar) => bar.length)).toEqual([1, 3]);
    expect(bars[1]![0]).toMatchObject({ code: 'q', dots: 1 });
  });
});

describe('mergeTies (tied crotchets written as the real note)', () => {
  const crotchets = (pitches: string[], tied: boolean[]) =>
    pitches.map((p, i) => ({ kind: 'note' as const, pitch: parsePitch(p), duration: duration(1, 4), tiedToNext: tied[i] ?? false }));
  const codes = (events: ReturnType<typeof crotchets>) =>
    buildNotation([{ events }], dorian, { measureLength: duration(1, 1), mergeTies: true }).voices[0]?.measures[0]?.map((item) => item.code + (item.dots ? '.' : ''));

  it('writes two tied crotchets on beat 1 or 3 as a minim, three as a dotted minim, four as a semibreve', () => {
    expect(codes(crotchets(['D4', 'D4', 'E4', 'E4'], [true, false, true, false]))).toEqual(['h', 'h']);
    expect(codes(crotchets(['D4', 'D4', 'D4', 'E4'], [true, true, false, false]))).toEqual(['h.', 'q']);
    expect(codes(crotchets(['D4', 'D4', 'D4', 'D4'], [true, true, true, false]))).toEqual(['w']);
  });

  it('leaves a tie that starts on beat 2 as crotchets', () => {
    expect(codes(crotchets(['D4', 'E4', 'E4', 'F4'], [false, true, false, false]))).toEqual(['q', 'q', 'q', 'q']);
  });
});

describe('measure numbers', () => {
  it('count from 1, or from 0 with an upbeat that has no number', () => {
    expect(measureNumbersFor(3, false)).toEqual([1, 2, 3]);
    expect(measureNumbersFor(3, true)).toEqual([null, 1, 2]);
  });

  it('are in the model only when asked, and an upbeat bar is not numbered', () => {
    const events = parseEvents('C4:1/4 D4:1/4 E4:1/4 F4:1/4 G4:1/4 A4:1/4');
    const sources = [{ events }];
    expect(buildNotation(sources, modal('ionian')).measureNumbers).toBeUndefined();
    expect(buildNotation(sources, modal('ionian'), { numberMeasures: true, measureLength: duration(1, 2) }).measureNumbers).toEqual([1, 2, 3]);
    expect(buildNotation(sources, modal('ionian'), { numberMeasures: true, measureLength: duration(1, 2), firstMeasureLength: duration(1, 4) }).measureNumbers?.[0]).toBeNull();
  });
});
