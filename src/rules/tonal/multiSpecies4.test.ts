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

// Written by the solver (no errors): a minim rest, a suspension in bars 2 and 5 (7-6 and 4-3 forms), the weak half of the penultimate bar the cadence.
const TOP = 'E5 D5 D5 D4 F4 A4 G4 E4 A4';
const ACTIVE = 'R:1/2 C5:1/2~ C5:1/2 B4:1/2~ B4:1/2 B3:1/2~ B3:1/2 A3:1/2~ A3:1/2 D4:1/2~ D4:1/2 C4:1/2~ C4:1/2 E4:1/2~ E4:1/2 B3:1/2 C4:1';
const BASS = 'A3 B3 G3 F3 D3 F3 E3 G#3 A3';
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

  it('opening with a rest: the other voices must make a stable sonority (a sixth over the lowest voice is an error)', () => {
    expect(found(build(TOP.replace('E5', 'F5'), ACTIVE, BASS))).toContain('restOpening:error');
    expect(found(build(TOP, ACTIVE, BASS))).not.toContain('restOpening:error');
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
    // bar 5 holds D4 over F3 (a sixth, consonant); make the tie of bar 4 a seventh that goes down by a third instead of a step
    const wrong = found(build(TOP, set(set(ACTIVE, 7, 'G3:1/2~'), 8, 'G3:1/2'), BASS));
    expect(wrong.some((s) => s.endsWith(':error'))).toBe(true);
  });

  it('the prefix rules judge the beginning: an error already visible is found, the good exercise has none', () => {
    const shape = { species: 4, active: 1 } as const;
    expect(tonalMultiSpeciesPrefix(shape)(build(TOP, ACTIVE, BASS)).filter((v) => v.severity === 'error')).toEqual([]);
    expect(tonalMultiSpeciesPrefix(shape)(build(TOP, set(set(ACTIVE, 13, 'E4:1/2'), 14, 'F4:1/2'), BASS)).map((v) => v.ruleId)).toContain('dissonance');
    expect(tonalMultiSpeciesRules(shape)).toHaveLength(1);
  });

  it('a tied perfect fourth between two upper voices is a consonance, as in the chords', () => {
    // the top voice F4 and the active voice C4 form a fourth in bar 5 (D4 over A4 is a fifth): no syncopation error about a fourth
    const wrong = checkExercise(build(TOP, ACTIVE, BASS), 'tonal').filter((v) => v.ruleId === 'syncopation');
    expect(wrong).toEqual([]);
  });
});
