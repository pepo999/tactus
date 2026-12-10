import { describe, expect, it } from 'vitest';
import { keyDeviations } from './temperament';
import {
  createSmoother,
  DEFAULT_NOTE_COLORS,
  detectPitch,
  isHexColor,
  noteOfFrequency,
  parseTunerSettings,
  textOn,
} from './tuner';

/** A tone with some harmonics, as an instrument has (the fundamental stays the strongest unless `weak` says otherwise). */
function tone(frequency: number, sampleRate: number, harmonics = [1], length = 2048, noise = 0): Float32Array {
  const samples = new Float32Array(length);
  let seed = 1;
  for (let i = 0; i < length; i++) {
    let value = 0;
    harmonics.forEach((amount, index) => (value += amount * Math.sin((2 * Math.PI * frequency * (index + 1) * i) / sampleRate)));
    seed = (seed * 16807) % 2147483647;
    samples[i] = 0.3 * value + noise * (seed / 2147483647 - 0.5);
  }
  return samples;
}

const cents = (found: number, wanted: number): number => 1200 * Math.log2(found / wanted);

describe('detectPitch', () => {
  it.each([
    [440, 44100],
    [261.63, 44100],
    [82.41, 44100], // low E of a guitar
    [196, 48000],
    [1046.5, 48000],
    [55, 44100], // A1
  ])('finds %d Hz at %d Hz sampling within 3 cents', (frequency, rate) => {
    const reading = detectPitch(tone(frequency, rate, [1]), rate);
    expect(reading).toBeDefined();
    expect(Math.abs(cents(reading!.frequency, frequency))).toBeLessThan(3);
    expect(reading!.clarity).toBeGreaterThan(0.9);
  });

  it('finds the fundamental of a rich tone, even when it is weaker than the harmonics', () => {
    const rate = 44100;
    const reading = detectPitch(tone(220, rate, [0.6, 1, 0.8, 0.5]), rate);
    expect(Math.abs(cents(reading!.frequency, 220))).toBeLessThan(5);
  });

  it('finds a note through some noise', () => {
    const reading = detectPitch(tone(330, 44100, [1], 2048, 0.1), 44100);
    expect(Math.abs(cents(reading!.frequency, 330))).toBeLessThan(15);
  });

  it('says nothing for silence and for noise', () => {
    expect(detectPitch(new Float32Array(2048), 44100)).toBeUndefined();
    expect(detectPitch(tone(440, 44100, [1]).map((v) => v * 0.0005), 44100)).toBeUndefined(); // far below the level of any instrument
    // a quiet note is still heard (the gate used to be 0.008, which a phone microphone with a soft instrument does not reach)
    expect(detectPitch(tone(440, 44100, [1]).map((v) => v * 0.01), 44100)?.frequency).toBeCloseTo(440, 0);
    expect(detectPitch(tone(440, 44100, [1]).map((v) => v * 0.006), 44100)?.frequency).toBeCloseTo(440, 0);
    const noise = new Float32Array(2048);
    let seed = 7;
    for (let i = 0; i < noise.length; i++) {
      seed = (seed * 16807) % 2147483647;
      noise[i] = 0.4 * (seed / 2147483647 - 0.5);
    }
    expect(detectPitch(noise, 44100)).toBeUndefined();
  });
});

