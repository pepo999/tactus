import { describe, expect, it } from 'vitest';
import { guessKey } from './key';
import { dropGlides, type RawNote } from './segment';
import { tuneNotes } from './tune';

// Detected notes of a real singer (the owner, Frere Jacques in C major, two takes): pitch, start, end
const take = (rows: readonly (readonly [number, number, number])[]): RawNote[] => rows.map(([midi, start, end]) => ({ midi, start, end, level: 0.01 }));

const TAKE_B = take([[46.74,1.01,1.11],[48.15,1.11,1.51],[50.24,1.51,1.81],[52.17,2.07,2.47],[46.81,2.57,2.67],[48.29,2.67,2.87],[48.19,3.05,3.45],[50.31,3.55,4.05],[52.50,4.05,4.15],[51.78,4.15,4.52],[48.16,4.69,4.89],[52.24,5.09,5.62],[52.92,5.62,5.95],[55.20,6.15,6.65],[51.96,7.25,7.55],[53.12,7.66,8.09],[55.02,8.25,8.79],[54.96,9.32,9.52],[56.70,9.52,9.75],[55.53,9.75,9.89],[52.50,10.06,10.22],[51.88,10.32,10.79],[48.54,10.92,11.09],[54.28,11.39,11.55],[54.78,11.82,11.99],[52.44,12.12,12.32],[51.78,12.42,12.85],[47.20,12.95,13.05],[49.11,13.46,13.75],[43.41,14.02,14.16],[47.93,14.49,14.96],[49.78,15.52,15.82],[43.50,16.05,16.19],[42.53,16.19,16.32],[47.60,16.62,17.09]]);
const TAKE_A = take([[46.47,1.34,1.44],[47.36,1.44,1.84],[49.82,1.84,2.11],[52.07,2.37,2.82],[47.09,2.82,2.92],[47.56,2.92,3.25],[47.82,3.45,3.82],[49.73,3.92,4.42],[51.90,4.42,4.92],[47.53,5.02,5.16],[52.00,5.52,6.05],[52.81,6.05,6.46],[55.07,6.62,7.12],[52.04,7.72,8.20],[52.83,8.20,8.62],[55.00,8.75,9.25],[55.03,9.85,10.09],[56.52,10.09,10.36],[54.68,10.36,10.49],[52.76,10.66,10.82],[52.05,10.95,11.39],[47.37,11.49,11.62],[55.05,12.06,12.29],[56.46,12.29,12.56],[54.58,12.56,12.69],[52.64,12.82,13.02],[51.88,13.12,13.66],[48.13,13.72,13.82],[50.65,14.25,14.42],[49.83,14.42,14.52],[43.09,14.82,15.02],[47.18,15.35,15.46],[48.02,15.46,15.79],[49.49,16.42,16.69],[47.94,17.42,17.99]]);

describe('a real singing of Frere Jacques', () => {
  it('takes the slides into a note out', () => {
    const notes = dropGlides(TAKE_B);
    expect(notes.length).toBeLessThan(TAKE_B.length);
    expect(notes[0]).toMatchObject({ start: 1.01, midi: 48.15 });
  });
  it.each([['take B', TAKE_B], ['take A', TAKE_A]])('finds C major in %s', (_name, raw) => {
    const key = guessKey(tuneNotes(dropGlides(raw)));
    expect(key).toEqual({ tonic: 0, scale: 'major' });
  });
});

// Frere Jacques played on a piano (crotchets 0.5 s, quavers 0.25 s) and heard through a phone microphone: the notes are found late and alternately early
const PIANO = take([[48.08,1.64,2.14],[50.16,2.27,2.67],[52.08,2.67,3.17],[48.12,3.30,3.50],[48.10,3.73,4.20],[50.16,4.40,4.73],[52.08,4.73,5.23],[48.12,5.36,5.56],[52.08,5.80,6.30],[53.12,6.46,6.80],[55.07,6.89,7.44],[52.08,7.83,8.33],[53.12,8.50,8.83],[55.07,8.96,9.43],[55.16,9.80,10.00],[57.17,10.10,10.23],[55.12,10.33,10.50],[53.14,10.60,10.80],[52.08,10.80,11.26],[48.10,11.40,11.63],[55.16,11.80,12.03],[57.12,12.16,12.26],[55.12,12.40,12.50],[53.12,12.60,12.76],[52.09,12.86,13.26],[48.07,13.36,13.60],[50.18,13.76,14.23],[43.04,14.33,14.76],[48.06,14.93,15.53],[50.17,15.80,16.26],[48.04,16.83,17.70]]);

describe('a piano heard through a microphone', () => {
  it('gets the tempo (about 115) and writes the first bars as crotchets without rests', async () => {
    const { transcribeRhythm, guessGrid } = await import('./rhythm');
    const tuned = tuneNotes(dropGlides(PIANO));
    const rhythm = transcribeRhythm(tuned, { perBeat: guessGrid(tuned) });
    expect(rhythm.bpm).toBeGreaterThanOrEqual(104);
    expect(rhythm.bpm).toBeLessThanOrEqual(124);
    const notes = rhythm.items.filter((item) => item.midi !== undefined).slice(0, 8);
    expect(notes.map((item) => item.midi)).toEqual([48, 50, 52, 48, 48, 50, 52, 48]);
    expect(new Set(notes.map((item) => item.length)).size).toBe(1);
    expect(rhythm.items.slice(0, 12).some((item) => item.midi === undefined)).toBe(false);
    expect(guessKey(tuned)).toEqual({ tonic: 0, scale: 'major' });
  });
});

// A clarinet (YouTube) playing Twinkle twinkle in B flat major: the third harmonic (81) shows up for a moment at some note changes
const CLARINET = take([[58.30,4.54,5.01],[58.25,5.17,5.64],[65.19,5.90,6.44],[65.19,6.54,7.07],[67.13,7.34,7.71],[67.13,7.98,8.37],[65.18,8.64,9.41],[63.21,10.04,10.41],[63.19,10.81,11.04],[62.11,11.51,11.67],[81.21,12.14,12.27],[62.09,12.27,12.41],[60.17,12.84,13.21],[60.21,13.54,13.91],[65.27,15.61,15.97],[65.26,16.27,16.74],[63.14,17.01,17.34],[63.13,17.71,17.91],[62.10,18.44,18.57],[81.26,19.21,19.31],[62.09,19.31,19.44],[60.17,19.84,20.34],[65.26,21.27,21.61],[65.24,21.94,22.41],[62.09,24.14,24.34],[81.16,24.87,24.97],[62.08,24.97,25.14],[60.15,25.54,25.97]]);

describe('a clarinet with harmonics', () => {
  it('drops the high blips and finds B flat major', async () => {
    const { dropOutliers } = await import('./segment');
    const notes = dropGlides(dropOutliers(CLARINET));
    expect(notes.some((n) => n.midi > 75)).toBe(false);
    expect(guessKey(tuneNotes(notes))).toEqual({ tonic: 10, scale: 'major' });
  });
});
