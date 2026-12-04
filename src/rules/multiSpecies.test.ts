import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, modal, parseEvents, type Exercise } from '../core';
import { checkExercise } from './check';
import { semibreves } from './fixtures/fux';
import { multiSpeciesShape } from './multiSpecies';
import type { Violation } from './types';

/** Three voices in D Dorian: the top voice moves in minims (second species), the middle one and the cantus firmus (bass) in semibreves. */
function three(top: string, mid: string, cf: string): Exercise {
  return exercise({
    tonality: modal('dorian'),
    voices: [counterpoint(2, parseEvents(top)), counterpoint(1, parseEvents(semibreves(mid))), cantusFirmus(parseEvents(semibreves(cf)))],
    source: { kind: 'generated', seed: 0 },
  });
}

const summary = (violations: readonly Violation[]) => violations.map((v) => `${v.ruleId}/${v.severity}`);

describe('second species in three voices', () => {
  it('is recognised: one voice in the species, the others in first species', () => {
    expect(multiSpeciesShape(three('D5:1/2 F5:1/2 A5:1/2 F5:1/2 E5:1/2 C#5:1/2 D5:1', 'A4 A4 C#5 D5', 'D3 F3 E3 D3'))).toEqual({ species: 2, active: 0 });
    const twoVoices = exercise({ tonality: modal('dorian'), voices: [counterpoint(2, parseEvents('A4:1/2 A4:1/2')), cantusFirmus(parseEvents('D4:1'))], source: { kind: 'generated', seed: 0 } });
    expect(multiSpeciesShape(twoVoices)).toBeUndefined();
  });

  it('flags a downbeat that is dissonant with the bass, on the right note', () => {
    // bar 2 starts on G5 over F3: a fourth with the bass, a dissonance
    const bad = three('D5:1/2 F5:1/2 G5:1/2 F5:1/2 E5:1/2 C#5:1/2 D5:1', 'A4 A4 C#5 D5', 'D3 F3 E3 D3');
    const errors = checkExercise(bad).filter((v) => v.severity === 'error');
    expect(errors.some((v) => v.notes.some((n) => n.voiceIndex === 0 && n.eventIndex === 2))).toBe(true);
  });

  it('flags a wrong rhythm of the moving voice', () => {
    const bad = three('D5:1 F5:1 E5:1 D5:1', 'A4 A4 C#5 D5', 'D3 F3 E3 D3');
    expect(summary(checkExercise(bad).filter((v) => v.severity === 'error'))).toContain('species2Rhythm/error');
  });

  it('judges the other voices by first species, the middle voice must keep to semibreves', () => {
    const bad = exercise({
      tonality: modal('dorian'),
      voices: [
        counterpoint(2, parseEvents('D5:1/2 F5:1/2 A5:1/2 F5:1/2 E5:1/2 C#5:1/2 D5:1')),
        counterpoint(1, parseEvents('A4:1/2 A4:1/2 A4:1 C#5:1 D5:1')),
        cantusFirmus(parseEvents(semibreves('D3 F3 E3 D3'))),
      ],
      source: { kind: 'generated', seed: 0 },
    });
    expect(summary(checkExercise(bad).filter((v) => v.severity === 'error'))).toContain('species1Rhythm/error');
  });
});

