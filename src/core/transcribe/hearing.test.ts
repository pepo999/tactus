import { describe, expect, it } from 'vitest';
import { analyseSignal, createAnalyser } from './analyser';
import { hearNotes } from './notes';
import { transcribeRhythm } from './rhythm';
import { CLARINET, FLUTE, perform, TUNES, type Performance } from './testVoice';

const RATE = 48000;
/** The whole way from the sound to the sheet: the notes, the key and the note values must be those of the tune. */
function check(name: string, how: Performance, shift: number, rate = RATE, upbeat = 0): void {
  const { tune, tonic, scale } = TUNES[name]!;
  const { notes, key } = hearNotes(analyseSignal(perform(tune.map(([m, b]) => [m! + shift, b] as const), how, rate), rate));
  expect(notes.map((n) => n.midi)).toEqual(tune.map(([m]) => m! + shift));
  expect(key).toEqual({ tonic: (((tonic + shift) % 12) + 12) % 12, scale });
  const rhythm = transcribeRhythm(notes);
  // an upbeat (in crotchets) is written after rests that fill its bar
  const rests = upbeat === 0 ? [] : [rhythm.beats - upbeat];
  expect(rhythm.items.map((i) => i.length / rhythm.perBeat)).toEqual([...rests, ...tune.map(([, b]) => b)]);
}

const AMATEUR: Performance = { bpm: 88, gap: 0.06, timing: 0.04, pitch: 0.3, offset: -0.1, drift: -0.4, hurry: 1.1, scoop: 1.5, vibrato: 0.25, breath: 0.5, rumble: 0.5, seed: 3 };

describe('from the sound to the sheet', () => {
  it('an untrained voice: scoops, vibrato, breath, sinking pitch, hurrying', () => {
    check('Frere Jacques', AMATEUR, -12);
    check('Greensleeves', AMATEUR, -12, RATE, 1);
  });
  it('a faint clarinet in a rumbling room', () => check('Twinkle', { bpm: 84, gap: 0.1, harmonics: CLARINET, level: 0.002, rumble: 3, hiss: 0.05, timing: 0.03, pitch: 0.05 }, 0));
  it('a flute far above the old limit (up to C8), at 44.1 kHz', () => check('Ode to Joy', { bpm: 110, gap: 0.03, harmonics: FLUTE, vibrato: 0.2, timing: 0.03, pitch: 0.08 }, 39, 44100));
  it('a slow low voice', () => check('London Bridge', { bpm: 60, gap: 0.1, timing: 0.05, pitch: 0.2, scoop: 1, vibrato: 0.3, seed: 11 }, -17));
});

describe('the analyser', () => {
  it('gives the same frames however the samples are cut', () => {
    const signal = perform(TUNES.Twinkle!.tune.slice(0, 3), { bpm: 120 });
    const whole = analyseSignal(signal, RATE);
    const analyser = createAnalyser(RATE);
    const pieces = [];
    for (let at = 0; at < signal.length; at += 777) pieces.push(...analyser.push(signal.subarray(at, at + 777)));
    expect(pieces).toEqual(whole);
  });
  it('hears no notes in noise or silence', () => {
    let seed = 3;
    const random = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (const level of [0.1, 0.001, 0]) {
      expect(hearNotes(analyseSignal(Float32Array.from({ length: 5 * RATE }, () => random() * level), RATE)).notes).toEqual([]);
    }
    expect(hearNotes([]).notes).toEqual([]);
  });
});
