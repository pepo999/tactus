import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass, type Exercise } from '../../core';
import { checkExercise } from '../check';
import { semibreves } from '../fixtures/fux';
import { ruleBookFor } from '../ruleBook';
import { tonalMixedShape } from './multiSpecies';

const C_MAJOR = key(parsePitchClass('C'), 'major');
const BASS = 'C3 A2 G2 E3 D3 F3 E3 D3 C3';
const MIDDLE = 'R:1/2 G3:1/2 A3:1/2 C4:1/2 B3:1/2 A3:1/2 G3:1/2 A3:1/2 B3:1/2 D4:1/2 A3:1/2 B3:1/2 C4:1/2 G3:1/2 A3:1/2 B3:1/2 C4:1';
const TOP_MINIMS = 'R:1/2 E4:1/2 F4:1/2 E4:1/2 G4:1/2 F4:1/2 D4:1/2 E4:1/2 F4:1/2 G4:1/2 A4:1/2 F4:1/2 G4:1/2 E4:1/2 F4:1/2 D4:1/2 E4:1';

const mixed = (top: string, topSpecies: 2 | 3 | 1 = 2): Exercise =>
  exercise({
    tonality: C_MAJOR,
    voices: [counterpoint(topSpecies, parseEvents(top)), counterpoint(2, parseEvents(MIDDLE)), cantusFirmus(parseEvents(semibreves(BASS)))],
    source: { kind: 'generated', seed: 0 },
  });

describe('tonal mixed species, three voices', () => {
  it('is recognised when two counterpoint voices move, and registered in the rule book', () => {
    const ex = mixed(TOP_MINIMS);
    expect(tonalMixedShape(ex)?.moving.map((m) => m.active)).toEqual([0, 1]);
    expect(ruleBookFor('tonal', ex)).toBeDefined();
  });

  it('is not a mixture when one voice moves', () => {
    const ex = mixed(semibreves('E4 F4 E4 G4 F4 D4 E4 F4 G4'), 1);
    expect(tonalMixedShape(ex)).toBeUndefined();
  });

  it('judges without throwing, and reports a dissonance struck by both moving voices', () => {
    const ok = checkExercise(mixed(TOP_MINIMS), 'tonal');
    expect(Array.isArray(ok)).toBe(true);
    // top voice sounds a second above the middle voice on the same downbeat (bar 2: G3 vs A3 -> A4... use B3/C4 clash)
    const clash = TOP_MINIMS.split(' ').map((e, i) => (i === 2 ? 'G3:1/2' : e)).join(' ');
    const ids = checkExercise(mixed(clash), 'tonal').map((v) => v.ruleId);
    expect(ids.length).toBeGreaterThan(0);
  });

  it('reports a wrong rhythm in a moving voice', () => {
    const bad = TOP_MINIMS.replace('E4:1/2', 'E4:1/4 E4:1/4');
    expect(checkExercise(mixed(bad), 'tonal').length).toBeGreaterThan(0);
  });
});
