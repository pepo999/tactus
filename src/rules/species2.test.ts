import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, modal, parseEvents, type Exercise, type Tonality } from '../core';
import { checkExercise, hasErrors } from './check';
import { fuxSpecies2, semibreves } from './fixtures/fux';
import { scoreExercise } from './score';
import {
  downbeatDissonance,
  hiddenPerfectsOnDownbeats,
  leapNotRecoveredSpecies2,
  penultimateBar,
  perfectsOnDownbeats,
  species2Rhythm,
  unisonInMiddleSpecies2,
  weakBeatDissonance,
} from './species2';
import type { Rule, Violation } from './types';

interface Options {
  below?: boolean;
  tonality?: Tonality;
}

/** Second-species exercise: `cp` is written in minims (space separated events), `cf` in semibreves. */
function ex2(cp: string, cf: string, { below = false, tonality = modal('dorian') }: Options = {}): Exercise {
  const cpVoice = counterpoint(2, parseEvents(cp));
  const cfVoice = cantusFirmus(parseEvents(semibreves(cf)));
  return exercise({
    tonality,
    voices: below ? [cfVoice, cpVoice] : [cpVoice, cfVoice],
    source: { kind: 'generated', seed: 0 },
  });
}

/** "ruleId/severity@eventIndex,eventIndex" */
function summary(violations: readonly Violation[]): string[] {
  return violations.map((v) => `${v.ruleId}/${v.severity}@${[...new Set(v.notes.map((n) => n.eventIndex))].join(',')}`);
}

const run = (rule: Rule, ex: Exercise) => summary(rule(ex));

describe("Fux's second-species examples (Gradus ad Parnassum, 1725)", () => {
  it.each(fuxSpecies2.map((f) => [f.name, f.exercise] as const))('%s has no errors', (_name, example) => {
    expect(hasErrors(checkExercise(example))).toBe(false);
  });

  it('Phrygian above: Fux saves two octaves with a leap of a fourth, and uses a unison on a weak beat', () => {
    const phrygian = fuxSpecies2.find((f) => f.name === 'phrygian above')!.exercise;
    const remarks = checkExercise(phrygian).filter((v) => v.severity === 'remark');
    expect(summary(remarks)).toEqual(['perfectsSavedByLeap/remark@6,3,8,4', 'weakBeatUnison/remark@11,5']);
  });
});

describe('species2Rhythm', () => {
  const cf = 'D4 F4 E4 D4';

  it('accepts two minims per note and a final semibreve', () => {
    expect(run(species2Rhythm, ex2('A4:1/2 D5:1/2 A4:1/2 B4:1/2 C5:1/2 G4:1/2 D5:1', cf))).toEqual([]);
  });

  it('accepts an opening minim rest', () => {
    expect(run(species2Rhythm, ex2('R:1/2 A4:1/2 A4:1/2 B4:1/2 C5:1/2 G4:1/2 D5:1', cf))).toEqual([]);
  });

  it('flags a semibreve in the middle', () => {
    expect(run(species2Rhythm, ex2('A4:1/2 D5:1/2 A4:1 C5:1/2 G4:1/2 D5:1', cf))).toEqual(['species2Rhythm/error@2']);
  });

  it('flags minims in the last bar', () => {
    expect(run(species2Rhythm, ex2('A4:1/2 D5:1/2 A4:1/2 B4:1/2 C5:1/2 G4:1/2 D5:1/2 D5:1/2', cf))).toEqual([
      'species2Rhythm/error@6',
    ]);
  });

  it('flags a rest that is not the opening one', () => {
    expect(run(species2Rhythm, ex2('A4:1/2 D5:1/2 R:1/2 B4:1/2 C5:1/2 G4:1/2 D5:1', cf))).toEqual(['species2Rhythm/error@2']);
  });

  it('flags ties (they belong to fourth species)', () => {
    expect(run(species2Rhythm, ex2('A4:1/2~ A4:1/2 A4:1/2 B4:1/2 C5:1/2 G4:1/2 D5:1', cf))).toEqual([
      'species2Rhythm/error@0',
    ]);
  });
});

