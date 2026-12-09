import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass, type Exercise } from '../../core';
import { checkExercise } from '../check';
import { semibreves } from '../fixtures/fux';
import { floridPatternsFor, floridTieAllowed, TONAL_FLORID_PATTERNS } from '../species5';
import type { Rule } from '../types';
import {
  eighthMotion,
  tonalSpecies5Perfects,
  perfectsAcrossSuspension5,
  tonalSpecies5Rhythm,
  tonalSuspension5,
  tonalUnisonInMiddle5,
  tonalWeakDissonance5,
  valueRun,
} from './species5';

const C_MAJOR = key(parsePitchClass('C'), 'major');

/** "A4_4~ G4_2 R_4": note, underscore, length in eighths of a bar, "~" = tied. */
function events5(text: string): string {
  return text
    .trim()
    .split(/\s+/)
    .map((token) => {
      const [, name, units, tie] = /^(\S+?)_(\d)(~?)$/.exec(token) ?? [];
      return `${name}:${Number(units)}/8${tie}`;
    })
    .join(' ');
}

/** `cp` in eighths of a bar, `cf` in semibreves; the counterpoint is above the cantus firmus unless `below`. */
function ex(cp: string, cf: string, below = false): Exercise {
  const cpVoice = counterpoint(5, parseEvents(events5(cp)));
  const cfVoice = cantusFirmus(parseEvents(semibreves(cf)));
  return exercise({ tonality: C_MAJOR, voices: below ? [cfVoice, cpVoice] : [cpVoice, cfVoice], source: { kind: 'generated', seed: 0 } });
}

function run(rule: Rule, cp: string, cf: string, below = false): string[] {
  return rule(ex(cp, cf, below)).map((v) => `${v.ruleId}:${v.severity}${v.params.form ? `:${v.params.form}` : ''}${v.params.reason ? `:${v.params.reason}` : ''}`);
}

describe('tonal species 5: patterns and ties', () => {
  it('has no semibreve before the last bar and at most one pair of quavers', () => {
    expect(TONAL_FLORID_PATTERNS.has('8')).toBe(false);
    expect(TONAL_FLORID_PATTERNS.has('4,2,1,1')).toBe(true);
    expect(TONAL_FLORID_PATTERNS.has('2,1,1,2,2')).toBe(true);
    expect(TONAL_FLORID_PATTERNS.has('2,1,1,1,1,2')).toBe(false);
    expect(TONAL_FLORID_PATTERNS.has('2,2,4')).toBe(true);
    expect(floridPatternsFor(3, 4, 'tonal')).toEqual(['8']);
    expect(floridPatternsFor(0, 4)).toContain('8');
  });

  it('ties a minim to a minim or crotchet, a fourth crotchet to a crotchet, never into the last bar', () => {
    expect(floridTieAllowed(0, 4, 4, 4, 6, 'tonal')).toBe(true);
    expect(floridTieAllowed(0, 4, 4, 2, 6, 'tonal')).toBe(true);
    expect(floridTieAllowed(0, 6, 2, 2, 6, 'tonal')).toBe(true);
    expect(floridTieAllowed(0, 6, 2, 4, 6, 'tonal')).toBe(false);
    expect(floridTieAllowed(4, 4, 4, 4, 6, 'tonal')).toBe(false);
    expect(floridTieAllowed(0, 6, 2, 2, 6)).toBe(false);
  });
});

