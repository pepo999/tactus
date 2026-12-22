/** Changes of key in Armonia (Dubois, paragraphs 65-73 and 86). The chains of chords marked with a paragraph are his own examples. */
import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass, type Exercise } from '../core';
import { chordExamples } from '../app/theory/ornamentExamples';
import { analysisLine, checkHarmony } from './harmony';
import type { Severity } from './types';

/** One chord a bar, "S A T B", in C major unless told otherwise; the soprano is the given melody. */
const line = (chords: readonly string[], tonic = 'C', scale: 'major' | 'minor' = 'major'): Exercise =>
  exercise({
    tonality: key(parsePitchClass(tonic), scale),
    voices: [0, 1, 2, 3].map((index) => {
      const events = parseEvents(chords.map((chord) => `${chord.split(' ')[index]}:1`).join(' '));
      return index === 0 ? cantusFirmus(events) : counterpoint(1, events);
    }),
    source: { kind: 'generated', seed: 0 },
  });
const found = (chords: readonly string[], severity: Severity, tonic = 'C', scale: 'major' | 'minor' = 'major'): string[] =>
  checkHarmony(line(chords, tonic, scale)).filter((one) => one.severity === severity).map((one) => one.ruleId);
const KEY_RULES = ['unknownChord', 'falseRelation', 'chromaticDoubling', 'chromaticResolution', 'chromaticApproach', 'modulationUnresolved', 'modulationConfirm', 'modulationExit', 'keySuccession', 'leadingToneResolution', 'seventhResolution', 'harmonyLeap'];
/** Errors and suggestions about keys, chords and lines (not the final cadence, which these fragments have not). */
const ofKeys = (chords: readonly string[]): string[] => [...found(chords, 'error'), ...found(chords, 'suggestion')].filter((id) => KEY_RULES.includes(id));

const I = 'C5 G4 E4 C3';

describe('the related keys', () => {
  it('accepts Dubois’ modulations to them (65)', () => {
    expect(ofKeys(['G4 E4 C4 C3', 'F#4 D4 A3 D3', 'G4 D4 B3 G2'])).toEqual([]);
    expect(ofKeys(['E5 C5 G4 C4', 'E5 B4 E4 G#3', 'C5 A4 E4 A3'])).toEqual([]);
    expect(ofKeys(['C5 G4 E4 C3', 'B4 F#4 B3 D#3', 'G4 E4 B3 E3'])).toEqual([]);
    expect(analysisLine(line([I, 'B4 F#4 B3 D#3', 'G4 E4 B3 E3']))).toBe('I – V6/iii – iii');
  });

  it('keeps the home reading whenever there is one', () => {
    expect(analysisLine(line([I, 'D5 G4 B3 G3', 'C5 G4 E4 C3']))).toBe('I – V – I');
    expect(analysisLine(chordExamples().modulation)).toBe('I – vi – V6/5/V – V – V6/5/vi – vi – ii6 – V7 – I');
  });

  it('a chord of no related key stays unknown', () => {
    expect(found([I, 'C#5 G#4 F4 C#3', I], 'error')).toContain('unknownChord');
  });
});

describe('a foreign chord has to lead somewhere', () => {
  it('its dominant goes to its tonic chord, or to another dominant (67 bis, 86)', () => {
    expect(found([I, 'A4 F#4 D4 D3', 'A4 F4 C4 F3', I], 'error')).toContain('modulationUnresolved');
    expect(found([I, 'A4 F#4 C4 D3', 'B4 F4 D4 G3', I], 'error')).not.toContain('modulationUnresolved');
  });

  it('without a dominant the new key is not confirmed (71)', () => {
    expect(found([I, 'Bb4 F4 D4 Bb2', 'A4 F4 C4 F3', I], 'suggestion')).toContain('modulationConfirm');
    expect(found([I, 'Bb4 F4 D4 Bb2', 'C5 G4 E4 C3', 'B4 G4 D4 G2', I], 'error')).not.toContain('unknownChord');
  });

  it('the exercise does not begin in another key (70)', () => {
    expect(found(['A4 F#4 D4 D3', 'G4 G4 B3 G2', I], 'suggestion')).toContain('modulationConfirm');
  });
});

