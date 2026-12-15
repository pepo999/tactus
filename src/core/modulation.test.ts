import { describe, expect, it } from 'vitest';
import { key, parsePitchClass } from './tonality';
import { keyAt, keySections, relatedKeys, sameKey } from './modulation';

const C = key(parsePitchClass('C'), 'major');
const names = (t: ReturnType<typeof key>) => relatedKeys(t).map((r) => `${r.relation}:${r.tonality.kind === 'key' ? `${'CDEFGAB'[r.tonality.tonic.step]}${['b', '', '#'][r.tonality.tonic.alter + 1]}${r.tonality.scale === 'minor' ? 'm' : ''}` : ''}`);

describe('related keys', () => {
  it('C major: G, F, Am, Em, Dm', () => {
    expect(names(C)).toEqual(['dominant:G', 'subdominant:F', 'relative:Am', 'dominantRelative:Em', 'subdominantRelative:Dm']);
  });
  it('A minor: C, Em, Dm, G, F', () => {
    expect(names(key(parsePitchClass('A'), 'minor'))).toEqual(['relative:C', 'dominant:Em', 'subdominant:Dm', 'dominantRelative:G', 'subdominantRelative:F']);
  });
  it('D major: A, G, Bm, F#m, Em', () => {
    expect(names(key(parsePitchClass('D'), 'major'))).toEqual(['dominant:A', 'subdominant:G', 'relative:Bm', 'dominantRelative:F#m', 'subdominantRelative:Em']);
  });
  it('B flat major: F, E flat, Gm, Dm, Cm', () => {
    expect(names(key(parsePitchClass('Bb'), 'major'))).toEqual(['dominant:F', 'subdominant:Eb', 'relative:Gm', 'dominantRelative:Dm', 'subdominantRelative:Cm']);
  });
});

describe('key sections', () => {
  it('accepts a return home and refuses a distant key or a wrong start', () => {
    const G = key(parsePitchClass('G'), 'major');
    const Fs = key(parsePitchClass('F#'), 'major');
    expect(keySections(C, [{ bar: 0, tonality: C }, { bar: 3, tonality: G }, { bar: 6, tonality: C }])).toBeDefined();
    expect(keySections(C, [{ bar: 0, tonality: C }, { bar: 3, tonality: Fs }])).toBeUndefined();
    expect(keySections(C, [{ bar: 1, tonality: C }])).toBeUndefined();
    expect(keySections(C, [{ bar: 0, tonality: C }, { bar: 3, tonality: G }, { bar: 3, tonality: C }])).toBeUndefined();
  });
  it('finds the key in force at a bar', () => {
    const G = key(parsePitchClass('G'), 'major');
    const sections = [{ bar: 0, tonality: C }, { bar: 3, tonality: G }, { bar: 6, tonality: C }];
    expect([0, 2, 3, 5, 6, 8].map((bar) => sameKey(keyAt(C, sections, bar), G))).toEqual([false, false, true, true, false, false]);
    expect(sameKey(keyAt(C, undefined, 4), C)).toBe(true);
  });
});

import { exercise, modulates, tonalityAt } from './exercise';
import { cantusFirmus, parseEvents } from './voice';

describe('exercise with key sections', () => {
  const G = key(parsePitchClass('G'), 'major');
  const voices = [cantusFirmus(parseEvents('C4:1 D4:1 E4:1 F4:1 G4:1 C4:1'))];
  const source = { kind: 'generated', seed: 1 } as const;
  it('knows the key of each bar and whether it modulates', () => {
    const ex = exercise({ tonality: C, voices, source, sections: [{ bar: 0, tonality: C }, { bar: 2, tonality: G }, { bar: 5, tonality: C }] });
    expect(modulates(ex)).toBe(true);
    expect(sameKey(tonalityAt(ex, 3), G)).toBe(true);
    expect(sameKey(tonalityAt(ex, 5), C)).toBe(true);
    expect(modulates(exercise({ tonality: C, voices, source }))).toBe(false);
  });
  it('refuses a distant key', () => {
    expect(() => exercise({ tonality: C, voices, source, sections: [{ bar: 0, tonality: C }, { bar: 2, tonality: key(parsePitchClass('F#'), 'major') }] })).toThrow(RangeError);
  });
});
