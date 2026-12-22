/** Altered chords and pedals in Armonia (Dubois, paragraphs 99-111 and 121-126). The successions marked with a paragraph are his own examples. */
import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass, type Exercise } from '../core';
import { chordExamples } from '../app/theory/ornamentExamples';
import { analysisLine, checkHarmony } from './harmony';
import type { Violation } from './types';

type Scale = 'major' | 'minor';
/** One chord a bar, "S A T B"; the soprano is the given melody. */
const line = (chords: readonly string[], tonic = 'C', scale: Scale = 'major'): Exercise =>
  exercise({
    tonality: key(parsePitchClass(tonic), scale),
    voices: [0, 1, 2, 3].map((index) => {
      const events = parseEvents(chords.map((chord) => `${chord.split(' ')[index]}:1`).join(' '));
      return index === 0 ? cantusFirmus(events) : counterpoint(1, events);
    }),
    source: { kind: 'generated', seed: 0 },
  });
const all = (chords: readonly string[], tonic?: string, scale?: Scale): Violation[] => checkHarmony(line(chords, tonic, scale));
/** Everything but what a fragment cannot have: an ending. */
const errors = (chords: readonly string[], tonic?: string, scale?: Scale): string[] =>
  all(chords, tonic, scale).filter((one) => one.severity === 'error' && one.ruleId !== 'harmonyCadence').map((one) => `${one.ruleId} ${one.params.reason ?? one.params.kind ?? ''}@${one.params.bar}`);
const ids = (chords: readonly string[], severity: Violation['severity'], tonic?: string, scale?: Scale): string[] => all(chords, tonic, scale).filter((one) => one.severity === severity).map((one) => one.ruleId);

const I = 'C5 G4 E4 C3';

describe('the augmented sixth chords', () => {
  it('accepts Dubois’ usual resolutions (102 bis)', () => {
    for (const chords of [
      ['C5 F#4 Eb4 Ab3', 'C5 G4 Eb4 G3'],
      ['C5 F#4 Eb4 Ab3', 'C5 G4 E4 G3'],
      ['C5 F#4 C4 Ab3', 'C5 G4 Eb4 G3'],
      ['C5 F#4 C4 Ab3', 'B4 G4 D4 G3'],
      ['C5 F#4 C4 Ab3', 'C5 G4 C4 Eb3'],
      ['C5 F#4 D4 Ab3', 'C5 G4 E4 G3'],
      ['C5 F#4 D4 Ab3', 'C5 G4 Eb4 G3'],
      ['C5 F#4 D4 Ab3', 'B4 G4 D4 G3'],
    ]) expect(errors(chords, 'C', 'minor'), chords.join(' | ')).toEqual([]);
  });

  it('accepts his other ones, with the bass that leaps (109)', () => {
    for (const next of ['C5 G4 Eb4 Eb3', 'C5 G4 Eb4 C3', 'C5 G4 E4 C3', 'Bb4 G4 Db4 Eb3']) {
      const chords = ['C5 F#4 Eb4 Ab3', next, ...(next.startsWith('Bb') ? ['Ab4 Ab4 C4 Ab2'] : [])];
      expect(errors(chords, 'C', 'minor'), next).toEqual([]);
      expect(ids(chords, 'remark', 'C', 'minor'), next).toContain('alteredResolution');
    }
  });

  it('accepts his chains in A minor (102)', () => {
    expect(errors(['A4 D4 A3 F3', 'A4 D#4 A3 F3', 'G#4 E4 B3 E3'], 'A', 'minor')).toEqual([]);
    expect(errors(['A4 E4 C4 A2', 'A4 D#4 C4 F3', 'A4 E4 C4 E3', 'G#4 E4 B3 E3'], 'A', 'minor')).toEqual([]);
    expect(errors(['D#5 B4 F4 A3', 'E5 B4 E4 G#3'], 'A', 'minor')).toEqual([]);
  });

  it('names them', () => {
    expect(analysisLine(line(['C5 F#4 C4 Ab3', 'C5 F#4 D4 Ab3', 'C5 F#4 Eb4 Ab3', 'C5 G4 Eb4 G3', 'B4 G4 D4 G3', 'C5 G4 Eb4 C3'], 'C', 'minor'))).toBe('6+/V – 6+(4)/V – 6+(5)/V – i6/4 – V – i');
  });

  it('tolerates its fifths, but not with the soprano (105-107)', () => {
    const low = ['C5 F#4 Eb4 Ab3', 'B4 G4 D4 G3'];
    expect(errors(low, 'C', 'minor')).toEqual([]);
    expect(ids(low, 'remark', 'C', 'minor')).toContain('harmonyParallel');
    expect(errors(['Eb5 C5 F#4 Ab3', 'D5 B4 G4 G3'], 'C', 'minor')).toContain('harmonyParallel augmentedSixth@2');
  });

  it('the altered note does not leap from another voice', () => {
    expect(errors(['Ab4 F#4 C4 D3', 'D5 G4 B3 G3'])).toContain('alteredResolution lowered@2');
  });
});

