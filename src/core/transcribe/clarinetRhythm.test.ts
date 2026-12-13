import { expect, it } from 'vitest';
import { transcribeRhythm, guessGrid } from './rhythm';
import { tuneNotes } from './tune';
const rows: [number, number, number][] = [[58.26,2.44,3.69],[65.21,3.83,4.48],[65.19,4.48,5.09],[67.13,5.23,5.87],[67.14,5.87,6.46],[65.18,6.56,7.39],[63.22,7.96,8.36],[63.20,8.63,9.13],[62.11,9.33,9.73],[62.10,9.99,10.49],[60.18,10.76,11.33],[60.21,11.46,12.03],[58.20,12.16,12.89],[65.28,13.53,13.99],[65.26,14.19,14.79],[63.15,14.89,15.39],[63.14,15.59,16.06],[62.12,16.36,16.66],[62.09,17.06,17.49],[60.17,17.76,18.53],[65.28,19.19,19.63],[65.24,19.86,20.46]];
it('a clarinet phrase ends on held notes, not rests', async () => {
  const tuned = tuneNotes(rows.map(([midi, start, end]) => ({ midi, start, end, level: 0.001 })));
  const grid = guessGrid(tuned);
  const r = transcribeRhythm(tuned, { perBeat: grid });
  // the held notes at the end of a phrase (a clarinet stops early) are written long, not as a note and a rest
  expect(r.items.some((item) => item.midi === undefined)).toBe(false);
  expect(r.items.filter((item) => item.length === 4).map((item) => item.midi)).toEqual([58, 65, 58, 60]);
});

it('writes a short rest that the tune repeats after the same pair of notes', async () => {
  const { repeatedGaps } = await import('./rhythm');
  const note = (midi: number, start: number, end: number) => ({ midi, start, end, level: 0.01, uncertain: false });
  // C D (gap 0.3 s = 0.6 beat at 120 bpm) twice, then C D joined once more: not every occurrence has the gap, so none is written
  const both = [note(60, 0, 0.2), note(62, 0.5, 0.9), note(60, 1.5, 1.7), note(62, 2, 2.4)];
  expect([...repeatedGaps(both, 0.5)].filter((i) => i % 2 === 0)).toEqual([0, 2]);
  const mixed = [...both, note(60, 3, 3.2), note(62, 3.25, 3.6)];
  expect([...repeatedGaps(mixed, 0.5)].filter((i) => i % 2 === 0)).toEqual([]);
});
