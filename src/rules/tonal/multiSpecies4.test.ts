import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass, type Exercise } from '../../core';
import { checkExercise } from '../check';
import { multiSpeciesShape } from '../multiSpecies';
import { ruleBookFor } from '../ruleBook';
import { tonalMultiSpeciesPrefix, tonalMultiSpeciesRules, tonalMultiSpeciesSupported } from './multiSpecies';

const A_MINOR = key(parsePitchClass('A'), 'minor');
const semibreves = (row: string): string => row.split(' ').map((n) => `${n}:1`).join(' ');

/** Three voices: the top and the cantus firmus (the bass) in semibreves, the middle voice in fourth species. */
const build = (top: string, active: string, bass: string): Exercise =>
  exercise({
    tonality: A_MINOR,
    voices: [counterpoint(1, parseEvents(semibreves(top))), counterpoint(4, parseEvents(active)), cantusFirmus(parseEvents(semibreves(bass)))],
    source: { kind: 'generated', seed: 0 },
  });

// Written by the solver (no errors): a minim rest, suspensions in the first bars, the weak half of the penultimate bar the cadence.
const TOP = 'E4 E4 D4 E4 D4 E4 D4 E4 C4';
const ACTIVE = 'R:1/2 C4:1/2~ C4:1/2 B3:1/2~ B3:1/2 A3:1/2~ A3:1/2 G#3:1/2 A3:1/2 F3:1/2 E3:1/2 B3:1/2~ B3:1/2 G3:1/2 E3:1/2 B3:1/2 A3:1';
const BASS = 'A2 G2 F2 E2 F2 G2 B2 G#2 A2';
const found = (ex: Exercise): string[] => checkExercise(ex, 'tonal').map((v) => `${v.ruleId}:${v.severity}`);
const errors = (ex: Exercise): string[] => found(ex).filter((s) => s.endsWith(':error'));
/** The event text with event `index` replaced by `token`. */
const set = (text: string, index: number, token: string): string => text.split(' ').map((e, i) => (i === index ? token : e)).join(' ');

describe('tonal species 4, three and four voices: the rule book', () => {
  it('is registered for one voice in species 4 and the others in first species', () => {
    const ex = build(TOP, ACTIVE, BASS);
    expect(ruleBookFor('tonal', ex)).toBeDefined();
    expect(multiSpeciesShape(ex)).toEqual({ species: 4, active: 1 });
    expect(tonalMultiSpeciesSupported(4)).toBe(true);
  });

  it('a well-formed exercise has no errors', () => {
    expect(errors(build(TOP, ACTIVE, BASS))).toEqual([]);
  });

  it('the active voice opens with a rest', () => {
    expect(found(build(TOP, set(ACTIVE, 0, 'A3:1/2'), BASS))).toContain('openingRest:error');
    expect(found(build(TOP, ACTIVE, BASS))).not.toContain('openingRest:error');
  });

  it('a downbeat that is not the tied note must be consonant with every voice', () => {
    // E4 then F4 struck on the downbeat of bar 7: F4 over G#3 is a seventh, and nothing was tied
    expect(found(build(TOP, set(set(ACTIVE, 13, 'E4:1/2'), 14, 'F4:1/2'), BASS))).toContain('dissonance:error');
  });

  it('the weak half (the chord) is consonant with every other voice, the cadence included', () => {
    const wrong = found(build(TOP, set(ACTIVE, 15, 'C4:1/2'), BASS)); // C4 over G#3 in the penultimate bar
    expect(wrong).toContain('weakBeatDissonance:error');
    expect(wrong).toContain('multiCadence:error');
  });

  it('a dissonant weak half in a bar that holds a tie is an error against either voice', () => {
    expect(found(build(TOP, set(set(ACTIVE, 3, 'C5:1/2~'), 4, 'C5:1/2'), BASS))).toContain('weakBeatDissonance:error');
  });

  it('a suspension must be resolved: here the held note falls by a leap', () => {
    // bar 4 holds A3 over E2 (a fourth), which should step down to G#3
    expect(found(build(TOP, set(ACTIVE, 7, 'E3:1/2'), BASS))).toContain('syncopation:error');
  });

  it('the prefix rules judge the beginning: an error already visible is found, the good exercise has none', () => {
    const shape = { species: 4, active: 1 } as const;
    expect(tonalMultiSpeciesPrefix(shape)(build(TOP, ACTIVE, BASS)).filter((v) => v.severity === 'error')).toEqual([]);
    expect(tonalMultiSpeciesPrefix(shape)(build(TOP, set(set(ACTIVE, 13, 'E4:1/2'), 14, 'F4:1/2'), BASS)).map((v) => v.ruleId)).toContain('dissonance');
    expect(tonalMultiSpeciesRules(shape)).toHaveLength(1);
  });

  it('a tied perfect fourth between two upper voices is a consonance, as in the chords', () => {
    // no syncopation error about a fourth between the upper voices
    const wrong = checkExercise(build(TOP, ACTIVE, BASS), 'tonal').filter((v) => v.ruleId === 'syncopation');
    expect(wrong).toEqual([]);
  });
});
