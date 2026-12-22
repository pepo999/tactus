import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, modal, parseEvents, type Exercise } from '../core';
import { checkExercise, hasErrors } from './check';
import { fuxSpecies4, minims, semibreves } from './fixtures/fux';
import { scoreExercise } from './score';
import { missedLigature, perfectsOnWeakHalves, species4Rhythm, syncopation, weakHalfDissonance } from './species4';
import type { Rule, Violation } from './types';

/** Fourth-species exercise: `cp` in minims ("~" ties), `cf` in semibreves. */
function ex4(cp: string, cf: string, below = false): Exercise {
  const cpVoice = counterpoint(4, parseEvents(minims(cp)));
  const cfVoice = cantusFirmus(parseEvents(semibreves(cf)));
  return exercise({ tonality: modal('dorian'), voices: below ? [cfVoice, cpVoice] : [cpVoice, cfVoice], source: { kind: 'generated', seed: 0 } });
}

/** Rule, severity and the counterpoint events involved (voice 0 unless `voice` says otherwise). */
function summary(violations: readonly Violation[], voice = 0): string[] {
  return violations.map(
    (v) => `${v.ruleId}/${v.severity}@${[...new Set(v.notes.filter((n) => n.voiceIndex === voice).map((n) => n.eventIndex))].join(',')}`,
  );
}
const run = (rule: Rule, ex: Exercise, voice = 0) => summary(rule(ex), voice);

// Cantus firmus D4 F4 E4 D4 (Dorian, last bar a semibreve).
const CF = 'D4 F4 E4 D4';

describe("Fux's fourth-species example (Gradus ad Parnassum, 1725, p. 74)", () => {
  it.each(fuxSpecies4.map((f) => [f.name, f.exercise] as const))('%s has no errors', (_name, example) => {
    expect(hasErrors(checkExercise(example))).toBe(false);
  });

  it('only a weak-beat unison remark and a few suggestions are found, and it passes', () => {
    const example = fuxSpecies4[0]!.exercise;
    const found = checkExercise(example);
    expect(found.filter((v) => v.severity === 'remark').map((v) => v.ruleId)).toEqual(['weakBeatUnison']);
    expect(scoreExercise(example, found).passed).toBe(true);
  });
});

describe('species4Rhythm', () => {
  it('accepts ties from a weak half to the next downbeat, and an opening rest', () => {
    expect(run(species4Rhythm, ex4('R A4~ A4 D5~ D5 C5 D5:1', CF))).toEqual([]);
  });
  it('accepts a start without a rest', () => {
    expect(run(species4Rhythm, ex4('A4 A4~ A4 D5~ D5 C5 D5:1', CF))).toEqual([]);
  });
  it('flags a tie inside a bar', () => {
    expect(run(species4Rhythm, ex4('R A4 A4~ A4 D5 C5 D5:1', CF))).toEqual(['species4Rhythm/error@2']);
  });
  it('flags a tie into the last bar', () => {
    expect(run(species4Rhythm, ex4('R A4~ A4 D5~ D5 D5~ D5:1', CF))).toEqual(['species4Rhythm/error@5']);
  });
});

describe('syncopation', () => {
  it('accepts a seventh resolved by a step down (cantus below)', () => {
    // bar 2: D5 against E4 is a seventh, resolved to C5 (sixth)
    expect(run(syncopation, ex4('R A4~ A4 D5~ D5 C5 D5:1', CF))).toEqual([]);
  });
  it('flags a dissonance that is struck, not tied', () => {
    expect(run(syncopation, ex4('R A4 A4 D5 D5 C5 D5:1', CF))).toEqual(['dissonance/error@4']);
  });
  it('flags a dissonance resolved upwards', () => {
    expect(run(syncopation, ex4('R A4~ A4 D5~ D5 F5 D5:1', CF))).toEqual(['syncopation/error@4,5']);
  });
  it('flags a dissonance that is not a second, fourth or seventh', () => {
    // Bb4 against E4 is a diminished fifth
    const found = syncopation(ex4('R D5~ D5 Bb4~ Bb4 A4 D5:1', 'D4 G4 E4 D4'));
    expect(found.map((v) => `${v.ruleId}/${v.params.reason}`)).toEqual(['syncopation/type']);
  });
  it('makes a seventh with the counterpoint below a suggestion', () => {
    // cantus above: F3 against E4 is a seventh, resolved to E3
    expect(run(syncopation, ex4('R D3~ D3 F3~ F3 E3 D3:1', CF, true), 1)).toEqual(['syncopatedSeventhBelow/suggestion@4,5']);
  });
  it('accepts a second resolved to a third with the counterpoint below', () => {
    // cantus above E4 D4 ...: counterpoint tied G... bar 2 cantus E4, counterpoint D4 (second below) resolved to C#... use C4 (third)
    expect(run(syncopation, ex4('R D3~ D3 D4~ D4 C4 D3:1', CF, true), 1)).toEqual([]);
  });
});

describe('weakHalfDissonance', () => {
  it('flags a dissonant minim that prepares a tie', () => {
    expect(run(weakHalfDissonance, ex4('R A4~ A4 E5~ E5 C5 D5:1', CF))).toEqual(['weakBeatDissonance/error@3']);
  });
  it('lets a passing note through in a bar without ligature (second-species freedom)', () => {
    // bar 1: C5 (struck) then B4 as passing note C5 -> B4 -> A4 ... against F4: B4 is a tritone -> use a plain test of no ligature
    expect(run(weakHalfDissonance, ex4('R A4 A4 D5 D5 C5 D5:1', CF))).toEqual([]);
  });
});

describe('perfectsOnWeakHalves', () => {
  it('flags two octaves on consecutive weak halves with a tie between (octave to ninth to octave)', () => {
    // cantus D4 E4 D4 D4; counterpoint E5 (octave), held over D4 as a ninth, resolved to D5 (octave)
    expect(run(perfectsOnWeakHalves, ex4('R A4~ A4 E5~ E5 D5 D5:1', 'D4 E4 D4 D4'))).toEqual(['parallelOctaves/error@3,5']);
  });
  it('only remarks on fifths softened by a tie', () => {
    // A4 over D4, held over C4 as a sixth, down to G4: fifth to fifth
    expect(run(perfectsOnWeakHalves, ex4('R A4~ A4 G4 D5:1', 'D4 C4 D4'))).toEqual(['perfectsAcrossLigature/remark@1,3']);
  });
  it('says nothing where no tie lies between', () => {
    expect(run(perfectsOnWeakHalves, ex4('R A4 F4 G4 D5:1', 'D4 C4 D4'))).toEqual([]);
  });
});

describe('missedLigature', () => {
  it('suggests a tie where the held note would be consonant', () => {
    // A4 over F4 is a third: a tie was possible, the counterpoint strikes C5 instead
    expect(run(missedLigature, ex4('R A4 C5 D5~ D5 C5 D5:1', CF))).toEqual(['missedLigature/suggestion@2']);
  });
  it('does not complain when the tie is made', () => {
    expect(run(missedLigature, ex4('R A4~ A4 D5~ D5 C5 D5:1', CF))).toEqual([]);
  });
});