describe('tonal species 5: rhythm', () => {
  const cf = 'C4 D4 E4 D4 C4';
  it('accepts a mixture, an opening rest, a tied minim after two crotchets', () => {
    expect(run(tonalSpecies5Rhythm, 'R_4 G4_4 C5_2 B4_2 A4_4~ A4_4 G4_4 E5_2 D5_2 C5_2 D5_2 C5_8', cf)).toEqual([]);
    expect(run(tonalSpecies5Rhythm, 'G4_4 G4_4 G4_2 A4_1 B4_1 C5_2 D5_2 E5_4 D5_4 C5_4 D5_4 C5_8', cf)).toEqual([]);
  });

  it('flags two crotchets and an untied minim', () => {
    expect(run(tonalSpecies5Rhythm, 'G4_2 A4_2 B4_4 C5_4 D5_4 E5_4 D5_4 C5_4 D5_4 C5_8', cf)).toEqual(['species5Rhythm:error:halfTie']);
  });

  it('flags a semibreve before the last bar, a minim on the second crotchet and two pairs of quavers', () => {
    expect(run(tonalSpecies5Rhythm, 'G4_8 C5_4 B4_4 A4_4 G4_4 E5_4 D5_4 C5_8', cf)).toEqual(['species5Rhythm:error:pattern']);
    expect(run(tonalSpecies5Rhythm, 'G4_2 A4_4 B4_2 C5_4 D5_4 E5_4 D5_4 C5_4 D5_4 C5_8', cf)).toEqual(['species5Rhythm:error:pattern']);
    expect(run(tonalSpecies5Rhythm, 'G4_2 A4_1 B4_1 C5_2 D5_1 C5_1 C5_4 D5_4 E5_4 D5_4 C5_4 D5_4 C5_8', cf)).toEqual(['species5Rhythm:error:quaver']);
  });

  it('flags a tie into the last bar', () => {
    expect(run(tonalSpecies5Rhythm, 'G4_4 G4_4 C5_4 C5_4 E5_4 E5_4 D5_4 C5_4~ C5_8', cf)).toEqual(['species5Rhythm:error:tie']);
  });
});

describe('tonal species 5: the suspension', () => {
  const cf = 'C4 D4 C4';
  it('7-6 on a tied minim is fine', () => {
    expect(run(tonalSuspension5, 'G4_4 C5_4~ C5_4 B4_4 C5_8', cf)).toEqual([]);
  });

  it('may be shortened to a crotchet with a decorating consonant crotchet before the resolution', () => {
    expect(run(tonalSuspension5, 'G4_4 C5_4~ C5_2 D5_2 B4_4 C5_8', cf)).toEqual([]);
    expect(run(tonalSuspension5, 'G4_4 C5_4~ C5_2 F5_2 B4_4 C5_8', cf)).toEqual([]);
    expect(run(tonalSuspension5, 'G4_4 C5_4~ C5_2 B4_2 B4_4 C5_8', cf)).toEqual(['lateResolution:suggestion']);
  });

  it('a decorating crotchet that is dissonant is an error', () => {
    expect(run(tonalSuspension5, 'G4_4 C5_4~ C5_2 E5_2 B4_4 C5_8', cf)).toEqual(['syncopation:error:resolution']);
    expect(run(tonalSuspension5, 'G4_4 C5_4~ C5_2 C5_2 B4_4 C5_8', cf)).toEqual(['syncopation:error:resolution']);
  });

  it('resolved upward, or by a leap, is an error', () => {
    expect(run(tonalSuspension5, 'G4_4 C5_4~ C5_4 D5_4 C5_8', cf)).toEqual(['syncopation:error:resolution']);
    expect(run(tonalSuspension5, 'G4_4 C5_4~ C5_4 G4_4 C5_8', cf)).toEqual(['syncopation:error:resolution']);
  });

  it('a dissonant downbeat that is not tied is an error', () => {
    expect(run(tonalSuspension5, 'G4_4 E4_4 C5_4 B4_4 C5_8', cf)).toEqual(['dissonance:error:notTied']);
  });

  it('only a second, fourth or seventh may be held', () => {
    expect(run(tonalSuspension5, 'G4_4 F4_4~ F4_4 D4_4 C5_8', 'C4 B3 C4')).toEqual(['syncopation:error:type']);
  });

  it('9-8 above and 4-5 below are occasional, 7-8 below is an error', () => {
    expect(run(tonalSuspension5, 'G4_4 C5_4~ C5_4 B4_4 C5_8', 'C4 B3 C4')).toEqual(['unusualSuspension:suggestion:9-8']);
    expect(run(tonalSuspension5, 'D4_4 D4_4~ D4_4 C4_4 C3_8', 'B4 G4 C4', true)).toEqual(['unusualSuspension:suggestion:4-5']);
    expect(run(tonalSuspension5, 'D4_4 D4_4~ D4_4 C4_4 C3_8', 'F4 C5 C4', true)).toEqual(['syncopation:error:seventhBelow']);
  });
});

