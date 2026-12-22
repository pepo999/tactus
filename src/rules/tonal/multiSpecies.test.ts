import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass, type Exercise } from '../../core';
import { checkExercise } from '../check';
import { semibreves } from '../fixtures/fux';
import { multiSpeciesShape } from '../multiSpecies';
import { ruleBookFor } from '../ruleBook';
import { tonalMultiSpeciesPrefix, tonalMultiSpeciesRules, tonalMultiSpeciesSupported } from './multiSpecies';

const C_MAJOR = key(parsePitchClass('C'), 'major');

/**
 * Voices from the highest to the lowest; `active` is the number of the voice in second species (a string of events), `cantus` the
 * number of the cantus firmus; every other voice is a string of notes in semibreves.
 */
function build(rows: readonly string[], active: number, activeEvents: string, cantus = rows.length - 1, species: 2 | 3 = 2): Exercise {
  const voices = rows.map((row, index) => {
    if (index === active) return counterpoint(species, parseEvents(activeEvents));
    const events = parseEvents(semibreves(row));
    return index === cantus ? cantusFirmus(events) : counterpoint(1, events);
  });
  return exercise({ tonality: C_MAJOR, voices, source: { kind: 'generated', seed: 0 } });
}

const found = (ex: Exercise): string[] => checkExercise(ex, 'tonal').map((v) => `${v.ruleId}:${v.severity}`);
const errors = (ex: Exercise): string[] => found(ex).filter((s) => s.endsWith(':error'));

// Three voices written by the solver (no errors): the cantus firmus is the bass, the active voice the middle one.
const TOP3 = 'E4 F4 E4 G4 F4 D4 E4 F4 G4';
const BASS3 = 'C3 A2 G2 E3 D3 F3 E3 D3 C3';
const ACTIVE3 = 'R:1/2 G3:1/2 A3:1/2 C4:1/2 B3:1/2 A3:1/2 G3:1/2 A3:1/2 B3:1/2 D4:1/2 A3:1/2 B3:1/2 C4:1/2 G3:1/2 A3:1/2 B3:1/2 C4:1';
const three = (active = ACTIVE3, top = TOP3, bass = BASS3): Exercise => build([top, '', bass], 1, active);

// Four voices written by the solver (no errors): the cantus firmus is the bass, the active voice the second one.
const ROWS4 = ['G4 F4 G4 G4 F4 A4 G4 B4 C5', '', 'E3 C3 E3 G3 A3 A3 C4 F3 G3', 'C3 A2 G2 E3 D3 F3 E3 D3 C3'];
const ACTIVE4 = 'R:1/2 G3:1/2 A3:1/2 C4:1/2 B3:1/2 G3:1/2 C4:1/2 B3:1/2 D4:1/2 F4:1/2 C4:1/2 D4:1/2 E4:1/2 G4:1/2 F4:1/2 D4:1/2 E4:1';
/** The event text with event `index` replaced by `token` (a minim unless a duration is given). */
const set = (text: string, index: number, token: string): string => text.split(' ').map((e, i) => (i === index ? (token.includes(':') ? token : `${token}:1/2`) : e)).join(' ');

const four = (active = ACTIVE4, rows = ROWS4): Exercise => build(rows, 1, active);

