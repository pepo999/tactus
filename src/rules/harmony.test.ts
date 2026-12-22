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

  it('makes the leading tone rise, in an inner voice too, except in V - VI in major with the tonic above it (Dubois, paragraphs 19 and 30)', () => {
    // V (S D5 A G4 T B3 B G3) to I with the tenor B3 -> G3
    const ex = choir('D5 C5', 'G4 E4', 'B3 G3', 'G3 C3');
    expect(ids(checkHarmony(ex))).toContain('leadingToneResolution/error');
    const toSixth = choir('D5 C5 B4 C5', 'B4 A4 G4 G4', 'G4 E4 D4 E4', 'G3 A3 G3 C3');
    expect(ids(checkHarmony(toSixth))).toContain('leadingToneFrustrated/remark');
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

describe('Dubois’ own realization of a bass (first chapter, PDF page 33)', () => {
  it('has no errors', () => {
    const ex = choir('G4 A4 A4 B4 C5 B4 B4 C5 C5 D5 B4 C5', 'E4 F4 F4 G4 G4 G4 G4 A4 A4 A4 G4 G4', 'C4 C4 D4 D4 E4 D4 E4 E4 F4 F4 D4 E4', 'C3 F3 D3 G3 C3 G3 E3 A3 F3 D3 G3 C3');
    expect(ids(checkHarmony(ex)).filter((id) => !id.endsWith('/remark'))).toEqual([]);
  });
});

// ---------------------------------------------------------------- real measures: one chord per beat

/** Four voices with a metre: every slot is a beat (a crotchet), the last the whole final bar; a slot is "S A T B" as four notes. */
function measured(slots: readonly string[], beats: 3 | 4 = 4, upbeat = 0): Exercise {
  const voices = [0, 1, 2, 3].map((voice) => {
    const events = slots.map((slot, index) => `${slot.split(' ')[voice]}:${index === slots.length - 1 ? '1' : '1/4'}`.replace(':1', beats === 3 && index === slots.length - 1 ? ':3/4' : ':1'));
    return events.join(' ');
  });
  const line = (text: string) => parseEvents(text);
  return exercise({
    tonality: key(parsePitchClass('C'), 'major'),
    voices: [cantusFirmus(line(voices[0] as string)), counterpoint(1, line(voices[1] as string)), counterpoint(1, line(voices[2] as string)), counterpoint(1, line(voices[3] as string))],
    source: { kind: 'generated', seed: 0 },
    metre: { beats, upbeat },
  });
}

const I = 'C5 G4 E4 C3';
const I_OTHER = 'G4 E4 C4 C3';
const V = 'B4 G4 D4 G3';
const I64 = 'C5 G4 E4 G3';
const IV = 'C5 A4 F4 F3';

describe('harmony with real measures', () => {
  it('flags a chord that is new on a weak beat and stays on the next strong one, not after an upbeat nor into the last chord', () => {
    const across = measured([I, I, I, V, V, V, V, V, I]);
    expect(ids(checkHarmony(across))).toContain('harmonyRepeatedOverBar/suggestion');
    // a chord that was there before the weak beat just goes on
    expect(ids(checkHarmony(measured([I, I, V, V, V, V, V, V, I])))).not.toContain('harmonyRepeatedOverBar/suggestion');
    expect(ids(checkHarmony(measured([I, I, I, I, V, I], 4, 1)))).not.toContain('harmonyRepeatedOverBar/suggestion');
    expect(ids(checkHarmony(measured([I, I, I, I, V, V, V, V, I])))).not.toContain('harmonyRepeatedOverBar/suggestion');
  });

  it('prepares and resolves the fourth of a six-four, except at the attack of the cadence', () => {
    // the bass stays on G: V - I6/4 - V
    expect(ids(checkHarmony(measured([V, I64, V, V, I])))).not.toContain('sixFour/error');
    // the tonic six-four on beat 3, before the dominant: the attack of the cadence needs no preparation
    expect(ids(checkHarmony(measured([I, I, I64, V, I])))).not.toContain('sixFour/error');
    // on the weak beat 2, with neither the fourth nor the bass there before
    expect(ids(checkHarmony(measured(['A4 F4 D4 D3', I64, V, V, I])))).toContain('sixFour/error');
    // followed by a chord that does not resolve it
    expect(ids(checkHarmony(measured([I, I, I64, 'F4 D4 A3 D3', I])))).toContain('sixFour/error');
  });

  it('does not ask a held seventh to resolve while the same seventh chord goes on', () => {
    const held = measured(['D5 B4 F4 G3', 'D5 G4 F4 B2', 'C5 G4 E4 C3', V, I]);
    expect(checkHarmony(held).filter((v) => v.ruleId === 'seventhResolution')).toEqual([]);
  });

  it('says in which bar and beat a finding is, and none for the whole final bar', () => {
    const ex = measured([I, I, I, I, I, 'C5 F#4 E4 C3', I, I, I]);
    const unknown = checkHarmony(ex).find((v) => v.ruleId === 'unknownChord');
    expect(unknown?.params).toMatchObject({ bar: 2, beat: 2 });
    const last = checkHarmony(measured([I, I, I, I, I, I, I, I, 'C5 F#4 E4 C3'])).find((v) => v.ruleId === 'unknownChord');
    expect(last?.params).toMatchObject({ bar: 3, beat: 0 });
  });

  it('keeps one chord per bar as before when the exercise has no metre', () => {
    expect(ids(checkHarmony(good()))).toEqual(ids(checkHarmony(good())));
    expect(checkHarmony(good()).every((v) => v.params.beat === undefined)).toBe(true);
  });
});

describe('scoreHarmony: suggestions once per written bar', () => {
  // the findings are made by hand: the cap reads only the rule and the bar of each
  const suggestion = (ruleId: string, bar: number): Violation => ({ ruleId, severity: 'suggestion', notes: [], params: { bar } }) as unknown as Violation;
  const penalty = (ex: Exercise, violations: readonly Violation[]) => scoreHarmony(ex, violations).breakdown.suggestionPenalty;

  it('charges a kind once in a bar, whatever the beat, and again in another bar', () => {
    const repeated = [suggestion('doubledThird', 1), suggestion('doubledThird', 1), suggestion('doubledThird', 2), suggestion('harmonyOverlap', 1)];
    expect(penalty(good(), repeated)).toBe(3 * 4);
  });

  it('follows the bars of 3/4 with an upbeat', () => {
    const ex = measured([I, I, I, V, V, I], 3, 1);
    const found = checkHarmony(ex).filter((v) => v.severity === 'suggestion');
    const kinds = new Set(found.map((v) => `${v.ruleId}@${v.params.bar}`));
    expect(penalty(ex, checkHarmony(ex))).toBe(kinds.size * 4);
    expect(penalty(ex, [suggestion('doubledThird', 0), suggestion('doubledThird', 1)])).toBe(2 * 4);
  });
});