describe('the raised fifth', () => {
  it('accepts Dubois’ examples (104)', () => {
    for (const chords of [
      ['Bb4 D4 F3 Bb2', 'Bb4 D4 F#3 Bb2', 'Bb4 Eb4 G3 Eb3'],
      ['C5 F4 A3 F3', 'C#5 F4 A3 F3', 'D5 F4 Bb3 Bb2'],
      ['C5 Eb4 A3 F3', 'C#5 Eb4 A3 F3', 'D5 D4 Bb3 Bb2'],
    ]) expect(errors(chords, 'Bb'), chords.join(' | ')).toEqual([]);
    expect(errors(['A4 F4 C4 F3', 'A4 F4 C#4 F3', 'A4 F4 D4 D3'])).toEqual([]);
  });

  it('names it', () => {
    expect(analysisLine(line(['B4 G4 D4 G3', 'B4 G4 D#4 G3', 'C5 G4 E4 C3']))).toBe('V – V+ – I');
    expect(analysisLine(line([I, 'C5 G#4 E4 C3', 'C5 A4 F4 F3']))).toBe('I – I+ – IV');
  });

  it('goes up, stays or moves by its semitone, never leaps (103)', () => {
    expect(errors(['D#5 B4 G4 G3', 'D5 B4 F4 G3'])).toEqual([]);
    expect(errors(['D#5 B4 G4 G3', 'C5 C5 G4 E3'])).toContain('alteredResolution raised@2');
  });

  it('no diminished third with the seventh; as a tenth only from the unaltered note (103 ter)', () => {
    expect(errors(['B4 F4 D4 G3', 'B4 F4 D#4 G3', 'C5 E4 E4 C3'])).toContain('alteredPosition third@2');
    expect(ids(['A4 F4 D3 B2', 'B4 F4 D#3 G2', 'C5 E4 E3 C3'], 'suggestion')).not.toContain('alteredPosition');
    expect(ids([I, 'B4 F4 D#3 G2', 'C5 E4 E3 C3'], 'suggestion')).toContain('alteredPosition');
    expect(ids(['D5 B4 F4 G3', 'D#5 B4 F4 G3', 'E5 C5 E4 C3'], 'suggestion')).not.toContain('alteredPosition');
  });

  it('is better not doubled, nor is the note before it (103 ter)', () => {
    expect(ids(['D5 B4 D4 G3', 'D#5 G4 B3 G3', 'E5 G4 C4 C3'], 'suggestion')).toContain('alteredDoubling');
    expect(ids(['D5 G4 B3 G3', 'D#5 G4 B3 G3', 'E5 G4 C4 C3'], 'suggestion')).not.toContain('alteredDoubling');
  });

  it('is reached by an interval that can be sung', () => {
    expect(errors([I, 'B4 G4 D#4 G3', 'C5 G4 E4 C3'])).toEqual([]);
    expect(errors(['G5 C5 E4 C3', 'G5 D#5 B3 G3', 'G5 E5 C4 C3'])).toContain('harmonyLeap altered@2');
  });
});

