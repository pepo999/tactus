import { describe, expect, it } from 'vitest';
import { midi, modal, parsePitch } from '../core';
import { checkDictation, melodyEvents, melodyWithContext, suggestedTempo } from './dictation';
import { generateMelody } from './melody';

const melody = generateMelody({ tonality: modal('dorian'), seed: 3 });

describe('playback of a melody', () => {
  it('puts the notes one after the other, with their values', () => {
    const events = melodyEvents(melody);
    expect(events.map((e) => e.midi)).toEqual(melody.pitches.map(midi));
    let sixteenths = 0;
    events.forEach((e, i) => {
      expect((e.start.numerator * 16) / e.start.denominator).toBe(sixteenths);
      expect((e.duration.numerator * 16) / e.duration.denominator).toBe(melody.values[i]);
      sixteenths += melody.values[i] as number;
    });
    expect(sixteenths).toBe(16 * melody.rhythm.length);
  });

  it('can be preceded by the tonic chord', () => {
    const events = melodyWithContext(melody);
    expect(events).toHaveLength(melody.pitches.length + 3);
    expect(events.slice(0, 3).every((e) => e.start.numerator === 0)).toBe(true);
    expect(events[3]?.start).toEqual({ numerator: 3, denominator: 4 });
  });
});

describe('checking a dictation', () => {
  it('accepts the right notes', () => {
    const result = checkDictation(melody.pitches, melody.pitches);
    expect(result).toMatchObject({ passed: true, score: 100, wrong: [] });
  });

  it('shows which notes are wrong, and counts a missing one as wrong', () => {
    const answer = melody.pitches.map((p, i) => (i === 1 ? parsePitch('C6') : i === 2 ? undefined : p));
    const result = checkDictation(melody.pitches, answer);
    expect(result.wrong).toEqual([1, 2]);
    expect(result.correct[0]).toBe(true);
    expect(result.passed).toBe(false);
    expect(result.score).toBe(Math.round((100 * (melody.pitches.length - 2)) / melody.pitches.length));
  });

  it('takes an enharmonic spelling as right', () => {
    expect(checkDictation([parsePitch('F#4')], [parsePitch('Gb4')]).passed).toBe(true);
  });
});

describe('suggestedTempo', () => {
  it('is 60 with sixteenth notes, 120 with crotchets and longer notes, 90 in between', () => {
    expect(suggestedTempo([4, 4, 8, 16])).toBe(120);
    expect(suggestedTempo([6, 2, 8])).toBe(90);
    expect(suggestedTempo([4, 2, 2, 8])).toBe(90);
    expect(suggestedTempo([4, 3, 1, 8])).toBe(60);
    expect(suggestedTempo([2, 1, 1, 1, 1, 4])).toBe(60);
  });
});