describe('the end', () => {
  it('comes from the dominant of the home key, not from a chord of another one', () => {
    expect(found([I, 'G4 E4 C4 C3', 'F#4 D4 C4 A2', I], 'error')).toContain('harmonyCadence');
  });
});

describe('chromatic notes', () => {
  it('the semitone is sung by one voice, or it is a false relation, milder in the bass (66)', () => {
    const F = 'A4 F4 C4 F3';
    expect(found([F, 'A4 E4 C#4 A3', 'A4 F4 D4 D3'], 'error', 'F')).not.toContain('falseRelation');
    expect(found([F, 'C#5 E4 A3 A2', 'D5 F4 A3 D3'], 'error', 'F')).toContain('falseRelation');
    expect(found([F, 'A4 E4 A3 C#3', 'A4 F4 A3 D3'], 'remark', 'F')).toContain('falseRelation');
  });

  it('a doubled note moves by contrary motion (67)', () => {
    expect(found(['D5 A4 F4 F3', 'D5 A4 D4 F#3', 'D5 G4 D4 G3'], 'suggestion')).not.toContain('chromaticDoubling');
    expect(found(['D5 A4 F4 F3', 'D5 A4 A4 F#3', 'D5 G4 B4 G3'], 'suggestion')).toContain('chromaticDoubling');
  });

  it('a falling one goes on down (67 ter)', () => {
    const start = ['C5 A4 C4 F3', 'C5 A4 C4 D3'];
    expect(found([...start, 'C5 Ab4 D4 F3', 'B4 G4 D4 G3', I], 'error')).not.toContain('chromaticResolution');
    expect(found([...start, 'C5 Ab4 D4 F3', 'D5 B4 G4 G3', I], 'error')).toContain('chromaticResolution');
  });
});

describe('dominants that follow each other', () => {
  const G7 = 'D5 F4 B3 G3';
  /** The errors on the second chord, whatever comes after. */
  const second = (chord: string): string[] => checkHarmony(line([G7, chord, I])).filter((one) => one.severity === 'error' && one.params.bar === 2).map((one) => one.ruleId);
  it('accepts Dubois’ chains: the constrained notes stay or move by a semitone (86)', () => {
    for (const next of ['D5 E4 B3 G#3', 'C5 E4 Bb3 G3', 'D5 F#4 C4 A3', 'D#5 F#4 B3 A3']) {
      expect(second(next).filter((id) => ['unknownChord', 'seventhResolution', 'leadingToneResolution'].includes(id)), next).toEqual([]);
    }
  });

  it('and nothing else', () => {
    expect(second('D5 B4 E4 G#3')).toContain('seventhResolution');
  });
});

describe('chords of two keys that do not follow each other', () => {
  it('second or fourth degree to the third of the new key (69), softer in the first inversion', () => {
    expect(found([I, 'A4 F4 D4 D3', 'F#4 D4 B3 B2', 'G4 D4 B3 G2'], 'error')).toContain('keySuccession');
    expect(found([I, 'A4 F4 D4 D3', 'F#4 B3 B3 D3', 'G4 D4 B3 G2'], 'error')).not.toContain('keySuccession');
  });
});

describe('the examples of the page', () => {
  it('says of each what the app says', () => {
    const { modulation, falseRelation } = chordExamples();
    expect(checkHarmony(modulation).filter((one) => one.severity !== 'remark')).toEqual([]);
    expect(checkHarmony(modulation, { ornaments: true }).filter((one) => one.severity !== 'remark')).toEqual([]);
    expect(analysisLine(modulation, { ornaments: true })).toBe(analysisLine(modulation));
    expect(analysisLine(falseRelation)).toBe('I – V7/vi – vi – V7 – I');
    expect(checkHarmony(falseRelation).filter((one) => one.severity === 'error').map((one) => one.ruleId)).toEqual(['falseRelation']);
  });
});