describe('the pedal', () => {
  /** Tonic pedal in the bass, the real bass by step. */
  const tonic = ['E4 C4 G3 C3', 'F4 B3 G3 C3', 'E4 C4 G3 C3', 'D4 B3 G3 G2', 'E4 C4 G3 C3'];
  it('a chord may leave the held bass out (121)', () => {
    expect(errors(tonic)).toEqual([]);
    expect(analysisLine(line(tonic))).toBe('I – V7 (ped.) – I – V – I');
    expect(ids(tonic, 'remark')).toContain('pedal');
  });

  it('a held bass that is neither tonic nor dominant excuses nothing', () => {
    expect(errors(['F4 A3 A3 D3', 'E4 C4 G3 D3', 'F4 A3 A3 D3', 'D4 B3 G3 G2', 'C4 G3 E3 C3'])).toContain('unknownChord @2');
  });

  it('it ends on a chord it belongs to (122)', () => {
    expect(errors(['E4 C4 G3 C3', 'F4 C4 A3 C3', 'F4 B3 G3 C3', 'F4 B3 G3 G2', 'E4 C4 G3 C3'])).toContain('pedal end@3');
  });

  it('in an upper voice it is foreign to two chords at most (123, 126 ter)', () => {
    const chords = ['G4 E4 C4 C3', 'G4 F4 C4 A2', 'G4 F4 D4 A2', 'G4 F4 C4 A2', 'G4 D4 B3 B2', 'G4 E4 C4 C3', 'G4 D4 B3 G2', 'G4 E4 C4 C3'];
    expect(errors(chords)).toContain('pedal upper@4');
  });

  it('a voice a semitone away leaves it by step (123 bis)', () => {
    const start = ['C5 G4 E4 C3', 'Bb4 G4 E4 C3'];
    expect(errors([...start, 'Bb4 G4 Db4 C3', 'A4 F4 C4 C3'], 'F')).not.toContain('pedal friction@3');
    expect(errors(['C4 G3 E3 C3', 'B3 G3 F3 C3', 'C4 G3 E3 C3', 'B3 G3 D3 G2', 'C4 G3 E3 C3'])).toEqual([]);
  });
});

describe('the examples of the page', () => {
  it('says of each what the app says', () => {
    const { altered, diminishedThird, pedal } = chordExamples();
    for (const ornaments of [false, true]) {
      for (const good of [altered, pedal]) expect(checkHarmony(good, { ornaments }).filter((one) => one.severity !== 'remark')).toEqual([]);
      expect(analysisLine(altered, { ornaments })).toBe('I – I+ – IV – IV6 – 6+(5)/V – I6/4 – V – V7 – I');
      expect(analysisLine(diminishedThird, { ornaments })).toBe('I – ii6 – V7 – V+7 – I');
      expect(analysisLine(pedal, { ornaments })).toBe('I – V7 (ped.) – I – IV6/4 – vii° (ped.) – I – IV – V – I');
      expect(checkHarmony(diminishedThird, { ornaments }).filter((one) => one.severity === 'error').map((one) => one.ruleId)).toEqual(['alteredPosition']);
    }
  });
});

describe('with decorations', () => {
  it('accepts a chromatic passing tone between two chord notes (99)', () => {
    const passing = (tenor: string): Exercise =>
      exercise({
        tonality: key(parsePitchClass('C'), 'major'),
        voices: ['G4:1/4 F4:1/4 D4:1/4 D4:1/4 E4:1', 'E4:1/4 D4:1/4 B3:1/4 B3:1/4 C4:1', tenor, 'C3:1/4 F3:1/4 G3:1/4 G2:1/4 C3:1'].map((voice, index) => (index === 0 ? cantusFirmus(parseEvents(voice)) : counterpoint(1, parseEvents(voice)))),
        source: { kind: 'generated', seed: 0 },
        metre: { beats: 4, upbeat: 0 },
      });
    const unexplained = (tenor: string): number => checkHarmony(passing(tenor), { ornaments: true }).filter((one) => one.ruleId === 'unexplainedNote').length;
    expect(unexplained('G3:1/8 G#3:1/8 A3:1/4 G3:1/4 G3:1/4 G3:1')).toBe(0);
    expect(unexplained('C4:1/8 C#4:1/8 A3:1/4 G3:1/4 G3:1/4 G3:1')).toBe(1);
  });

  it('reads the same altered chords and pedals', () => {
    const chords = line([I, 'C5 G#4 E4 C3', 'C5 A4 F4 F3', 'C5 F#4 Eb4 Ab3', 'B4 G4 D4 G3', I]);
    expect(analysisLine(chords, { ornaments: true })).toBe(analysisLine(chords));
    const held = line(['E4 C4 G3 C3', 'F4 B3 G3 C3', 'E4 C4 G3 C3', 'D4 B3 G3 G2', 'C4 G3 E3 C3']);
    expect(analysisLine(held, { ornaments: true })).toBe(analysisLine(held));
  });
});
