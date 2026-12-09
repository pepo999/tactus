import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass, type Exercise } from '../../core';
import { checkExercise } from '../check';
import { minims, semibreves } from '../fixtures/fux';
import type { Rule } from '../types';
import {
  consonantSyncopations,
  interruptedSyncopation,
  perfectsAcrossSuspension,
  perfectsByLeap,
  suspensionRun,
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

  it('9-8 and 2-1 above are occasional (a suggestion)', () => {
    expect(run(tonalSyncopation, 'G4 C5~ C5 B4 C5:1', 'C4 B3 C4')).toEqual(['unusualSuspension:suggestion:9-8']);
    expect(run(tonalSyncopation, 'F4 D4~ D4 C4 D4:1', 'D4 C4 D4')).toEqual(['unusualSuspension:suggestion:2-1']);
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

  it('the same suspension form more than three bars in a row is a suggestion', () => {
    expect(run(suspensionRun, 'G4 C5~ C5 B4~ B4 A4~ A4 G4~ G4 F4 E4 D4 C4:1', 'E4 D4 C4 B3 A3 G3 C3')).toEqual(['suspensionRun:suggestion']);
    expect(run(suspensionRun, 'G4 C5~ C5 B4~ B4 A4~ A4 G4 E4 D4 C4:1', 'E4 D4 C4 B3 G3 C3')).toEqual([]);
  });

  it('consonant syncopations that dominate are a suggestion', () => {
    const cp = 'E5 E5~ E5 E5~ E5 E5~ E5 E5~ E5 E5~ E5 E5 C5:1';
    expect(run(consonantSyncopations, cp, 'C4 E4 G4 E4 C4 E4 C4')).toEqual(['consonantSyncopations:suggestion']);
    expect(run(consonantSyncopations, 'G4 C5~ C5 B4 C5:1', 'C4 D4 C4')).toEqual([]);
  });
});

describe('tonal species 4: perfect intervals and unisons', () => {
  it('two octaves on weak halves with only a dissonant suspension between are parallel', () => {
    expect(run(perfectsAcrossSuspension, 'F5 D5~ D5 C5 C5:1', 'D4 C4 C4')).toEqual(['parallelOctaves:error']);
  });

  it('with a consonant tie between them they are allowed', () => {
    expect(run(perfectsAcrossSuspension, 'F5 D5~ D5 F5 C5:1', 'D4 F4 C4')).toEqual([]);
  });

  it('perfect intervals reached by a leap in more than two bars in a row are a suggestion', () => {
    expect(run(perfectsByLeap, 'G4 E4 C5 E4 G4 E4 C5 E4 C4:1', 'C4 C4 C4 C4 C4')).toEqual(['perfectsByLeap:suggestion']);
    expect(run(perfectsByLeap, 'G4 E4 C5 E4 A4 E4 C5 E4 C4:1', 'C4 C4 C4 C4 C4')).toEqual([]);
  });

  it('a unison held by a tie is fine, a struck one on a downbeat is an error', () => {
    expect(run(tonalUnisonInMiddle4, 'G4 C4~ C4 D4 C5:1', 'E4 C4 C4')).toEqual([]);
    expect(run(tonalUnisonInMiddle4, 'G4 A4 C4 D4 C5:1', 'E4 C4 C4')).toEqual(['unisonInMiddle:error']);
  });

  it('the unison that resolves a 2-1 suspension on the weak half is not judged here', () => {
    expect(run(tonalUnisonInMiddle4, 'A4 D4~ D4 C4 C4:1', 'F4 C4 C4')).toEqual([]);
  });
});

describe('tonal species 4: interrupted syncopation', () => {
  it('a bar that cannot be tied is a remark', () => {
    expect(run(interruptedSyncopation, 'G4 E5 G4 F4 C5:1', 'C4 D4 C4')).toEqual(['interruptedSyncopation:remark']);
  });

  it('a suspension that was possible is a suggestion', () => {
    expect(run(interruptedSyncopation, 'G4 C5 B4 C5 C5:1', 'C4 D4 C4')).toEqual(['missedSuspension:suggestion']);
  });

  it('more than a third of the bars without a tie is a suggestion', () => {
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