describe('tonal species 2, three and four voices: the rule book', () => {
  it('is registered for one voice in species 2, 3, 4 or 5 and the others in first species, and for nothing else (two moving voices)', () => {
    expect(ruleBookFor('tonal', three())).toBeDefined();
    expect(ruleBookFor('tonal', four())).toBeDefined();
    expect(multiSpeciesShape(three())).toEqual({ species: 2, active: 1 });
    expect(tonalMultiSpeciesSupported(2)).toBe(true);
    expect(tonalMultiSpeciesSupported(3)).toBe(true);
    expect(tonalMultiSpeciesSupported(4)).toBe(true);
    expect(tonalMultiSpeciesSupported(5)).toBe(true);
    const fourth = exercise({
      tonality: C_MAJOR,
      voices: [counterpoint(5, parseEvents(`${Array.from({ length: 8 }, () => 'G4:1/2 G4:1/2').join(' ')} C5:1`)), counterpoint(5, parseEvents(`${Array.from({ length: 8 }, () => 'G3:1/2 G3:1/2').join(' ')} C4:1`)), cantusFirmus(parseEvents(semibreves(BASS3)))],
      source: { kind: 'generated', seed: 0 },
    });
    // two moving voices are a mixture of species (`tonalMixedShape`), judged by their own rule book
    expect(multiSpeciesShape(fourth)).toBeUndefined();
    expect(ruleBookFor('tonal', fourth)).toBeDefined();
  });

  it('well-formed exercises have no errors, with the cantus firmus in the bass, with three and with four voices', () => {
    expect(errors(three())).toEqual([]);
    expect(errors(four())).toEqual([]);
  });

  it('the rhythm: the active voice has two minims a bar, the others semibreves', () => {
    expect(found(three(set(set(ACTIVE3, 2, 'A3:3/4'), 3, 'C4:1/4')))).toContain('species2Rhythm:error');
    expect(found(three())).not.toContain('species2Rhythm:error');
  });

  it('a downbeat dissonance of the active voice is an error, against the bass or against another upper voice', () => {
    expect(found(three(set(ACTIVE3, 4, 'C4')))).toContain('dissonance:error'); // C4 over G2 (a fourth)
    expect(found(three(set(ACTIVE3, 2, 'E4')))).toContain('dissonance:error'); // E4 against the top voice F4 (a second)
  });

  it('a weak-beat dissonance that is not a passing note is an error', () => {
    expect(found(three(set(ACTIVE3, 9, 'E4')))).toContain('weakBeatDissonance:error'); // E4 over D3, reached and left by leap
  });

  it('the cadence: the chord of the penultimate bar (the weak half of the active voice) holds the leading tone and the second degree', () => {
    expect(found(three(set(ACTIVE3, 15, 'C4')))).toContain('multiCadence:error');
  });

  it('the opening: the chord of the first bar is the tonic chord with the tonic in the bass', () => {
    expect(found(three(set(ACTIVE3, 1, 'D3')))).toContain('multiOpening:error');
  });

  it('the active voice opens with a rest', () => {
    expect(found(three(set(ACTIVE3, 0, 'G3')))).toContain('openingRest:error');
    expect(found(three())).not.toContain('openingRest:error');
  });

  it('second species above the bass starts on a unison, fifth or octave with it', () => {
    expect(found(three())).not.toContain('speciesStart:error'); // a fifth
    expect(found(three(set(ACTIVE3, 1, 'E3')))).toContain('speciesStart:error'); // a third
    expect(found(three(set(ACTIVE3, 1, 'A3')))).toContain('speciesStart:error'); // a sixth
  });

  it('parallel fifths between the weak half and the next downbeat of the active voice and another voice are errors', () => {
    // E3 over A2 then D3 over G2: two fifths in similar motion
    expect(found(three(set(set(ACTIVE3, 3, 'E3'), 4, 'D3')))).toContain('parallelFifths:error');
  });

  it('a unison in the middle: a remark on a weak half, an error on a downbeat, a suggestion between tenor and bass', () => {
    expect(found(three(set(ACTIVE3, 3, 'F4')))).toContain('weakBeatUnison:remark'); // F4 with the top voice
    expect(found(three(set(ACTIVE3, 4, 'E4')))).toContain('unisonInMiddle:error');
    expect(found(four(set(ACTIVE4, 4, 'G4')))).toContain('unisonInMiddle:error');
    const tenor = found(build(['C5 B4 C5', 'G4 G4 G4', '', 'C3 D3 C3'], 2, 'R:1/2 E3:1/2 D3:1/2 F3:1/2 C4:1'));
    expect(tenor).toContain('unisonInMiddle:suggestion');
    expect(tenor).not.toContain('unisonInMiddle:error');
  });

  it('a hidden fifth or octave of the active voice with an inner voice is never an error', () => {
    for (const ex of [three(), four()]) {
      const hidden = checkExercise(ex, 'tonal').filter((v) => v.ruleId.startsWith('hidden'));
      expect(hidden.every((v) => v.severity === 'suggestion' || v.notes.every((n) => n.voiceIndex !== 1))).toBe(true);
    }
  });

  it('the prefix rules judge the beginning: an error already visible is found, the good exercise has none', () => {
    const shape = { species: 2, active: 1 } as const;
    expect(tonalMultiSpeciesPrefix(shape)(three()).filter((v) => v.severity === 'error')).toEqual([]);
    expect(tonalMultiSpeciesPrefix(shape)(three(set(ACTIVE3, 4, 'C4'))).map((v) => v.ruleId)).toContain('dissonance');
    expect(tonalMultiSpeciesRules(shape)).toHaveLength(1);
  });
});

