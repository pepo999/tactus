import { describe, expect, it } from 'vitest';
import { pitch } from './pitch';
import {
  INSTRUMENT_TONICS,
  INTERVAL_FIFTHS,
  MEANTONE_FIFTH,
  TEMPERAMENT_IDS,
  anchorOf,
  demoCadence,
  deviation,
  fifthsOf,
  intervalDeviation,
  keyDeviations,
  parseTemperamentSettings,
  temperNotes,
  windowSpelling,
  type TemperamentId,
} from './temperament';
import { frequencyOf, temperedFrequency } from './tuning';
import type { TimedNote } from './playback';
import { playbackEvents, toSeconds } from './playback';
import { cantusFirmus, parseEvents } from './voice';


const C = { step: 0, alter: 0 } as const;
const close = (found: number, wanted: number, digits = 2): void => expect(found).toBeCloseTo(wanted, digits);
const cents = (id: TemperamentId, midi: number, tonic = C): number => deviation(id, { midi }, tonic);

describe('fixed temperaments (cents above C, A kept at the tuning frequency)', () => {
  const above: Record<string, number[]> = {
    werckmeister3: [0, 90.225, 192.18, 294.135, 390.225, 498.045, 588.27, 696.09, 792.18, 888.27, 996.09, 1092.18],
    kirnberger3: [0, 90.225, 193.157, 294.135, 386.314, 498.045, 590.224, 696.578, 792.18, 889.735, 996.09, 1088.269],
    vallotti: [0, 94.135, 196.09, 298.045, 392.18, 501.955, 592.18, 698.045, 796.09, 894.135, 1000, 1090.225],
    young: [0, 90.225, 196.09, 294.135, 392.18, 498.045, 588.27, 698.045, 792.18, 894.135, 996.09, 1090.225],
  };
  for (const [id, table] of Object.entries(above)) {
    it(`${id} matches its table`, () => {
      const d = keyDeviations(id as TemperamentId, C);
      const shift = (table[9] as number) - 900;
      table.forEach((value, index) => close(d[index] as number, value - 100 * index - shift));
      close(d[9] as number, 0, 9);
    });
  }
  it('the deviation table of the design', () => {
    close(cents('werckmeister3', 60), 11.73, 2);
    close(cents('kirnberger3', 60), 10.265, 2);
    close(cents('vallotti', 60), 5.865, 2);
    close(cents('young', 61), -3.91, 2);
  });
  it('ignores the tonic and the spelling', () => {
    expect(deviation('vallotti', { midi: 66, pitch: pitch(3, 1, 4) }, { step: 6, alter: 1 })).toBe(deviation('vallotti', { midi: 66, pitch: pitch(4, -1, 4) }, C));
  });
});

describe('tonic temperaments', () => {
  it('keep the tonic at 0 for every tonic on offer', () => {
    for (const id of ['pythagorean', 'meantone', 'just'] as const) {
      for (const tonic of INSTRUMENT_TONICS) {
        const midi = 60 + ((((tonic.step === 0 ? 0 : [0, 2, 4, 5, 7, 9, 11][tonic.step]) as number) + tonic.alter + 12) % 12);
        close(deviation(id, { midi }, tonic), 0, 9);
        close(deviation(id, { midi, pitch: { step: tonic.step, alter: tonic.alter, octave: 4 } }, tonic), 0, 9);
      }
    }
  });
  it('Pythagorean and meantone table, tonic C, with spelling', () => {
    const at = (id: 'pythagorean' | 'meantone' | 'just', step: 0 | 1 | 2 | 3 | 4 | 5 | 6, alter: -1 | 0 | 1) => deviation(id, { midi: 60, pitch: pitch(step, alter, 4) }, C);
    close(at('pythagorean', 2, 0), 7.82, 2);
    close(at('meantone', 2, 0), -13.686, 2);
    close(at('meantone', 5, -1), 13.686, 2);
    close(at('pythagorean', 3, 0), -1.955, 2);
    close(at('pythagorean', 3, 1), 11.73, 2);
  });
  it('G sharp and A flat differ by 41 cents in meantone (spelling counts)', () => {
    const sharp = deviation('meantone', { midi: 68, pitch: pitch(4, 1, 4) }, C);
    const flat = deviation('meantone', { midi: 68, pitch: pitch(5, -1, 4) }, C);
    close(flat - sharp, 41.059, 2);
  });
  it('just intonation gives the ratios from the tonic', () => {
    const above = (midi: number, step: 0 | 1 | 2 | 3 | 4 | 5 | 6, alter: -1 | 0 | 1) => 100 * (midi - 60) + deviation('just', { midi, pitch: pitch(step, alter, 4) }, C);
    close(above(64, 2, 0), 386.314, 2); // 5/4
    close(above(63, 2, -1), 315.641, 2); // 6/5
    close(above(70, 6, -1), 1017.596, 2); // 9/5
    close(above(67, 4, 0), 701.955, 2); // 3/2
    close(above(65, 3, 0), 498.045, 2); // 4/3
    close(above(71, 6, 0), 1088.269, 2); // 15/8
  });
  it('is transposition invariant: the same degrees get the same deviations in C and in F sharp', () => {
    const f = { step: 3, alter: 1 } as const;
    const inC = keyDeviations('meantone', C);
    const inF = keyDeviations('meantone', f);
    for (let degree = 0; degree < 12; degree++) close(inC[degree] as number, inF[(degree + 6) % 12] as number, 9);
  });
  it('the 12-key window from C runs from A flat to C sharp', () => {
    const spelled = Array.from({ length: 12 }, (_, p) => windowSpelling(p, C));
    expect(spelled.map((s) => (s ? fifthsOf(s) : undefined)).sort((a, b) => (a as number) - (b as number))).toEqual([-4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7]);
  });
  it('the window gives a spelling for every pitch class of the usual tonics or undefined, never a wrong note', () => {
    for (const tonic of INSTRUMENT_TONICS) {
      for (let p = 0; p < 12; p++) {
        const s = windowSpelling(p, tonic);
        if (s) expect((([0, 2, 4, 5, 7, 9, 11][s.step] as number) + s.alter + 12) % 12).toBe(p);
      }
    }
  });
  it('the keyboard (no spelling) in C uses the window: the wolf C sharp to A flat in meantone', () => {
    const d = keyDeviations('meantone', C);
    close(700 + (d[8] as number) - (d[1] as number), 737.637, 2);
    const p = keyDeviations('pythagorean', C);
    close(700 + (p[8] as number) - (p[1] as number), 678.495, 2);
  });
  it('MEANTONE_FIFTH is the quarter-comma fifth', () => close(MEANTONE_FIFTH, 696.578, 2));
});

