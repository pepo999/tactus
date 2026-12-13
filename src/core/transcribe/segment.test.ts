import { describe, expect, it } from 'vitest';
import { analyseSignal } from './frames';
import { segmentNotes } from './segment';

const RATE = 44100;
const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

interface Part {
  /** seconds */
  readonly length: number;
  /** fractional MIDI number; undefined = silence */
  readonly midi?: number;
  /** vibrato depth in semitones at 5.5 Hz */
  readonly vibrato?: number;
  /** each strike: the level decays from 1 to this at the end of the part, then the next part restarts at 1 */
  readonly decayTo?: number;
}

/** A sine melody with harmonics, like a voice; each part has its own little envelope. */
function render(parts: readonly Part[]): Float32Array {
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Float32Array(Math.round(total * RATE));
  let at = 0;
  let phase = 0;
  for (const part of parts) {
    const n = Math.round(part.length * RATE);
    for (let i = 0; i < n; i++) {
      if (part.midi !== undefined) {
        const t = i / RATE;
        const bend = (part.vibrato ?? 0) * Math.sin(2 * Math.PI * 5.5 * t);
        phase += (2 * Math.PI * hz(part.midi + bend)) / RATE;
        const attack = Math.min(1, t / 0.02);
        const decay = part.decayTo === undefined ? 1 : 1 - (1 - part.decayTo) * (i / n);
        const level = 0.3 * attack * decay;
        out[at + i] = level * (Math.sin(phase) + 0.4 * Math.sin(2 * phase) + 0.2 * Math.sin(3 * phase));
      }
    }
    at += n;
  }
  return out;
}

const notesOf = (parts: readonly Part[]) => segmentNotes(analyseSignal(render(parts), RATE));

describe('segmentNotes', () => {
  it('finds three notes of different pitch that follow one another', () => {
    const notes = notesOf([{ length: 0.5, midi: 60 }, { length: 0.5, midi: 64 }, { length: 0.5, midi: 67 }]);
    expect(notes.map((n) => Math.round(n.midi))).toEqual([60, 64, 67]);
    expect(notes[0]!.start).toBeLessThan(0.15);
    expect(notes[1]!.start).toBeGreaterThan(0.4);
    expect(notes[1]!.start).toBeLessThan(0.65);
  });

  it('ends a note at a silence and starts the next one after it', () => {
    const notes = notesOf([{ length: 0.4, midi: 62 }, { length: 0.4 }, { length: 0.4, midi: 62 }]);
    expect(notes).toHaveLength(2);
    expect(notes[0]!.end).toBeLessThan(0.55);
    expect(notes[1]!.start).toBeGreaterThan(0.7);
  });

  it('keeps one note through a vibrato and gives its mean pitch', () => {
    const notes = notesOf([{ length: 1, midi: 69, vibrato: 0.3 }]);
    expect(notes).toHaveLength(1);
    expect(notes[0]!.midi).toBeCloseTo(69, 1);
  });

  it('gives the pitch of a note that is a little sharp as it is (rounding comes later)', () => {
    const notes = notesOf([{ length: 0.6, midi: 65.3 }]);
    expect(notes).toHaveLength(1);
    expect(notes[0]!.midi).toBeCloseTo(65.3, 1);
  });

  it('splits the same pitch struck twice (the level dips and comes back)', () => {
    const notes = notesOf([
      { length: 0.45, midi: 60, decayTo: 0.2 },
      { length: 0.45, midi: 60, decayTo: 0.2 },
    ]);
    expect(notes).toHaveLength(2);
    expect(notes.every((n) => Math.round(n.midi) === 60)).toBe(true);
  });

  it('does not split a steady note', () => {
    expect(notesOf([{ length: 1.2, midi: 64 }])).toHaveLength(1);
  });

  it('drops a blip that is too short', () => {
    const notes = notesOf([{ length: 0.4, midi: 60 }, { length: 0.04, midi: 72 }, { length: 0.4, midi: 60 }]);
    expect(notes.every((n) => Math.round(n.midi) === 60)).toBe(true);
  });

  it('writes nothing for silence or for very quiet noise', () => {
    expect(notesOf([{ length: 1 }])).toEqual([]);
    const noise = new Float32Array(RATE);
    for (let i = 0; i < noise.length; i++) noise[i] = (Math.sin(i * 12.9898) * 43758.5453 % 1) * 0.001;
    expect(segmentNotes(analyseSignal(noise, RATE))).toEqual([]);
  });
});
