import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass, type Exercise } from '../../core';
import { checkExercise } from '../check';
import { semibreves } from '../fixtures/fux';
import { floridPatternsFor, floridTieAllowed, TONAL_FLORID_PATTERNS, tonalMultiSpecies5Rhythm } from '../species5';
import type { Rule } from '../types';
import { arpeggio, noFinalSuspension, separatedPerfects } from './dubois';
import { tonalConsecutiveImperfectPoints, tonalConsecutiveImperfectWith } from './species2';
import { tonalPerfectMotion } from './species1';
import {
  dottedMinim,
  dottedMinimTwoVoices,
  eighthMotion,
  floridMonotony,
  manyQuavers,
  perfectsAcrossSuspension5,
  tonalSpecies5Rhythm,
  tonalSpecies5Rules,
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

  it('accepts two crotchets and an untied minim (only a suggestion, "limping")', () => {
    expect(run(tonalSpecies5Rhythm, 'G4_2 A4_2 B4_4 C5_4 D5_4 E5_4 D5_4 C5_4 D5_4 C5_8', cf)).toEqual([]);
  });

  it('flags a semibreve before the last bar, a minim on the second crotchet and quavers off the second or fourth crotchet', () => {
    expect(run(tonalSpecies5Rhythm, 'G4_8 C5_4 B4_4 A4_4 G4_4 E5_4 D5_4 C5_8', cf)).toEqual(['species5Rhythm:error:pattern']);
    expect(run(tonalSpecies5Rhythm, 'G4_2 A4_4 B4_2 C5_4 D5_4 E5_4 D5_4 C5_4 D5_4 C5_8', cf)).toEqual(['species5Rhythm:error:pattern']);
    expect(run(tonalSpecies5Rhythm, 'G4_1 A4_1 B4_2 C5_4 C5_4 D5_4 E5_4 D5_4 C5_4 D5_4 C5_8', cf)).toEqual(['species5Rhythm:error:quaver']);
  });

  it('four quavers split two and two are admissible, a suggestion (Dubois rule 2); four in a row are not', () => {
    const split = 'G4_2 A4_1 B4_1 C5_2 D5_1 C5_1 C5_4 D5_4 E5_4 D5_4 C5_4 D5_4 C5_8';
    expect(run(tonalSpecies5Rhythm, split, cf)).toEqual([]);
    expect(run(manyQuavers, split, cf)).toEqual(['manyQuavers:suggestion']);
    expect(run(tonalSpecies5Rhythm, 'E5_4 D5_1 C5_1 B4_1 C5_1 D5_8', 'C4 G3')).toEqual(['species5Rhythm:error:quaver']);
  });

  it('a crotchet rest between two notes on the first or third crotchet: only with more voices (Dubois, three voices, PDF 45 and 47)', () => {
    const cp = 'G4_4 R_2 A4_2 R_2 B4_2 C5_2 D5_2 E5_4 D5_4 D5_4 C5_4 C5_8';
    expect(run(tonalSpecies5Rhythm, cp, cf)).toEqual(['species5Rhythm:error:pattern']);
    expect(run(tonalMultiSpecies5Rhythm, cp, cf)).toEqual([]);
    // not on the second or fourth crotchet
    expect(run(tonalMultiSpecies5Rhythm, 'G4_2 R_2 A4_4 B4_4 C5_4 D5_4 E5_4 D5_4 C5_4 C5_8', cf)).toEqual(['species5Rhythm:error:pattern']);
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
    expect(run(tonalSuspension5, 'G4_4 C5_4~ C5_2 B4_2 B4_4 C5_8', cf)).toEqual(['lateResolution:remark']); // "poco usato"
  });

  it('the notes between a shortened suspension and its resolution are free variants (Dubois rule 7)', () => {
    expect(run(tonalSuspension5, 'G4_4 C5_4~ C5_2 E5_2 B4_4 C5_8', cf)).toEqual([]);
    expect(run(tonalSuspension5, 'G4_4 C5_4~ C5_2 C5_2 B4_4 C5_8', cf)).toEqual([]);
    expect(run(tonalSuspension5, 'G4_4 C5_4~ C5_2 D5_1 C5_1 B4_4 C5_8', cf)).toEqual([]);
  });

  it('touching the resolution on the second crotchet and leaving it is an error ("never diminish a suspension")', () => {
    expect(run(tonalSuspension5, 'F5_4 D5_4~ D5_2 C5_2 G4_2 A4_2 B4_8', 'D4 E4 D4')).toEqual(['lateResolution:error']);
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

  it('9-8 above is good, 4-5 below a suggestion, 7-8 below and 2-1 above errors', () => {
    expect(run(tonalSuspension5, 'G4_4 C5_4~ C5_4 B4_4 C5_8', 'C4 B3 C4')).toEqual([]);
    expect(run(tonalSuspension5, 'D4_4 D4_4~ D4_4 C4_4 C3_8', 'B4 G4 C4', true)).toEqual(['unusualSuspension:suggestion:4-5']);
    expect(run(tonalSuspension5, 'D4_4 D4_4~ D4_4 C4_4 C3_8', 'F4 C5 C4', true)).toEqual(['syncopation:error:seventhBelow']);
  });
});

describe('tonal species 5: dissonance off the downbeat', () => {
  it('the note that prepares a suspension is consonant', () => {
    expect(run(tonalWeakDissonance5, 'G4_4 F4_4~ F4_4 E4_4 C5_8', 'C4 E4 C4')).toEqual(['weakBeatDissonance:error:ligature']);
  });

  it('a minim on the second half may be a passing or a neighbour note', () => {
    expect(run(tonalWeakDissonance5, 'C5_4 B4_4 A4_4 F5_4 C5_8', 'C4 F4 C4')).toEqual([]);
    expect(run(tonalWeakDissonance5, 'C5_4 D5_4 C5_4 A4_4 C5_8', 'C4 F4 C4')).toEqual([]);
  });

  it('crotchets: passing and neighbour notes are fine, a leap to a dissonance is not', () => {
    expect(run(tonalWeakDissonance5, 'E4_2 F4_2 G4_2 A4_2 B4_4 A4_4 C5_8', 'C4 D4 C4')).toEqual([]);
    expect(run(tonalWeakDissonance5, 'E4_2 C5_2 F4_2 E4_2 B4_4 A4_4 C5_8', 'C4 D4 C4')).toEqual(['weakBeatDissonance:error:leap']);
    expect(run(tonalWeakDissonance5, 'C5_2 D5_2 C5_2 E5_2 C5_8', 'C4 C4')).toEqual([]);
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
    expect(run(eighthMotion, 'G4_2 E4_2 D4_1 C4_1 E4_2 C4_4 E4_4 C4_8', 'C4 C4 C4')).toEqual(['eighthStep:suggestion:leave']);
  });

  it('a leap may lead into the first quaver', () => {
    expect(run(eighthMotion, 'G4_2 E4_2 A4_1 B4_1 C5_2 C4_4 E4_4 C4_8', 'C4 C4 C4')).toEqual([]);
  });
});

describe('tonal species 5: perfect intervals and unisons', () => {
  it('two minims must lie between two octaves or two fifths', () => {
    expect(run(separatedPerfects, 'C5_4 G4_4 D5_4 E5_4 G4_4 A4_4 C5_8', 'C4 D4 E4 C4')).toEqual(['separatedOctaves:error']);
    expect(run(separatedPerfects, 'G4_4 E5_4 A4_4 B4_4 C5_8', 'C4 D4 C4')).toEqual(['separatedFifths:error']);
    // a diminished fifth, then a perfect one: one minim between is enough (second species, rule 5), in crotchets not on a first beat
    expect(run(separatedPerfects, 'F4_4 E4_4 G4_4 A4_4 C5_8', 'B3 C4 C4')).toEqual([]);
    expect(run(separatedPerfects, 'F4_2 E4_2 D4_2 E4_2 G4_4 A4_4 C5_8', 'B3 C4 C4')).toEqual(['separatedFifths:error']);
  });

  it('a hidden fifth on a downbeat is an error', () => {
    expect(run(tonalPerfectMotion, 'E4_4 F4_4 A4_4 B4_4 C5_8', 'C4 D4 C4')).toEqual(['hiddenFifths:error']);
  });

  it('octaves across a dissonant suspension are parallel without the tie', () => {
    expect(run(perfectsAcrossSuspension5, 'D5_4 D5_4~ D5_4 C5_4 C5_8', 'D4 C4 C4')).toEqual(['parallelOctaves:error']);
  });

  it('a unison on a downbeat is an error, held or struck', () => {
    expect(run(tonalUnisonInMiddle5, 'G4_4 C4_4~ C4_4 D4_4 C5_8', 'E4 C4 C4')).toEqual(['unisonInMiddle:error']);
    expect(run(tonalUnisonInMiddle5, 'G4_4 A4_4 C4_4 D4_4 C5_8', 'E4 C4 C4')).toEqual(['unisonInMiddle:error']);
  });

  it('off the beat a unison is a remark', () => {
    expect(run(tonalUnisonInMiddle5, 'E4_4 C4_4 G4_4 E4_4 C4_8', 'C4 C4 C4')).toEqual(['weakBeatUnison:remark']);
    expect(run(tonalUnisonInMiddle5, 'E4_4 C4_4 D4_4 E4_4 C4_8', 'C4 C4 C4')).toEqual(['weakBeatUnison:remark']);
  });
});

describe('tonal species 5: rhythm of the line', () => {
  it('more than two bars of one prevailing value is a suggestion in every bar past the second', () => {
    const cf = 'C4 D4 E4 D4 E4 D4 C4';
    expect(run(valueRun, 'C5_4 B4_4 A4_4 G4_4 E5_2 D5_2 C5_2 D5_2 C5_4 B4_4 A4_4 G4_4 B4_4 A4_2 G4_2 C5_8', cf)).toEqual([]);
    // five bars of minims: the third, fourth and fifth are charged
    expect(run(valueRun, 'C5_4 B4_4 A4_4 G4_4 E5_4 D5_4 C5_4 B4_4 A4_4 G4_4 B4_2 C5_2 B4_4 C5_8', cf)).toEqual(['valueRun:suggestion', 'valueRun:suggestion', 'valueRun:suggestion']);
    // the message names the bars of the run
    const line = 'C5_4 B4_4 A4_4 G4_4 E5_4 D5_4 C5_4 B4_4 A4_4 G4_4 B4_2 C5_2 B4_4 C5_8';
    const [first] = valueRun(ex(line, cf));
    expect(first?.params).toMatchObject({ from: 1, to: 5 });
  });

  it('a bar of minims that begins with a tie is a syncopation, not one more bar of minims', () => {
    // bars 3 and 4 struck minims, bar 5 tied over from bar 4
    const cp = 'R_4 C4_2 B3_2 A3_4 G3_2 F3_2 G3_4 C3_4 D3_4 D4_4~ D4_4 C4_4 B3_4 B2_2 C3_2 D3_4 F3_4 G3_4 B3_4 C4_8';
    expect(run(valueRun, cp, 'C4 C5 E4 F4 E4 D4 F4 D4 C4', true)).toEqual([]);
  });

  it('a line where repeated bars are more than half is not a mixture of species: an error', () => {
    const cf = 'C4 D4 E4 F4 E4 D4 C4 C4';
    const crotchets = 'E5_2 D5_2 C5_2 B4_2 '.repeat(7) + 'C5_8';
    const found = run(valueRun, crotchets, cf);
    expect(found.filter((f) => f === 'valueRun:suggestion')).toHaveLength(5);
    expect(found).toContain('valueRun:error:mixture');
    // the five-bar run above: three repeated bars of six, not more than half
    expect(run(valueRun, 'C5_4 B4_4 A4_4 G4_4 E5_4 D5_4 C5_4 B4_4 A4_4 G4_4 B4_2 C5_2 B4_4 C5_8', 'C4 D4 E4 D4 E4 D4 C4')).not.toContain('valueRun:error:mixture');
  });

  it('the same bar figure a third time in a row is an error (Dubois rule 14); a tie changes the figure', () => {
    const cf = 'C4 D4 E4 F4 E4 C4';
    expect(run(floridMonotony, 'E5_2 D5_2 C5_4 C5_4 B4_4 A4_4 G4_4 B4_4 C5_4 D5_2 C5_2 B4_2 A4_2 C5_8', cf)).toEqual(['monotonousRhythm:error']);
    expect(run(floridMonotony, 'E5_2 D5_2 C5_4 C5_4 B4_4~ B4_4 G4_4 B4_4 C5_4 D5_2 C5_2 B4_2 A4_2 C5_8', cf)).toEqual([]);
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

describe('Dubois, fifth species rules 4, 7, 7 bis and 12 (PDF 23-24, C major)', () => {
  const FRAGMENT = new Set(['openingRest', 'tonalOpening', 'closingInterval', 'tonalCadence', 'noFinalSuspension', 'chordsInBar', 'floridOpeningRest']);
  const findings = (cp: string, cf: string, below = false): string[] => {
    const e = ex(cp, cf, below);
    return [tonalSpecies5Rhythm, ...tonalSpecies5Rules]
      .flatMap((rule) => rule(e))
      .filter((v) => !FRAGMENT.has(v.ruleId))
      .map((v) => `${v.ruleId}:${v.severity}`);
  };
  const cf = 'D4 E4 D4';
  const before = 'F5_4 D5_4~';

  it('rule 7: his simple resolution and every variant pass', () => {
    for (const bar of ['D5_4 C5_4', 'D5_2 E5_2 C5_4', 'D5_2 E5_1 D5_1 C5_4', 'D5_2 B4_2 C5_4', 'D5_2 G4_2 C5_4', 'D5_2 C5_1 B4_1 C5_4']) {
      expect(findings(`${before} ${bar} B4_8`, cf), bar).toEqual([]);
    }
    expect(findings('G4_4 C5_4~ C5_2 B4_1 A4_1 B4_4 C5_8', 'E4 G4 C4')).toEqual([]);
    expect(findings('G4_4 C5_4~ C5_2 A4_2 B4_4 C5_8', 'E4 G4 C4')).toEqual([]);
  });

  it('rule 7: the "little used" resolution is a remark, diminishing the suspension an error', () => {
    expect(findings(`${before} D5_2 C5_2 C5_4 B4_8`, cf)).toEqual(['lateResolution:remark']);
    expect(findings(`${before} D5_2 C5_2 G4_2 A4_2 B4_8`, cf)).toContain('lateResolution:error');
  });

  it('rule 7 bis: a minor seventh above the bass decorated above, resolved on the next bar (a remark)', () => {
    for (const bar of ['C5_4 D5_2 C5_2', 'C5_2 D5_1 E5_1 D5_2 C5_2', 'C5_2 E5_2 D5_2 C5_2']) {
      expect(findings(`R_2 G4_2 C5_4~ ${bar} B4_8`, 'E4 D4 G3'), bar).toEqual(['delayedSuspension:remark']);
    }
    // a major seventh, or a decoration below the held note, is not the exception
    expect(findings('R_2 G4_2 C5_4~ C5_4 D5_2 C5_2 B4_8', 'E4 Db4 G3')).toContain('syncopation:error');
    expect(findings('R_2 G4_2 C5_4~ C5_4 A4_2 C5_2 B4_8', 'E4 D4 G3')).toContain('syncopation:error');
  });

  it('rule 4: the fifths and octaves of two variants do not count', () => {
    expect(findings('C5_4 G4_4~ G4_2 A4_1 G4_1 F4_4 E4_8', 'C4 D4 C4')).toEqual([]);
    expect(findings('R_4 C5_4~ C5_2 D5_1 C5_1 B4_4 C5_8', 'C4 D4 C4')).toEqual([]);
  });

  it('rule 12: after a minim, the first of two crotchets may be a passing or a neighbour note', () => {
    expect(findings('C5_4 D5_2 E5_2 F5_8', 'E4 D4')).toEqual([]);
    expect(findings('C5_4 D5_2 C5_2 B4_8', 'E4 D4')).toEqual([]);
  });
});

describe('tonal species 5: the dotted minim (rule-check.md, S5-2)', () => {
  it('is a pattern of the species, not of the canon or the modal setting', () => {
    expect(floridPatternsFor(0, 4, 'tonal', true)).toEqual(expect.arrayContaining(['6,2', '6,1,1']));
    expect(floridPatternsFor(0, 4, 'tonal')).not.toContain('6,2');
    expect(floridPatternsFor(0, 4, 'modal', true)).not.toContain('6,2');
  });

  it('passes the rhythm; an error in two voices, a suggestion over voices in semibreves', () => {
    const cp = 'R_4 G4_4 A4_6 B4_2 C5_6 B4_1 A4_1 B4_8';
    expect(run(tonalSpecies5Rhythm, cp, 'C4 D4 E4 G4')).toEqual([]);
    expect(run(dottedMinim, cp, 'C4 D4 E4 G4')).toEqual(['dottedMinim:suggestion', 'dottedMinim:suggestion']);
    expect(run(dottedMinimTwoVoices, cp, 'C4 D4 E4 G4')).toEqual(['dottedMinim:error', 'dottedMinim:error']);
    expect(tonalSpecies5Rules).toContain(dottedMinimTwoVoices);
  });

  it('may not start on the second crotchet', () => {
    expect(run(tonalSpecies5Rhythm, 'R_4 G4_4 A4_2 B4_6 C5_8', 'C4 D4 E4')).toEqual(['species5Rhythm:error:pattern']);
  });
});

describe('severity audit (rule-check.md, 2026-12-19)', () => {
  it('arpeggio: four notes by leap on one chord inside a bar is an error; across bars it is not judged', () => {
    expect(run(arpeggio, 'R_4 G4_4 C5_2 G4_2 E4_2 G4_2 C5_8', 'C3 C3 C3')).toEqual(['arpeggio:error']);
    expect(run(arpeggio, 'R_4 C5_4 G4_4 E4_4 G4_8', 'C3 C3 C3')).toEqual([]);
    expect(run(arpeggio, 'R_4 G4_4 C5_2 G4_2 E4_2 F4_2 E4_8', 'C3 C3 C3')).toEqual([]);
  });

  it('the final suspension is required when the cantus firmus allows it (second degree, a preparable tonic)', () => {
    expect(run(noFinalSuspension, 'R_4 G4_4 C5_4 C5_4 B4_8 C5_8', 'C4 E4 D4 C4')).toEqual(['noFinalSuspension:error']);
    expect(run(noFinalSuspension, 'R_4 G4_4 G4_4 C5_4~ C5_4 B4_4 C5_8', 'C4 E4 D4 C4')).toEqual([]);
    // 7-2-1 with the counterpoint above: the tonic over the leading tone cannot be prepared
    expect(run(noFinalSuspension, 'R_4 G4_4 G4_4 D5_4 B4_8 C5_8', 'C4 B3 D4 C4')).toEqual([]);
    // below: the tonic a sixth under the A can be prepared
    expect(run(noFinalSuspension, 'R_4 C4_4 C4_4 C4_4 B3_8 C4_8', 'C5 A4 D5 C5', true)).toEqual(['noFinalSuspension:error']);
  });

  it('more than three thirds or sixths in a row are counted on every point: an error in species 2 and 3, a suggestion here', () => {
    expect(run(tonalConsecutiveImperfectPoints, 'E5_4 E5_4 F5_4 F5_4 G5_8', 'C5 D5 E5')).toEqual(['consecutiveImperfect:error']);
    expect(run(tonalConsecutiveImperfectWith('suggestion'), 'E5_4 E5_4 F5_4 F5_4 G5_8', 'C5 D5 E5')).toEqual(['consecutiveImperfect:suggestion']);
    // thirds on five downbeats with fifths between them: not consecutive
    expect(run(tonalConsecutiveImperfectPoints, 'E5_4 G5_4 F5_4 A5_4 G5_4 B5_4 A5_4 C6_4 B5_8', 'C5 D5 E5 F5 G5')).toEqual([]);
  });
});