// ---------------------------------------------------------------- species 3

// Written by the solver (no errors): three voices with the cantus firmus in the bass and the active voice in the middle, and four voices.
const SOL3_TOP = 'G4 B4 G4 F4 F4 E4 G4 D4 C4';
const SOL3_BASS = 'C3 D3 B2 A2 F2 A2 G2 B2 C3';
const SOL3 = 'G4 F4 E4 F4 D4 C4 B3 D4 E4 D4 B3 C4 D4 C4 F4 D4 C4 D4 C4 A3 C4 B3 C4 B3 G3 F3 E3 G3 A3 B3 G3';
const SOL4_ROWS = ['G4 B4 G4 F4 A4 A4 E4 G4 G4', '', 'E4 D4 G3 A3 A3 F3 G3 G3 C4', 'C3 D3 B2 A2 F2 A2 G2 B2 C3'];
const SOL4 = 'E4 G4 E4 F4 G4 F4 E4 D4 C4 B3 D4 C4 D4 C4 D4 C4 D4 C4 D4 A3 G3 F3 A3 B3 C4 B3 A3 B3 C4 B3 D4';
/** The crotchets after the opening rest, and the last semibreve. */
const crotchets = (names: string, last: string): string => `R:1/4 ${names.split(' ').map((n) => `${n}:1/4`).join(' ')} ${last}:1`;
const three3 = (active = SOL3, top = SOL3_TOP, bass = SOL3_BASS): Exercise => build([top, '', bass], 1, crotchets(active, 'E3'), 2, 3);
const four3 = (active = SOL4, rows = SOL4_ROWS): Exercise => build(rows, 1, crotchets(active, 'E4'), 3, 3);
/** The active voice's line with crotchet `index` (counted after the rest) replaced by `pitch`. */
const put = (line: string, index: number, pitch: string): string => line.split(' ').map((n, i) => (i === index ? pitch : n)).join(' ');

describe('tonal species 3, three and four voices: the rule book', () => {
  it('well-formed exercises have no errors, with three and four voices and with the cantus firmus in the bass', () => {
    expect(multiSpeciesShape(three3())).toEqual({ species: 3, active: 1 });
    expect(errors(three3())).toEqual([]);
    expect(errors(four3())).toEqual([]);
  });

  it('the rhythm: four crotchets a bar, a longer note is an error', () => {
    const longer = build([SOL3_TOP, '', SOL3_BASS], 1, crotchets(SOL3, 'E3').replace('G4:1/4 F4:1/4', 'G4:1/2'), 2, 3);
    expect(found(longer)).toContain('species3Rhythm:error');
    expect(found(three3())).not.toContain('species3Rhythm:error');
  });

  it('a downbeat dissonance is an error, a weak-beat dissonance that is not a passing note or a neighbour is an error', () => {
    expect(found(three3(put(SOL3, 3, 'C4')))).toContain('dissonance:error'); // C4 over D3, a seventh
    expect(found(three3(put(SOL3, 1, 'D4')))).toContain('weakBeatDissonance:error'); // D4 over C3, left by leap
  });

  it('a passing dissonance is accepted', () => {
    // F4 between G4 and E4 is a fourth over the bass
    expect(found(three3())).not.toContain('weakBeatDissonance:error');
  });

  it('the cadence and the opening are judged on the chord notes: the first one sounded, and the fourth of the penultimate bar', () => {
    expect(found(three3(put(SOL3, 0, 'D3')))).toContain('multiOpening:error');
    expect(found(three3(put(SOL3, 30, 'C4')))).toEqual(expect.arrayContaining([expect.stringMatching(/:error$/)]));
  });

  it('the active voice opens with a rest', () => {
    const open = build([SOL3_TOP, '', SOL3_BASS], 1, crotchets(SOL3, 'E3').replace('R:1/4', 'C4:1/4'), 2, 3);
    expect(found(open)).toContain('openingRest:error');
  });

  it('the melody: a high point reached again is a suggestion', () => {
    const climax = (ex: Exercise) => found(ex).filter((s) => s.startsWith('multipleClimax'));
    expect(climax(three3())).toEqual([]);
    expect(climax(three3(put(SOL3, 22, 'G4')))).toEqual(['multipleClimax:suggestion']); // G4 twice, far apart
  });

  it('the prefix rules judge the beginning', () => {
    const shape = { species: 3, active: 1 } as const;
    expect(tonalMultiSpeciesPrefix(shape)(three3()).filter((v) => v.severity === 'error')).toEqual([]);
    expect(tonalMultiSpeciesPrefix(shape)(three3(put(SOL3, 3, 'C4'))).map((v) => v.ruleId)).toContain('dissonance');
  });
});