describe('dissonance on the downbeat and the weak beat', () => {
  it('flags a dissonant downbeat', () => {
    expect(run(downbeatDissonance, ex2('A4:1/2 D5:1/2 B4:1/2 A4:1/2 D5:1', 'D4 F4 D4'))).toEqual(['dissonance/error@2,1']);
  });

  it('ignores a dissonance on the weak beat (that is another rule)', () => {
    expect(run(downbeatDissonance, ex2('A4:1/2 G4:1/2 A4:1/2 B4:1/2 D5:1', 'D4 D4 D4'))).toEqual([]);
  });

  it('allows a passing note on the weak beat', () => {
    expect(run(weakBeatDissonance, ex2('A4:1/2 A4:1/2 A4:1/2 B4:1/2 C5:1', 'D4 F4 E4'))).toEqual([]);
  });

  it('allows a consonant weak beat reached by a leap', () => {
    expect(run(weakBeatDissonance, ex2('A4:1/2 D5:1/2 A4:1/2 F4:1/2 D5:1', 'D4 D4 D4'))).toEqual([]);
  });

  it('flags a neighbour note (Fux only has the passing note)', () => {
    const violations = weakBeatDissonance(ex2('A4:1/2 A4:1/2 A4:1/2 G4:1/2 A4:1', 'D4 D4 D4'));
    expect(summary(violations)).toEqual(['weakBeatDissonance/error@3,1']);
    expect(violations[0]?.params.reason).toBe('neighbor');
  });

  it('flags a dissonance reached by leap', () => {
    const violations = weakBeatDissonance(ex2('A4:1/2 A4:1/2 D5:1/2 G4:1/2 A4:1', 'D4 D4 D4'));
    expect(summary(violations)).toEqual(['weakBeatDissonance/error@3,1']);
    expect(violations[0]?.params.reason).toBe('leap');
  });

  it('flags a dissonance left by leap', () => {
    const violations = weakBeatDissonance(ex2('A4:1/2 A4:1/2 B4:1/2 G4:1/2 D5:1', 'D4 D4 D4'));
    expect(violations[0]?.params.reason).toBe('leap');
  });

  it('flags a dissonant weak beat right after the opening rest (no step in)', () => {
    expect(run(weakBeatDissonance, ex2('R:1/2 G4:1/2 A4:1/2 A4:1/2 D5:1', 'D4 D4 D4'))).toEqual([
      'weakBeatDissonance/error@1,0',
    ]);
  });
});

describe('penultimateBar', () => {
  it('accepts a fifth on the first note of the penultimate bar', () => {
    expect(run(penultimateBar, ex2('A4:1/2 D5:1/2 B4:1/2 C#5:1/2 D5:1', 'D4 E4 D4'))).toEqual([]);
  });

  it('flags another interval', () => {
    expect(run(penultimateBar, ex2('A4:1/2 D5:1/2 G4:1/2 C#5:1/2 D5:1', 'D4 E4 D4'))).toEqual(['penultimateBar/error@2,1']);
  });

  it('Phrygian with the counterpoint below: a sixth replaces the diminished fifth (Fux, p. 61)', () => {
    const phrygian = { below: true, tonality: modal('phrygian') };
    expect(run(penultimateBar, ex2('E3:1/2 B3:1/2 A3:1/2 D4:1/2 E4:1', 'E4 F4 E4', phrygian))).toEqual([]);
  });

  it('the same sixth is accepted wherever the fifth would be diminished (owner: any mode)', () => {
    expect(run(penultimateBar, ex2('E3:1/2 B3:1/2 A3:1/2 D4:1/2 E4:1', 'E4 F4 E4', { below: true }))).toEqual([]);
  });

  it('a sixth is an error when the fifth is perfect', () => {
    expect(run(penultimateBar, ex2('A4:1/2 D5:1/2 C5:1/2 C#5:1/2 D5:1', 'D4 E4 D4'))).toEqual(['penultimateBar/error@2,1']);
  });

  it('minor: with the counterpoint above, a sixth over the second degree replaces the diminished fifth', () => {
    const aeolian = { tonality: modal('aeolian') };
    expect(run(penultimateBar, ex2('E5:1/2 C5:1/2 G4:1/2 G#4:1/2 A4:1', 'A3 B3 A3', aeolian))).toEqual([]);
  });
});

describe('perfectsOnDownbeats', () => {
  it('flags two fifths on consecutive downbeats even with a note between (leap of a third does not save them)', () => {
    expect(run(perfectsOnDownbeats, ex2('A4:1/2 B4:1/2 B4:1/2 G4:1/2 D5:1', 'D4 E4 D4'))).toEqual([
      'parallelFifths/error@0,2,1',
    ]);
  });

  it('flags two octaves on consecutive downbeats', () => {
    // The second pair of downbeats (E5 -> D5) also has two octaves, saved by the leap of a sixth: a remark.
    expect(run(perfectsOnDownbeats, ex2('D5:1/2 F5:1/2 E5:1/2 G4:1/2 D5:1', 'D4 E4 D4'))).toEqual([
      'parallelOctaves/error@0,2,1',
      'perfectsSavedByLeap/remark@2,1,4',
    ]);
  });

  it('a leap of a fourth or more between them turns the error into a remark (Fux, p. 58)', () => {
    expect(run(perfectsOnDownbeats, ex2('A4:1/2 D5:1/2 B4:1/2 C#5:1/2 D5:1', 'D4 E4 D4'))).toEqual([
      'perfectsSavedByLeap/remark@0,2,1',
    ]);
  });

  it('allows fifths on consecutive downbeats in contrary motion', () => {
    expect(run(perfectsOnDownbeats, ex2('A4:1/2 F4:1/2 D4:1/2 B3:1/2 D5:1', 'D4 E4 D4'))).toEqual([]);
  });
});

