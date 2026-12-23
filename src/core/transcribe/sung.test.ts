import { describe, expect, it } from 'vitest';
import { guessKey } from './key';
import { hearNotes } from './notes';
import { transcribeRhythm } from './rhythm';
import type { Frame } from './analyser';

// Frere Jacques played on a piano (crotchets 0.5 s, quavers 0.25 s) and heard through a phone microphone: pitch, start, end
const PIANO = ([[48.08,1.64,2.14],[50.16,2.27,2.67],[52.08,2.67,3.17],[48.12,3.30,3.50],[48.10,3.73,4.20],[50.16,4.40,4.73],[52.08,4.73,5.23],[48.12,5.36,5.56],[52.08,5.80,6.30],[53.12,6.46,6.80],[55.07,6.89,7.44],[52.08,7.83,8.33],[53.12,8.50,8.83],[55.07,8.96,9.43],[55.16,9.80,10.00],[57.17,10.10,10.23],[55.12,10.33,10.50],[53.14,10.60,10.80],[52.08,10.80,11.26],[48.10,11.40,11.63],[55.16,11.80,12.03],[57.12,12.16,12.26],[55.12,12.40,12.50],[53.12,12.60,12.76],[52.09,12.86,13.26],[48.07,13.36,13.60],[50.18,13.76,14.23],[43.04,14.33,14.76],[48.06,14.93,15.53],[50.17,15.80,16.26],[48.04,16.83,17.70]] as const).map(([midi, start, end]) => ({ midi: Math.round(midi), start, end }));

describe('a piano heard through a microphone', () => {
  it('gets the tempo (about 115) and writes the first bars as crotchets without rests', () => {
    const rhythm = transcribeRhythm(PIANO);
    expect(rhythm.bpm).toBeGreaterThanOrEqual(108);
    expect(rhythm.bpm).toBeLessThanOrEqual(120);
    expect(rhythm.items.slice(0, 14).map((i) => i.length / rhythm.perBeat)).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 2]);
    // (later the microphone missed a low note: a rest is right there)
    expect(rhythm.items.slice(0, 14).some((item) => item.midi === undefined)).toBe(false);
    expect(guessKey(PIANO)).toEqual({ tonic: 0, scale: 'major' });
  });
});

/**
 * The owner's own takes of Frere Jacques (phone recordings), as frames. They stay on the owner's computer (`data/` is not in git),
 * so these tests only run there. `wrong` = notes that were really sung off the tune.
 */
const NOTES = [48, 50, 52, 48, 48, 50, 52, 48, 52, 53, 55, 52, 53, 55, 55, 57, 55, 53, 52, 48, 55, 57, 55, 53, 52, 48, 50, 43, 48, 50, 43, 48];
const BEATS = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 2, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 1, 1, 1, 1, 2, 1, 1, 2];
const TAKES = import.meta.glob<Frame[]>('../../../data/transcribe/*.json', { import: 'default' });
describe.each([['synth', 0], ['hum', 1], ['sung', 2]] as const)('the take "%s"', (name, wrong) => {
  const load = TAKES[`../../../data/transcribe/${name}.json`];
  it.skipIf(!load)('is written as it was performed', async () => {
    const frames = await load!();
    const { notes, key } = hearNotes(frames);
    expect(key).toEqual({ tonic: 0, scale: 'major' });
    expect(notes.length).toBe(NOTES.length);
    expect(notes.filter((note, i) => note.midi !== NOTES[i]).length).toBeLessThanOrEqual(wrong);
    const rhythm = transcribeRhythm(notes);
    // the end of the synth take was played unevenly
    const sure = name === 'synth' ? 26 : 32;
    expect(rhythm.items.slice(0, sure).map((i) => i.length / rhythm.perBeat)).toEqual(BEATS.slice(0, sure));
  });
});
