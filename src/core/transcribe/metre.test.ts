import { describe, expect, it } from 'vitest';
import { analyseSignal } from './analyser';
import { hearNotes } from './notes';
import { transcribeRhythm, type Rhythm } from './rhythm';
import { perform, TUNES, type Tune } from './testVoice';

/** The tune as it would be heard, every onset a little early or late. Lengths in quavers. */
const heard = (tune: Tune, quaver: number, seed = 5) => {
  let state = seed;
  let at = 1;
  return tune.map(([midi, length]) => {
    state = (state * 16807) % 2147483647;
    const start = at + ((state / 2147483647) * 2 - 1) * 0.025;
    at += length * quaver;
    return { midi: midi!, start, end: at - 0.06 };
  });
};
const barOfFirst = (rhythm: Rhythm): number => (rhythm.items[0]!.midi === undefined ? rhythm.items[0]!.length : 0);

// traditional tunes, in quavers
const tune = (text: string): Tune => text.split(' ').map((note) => note.split(':').map(Number) as [number, number]);
const POP_GOES_THE_WEASEL = tune('67:1 67:2 67:1 69:2 69:1 71:1 69:1 67:1 69:2 62:1 67:2 67:1 69:2 69:1 71:3 67:2 62:1 67:2 67:1 69:2 69:1 71:1 69:1 67:1 69:2 69:1 71:2 71:1 69:2 69:1 67:5');
const AMAZING_GRACE = tune('60:2 65:4 69:1 65:1 69:4 67:2 65:4 62:2 60:4 60:2 65:4 69:1 65:1 69:4 67:2 72:10 69:2 72:4 69:1 65:1 69:4 67:2 65:4 62:2 60:4 60:2 65:4 69:1 65:1 69:4 67:2 65:6');
const GOD_SAVE_THE_KING = tune('67:2 67:2 69:2 66:3 67:1 69:2 71:2 71:2 72:2 71:3 69:1 67:2 69:2 67:2 66:2 67:6');

describe('the metre of a melody', () => {
  it('finds 6/8 with its upbeat of a quaver', () => {
    for (const quaver of [0.2, 0.26]) {
      const rhythm = transcribeRhythm(heard(POP_GOES_THE_WEASEL, quaver));
      expect(rhythm).toMatchObject({ beats: 6, unit: 8, guessed: { metre: true } });
      expect(barOfFirst(rhythm)).toBe((5 * rhythm.perBeat) / 2);
      // the speed heard is the same however the values are written
      expect(rhythm.bpm / (30 / quaver)).toBeCloseTo(1, 1);
    }
  });
  it('finds 3/4 with its upbeat of a crotchet', () => {
    const rhythm = transcribeRhythm(heard(AMAZING_GRACE, 0.3));
    expect(rhythm).toMatchObject({ beats: 3, unit: 4, guessed: { metre: true } });
    expect(barOfFirst(rhythm)).toBe(2 * rhythm.perBeat);
  });
  it('finds 4/4 from the sound', () => {
    const { tune } = TUNES['Frere Jacques']!;
    const { notes } = hearNotes(analyseSignal(perform(tune, { bpm: 96, timing: 0.03 }), 48000));
    const rhythm = transcribeRhythm(notes);
    expect(rhythm).toMatchObject({ beats: 4, unit: 4, guessed: { metre: true } });
    expect(barOfFirst(rhythm)).toBe(0);
  });
  it('keeps the metre the user fixed, and says nothing when it is not clear or the melody is too short', () => {
    expect(transcribeRhythm(heard(AMAZING_GRACE, 0.3), { beats: 4 })).toMatchObject({ beats: 4, unit: 4, guessed: { metre: false } });
    expect(transcribeRhythm(heard(GOD_SAVE_THE_KING, 0.3)).guessed.metre).toBe(false);
    expect(transcribeRhythm(heard(AMAZING_GRACE.slice(0, 7), 0.3)).guessed.metre).toBe(false);
  });
});
