import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass, type Exercise, type KeySection } from '../../core';
import { checkCantusFirmusIn } from '../ruleBook';
import { checkExercise } from '../check';
import { semibreves } from '../fixtures/fux';
import { keysOfNote } from './keys';

const C = key(parsePitchClass('C'), 'major');
const G = key(parsePitchClass('G'), 'major');
const Am = key(parsePitchClass('A'), 'minor');
const source = { kind: 'generated', seed: 0 } as const;
const sections = (...list: [number, typeof C][]): KeySection[] => list.map(([bar, tonality]) => ({ bar, tonality }));

const cantusIn = (notes: string, secs?: KeySection[]): Exercise =>
  exercise({ tonality: C, voices: [cantusFirmus(parseEvents(semibreves(notes)))], source, ...(secs ? { sections: secs } : {}) });

const nonDiatonic = (ex: Exercise): number[] => checkCantusFirmusIn('tonal', ex).filter((v) => v.ruleId === 'tonalNonDiatonic').map((v) => v.notes[0]!.eventIndex);

describe('modulation: the cantus firmus rules read the key of the bar', () => {
  // C D E G F# G A G? -> F# in bar 4 (index 4) is a note of G major
  const LINE = 'C4 D4 E4 G4 F#4 G4 A4 G4 F4 E4 D4 C4';
  it('flags F sharp in C major, accepts it in the section in G', () => {
    expect(nonDiatonic(cantusIn(LINE))).toContain(4);
    expect(nonDiatonic(cantusIn(LINE, sections([0, C], [3, G], [8, C])))).not.toContain(4);
  });
  it('still flags F natural inside the section in G', () => {
    const ex = cantusIn('C4 D4 E4 G4 F4 G4 A4 G4 F4 E4 D4 C4', sections([0, C], [3, G], [8, C]));
    expect(nonDiatonic(ex)).toContain(4);
  });
  it('a pivot: the key of the next section is accepted one bar early, the old key one bar late', () => {
    const ex = cantusIn(LINE, sections([0, C], [5, G], [8, C]));
    const keys = (bar: number) => keysOfNote(ex, { voiceIndex: 0, eventIndex: bar }).length;
    expect(keys(2)).toBe(1);
    expect(keys(4)).toBe(2);
    expect(keys(5)).toBe(2);
    expect(nonDiatonic(ex)).not.toContain(4);
  });
  it('minor local key: the raised seventh before its own tonic', () => {
    // C major home, section in A minor: G sharp leads to A
    const ex = cantusIn('C4 D4 E4 F4 G#4 A4 G4 F4 E4 D4 C4', sections([0, C], [3, Am], [8, C]));
    expect(nonDiatonic(ex)).not.toContain(4);
    const away = cantusIn('C4 D4 E4 F4 G#4 F4 G4 F4 E4 D4 C4', sections([0, C], [3, Am], [8, C]));
    expect(nonDiatonic(away)).toContain(4);
  });
});

describe('modulation: the counterpoint line', () => {
  it('accepts an F sharp over a cantus firmus in G, flags it in the home key', () => {
    const cf = parseEvents(semibreves('C4 D4 E4 G4 B3 G4 D4 C4'));
    const line = (secs?: KeySection[]) =>
      exercise({
        tonality: C,
        voices: [counterpoint(1, parseEvents(semibreves('G4 F#4 G4 B4 D5 B4 F#4 E4'))), cantusFirmus(cf)],
        source,
        ...(secs ? { sections: secs } : {}),
      });
    const bad = (ex: Exercise) => checkExercise(ex, 'tonal').filter((v) => v.ruleId === 'tonalNonDiatonic');
    expect(bad(line()).length).toBeGreaterThan(0);
    expect(bad(line(sections([0, C], [3, G], [7, C]))).length).toBeLessThan(bad(line()).length);
  });
});

describe('the natural seventh does not rise to the tonic of a minor key', () => {
  const natural = (ex: Exercise): number[] => checkCantusFirmusIn('tonal', ex).filter((v) => v.ruleId === 'minorAlterations').map((v) => v.notes[0]!.eventIndex);
  const secs = sections([0, C], [3, Am], [8, C]);
  it('flags G natural up to A in the section in A minor, not the raised G sharp', () => {
    expect(natural(cantusIn('C4 D4 E4 F4 G4 A4 G4 F4 E4 D4 C4', secs))).toContain(4);
    expect(natural(cantusIn('C4 D4 E4 F4 G#4 A4 G4 F4 E4 D4 C4', secs))).not.toContain(4);
  });
  it('accepts it in the pivot bar when the old key owns the note', () => {
    // bar 3 is the first bar of the section: G is a note of C major too
    expect(natural(cantusIn('C4 D4 E4 G4 A4 G4 F4 E4 D4 C4', sections([0, C], [3, Am], [8, C])))).not.toContain(3);
  });
});