describe('unisonInMiddleSpecies2', () => {
  it('flags a unison on a downbeat in the middle as an error', () => {
    expect(run(unisonInMiddleSpecies2, ex2('A4:1/2 D5:1/2 D4:1/2 F4:1/2 D5:1', 'D4 D4 D4'))).toEqual([
      'unisonInMiddle/error@2,1',
    ]);
  });

  it('a unison on a weak beat in the middle is a remark (Fux uses it)', () => {
    expect(run(unisonInMiddleSpecies2, ex2('A4:1/2 F4:1/2 F4:1/2 D4:1/2 D5:1', 'D4 D4 D4'))).toEqual([
      'weakBeatUnison/remark@3,1',
    ]);
  });

  it('allows a unison at the start and the end', () => {
    expect(run(unisonInMiddleSpecies2, ex2('D4:1/2 F4:1/2 A4:1/2 F4:1/2 D4:1', 'D4 D4 D4'))).toEqual([]);
  });
});

describe('leapNotRecoveredSpecies2 (relaxed: a change of direction is enough)', () => {
  it('accepts a leap followed by a leap back (Fux does this within a bar)', () => {
    expect(run(leapNotRecoveredSpecies2, ex2('A4:1/2 D5:1/2 A4:1/2 B4:1/2 D5:1', 'D4 D4 D4'))).toEqual([]);
  });

  it('flags a leap followed by more motion in the same direction', () => {
    const violations = leapNotRecoveredSpecies2(ex2('A4:1/2 D5:1/2 E5:1/2 D5:1/2 A4:1', 'D4 D4 D4'));
    expect(summary(violations)).toEqual(['leapNotRecovered/suggestion@0,1,2']);
    expect(violations[0]?.params.relaxed).toBe(1);
  });

  it('flags a leap followed by a repeated note', () => {
    expect(run(leapNotRecoveredSpecies2, ex2('A4:1/2 D5:1/2 D5:1/2 C5:1/2 B4:1', 'D4 D4 D4'))).toEqual([
      'leapNotRecovered/suggestion@0,1,2',
    ]);
  });

  it("Fux's Dorian-above solution no longer gets any leap suggestion", () => {
    const dorianAbove = fuxSpecies2.find((f) => f.name === 'dorian above')!.exercise;
    expect(checkExercise(dorianAbove)).toEqual([]);
  });
});

describe('checkExercise for second species', () => {
  it('reports only the rhythm when it does not fit', () => {
    const wrong = ex2('A4:1 A4:1 D5:1', 'D4 F4 D4');
    expect(summary(checkExercise(wrong))).toEqual(['species2Rhythm/error@0']);
  });

  it('remarks never change the score', () => {
    const phrygian = fuxSpecies2.find((f) => f.name === 'phrygian above')!.exercise;
    const violations = checkExercise(phrygian);
    const withoutRemarks = violations.filter((v) => v.severity !== 'remark');
    expect(scoreExercise(phrygian, violations).score).toBe(scoreExercise(phrygian, withoutRemarks).score);
    expect(scoreExercise(phrygian, violations).breakdown.remarks).toBe(2);
  });
});

describe('hiddenPerfectsOnDownbeats', () => {
  const found = (cp: string, cf: string) => hiddenPerfectsOnDownbeats(ex2(cp, cf)).map((v) => `${v.ruleId}/${v.severity}`);
  it('flags a fifth reached by similar motion from downbeat to downbeat, whatever the weak beat does', () => {
    // sixth (B4 over D4) to fifth (C5 over F4), with D5 between
    expect(found('B4:1/2 D5:1/2 C5:1', 'D4 F4')).toEqual(['hiddenFifths/error']);
  });
  it('is saved by a leap of a fourth or more', () => {
    expect(found('B4:1/2 F5:1/2 C5:1', 'D4 F4')).toEqual([]);
  });
  it('says nothing of contrary motion', () => {
    expect(found('D5:1/2 E5:1/2 C5:1', 'D4 F4')).toEqual([]);
  });
});