describe('third species in three voices', () => {
  /** Top voice in crotchets, the middle voice and the cantus firmus (bass) in semibreves. */
  const four = (top: string) =>
    exercise({
      tonality: modal('dorian'),
      voices: [counterpoint(3, parseEvents(top)), counterpoint(1, parseEvents(semibreves('A4 A4 C#5 D5'))), cantusFirmus(parseEvents(semibreves('D3 F3 E3 D3')))],
      source: { kind: 'generated', seed: 0 },
    });
  const GOOD = 'D5:1/4 E5:1/4 F5:1/4 A5:1/4 A5:1/4 G5:1/4 F5:1/4 E5:1/4 E5:1/4 D5:1/4 C#5:1/4 C#5:1/4 D5:1';

  it('is recognised as third species', () => {
    expect(multiSpeciesShape(four(GOOD))).toEqual({ species: 3, active: 0 });
  });

  it('flags a wrong rhythm (minims instead of crotchets)', () => {
    const bad = four('D5:1/2 F5:1/2 A5:1/2 F5:1/2 E5:1/2 C#5:1/2 D5:1');
    expect(summary(checkExercise(bad).filter((v) => v.severity === 'error'))).toContain('species3Rhythm/error');
  });

  it('flags a downbeat that is dissonant with the bass', () => {
    // bar 2 starts on G5 over F3
    const bad = four('D5:1/4 E5:1/4 F5:1/4 A5:1/4 G5:1/4 G5:1/4 F5:1/4 E5:1/4 E5:1/4 D5:1/4 C#5:1/4 C#5:1/4 D5:1');
    const errors = checkExercise(bad).filter((v) => v.severity === 'error');
    expect(errors.some((v) => v.notes.some((n) => n.voiceIndex === 0 && n.eventIndex === 4))).toBe(true);
  });
});

describe('fourth species in three voices', () => {
  const syncopated = (top: string) =>
    exercise({
      tonality: modal('dorian'),
      voices: [counterpoint(4, parseEvents(top)), counterpoint(1, parseEvents(semibreves('A4 A4 C#5 D5'))), cantusFirmus(parseEvents(semibreves('D3 F3 E3 D3')))],
      source: { kind: 'generated', seed: 0 },
    });
  // a rest, then A5 held over the barline to bar 2 (a tie), and so on to the cadence
  const GOOD = 'R:1/2 D5:1/2~ D5:1/2 F5:1/2~ F5:1/2 C#5:1/2 D5:1';

  it('is recognised as fourth species', () => {
    expect(multiSpeciesShape(syncopated(GOOD))).toEqual({ species: 4, active: 0 });
  });

  it('flags a tie into the last bar', () => {
    const bad = syncopated('R:1/2 D5:1/2~ D5:1/2 F5:1/2~ F5:1/2 C#5:1/2~ C#5:1');
    expect(summary(checkExercise(bad).filter((v) => v.severity === 'error'))).toContain('species4Rhythm/error');
  });

  it('flags a downbeat that is dissonant and not tied', () => {
    // bar 2 starts on a new G5 over F3 (a fourth with the bass), not tied
    const bad = syncopated('R:1/2 D5:1/2 G5:1/2 F5:1/2 F5:1/2 C#5:1/2 D5:1');
    const errors = checkExercise(bad).filter((v) => v.severity === 'error');
    expect(errors.some((v) => v.notes.some((n) => n.voiceIndex === 0 && n.eventIndex === 2))).toBe(true);
  });
});

describe('fifth species in three voices', () => {
  const florid = (top: string) =>
    exercise({
      tonality: modal('dorian'),
      voices: [counterpoint(5, parseEvents(top)), counterpoint(1, parseEvents(semibreves('A4 A4 C#5 D5'))), cantusFirmus(parseEvents(semibreves('D3 F3 E3 D3')))],
      source: { kind: 'generated', seed: 0 },
    });

  it('is recognised as fifth species', () => {
    expect(multiSpeciesShape(florid('D5:1/2 F5:1/2 A5:1/2 F5:1/4 E5:1/4 E5:1/2 C#5:1/2 D5:1'))?.species).toBe(5);
  });

  it('accepts a florid voice with no rhythm error', () => {
    const ok = florid('D5:1/2 F5:1/2 A5:1/4 G5:1/4 F5:1/2 E5:1/2 C#5:1/2 D5:1');
    expect(summary(checkExercise(ok).filter((v) => v.severity === 'error'))).not.toContain('species5Rhythm/error');
  });

  it('flags a bar that is not one of the florid figures', () => {
    // crotchet, minim, crotchet in the first bar
    const bad = florid('D5:1/4 F5:1/2 A5:1/4 G5:1/2 F5:1/2 E5:1/2 C#5:1/2 D5:1');
    expect(summary(checkExercise(bad).filter((v) => v.severity === 'error'))).toContain('species5Rhythm/error');
  });
});
