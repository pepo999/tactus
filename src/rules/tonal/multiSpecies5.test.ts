import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass, type Exercise } from '../../core';
import { checkExercise } from '../check';
import { multiSpeciesShape } from '../multiSpecies';
import { ruleBookFor } from '../ruleBook';
import { tonalMultiSpeciesPrefix, tonalMultiSpeciesRules, tonalMultiSpeciesSupported } from './multiSpecies';

const A_MINOR = key(parsePitchClass('A'), 'minor');
const semibreves = (row: string): string => row.split(' ').map((n) => `${n}:1`).join(' ');

/** Three voices: the top voice and the cantus firmus (the bass) in semibreves, the middle voice florid. */
const build = (top: string, active: string, bass: string): Exercise =>
  exercise({
    tonality: A_MINOR,
    voices: [counterpoint(1, parseEvents(semibreves(top))), counterpoint(5, parseEvents(active)), cantusFirmus(parseEvents(semibreves(bass)))],
    source: { kind: 'generated', seed: 0 },
  });

// Written by the solver (no errors): a minim rest, minims, crotchets and a pair of quavers; the cadence note is the last one of the penultimate bar.
const TOP = 'C4 D4 F4 C4 D4 E4 D4 E4 C4';
const ACTIVE =
  'R:1/2 C4:1/2 B3:1/2 A3:1/4 B3:1/8 C4:1/8 D4:1/2 C4:1/4 A3:1/4 G3:1/2 E3:1/2 A3:1/2 G3:1/4 F3:1/4 E3:1/2 B2:1/2 G3:1/2 B2:1/2 B3:1/2 A3:1/4 B3:1/4 C4:1';
const BASS = 'A2 G2 F2 E2 F2 G2 B2 G#2 A2';
const found = (ex: Exercise): string[] => checkExercise(ex, 'tonal').map((v) => `${v.ruleId}:${v.severity}`);
const errors = (ex: Exercise): string[] => found(ex).filter((s) => s.endsWith(':error'));
/** The event text with event `index` replaced by `token`. */
const set = (text: string, index: number, token: string): string => text.split(' ').map((e, i) => (i === index ? token : e)).join(' ');

describe('tonal species 5, three and four voices: the rule book', () => {
  it('is registered for one voice in species 5 and the others in first species', () => {
    const ex = build(TOP, ACTIVE, BASS);
    expect(ruleBookFor('tonal', ex)).toBeDefined();
    expect(multiSpeciesShape(ex)).toEqual({ species: 5, active: 1 });
    expect(tonalMultiSpeciesSupported(5)).toBe(true);
  });

  it('a well-formed exercise has no errors', () => {
    expect(errors(build(TOP, ACTIVE, BASS))).toEqual([]);
  });

  it('a dissonant downbeat that is not tied is an error', () => {
    expect(found(build(TOP, set(ACTIVE, 6, 'E4:1/2'), BASS))).toContain('dissonance:error'); // E4 over F2, a seventh
  });

  it('a dissonant weak half that is not a passing note is an error', () => {
    expect(found(build(TOP, set(ACTIVE, 10, 'F3:1/2'), BASS))).toContain('weakBeatDissonance:error'); // F3 over E2, left by leap
  });

  it('the rhythm of the bar is checked', () => {
    expect(errors(build(TOP, set(set(ACTIVE, 0, 'R:1/4'), 1, 'C4:3/4'), BASS)).length).toBeGreaterThan(0);
  });

  it('the cadence is judged on the chords: the last note of the penultimate bar against the other voices', () => {
    const wrong = found(build(TOP, set(ACTIVE, 20, 'C4:1/4'), BASS)); // C4 over G#2
    expect(wrong.some((s) => s.endsWith(':error'))).toBe(true);
  });

  it('the prefix rules judge the beginning: the good exercise has no error, a dissonant downbeat is seen at once', () => {
    const shape = { species: 5, active: 1 } as const;
    expect(tonalMultiSpeciesPrefix(shape)(build(TOP, ACTIVE, BASS)).filter((v) => v.severity === 'error')).toEqual([]);
    expect(tonalMultiSpeciesPrefix(shape)(build(TOP, set(ACTIVE, 6, 'E4:1/2'), BASS)).map((v) => v.ruleId)).toContain('dissonance');
    expect(tonalMultiSpeciesRules(shape)).toHaveLength(1);
  });
});
