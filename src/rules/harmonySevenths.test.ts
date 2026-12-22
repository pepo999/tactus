/** The dissonant chords of Dubois' second part (paragraphs 78-98): ninths and the sevenths on every degree. The good moves are his own examples. */
import { describe, expect, it } from 'vitest';
import { key, midi, parsePitch, parsePitchClass } from '../core';
import { chordExamples } from '../app/theory/ornamentExamples';
import { analyseChord, analysisLine, cadenceFindings, chordLabel, checkHarmony, contextOf, moveFindings, openingFindings, scoreHarmony, slotFindings, type Bar } from './harmony';

const C = contextOf(key(parsePitchClass('C'), 'major'), 0);
const Am = contextOf(key(parsePitchClass('A'), 'minor'), 0);
const bar = (text: string): Bar => text.split(' ').map((name) => midi(parsePitch(name))) as unknown as Bar;
const label = (context: typeof C, text: string): string => chordLabel(analyseChord(context.table, bar(text), bar(text)[3]));

/** Every finding of a chain of chords, as "severity:rule:reason". */
function judge(context: typeof C, ...chords: string[]): string[] {
  const bars = chords.map(bar);
  const all = bars.flatMap((here, index) => [
    ...slotFindings(context, here, { ...(bars[index - 1] ? { previous: bars[index - 1] as Bar } : {}), ...(bars[index + 1] ? { next: bars[index + 1] as Bar } : {}) }),
    ...(bars[index + 1] ? moveFindings(context, here, bars[index + 1] as Bar) : []),
  ]);
  return all.map((found) => [found.severity, found.ruleId, found.params.reason ?? found.params.kind].filter((part) => part !== undefined).join(':'));
}
const errors = (context: typeof C, ...chords: string[]): string[] => judge(context, ...chords).filter((found) => found.startsWith('error'));

describe('recognising the dissonant chords', () => {
  it('names them with the figures of their inversions', () => {
    expect(label(C, 'C5 A4 F4 D3')).toBe('ii7');
    expect(label(C, 'C5 A4 D4 F3')).toBe('ii6/5');
    expect(label(C, 'B4 G4 E4 C3')).toBe('I7');
    expect(label(C, 'A4 F4 B3 G2')).toBe('V9');
    expect(label(C, 'A4 F4 D4 B2')).toBe('viiø7');
    expect(label(C, 'Ab4 F4 D4 B2')).toBe('vii°7');
    expect(label(C, 'C5 Ab4 D4 F3')).toBe('iiø6/5');
    expect(label(Am, 'A4 F4 D4 B2')).toBe('iiø7');
    expect(label(Am, 'D5 G#4 F4 B3')).toBe('vii°6/5');
  });

  it('leaves the simple chords as they were, and does not guess from incomplete ones', () => {
    expect(label(C, 'C5 G4 E4 C3')).toBe('I');
    expect(label(C, 'B4 F4 G3 G2')).toBe('V7');
    expect(label(C, 'C5 A4 A3 D3')).toBe('?'); // no third
    expect(label(Am, 'A4 F#4 D4 B2')).toBe('?'); // the minor does not borrow from the major (98)
  });
});

describe('the sevenths that need preparation', () => {
  it('accepts Dubois’ examples (97)', () => {
    for (const chain of [
      ['C5 A4 E4 A3', 'C5 A4 F4 D3', 'B4 G4 D4 G3'],
      ['C5 G4 E4 C3', 'C5 A4 D4 F3', 'B4 G4 D4 G3'],
      ['B4 G4 D4 G3', 'B4 G4 E4 C3', 'A4 F4 C4 F3'],
      ['B4 G4 D4 G3', 'B4 G4 C4 E3', 'A4 F4 C4 F3'],
    ]) expect(errors(C, ...chain)).toEqual([]);
    expect(errors(Am, 'A4 E4 A3 C3', 'A4 F4 D4 B2', 'G#4 E4 B3 E3')).toEqual([]);
  });

  it('asks for the preparation, in the same voice', () => {
    expect(errors(C, 'C5 G4 E4 C3', 'D5 A4 C4 F3')).toEqual(['error:seventhPreparation']);
    expect(openingFindings(C, bar('C5 A4 F4 D3')).map((found) => found.ruleId)).toEqual(['seventhPreparation']);
    expect(openingFindings(C, bar('B4 F4 D4 G3'))).toEqual([]);
  });

  it('asks for the resolution down by step', () => {
    expect(errors(C, 'C5 A4 F4 D3', 'D5 G4 G4 B3')).toContain('error:seventhResolution');
  });

  it('does not let both outer voices stay on the strong beat, but in the second inversion (97)', () => {
    expect(errors(C, 'C5 A4 C4 F3', 'C5 A4 D4 F3')).toContain('error:outerSyncope');
    expect(errors(C, 'C5 E4 C4 A3', 'C5 F4 D4 A3')).not.toContain('error:outerSyncope');
  });

  it('ii6/5 before the tonic six-four: the root does not fall on the fourth (98)', () => {
    expect(errors(C, 'D5 A4 C4 F3', 'C5 E4 C4 G3')).toContain('error:sixFour:sixth');
  });
});