describe('tonal species 5: dissonance off the downbeat', () => {
  it('the note that prepares a suspension is consonant', () => {
    expect(run(tonalWeakDissonance5, 'G4_4 F4_4~ F4_4 E4_4 C5_8', 'C4 E4 C4')).toEqual(['weakBeatDissonance:error:ligature']);
  });

  it('a minim on the second half is only a passing note', () => {
    expect(run(tonalWeakDissonance5, 'C5_4 B4_4 A4_4 F5_4 C5_8', 'C4 F4 C4')).toEqual([]);
    expect(run(tonalWeakDissonance5, 'C5_4 D5_4 C5_4 A4_4 C5_8', 'C4 F4 C4')).toEqual(['weakBeatDissonance:error:neighbor']);
  });

  it('crotchets: passing and neighbour notes are fine, a leap to a dissonance is not', () => {
    expect(run(tonalWeakDissonance5, 'E4_2 F4_2 G4_2 A4_2 B4_4 A4_4 C5_8', 'C4 D4 C4')).toEqual([]);
    expect(run(tonalWeakDissonance5, 'E4_2 C5_2 F4_2 E4_2 B4_4 A4_4 C5_8', 'C4 D4 C4')).toEqual(['weakBeatDissonance:error:leap']);
    expect(run(tonalWeakDissonance5, 'C5_2 D5_2 C5_2 E5_2 C5_8', 'C4 C4')).toEqual([]);
  });

  it('a neighbour note on the third crotchet is a suggestion', () => {
    expect(run(tonalWeakDissonance5, 'E5_2 C5_2 D5_2 C5_2 C5_8', 'C4 C4')).toEqual(['neighborOnThirdBeat:suggestion']);
  });

  it('a quaver reached and left by step may be dissonant', () => {
    expect(run(tonalWeakDissonance5, 'G4_2 E4_2 D4_1 C4_1 E4_2 G4_4 E4_4 C4_8', 'C4 C4 C4')).toEqual([]);
  });

  it('a dissonant quaver reached by a leap is an error', () => {
    expect(run(tonalWeakDissonance5, 'E4_2 C5_2 F4_1 E4_1 G4_2 G4_4 E4_4 C4_8', 'C4 C4 C4')).toEqual(['weakBeatDissonance:error:leap']);
  });
});

describe('tonal species 5: quavers', () => {
  it('the pair and the note after it move by step', () => {
    expect(run(eighthMotion, 'G4_2 E4_2 D4_1 C4_1 B3_2 C4_4 E4_4 C4_8', 'C4 C4 C4')).toEqual([]);
    expect(run(eighthMotion, 'G4_2 E4_2 D4_1 G3_1 A3_2 C4_4 E4_4 C4_8', 'C4 C4 C4')).toEqual(['eighthStep:error:pair']);
    expect(run(eighthMotion, 'G4_2 E4_2 D4_1 C4_1 E4_2 C4_4 E4_4 C4_8', 'C4 C4 C4')).toEqual(['eighthStep:error:leave']);
  });

  it('a leap into the first quaver is a suggestion', () => {
    expect(run(eighthMotion, 'G4_2 E4_2 A4_1 B4_1 C5_2 C4_4 E4_4 C4_8', 'C4 C4 C4')).toEqual(['eighthLeapIn:suggestion']);
  });
});