// ---------------------------------------------------------------- the three-part exception for hidden fifths and octaves (species 2 and 3)

describe('tonal species 2 and 3, more voices: hidden fifths and octaves with an inner voice', () => {
  const hidden = (ex: Exercise): string[] => found(ex).filter((s) => s.startsWith('hiddenFifths'));
  // Bar 2 of the middle voice (active) reaches a fifth over the bass in similar motion, from a third.
  const middle = (species: 2 | 3, to: string, bass: string): Exercise => {
    const bar = (a: string, b: string): string => (species === 2 ? `${a}:1/2 ${a}:1/2 ${b}:1/2 ${b}:1/2` : `${a}:1/4 ${a}:1/4 ${a}:1/4 ${a}:1/4 ${b}:1/4 ${b}:1/4 ${b}:1/4 ${b}:1/4`);
    return build(['G4 F4 E4', '', `C3 ${bass} C3`], 1, `${bar('E3', to)} C4:1`, 2, species);
  };
  it.each([2, 3] as const)('species %i: accepted when one of the two moves by step, a suggestion when both leap', (species) => {
    expect(hidden(middle(species, 'A3', 'D3'))).toEqual([]); // the bass moves by step
    expect(hidden(middle(species, 'C4', 'F3'))).toEqual(['hiddenFifths:suggestion']); // both leap
  });

  // The top voice (active) reaches a fifth over the middle voice B3 -> D4 with the bass going down: the top voice must move by step.
  const upper = (species: 2 | 3, from: string): Exercise => {
    const bar = (a: string, b: string): string => (species === 2 ? `${a}:1/2 ${a}:1/2 ${b}:1/2 ${b}:1/2` : `${a}:1/4 ${a}:1/4 ${a}:1/4 ${a}:1/4 ${b}:1/4 ${b}:1/4 ${b}:1/4 ${b}:1/4`);
    return build(['', 'B3 D4 C4', 'E3 C3 C3'], 0, `${bar(from, 'A4')} C5:1`, 2, species);
  };
  it.each([2, 3] as const)('species %i: the top voice in the pair must move by step', (species) => {
    expect(hidden(upper(species, 'G4'))).toEqual([]); // G4 -> A4, a step, with the bass going down
    expect(hidden(upper(species, 'F4'))).toEqual(['hiddenFifths:suggestion']); // F4 -> A4, a leap
  });

  it('between the outer voices a hidden fifth stays an error', () => {
    // the top voice (active, species 2) reaches a fifth over the bass D3 from C4 over C3? use E4 over C3 (a third) then A3 over D3
    const ex = build(['', 'C4 C4 C4', 'C3 D3 C3'], 0, 'E4:1/2 E4:1/2 A4:1/2 A4:1/2 C5:1', 2, 2);
    expect(found(ex)).toContain('hiddenFifths:error');
  });
});