describe('the dominant ninth', () => {
  it('accepts Dubois’ examples (90-94), with no preparation', () => {
    expect(errors(C, 'A4 F4 B3 G2', 'G4 E4 C4 C3')).toEqual([]);
    expect(errors(C, 'A4 F4 D4 B2', 'G4 E4 E4 C3')).toEqual([]);
    expect(errors(C, 'A4 F4 B3 D3', 'G4 E4 C4 E3')).toEqual([]);
    expect(errors(Am, 'D5 G#4 F4 B3', 'C5 A4 E4 C4')).toEqual([]);
    // before resolving, the ninth goes to the root: V9 becomes V7
    expect(judge(C, 'A4 F4 B3 G2', 'G4 F4 B3 G2')).toEqual([]);
  });

  it('places the ninth far enough from the root and the leading tone (90)', () => {
    expect(errors(C, 'F4 B3 A3 G3')).toContain('error:ninthPosition:root');
    expect(errors(C, 'B4 A4 F4 G3')).toContain('error:ninthPosition:leading');
    expect(errors(C, 'B4 F4 D4 A3')).toContain('error:ninthPosition:bass');
    expect(errors(C, 'C5 E4 C4 A3', 'B4 F4 D4 A3', 'B4 G4 D4 G3')).not.toContain('error:ninthPosition:bass');
    expect(errors(Am, 'G#4 F4 D4 B3')).toEqual([]); // the minor ninth may be under the leading tone (94)
  });

  it('is not reached by similar motion nor from an octave (92)', () => {
    expect(errors(C, 'E5 E4 G3 C3', 'A4 F4 B3 G2')).toContain('error:ninthApproach:direct');
    expect(errors(C, 'A4 E4 C4 A2', 'A4 F4 B3 G2')).toContain('error:ninthApproach:octave');
  });

  it('is advised against just before the end', () => {
    const line = (text: string) => text.split(' ').map((name) => midi(parsePitch(name)));
    const last = (bars: string[]) => cadenceFindings(C, line(bars[1] as string) as unknown as Bar, line(bars[2] as string) as unknown as Bar, [line(bars[0] as string) as unknown as Bar]).map((found) => found.ruleId);
    expect(last(['C5 G4 E4 C3', 'A4 F4 B3 G2', 'G4 E4 C4 C3'])).toContain('ninthCadence');
    expect(last(['C5 G4 E4 C3', 'G4 F4 B3 G2', 'G4 E4 C4 C3'])).not.toContain('ninthCadence');
  });
});

describe('the fourth of the 4/3 and other licences', () => {
  it('the seventh of V4/3 may rise before I6 (85)', () => {
    expect(judge(C, 'B4 G4 F4 D3', 'C5 G4 G4 E3')).toContain('error:seventhResolution');
    expect(judge(C, 'B4 F4 G3 D3', 'C5 G4 G3 E3')).toContain('remark:seventhResolution:rises');
  });

  it('the seventh does not rise to the root inside the chord (88)', () => {
    expect(judge(C, 'B4 F4 D4 G3', 'B4 G4 D4 G3')).toContain('remark:seventhResolution:melts');
    expect(judge(C, 'B4 F4 D4 G3', 'B4 G4 F4 G3')).toContain('suggestion:seventhToRoot');
  });
});

describe('the examples of the page', () => {
  const { sevenths, diminished, unprepared } = chordExamples();
  it('says of each what the app says', () => {
    expect(analysisLine(sevenths)).toBe('I – vi – ii7 – V9 – I – ii4/2 – V6 – V7 – I');
    expect(checkHarmony(sevenths)).toEqual([]);
    expect(scoreHarmony(sevenths, []).passed).toBe(true);
    expect(analysisLine(diminished)).toBe('i – vii°6/5 – i6 – V7 – i');
    expect(checkHarmony(diminished).filter((found) => found.severity !== 'remark')).toEqual([]);
    expect(analysisLine(unprepared)).toBe('I – ii6/5 – V – V7 – I');
    expect(checkHarmony(unprepared).filter((found) => found.severity === 'error').map((found) => found.ruleId)).toEqual(['seventhPreparation']);
  });

  it('is read the same with decorations', () => {
    expect(checkHarmony(sevenths, { ornaments: true })).toEqual([]);
    expect(analysisLine(sevenths, { ornaments: true })).toBe(analysisLine(sevenths));
  });
});
