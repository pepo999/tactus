import { describe, expect, it } from 'vitest';
import { duration, formatDuration, ZERO } from './duration';
import { maxTempoFor, quarterTempo, clampTempo, DEFAULT_TEMPO, MAX_TEMPO, MIN_TEMPO, playbackEvents, REPEAT_GAP_SECONDS, toSeconds } from './playback';
import { cantusFirmus, counterpoint, parseEvents } from './voice';

const cf = cantusFirmus(parseEvents('D4:1 F4:1 E4:1 D4:1'));

function summary(events: ReturnType<typeof playbackEvents>): string[] {
  return events.map((e) => `v${e.voiceIndex} ${e.midi} @${formatDuration(e.start)} for ${formatDuration(e.duration)}`);
}

describe('playbackEvents', () => {
  it('lists the notes of a voice with their start and length', () => {
    expect(summary(playbackEvents([cf]))).toEqual([
      'v0 62 @0 for 1',
      'v0 65 @1 for 1',
      'v0 64 @2 for 1',
      'v0 62 @3 for 1',
    ]);
  });

  it('plays voices together, ordered by start time', () => {
    const cp = counterpoint(1, parseEvents('A4:1 A4:1 G4:1 A4:1'));
    expect(summary(playbackEvents([cp, cf])).slice(0, 4)).toEqual([
      'v0 69 @0 for 1',
      'v1 62 @0 for 1',
      'v0 69 @1 for 1',
      'v1 65 @1 for 1',
    ]);
  });

  it('keeps rests silent but counts their time', () => {
    const cp = counterpoint(2, parseEvents('R:1/2 A4:1/2 F4:1 G4:1/2 A4:1/2'));
    expect(summary(playbackEvents([cp]))).toEqual([
      'v0 69 @1/2 for 1/2',
      'v0 65 @1 for 1',
      'v0 67 @2 for 1/2',
      'v0 69 @5/2 for 1/2',
    ]);
  });

  it('merges tied notes into one sound (suspension)', () => {
    const cp = counterpoint(4, parseEvents('R:1/2 A4:1/2~ A4:1/2 G4:1/2~ G4:1/2 F4:1/2 E4:1'));
    expect(summary(playbackEvents([cp]))).toEqual([
      'v0 69 @1/2 for 1',
      'v0 67 @3/2 for 1',
      'v0 65 @5/2 for 1/2',
      'v0 64 @3 for 1',
    ]);
  });

  it('can play only some voices, e.g. only the counterpoint while working', () => {
    const cp = counterpoint(1, parseEvents('A4:1 A4:1 G4:1 A4:1'));
    const events = playbackEvents([cp, cf], [0]);
    expect(events.every((e) => e.voiceIndex === 0)).toBe(true);
    expect(events).toHaveLength(4);
  });

  it('plays an unfinished voice (fewer notes than the cantus firmus)', () => {
    const partial = counterpoint(1, parseEvents('A4:1 A4:1'));
    expect(playbackEvents([partial, cf])).toHaveLength(6);
  });
});

describe('toSeconds', () => {
  it('converts with the tempo in quarter notes per minute', () => {
    const [first, second] = toSeconds(playbackEvents([cf]), 60);
    expect(first).toMatchObject({ startSeconds: 0, durationSeconds: 4 });
    expect(second).toMatchObject({ startSeconds: 4, durationSeconds: 4 });
  });

  it('is faster at a higher tempo', () => {
    expect(toSeconds(playbackEvents([cf]), 120)[0]?.durationSeconds).toBe(2);
  });

  it.each([0, -60, Number.NaN])('rejects tempo %d', (tempo) => {
    expect(() => toSeconds([], tempo)).toThrow(RangeError);
  });
});

describe('clampTempo', () => {
  it('keeps a valid tempo, rounds it and limits it to the range', () => {
    expect(clampTempo(90)).toBe(90);
    expect(clampTempo(90.6)).toBe(91);
    expect(clampTempo(1)).toBe(MIN_TEMPO);
    expect(clampTempo(1000)).toBe(MAX_TEMPO);
  });

  it('gives the default for anything that is not a number', () => {
    for (const value of [undefined, null, 'fast', Number.NaN, Number.POSITIVE_INFINITY]) expect(clampTempo(value)).toBe(DEFAULT_TEMPO);
  });
});

describe('toSeconds, repeated notes', () => {
  const ev = (voiceIndex: number, midiNumber: number, start: number, length: number) => ({
    voiceIndex,
    midi: midiNumber,
    start: start === 0 ? ZERO : duration(start, 16),
    duration: duration(length, 16),
  });

  it('cuts the first of two repeated notes short, so they can be told apart', () => {
    const [first, second] = toSeconds([ev(0, 60, 0, 4), ev(0, 60, 4, 4)], 60);
    expect(first!.durationSeconds).toBeCloseTo(1 - REPEAT_GAP_SECONDS, 6);
    expect(second!.durationSeconds).toBe(1);
    expect(second!.startSeconds).toBe(1);
  });

  it('leaves different pitches, other voices and notes after a silence alone', () => {
    expect(toSeconds([ev(0, 60, 0, 4), ev(0, 62, 4, 4)], 60)[0]!.durationSeconds).toBe(1);
    expect(toSeconds([ev(0, 60, 0, 4), ev(1, 60, 4, 4)], 60)[0]!.durationSeconds).toBe(1);
    expect(toSeconds([ev(0, 60, 0, 4), ev(0, 60, 8, 4)], 60)[0]!.durationSeconds).toBe(1);
  });

  it('keeps the gap small for a very short note', () => {
    const [first] = toSeconds([ev(0, 60, 0, 1), ev(0, 60, 1, 4)], 240);
    expect(first!.durationSeconds).toBeCloseTo(0.7 * 0.0625, 6);
  });
});

describe('quarterTempo', () => {
  it('counts the tempo number on the chosen note', () => {
    expect(quarterTempo(60, 'crotchet')).toBe(60);
    expect(quarterTempo(60, 'minim')).toBe(120);
    expect(quarterTempo(60, 'semibreve')).toBe(240);
  });
  it('stays inside what the player allows', () => {
    expect(quarterTempo(100, 'semibreve')).toBe(MAX_TEMPO);
    expect(quarterTempo(MIN_TEMPO, 'crotchet')).toBe(MIN_TEMPO);
  });
});

describe('maxTempoFor', () => {
  it('is the highest number that still plays as written', () => {
    expect(maxTempoFor('crotchet')).toBe(240);
    expect(maxTempoFor('minim')).toBe(120);
    expect(maxTempoFor('semibreve')).toBe(60);
    for (const unit of ['crotchet', 'minim', 'semibreve'] as const) {
      expect(quarterTempo(maxTempoFor(unit), unit)).toBe(MAX_TEMPO);
      expect(quarterTempo(maxTempoFor(unit) - 1, unit)).toBeLessThan(MAX_TEMPO);
    }
  });
});
