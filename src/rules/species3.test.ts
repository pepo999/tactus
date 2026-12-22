import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, modal, parseEvents, type Exercise, type Tonality } from '../core';
import { checkExercise, hasErrors } from './check';
import { fuxSpecies3, semibreves } from './fixtures/fux';
import { scoreExercise } from './score';
import { penultimateBar } from './species2';
import { species3Rhythm, weakBeatDissonanceSpecies3 } from './species3';
import type { Rule, Violation } from './types';

interface Options {
  below?: boolean;
  tonality?: Tonality;
}

/** Third-species exercise: `cp` in crotchets (":1/4"), `cf` in semibreves. */
function ex3(cp: string, cf: string, { below = false, tonality = modal('dorian') }: Options = {}): Exercise {
  const cpVoice = counterpoint(3, parseEvents(cp));
  const cfVoice = cantusFirmus(parseEvents(semibreves(cf)));
  return exercise({
    tonality,
    voices: below ? [cfVoice, cpVoice] : [cpVoice, cfVoice],
    source: { kind: 'generated', seed: 0 },
  });
}

/** Writes four crotchets per bar: "A4 F4 G4 A4 | D5:1" -> events. */
const q = (notes: string) =>
  notes
    .split(/\s+/)
    .map((n) => (n.includes(':') ? n : `${n}:1/4`))
    .join(' ');

function summary(violations: readonly Violation[]): string[] {
  return violations.map((v) => `${v.ruleId}/${v.severity}@${[...new Set(v.notes.map((n) => n.eventIndex))].join(',')}`);
}
const run = (rule: Rule, ex: Exercise) => summary(rule(ex));

describe("Fux's third-species examples (Gradus ad Parnassum, 1725)", () => {
  it.each(fuxSpecies3.map((f) => [f.name, f.exercise] as const))('%s has no errors', (_name, example) => {
    expect(hasErrors(checkExercise(example))).toBe(false);
  });

  it('Dorian above: octaves on the downbeats of bars 3 and 4 are only a remark (Fux does it)', () => {
    const dorian = fuxSpecies3.find((f) => f.name === 'dorian above')!.exercise;
    expect(summary(checkExercise(dorian).filter((v) => v.ruleId === 'perfectsAcrossBar'))).toEqual(['perfectsAcrossBar/remark@8,2,12,3']);
  });
});

describe('species3Rhythm', () => {
  const cf = 'D4 F4 D4';
  it('accepts four crotchets per bar and a final semibreve', () => {
    expect(run(species3Rhythm, ex3(q('A4 F4 G4 A4 A4 C5 D5 A4 D5:1'), cf))).toEqual([]);
  });
  it('accepts an opening crotchet rest', () => {
    expect(run(species3Rhythm, ex3(q('R F4 G4 A4 A4 C5 D5 A4 D5:1'), cf))).toEqual([]);
  });
  it('flags minims', () => {
    expect(run(species3Rhythm, ex3('A4:1/2 A4:1/2 A4:1/4 A4:1/4 A4:1/4 A4:1/4 D5:1', cf))).toEqual(['species3Rhythm/error@0']);
  });
  it('flags a missing crotchet', () => {
    expect(run(species3Rhythm, ex3(q('A4 F4 G4 A4 C5 D5 A4:1/2 D5:1'), cf))).toHaveLength(1);
  });
});

describe('weakBeatDissonanceSpecies3', () => {
  const cf = 'D4 B3 D4';
  const rule = (cp: string, tonic = cf) => weakBeatDissonanceSpecies3(ex3(q(cp), tonic));

  it('allows passing notes on beats 2 and 4', () => {
    expect(summary(rule('A4 G4 F4 E4 D4 D4 D4 D4 D5:1'))).toEqual([]);
  });

  it('allows a passing note on beat 3 that fills a third between consonant beats 2 and 4', () => {
    expect(summary(rule('D5 F4 G4 A4 D4 D4 D4 D4 D5:1'))).toEqual([]);
  });

  it('flags a dissonant beat 3 when beat 2 is dissonant too', () => {
    const violations = rule('D4 E4 F4 G4 D4 D4 D4 D4 D5:1', 'B3 D4 D4');
    expect(summary(violations)).toEqual(['weakBeatDissonance/error@2,0']);
    expect(violations[0]?.params.reason).toBe('thirdBeat');
  });

  it('only advises against a lower neighbour note', () => {
    const violations = rule('A4 G4 A4 F4 D4 D4 D4 D4 D5:1');
    expect(summary(violations)).toEqual(['weakBeatDissonance/suggestion@1,0']);
    expect(violations[0]?.params.reason).toBe('lowerNeighbor');
  });

  it('flags an upper neighbour note', () => {
    const violations = rule('F4 G4 F4 F4 D4 D4 D4 D4 D5:1');
    expect(summary(violations)).toEqual(['weakBeatDissonance/error@1,0']);
    expect(violations[0]?.params.reason).toBe('neighbor');
  });

  it('flags a dissonance reached by leap', () => {
    const violations = rule('D4 D4 G4 A4 D4 D4 D4 D4 D5:1');
    expect(violations[0]?.params.reason).toBe('leap');
  });

  it('allows the cambiata: step down to a dissonance, then a leap of a third down to a consonance', () => {
    expect(summary(rule('D5 C5 A4 B4 D4 D4 D4 D4 D5:1'))).toEqual([]);
  });

  it('flags the same dissonance reached by leap instead of step', () => {
    expect(summary(rule('E5 C5 A4 B4 D4 D4 D4 D4 D5:1'))).toEqual(['weakBeatDissonance/error@1,0']);
  });

  it('flags a dissonance on the first crotchet after an opening rest', () => {
    expect(summary(rule('R G4 A4 A4 D4 D4 D4 D4 D5:1'))).toEqual(['weakBeatDissonance/error@1,0']);
  });
});

describe('penultimateBar (shared with second species)', () => {
  it('looks at the first crotchet of the penultimate bar', () => {
    expect(run(penultimateBar, ex3(q('A4 F4 G4 A4 A4 C5 D5 A4 B4 G4 B4 C#5 D5:1'), 'D4 F4 E4 D4'))).toEqual([]);
    expect(run(penultimateBar, ex3(q('A4 F4 G4 A4 A4 C5 D5 A4 G4 G4 B4 C#5 D5:1'), 'D4 F4 E4 D4'))).toHaveLength(1);
  });
});

describe('checkExercise for third species', () => {
  const good = () => ex3(q('A4 F4 G4 A4 A4 C5 D5 A4 B4 G4 B4 C#5 D5:1'), 'D4 F4 E4 D4');

  it('a correct exercise has no errors (the repeated A4 is a suggestion)', () => {
    expect(summary(checkExercise(good()))).toEqual(['repeatedNote/suggestion@3,4']);
  });

  it('flags a dissonant downbeat', () => {
    const bad = ex3(q('A4 F4 G4 A4 G4 C5 D5 A4 B4 G4 B4 C#5 D5:1'), 'D4 F4 E4 D4');
    expect(hasErrors(checkExercise(bad))).toBe(true);
  });

  it('reports only the rhythm when it does not fit', () => {
    expect(summary(checkExercise(ex3('A4:1/2 A4:1/2 A4:1/2 A4:1/2 D5:1', 'D4 F4 D4')))).toEqual(['species3Rhythm/error@0']);
  });

  it('scores the correct exercise as passed', () => {
    const ex = good();
    expect(scoreExercise(ex, checkExercise(ex)).passed).toBe(true);
  });
});