describe('noteOfFrequency with a temperament', () => {
  it('zero deviations give the same result as before', () => {
    expect(noteOfFrequency(300, 440, new Array(12).fill(0))).toEqual(noteOfFrequency(300, 440));
  });
  it('meantone with tonic C: a tone at 5/4 above C4 reads E4 at 0 cents', () => {
    const c4 = 440 * 2 ** (-9 / 12);
    const reading = noteOfFrequency((c4 * 5) / 4, 440, keyDeviations('meantone', { step: 0, alter: 0 }));
    expect(reading.pitchClass).toBe(4);
    expect(Math.abs(reading.cents)).toBeLessThan(0.01 + 0);
  });
  it('Werckmeister III: 440 Hz is A4 at 0 cents and C4 raised by 11.73 cents is C4 at 0', () => {
    const d = keyDeviations('werckmeister3', { step: 0, alter: 0 });
    expect(noteOfFrequency(440, 440, d)).toMatchObject({ midi: 69 });
    expect(noteOfFrequency(440, 440, d).cents).toBeCloseTo(0, 6);
    const c = noteOfFrequency(440 * 2 ** (-9 / 12) * 2 ** (11.73 / 1200), 440, d);
    expect(c.midi).toBe(60);
    expect(Math.abs(c.cents)).toBeLessThan(0.01);
  });
});

describe('noteOfFrequency', () => {
  it('names A4 at 440 and at other references', () => {
    expect(noteOfFrequency(440)).toMatchObject({ midi: 69, pitchClass: 9, octave: 4, targetHz: 440 });
    expect(noteOfFrequency(440).cents).toBeCloseTo(0, 6);
    // with A4 at 432 Hz, 432 Hz is the A and 440 Hz is about 31 cents above it
    expect(noteOfFrequency(432, 432)).toMatchObject({ midi: 69, targetHz: 432 });
    const sharp = noteOfFrequency(440, 432);
    expect(sharp.midi).toBe(69);
    expect(sharp.cents).toBeCloseTo(31.8, 0);
  });
  it('finds middle C and the cents off it', () => {
    const c = noteOfFrequency(261.6256);
    expect(c).toMatchObject({ midi: 60, pitchClass: 0, octave: 4 });
    const flat = noteOfFrequency(261.6256 * 2 ** (-20 / 1200));
    expect(flat.midi).toBe(60);
    expect(flat.cents).toBeCloseTo(-20, 2);
  });
  it('moves to the next note past 50 cents', () => {
    expect(noteOfFrequency(440 * 2 ** (60 / 1200)).midi).toBe(70);
  });
});

describe('createSmoother', () => {
  it('steadies a wobbling reading and ignores one wild value', () => {
    const smoother = createSmoother(5);
    let out: number | undefined;
    for (const f of [440, 441, 439, 440, 442]) out = smoother.push(f);
    expect(out).toBeCloseTo(440, 0);
    expect(smoother.push(660)).toBeCloseTo(660, 0); // a real change (a fifth up) is followed at once
  });
  it('holds for a moment on silence, then blanks', () => {
    const smoother = createSmoother(5, 2);
    smoother.push(440);
    expect(smoother.push(undefined)).toBe(440);
    expect(smoother.push(undefined)).toBe(440);
    expect(smoother.push(undefined)).toBeUndefined();
  });
});

describe('tuner colours', () => {
  it('has twelve valid default colours, all different', () => {
    expect(DEFAULT_NOTE_COLORS).toHaveLength(12);
    for (const color of DEFAULT_NOTE_COLORS) expect(isHexColor(color)).toBe(true);
    expect(new Set(DEFAULT_NOTE_COLORS).size).toBe(12);
  });
  it('parses stored settings and replaces what is invalid', () => {
    expect(parseTunerSettings(undefined)).toEqual({ colors: false, noteColors: DEFAULT_NOTE_COLORS });
    const parsed = parseTunerSettings({ colors: true, noteColors: ['#FF0000', 'red', 5] });
    expect(parsed.colors).toBe(true);
    expect(parsed.noteColors[0]).toBe('#ff0000');
    expect(parsed.noteColors[1]).toBe(DEFAULT_NOTE_COLORS[1]);
    expect(parsed.noteColors).toHaveLength(12);
  });
  it('picks black text on light colours and white on dark ones', () => {
    expect(textOn('#ffffff')).toBe('#000000');
    expect(textOn('#ffff00')).toBe('#000000');
    expect(textOn('#000000')).toBe('#ffffff');
    expect(textOn('#1a237e')).toBe('#ffffff');
  });
});
