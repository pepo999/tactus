import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass, type Exercise } from '../core';
import { analysisLine, analyseChord, chordTable, checkHarmony, scoreHarmony } from './harmony';
import type { Violation } from './types';

/** Four voices, soprano to bass, one semibreve per bar; the soprano is the given melody. */
function choir(s: string, a: string, t: string, b: string, scale: 'major' | 'minor' = 'major', tonic = 'C'): Exercise {
  const line = (notes: string) => parseEvents(notes.split(' ').map((n) => `${n}:1`).join(' '));
  return exercise({
    tonality: key(parsePitchClass(tonic), scale),
    voices: [cantusFirmus(line(s)), counterpoint(1, line(a)), counterpoint(1, line(t)), counterpoint(1, line(b))],
    source: { kind: 'generated', seed: 0 },
  });
}

const ids = (violations: readonly Violation[]) => violations.map((v) => `${v.ruleId}/${v.severity}`);

// C major: I IV V I, written correctly
const good = () => choir('C5 C5 B4 C5', 'G4 A4 G4 G4', 'E4 F4 D4 E4', 'C3 F3 G3 C3');

describe('chords of a key', () => {
  it('has the triads and the dominant seventh, with pitch classes', () => {
    const major = chordTable(key(parsePitchClass('C'), 'major'));
    expect(major.map((c) => c.roman)).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°', 'V7']);
    expect(major[0]?.tones).toEqual([0, 4, 7]);
    const minor = chordTable(key(parsePitchClass('A'), 'minor'));
    expect(minor.find((c) => c.roman === 'V')?.tones).toEqual([4, 8, 11]);
  });

  it('finds the chord and its inversion from the notes', () => {
    const table = chordTable(key(parsePitchClass('C'), 'major'));
    expect(analyseChord(table, [72, 67, 64, 48], 48)?.chord.roman).toBe('I');
    expect(analyseChord(table, [72, 67, 64, 52], 52)?.inversion).toBe(1);
    expect(analyseChord(table, [71, 67, 62, 53], 53)?.chord.roman).toBe('V7');
    expect(analyseChord(table, [72, 66, 64, 48], 48)).toBeUndefined();
  });
});

describe('four-part harmony', () => {
  it('accepts a correct I IV V I with no errors', () => {
    const found = checkHarmony(good());
    expect(found.filter((v) => v.severity === 'error')).toEqual([]);
    expect(analysisLine(good())).toBe('I – IV – V – I');
  });

  it('scores a correct exercise high and passed', () => {
    const ex = good();
    const score = scoreHarmony(ex, checkHarmony(ex));
    expect(score.passed).toBe(true);
    expect(score.score).toBeGreaterThanOrEqual(80);
  });

  it('flags parallel fifths', () => {
    // I to IV with soprano and tenor in parallel fifths: C5 G4 vs ... bass C3 G3? build: S G4 A4, B C3 D3 (ii): fifth G-C to A-D
    const ex = choir('G4 A4 B4 C5', 'E4 F4 G4 G4', 'C4 C4 D4 E4', 'C3 D3 G3 C3');
    expect(ids(checkHarmony(ex))).toContain('harmonyParallel/error');
  });

  it('flags a chord that is not in the key', () => {
    const ex = choir('C5 C5 B4 C5', 'G4 F#4 G4 G4', 'E4 F4 D4 E4', 'C3 F3 G3 C3');
    expect(ids(checkHarmony(ex))).toContain('unknownChord/error');
  });

  it('flags a leading tone that does not rise, and a doubled one', () => {
    const notRising = choir('C5 C5 B4 G4', 'G4 A4 G4 E4', 'E4 F4 D4 C4', 'C3 F3 G3 C3');
    expect(ids(checkHarmony(notRising))).toContain('leadingToneResolution/error');
    const doubled = choir('C5 C5 B4 C5', 'G4 A4 B3 G4', 'E4 F4 D4 E4', 'C3 F3 G3 C3');
    expect(ids(checkHarmony(doubled))).toContain('leadingToneDoubled/error');
  });

  it('wants the cadence: dominant before the final tonic, ending on the tonic', () => {
    const noDominant = choir('C5 C5 A4 C5', 'G4 A4 F4 G4', 'E4 F4 C4 E4', 'C3 F3 F3 C3');
    expect(checkHarmony(noDominant).some((v) => v.ruleId === 'harmonyCadence')).toBe(true);
  });

  it('lets an inner voice leading tone fall to the fifth as a remark', () => {
    // V (S D5 A G4 T B3 B G3) to I with the tenor B3 -> G3
    const ex = choir('D5 C5', 'G4 E4', 'B3 G3', 'G3 C3');
    expect(ids(checkHarmony(ex))).toContain('leadingToneFrustrated/remark');
  });

  it('does not judge a minor key with the raised leading tone as unknown (A minor: V = E G# B)', () => {
    const ex = choir('A4 B4 A4', 'E4 E4 E4', 'C4 G#3 A3', 'A2 E3 A2', 'minor', 'A');
    expect(ids(checkHarmony(ex))).not.toContain('unknownChord/error');
  });

  it('is empty for something that is not four voices of notes', () => {
    const ex = exercise({
      tonality: key(parsePitchClass('C'), 'major'),
      voices: [cantusFirmus(parseEvents('C4:1 D4:1')), counterpoint(1, parseEvents('E3:1 F3:1'))],
      source: { kind: 'generated', seed: 0 },
    });
    expect(checkHarmony(ex)).toEqual([]);
  });
});
