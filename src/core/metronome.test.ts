import { describe, expect, it } from 'vitest';
import { DEFAULT_METRONOME, parseMetronomeSettings, tapTempo, tickAt, tickSeconds } from './metronome';

describe('metronome ticks', () => {
  it('accents the first beat of each bar only', () => {
    const kinds = Array.from({ length: 8 }, (_, tick) => tickAt(tick, 1, 4, true).kind);
    expect(kinds).toEqual(['bar', 'beat', 'beat', 'beat', 'bar', 'beat', 'beat', 'beat']);
  });

  it('does not accent the first beat when asked not to', () => {
    expect(Array.from({ length: 4 }, (_, tick) => tickAt(tick, 1, 4, false).kind)).toEqual(['beat', 'beat', 'beat', 'beat']);
  });

  it('puts the subdivisions between the beats', () => {
    // eighths in 3: bar, sub, beat, sub, beat, sub, then the next bar
    const ticks = Array.from({ length: 7 }, (_, tick) => tickAt(tick, 2, 3, true));
    expect(ticks.map((t) => t.kind)).toEqual(['bar', 'sub', 'beat', 'sub', 'beat', 'sub', 'bar']);
    expect(ticks.map((t) => t.beat)).toEqual([0, 0, 1, 1, 2, 2, 0]);
    expect(ticks.map((t) => t.sub)).toEqual([0, 1, 0, 1, 0, 1, 0]);
  });

  it('a bar of one beat is all accented', () => {
    expect(Array.from({ length: 3 }, (_, tick) => tickAt(tick, 1, 1, true).kind)).toEqual(['bar', 'bar', 'bar']);
  });

  it('gives the time between two ticks', () => {
    expect(tickSeconds(120, 1)).toBeCloseTo(0.5);
    expect(tickSeconds(120, 2)).toBeCloseTo(0.25);
    expect(tickSeconds(60, 3)).toBeCloseTo(1 / 3);
  });
});

describe('metronome settings', () => {
  it('start from the defaults, sound on and flash off', () => {
    expect(parseMetronomeSettings(undefined)).toEqual(DEFAULT_METRONOME);
    expect(DEFAULT_METRONOME.sound).toBe(true);
    expect(DEFAULT_METRONOME.flash).toBe(false);
  });

  it('keep valid saved values', () => {
    const saved = { bpm: 140, sound: false, flash: true, beatsPerBar: 7, subdivision: 3, accentFirst: false, voice: 'bell', keepPlaying: true };
    expect(parseMetronomeSettings(saved)).toEqual(saved);
  });

  it('survive damaged data, field by field', () => {
    const parsed = parseMetronomeSettings({ bpm: 5000, sound: 'yes', beatsPerBar: 99, subdivision: 5, voice: 'trumpet' });
    expect(parsed.bpm).toBe(240);
    expect(parsed.sound).toBe(true);
    expect(parsed.beatsPerBar).toBe(12);
    expect(parsed.subdivision).toBe(1);
    expect(parsed.voice).toBe('wood');
  });
});

describe('tapTempo', () => {
  it('needs two taps', () => {
    expect(tapTempo([])).toBeUndefined();
    expect(tapTempo([1])).toBeUndefined();
  });
  it('is the mean gap as bpm', () => {
    expect(tapTempo([0, 0.5])).toBe(120);
    expect(tapTempo([0, 0.6, 1.2, 1.8])).toBe(100);
  });
  it('forgets taps before a long pause', () => {
    expect(tapTempo([0, 0.2, 10, 10.5])).toBe(120);
    expect(tapTempo([0, 0.5, 10])).toBeUndefined();
  });
  it('uses only the last taps and stays in range', () => {
    expect(tapTempo([0, 1, 1.5, 2, 2.5, 3, 3.5])).toBe(120);
    expect(tapTempo([0, 0.01])).toBe(240);
  });
});