describe('tonal species 5: perfect intervals and unisons', () => {
  it('octaves on downbeats with a minim between are an error, with three crotchets between they are free', () => {
    expect(run(tonalSpecies5Perfects, 'C5_4 G4_4 D5_4 E5_4 G4_4 A4_4 C5_8', 'C4 D4 E4 C4')).toEqual(['parallelOctaves:error', 'hiddenOctaves:error']);
    expect(run(tonalSpecies5Perfects, 'C5_2 E5_2 G5_2 E5_2 D5_4 B4_4 G4_4 A4_4 C5_8', 'C4 D4 E4 C4')).toEqual([]);
  });

  it('fifths with a minim between are a suggestion unless emphasised by a leap', () => {
    expect(run(tonalSpecies5Perfects, 'G4_4 A4_4 A4_4 B4_4 C5_8', 'C4 D4 C4')).toEqual(['parallelFifths:suggestion']);
    expect(run(tonalSpecies5Perfects, 'G4_4 E5_4 A4_4 B4_4 C5_8', 'C4 D4 C4')).toEqual(['parallelFifths:error']);
  });

  it('a hidden fifth on a downbeat is an error', () => {
    expect(run(tonalSpecies5Perfects, 'E4_4 F4_4 A4_4 B4_4 C5_8', 'C4 D4 C4')).toEqual(['hiddenFifths:error']);
  });

  it('octaves across a dissonant suspension are parallel without the tie', () => {
    expect(run(perfectsAcrossSuspension5, 'D5_4 D5_4~ D5_4 C5_4 C5_8', 'D4 C4 C4')).toEqual(['parallelOctaves:error']);
  });

  it('a unison on a downbeat is an error unless it is held', () => {
    expect(run(tonalUnisonInMiddle5, 'G4_4 C4_4~ C4_4 D4_4 C5_8', 'E4 C4 C4')).toEqual([]);
    expect(run(tonalUnisonInMiddle5, 'G4_4 A4_4 C4_4 D4_4 C5_8', 'E4 C4 C4')).toEqual(['unisonInMiddle:error']);
  });

  it('off the beat a unison is a remark when the line goes on by step, an error otherwise', () => {
    expect(run(tonalUnisonInMiddle5, 'E4_4 C4_4 G4_4 E4_4 C4_8', 'C4 C4 C4')).toEqual(['unisonInMiddle:error']);
    expect(run(tonalUnisonInMiddle5, 'E4_4 C4_4 D4_4 E4_4 C4_8', 'C4 C4 C4')).toEqual(['weakBeatUnison:remark']);
  });
});

describe('tonal species 5: rhythm of the line', () => {
  it('more than two and a half bars of one prevailing value is a suggestion', () => {
    const cf = 'C4 D4 E4 D4 E4 D4 C4';
    expect(run(valueRun, 'C5_4 B4_4 A4_4 G4_4 E5_2 D5_2 C5_2 D5_2 C5_4 B4_4 A4_4 G4_4 B4_4 A4_2 G4_2 C5_8', cf)).toEqual([]);
    expect(run(valueRun, 'C5_4 B4_4 A4_4 G4_4 E5_4 D5_4 C5_4 B4_4 A4_4 G4_4 B4_2 C5_2 B4_4 C5_8', cf)).toEqual(['valueRun:suggestion']);
  });
});

describe('tonal species 5: the rule book', () => {
  it('checks a florid exercise in the tonal style', () => {
    expect(() => checkExercise(ex('R_4 G4_4 C5_4 B4_4 A4_4 F4_4 C5_8', 'C4 E4 D4 C4'), 'tonal')).not.toThrow();
  });

  it('reports a rhythm error and nothing else', () => {
    const found = checkExercise(ex('G4_8 C5_4 B4_4 A4_4 F4_4 C5_8', 'C4 E4 D4 C4'), 'tonal');
    expect(found.map((v) => v.ruleId)).toEqual(['species5Rhythm']);
  });
});
