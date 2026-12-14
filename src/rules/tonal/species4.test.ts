import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass, type Exercise } from '../../core';
import { checkExercise } from '../check';
import { minims, semibreves } from '../fixtures/fux';
import type { Rule } from '../types';
import {
  interruptedSyncopation,
  perfectsOnWeakHalves,
  tonalSpecies4Rhythm,
  tonalSyncopation,
  tonalUnisonInMiddle4,
  tonalWeakHalfDissonance,
} from './species4';

const C_MAJOR = key(parsePitchClass('C'), 'major');

/** `cp` in minims ("~" ties, "X:1" a semibreve), `cf` in semibreves; the counterpoint is above the cantus firmus unless `below`. */
function ex(cp: string, cf: string, below = false): Exercise {
  const cpVoice = counterpoint(4, parseEvents(minims(cp)));
  const cfVoice = cantusFirmus(parseEvents(semibreves(cf)));
  return exercise({ tonality: C_MAJOR, voices: below ? [cfVoice, cpVoice] : [cpVoice, cfVoice], source: { kind: 'generated', seed: 0 } });
}

/** `rule:severity` of everything a rule finds (with the form, when it has one). */
function run(rule: Rule, cp: string, cf: string, below = false): string[] {
  return rule(ex(cp, cf, below)).map((v) => `${v.ruleId}:${v.severity}${v.params.form ? `:${v.params.form}` : ''}${v.params.reason ? `:${v.params.reason}` : ''}`);
}

describe('tonal species 4: the suspension', () => {
  it('7-6 and 4-3 above are the good forms', () => {
    expect(run(tonalSyncopation, 'G4 C5~ C5 B4 C5:1', 'C4 D4 C4')).toEqual([]);
    expect(run(tonalSyncopation, 'G4 C5~ C5 B4 C5:1', 'C4 G4 C4')).toEqual([]);
  });

  it('9-8 above is a good form, 2-1 is not used', () => {
    expect(run(tonalSyncopation, 'G4 C5~ C5 B4 C5:1', 'C4 B3 C4')).toEqual([]);
    expect(run(tonalSyncopation, 'F4 D4~ D4 C4 D4:1', 'D4 C4 D4')).toEqual(['syncopation:error:type']);
  });

  it('2-3 below is a good form, 4-5 below a suggestion, 7-8 below an error', () => {
    expect(run(tonalSyncopation, 'C4 C4~ C4 B3 C4:1', 'G4 D4 C4', true)).toEqual([]);
    expect(run(tonalSyncopation, 'D4 D4~ D4 C4 C3:1', 'B4 G4 C4', true)).toEqual(['unusualSuspension:suggestion:4-5']);
    expect(run(tonalSyncopation, 'D4 D4~ D4 C4 C3:1', 'F4 C5 C4', true)).toEqual(['syncopation:error:seventhBelow']);
  });

  it('a dissonant downbeat that is not tied is an error', () => {
    expect(run(tonalSyncopation, 'G4 C5 C5 B4 C5:1', 'C4 D4 C4')).toEqual(['dissonance:error:notTied']);
  });

  it('a suspension resolved upward is an error', () => {
    expect(run(tonalSyncopation, 'G4 C5~ C5 D5 C5:1', 'C4 D4 C4')).toEqual(['syncopation:error:resolution']);
  });

  it('a weak half that prepares or resolves a tie must be consonant', () => {
    expect(run(tonalWeakHalfDissonance, 'C5 G4~ G4 F4 E4:1', 'C4 E4 C4')).toContain('weakBeatDissonance:error:ligature');
  });

});

describe('tonal species 4: perfect intervals and unisons', () => {
  it('two octaves on consecutive weak halves are wrong even with a suspension between', () => {
    expect(run(perfectsOnWeakHalves, 'F5 D5~ D5 C5 C5:1', 'D4 C4 C4')).toEqual(['parallelOctaves:error']);
  });

  it('a unison held by a tie on a downbeat is an error too', () => {
    expect(run(tonalUnisonInMiddle4, 'G4 C4~ C4 D4 C5:1', 'E4 C4 C4')).toEqual(['unisonInMiddle:error']);
    expect(run(tonalUnisonInMiddle4, 'G4 A4 C4 D4 C5:1', 'E4 C4 C4')).toEqual(['unisonInMiddle:error']);
  });
});

describe('tonal species 4: interrupted syncopation', () => {
  it('a bar that cannot be tied is a remark', () => {
    expect(run(interruptedSyncopation, 'G4 E5 G4 F4 C5:1', 'C4 D4 C4')).toEqual(['interruptedSyncopation:remark']);
  });

  it('a suspension that was possible is a suggestion', () => {
    expect(run(interruptedSyncopation, 'G4 C5 B4 C5 C5:1', 'C4 D4 C4')).toEqual(['missedSuspension:suggestion']);
  });

  it('interrupting more than once is a suggestion', () => {
    const found = run(interruptedSyncopation, 'E5 G5 E5 G5 E5 G5 E5 G5 E5 G5 E5 G5 C5:1', 'C4 E4 G4 E4 C4 E4 C4');
    expect(found).toContain('unsyncopatedShare:suggestion');
    expect(found.filter((f) => f.startsWith('interruptedSyncopation')).length).toBe(5);
  });

  it('a tied bar is not an interruption', () => {
    expect(run(interruptedSyncopation, 'G4 C5~ C5 B4 C5:1', 'C4 D4 C4')).toEqual([]);
  });
});

describe('tonal species 4: structure', () => {
  it('accepts ties from the weak half, an opening rest, and flags a tie into the last bar', () => {
    expect(run(tonalSpecies4Rhythm, 'R C5~ C5 B4 C5:1', 'C4 D4 C4')).toEqual([]);
    expect(run(tonalSpecies4Rhythm, 'G4 C5~ C5 C5~ C5:1', 'C4 D4 C4')).toEqual(['species4Rhythm:error']);
  });

  it('is in the tonal rule book', () => {
    expect(() => checkExercise(ex('G4 C5~ C5 B4 C5:1', 'C4 D4 C4'), 'tonal')).not.toThrow();
  });
});