describe('every temperament', () => {
  it('equal gives zeros, exactly, and temperNotes returns the same array', () => {
    expect(keyDeviations('equal', C).every((value) => value === 0)).toBe(true);
    const notes: TimedNote[] = [{ voiceIndex: 0, midi: 60, startSeconds: 0, durationSeconds: 1 }];
    expect(temperNotes(notes, 'equal', C)).toBe(notes);
    expect(temperedFrequency(60, 440, 0)).toBe(frequencyOf(60, 440));
  });
  it('fixed temperaments have A at 0 and the others have the tonic at 0', () => {
    for (const id of TEMPERAMENT_IDS) {
      if (anchorOf(id) === 'fixed') close(cents(id, 69), 0, 9);
    }
  });
  it('temperNotes adds the deviation to cents, by spelling when it has one', () => {
    const [n] = temperNotes([{ voiceIndex: 0, midi: 68, pitch: pitch(5, -1, 4), startSeconds: 0, durationSeconds: 1 }], 'meantone', C);
    close(n?.cents ?? 0, deviation('meantone', { midi: 68, pitch: pitch(5, -1, 4) }, C), 9);
  });
  it('playback events carry the spelling through toSeconds', () => {
    const v = cantusFirmus(parseEvents('Ab4:1'));
    const timed = toSeconds(playbackEvents([v]), 60);
    expect(timed[0]?.pitch).toEqual(pitch(5, -1, 4));
  });
});

describe('intervalDeviation', () => {
  it('INTERVAL_FIFTHS: a minor third is a third (E flat is -3), the tritone is an augmented fourth (+6)', () => {
    expect(INTERVAL_FIFTHS[3]).toBe(-3);
    expect(INTERVAL_FIFTHS[6]).toBe(6);
    expect(INTERVAL_FIFTHS[4]).toBe(4);
  });
  it('just major third is -13.686 and meantone minor second +17.108, from any lower note', () => {
    close(intervalDeviation('just', 62, 4).upper, -13.686, 2);
    expect(intervalDeviation('just', 62, 4).lower).toBe(0);
    close(intervalDeviation('meantone', 71, 1).upper, 17.108, 2);
  });
  it('a fixed temperament uses the table of C by pitch class', () => {
    expect(intervalDeviation('werckmeister3', 60, 4)).toEqual({ lower: cents('werckmeister3', 60), upper: cents('werckmeister3', 64) });
  });
  it('equal is 0 and 0', () => expect(intervalDeviation('equal', 60, 7)).toEqual({ lower: 0, upper: 0 }));
});

describe('parseTemperamentSettings and the demo', () => {
  it('repairs junk, an unknown id and a tonic that is not on offer', () => {
    expect(parseTemperamentSettings(undefined)).toEqual({ id: 'equal', tonic: C, followExercise: true });
    expect(parseTemperamentSettings({ id: 'vallotti', tonic: { step: 6, alter: -1 } })).toEqual({ id: 'vallotti', tonic: { step: 6, alter: -1 }, followExercise: true });
    expect(parseTemperamentSettings({ id: 'just', followExercise: false }).followExercise).toBe(false);
    expect(parseTemperamentSettings({ id: 'x', tonic: { step: 3, alter: 1 } }).id).toBe('equal');
    expect(parseTemperamentSettings({ id: 'just', tonic: { step: 1, alter: 1 } }).tonic).toEqual(C);
  });
  it('the cadence has four chords of four voices', () => expect(demoCadence()).toHaveLength(16));
});
