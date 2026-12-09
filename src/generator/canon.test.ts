import { describe, expect, it } from 'vitest';
import { canonLayout, canonVoices, deriveFollower, key, leaderNotes, parsePitchClass, type CanonSpec, type Tonality } from '../core';
import { checkExercise } from '../rules';
import { canonWithMistake, generateCanon } from './canon';
import { runJob } from './jobs';

const C = key(parsePitchClass('C'), 'major');
const A = key(parsePitchClass('A'), 'minor');
const G = key(parsePitchClass('G'), 'major');
const D = key(parsePitchClass('D'), 'minor');

const spec = (changes: Partial<CanonSpec> = {}): CanonSpec => ({
  level: 'whole',
  interval: -7,
  transposition: 'tonal',
  retrograde: false,
  scale: 1,
  delay: 8,
  bars: 10,
  coda: 1,
  ...changes,
});

/** A generated canon has no errors, and the follower is exactly the answer to the leader (the structure rule says so). */
function expectCanon(setup: CanonSpec, tonality: Tonality, seed: number) {
  const solution = generateCanon({ spec: setup, tonality, seed });
  expect(solution).toBeDefined();
  const found = checkExercise(solution!.exercise, 'tonal');
  expect(found.filter((v) => v.severity === 'error')).toEqual([]);
  if (solution!.strict) expect(found.filter((v) => v.severity === 'suggestion')).toEqual([]);
  const layout = canonLayout(setup)!;
  const derived = deriveFollower(leaderNotes(solution!.leader, layout), setup, tonality, layout);
  expect(derived.ok).toBe(true);
  return solution!;
}

describe('generateCanon, level whole', () => {
  it('straight canon at the octave below, in major and minor', () => {
    expectCanon(spec(), C, 1);
    expectCanon(spec(), A, 1);
  });

  it('straight canon at the fifth above and the fourth below, in other keys', () => {
    expectCanon(spec({ interval: 4 }), G, 2);
    expectCanon(spec({ interval: -3 }), D, 2);
  });

  it('inversion, augmentation and diminution', () => {
    expectCanon(spec({ inversion: { axis: 1, register: 'above' } }), C, 1);
    expectCanon(spec({ scale: 2 }), C, 1);
    expectCanon(spec({ scale: 0.5, delay: 40 }), A, 1);
  });

  it('a seed gives the same canon', () => {
    const a = generateCanon({ spec: spec(), tonality: A, seed: 5 });
    const b = generateCanon({ spec: spec(), tonality: A, seed: 5 });
    expect(JSON.stringify(a?.leader)).toBe(JSON.stringify(b?.leader));
    expect(JSON.stringify(a?.follower)).toBe(JSON.stringify(b?.follower));
  });

  it('refuses nothing it cannot judge: an impossible setup gives undefined', () => {
    expect(generateCanon({ spec: spec({ bars: 5 }), tonality: C, seed: 1 })).toBeUndefined();
  });
});

describe('generateCanon, level florid', () => {
  it('straight canons in major and minor', () => {
    expectCanon(spec({ level: 'florid', interval: 4 }), C, 1);
    expectCanon(spec({ level: 'florid', interval: -7 }), A, 2);
  });

  it('inversion, with the follower below', () => {
    expectCanon(spec({ level: 'florid', inversion: { axis: 5, register: 'below' } }), C, 3);
  });
});

describe('canonWithMistake and the job', () => {
  it('changes one leader note so that the check finds exactly one error of the target', () => {
    const options = { spec: spec(), tonality: C, seed: 1 };
    const solution = generateCanon(options)!;
    const wrong = canonWithMistake(solution, options, 'dissonance', 3);
    expect(wrong).toBeDefined();
    const errors = checkExercise(wrong!.exercise, 'tonal').filter((v) => v.severity === 'error');
    expect(errors).toHaveLength(1);
    expect(errors[0]?.ruleId).toBe('dissonance');
    expect(wrong!.errors.length).toBeGreaterThan(0);
    const { leader } = canonVoices(options.spec);
    expect(wrong!.exercise.voices[leader]?.events).not.toEqual(solution.exercise.voices[leader]?.events);
  });

  it('also for parallel fifths and a weak-beat dissonance (florid)', () => {
    const options = { spec: spec({ level: 'florid', interval: 2 }), tonality: C, seed: 1 };
    const solution = generateCanon(options)!;
    for (const target of ['parallelFifths', 'weakBeatDissonance'] as const) {
      const wrong = canonWithMistake(solution, options, target, 1);
      expect(wrong).toBeDefined();
      expect(checkExercise(wrong!.exercise, 'tonal').filter((v) => v.severity === 'error').map((v) => v.ruleId)).toEqual([target]);
    }
  });

  it('the canon job returns a solution, or undefined for an impossible setup', () => {
    const job = { kind: 'canon', spec: spec({ interval: 4 }), tonality: C, seed: 4 } as const;
    expect(runJob(job)?.exercise.canon).toEqual(job.spec);
    expect(runJob({ ...job, spec: spec({ delay: 0 }) })).toBeUndefined();
  });
});

describe('generateCanon, retrograde', () => {
  const retro = (changes: Partial<CanonSpec> = {}): CanonSpec => spec({ retrograde: true, coda: 2, ...changes });

  it('the follower is the leader reversed in time, with no errors, in major and minor', () => {
    for (const [tonality, seed] of [[C, 1], [A, 2]] as const) {
      const setup = retro();
      const solution = expectCanon(setup, tonality, seed);
      const layout = canonLayout(setup)!;
      const leader = leaderNotes(solution.leader, layout);
      const derived = deriveFollower(leader, setup, tonality, layout);
      expect(derived.ok && derived.notes[0]?.source).toBe(leader.length - 1);
    }
  });

  it('a crab canon with no delay: both voices start together', () => {
    const solution = expectCanon(retro({ delay: 0, interval: 0 }), G, 1);
    const { leader, follower } = canonVoices(solution.exercise.canon!);
    expect(solution.exercise.voices[leader]?.events[0]?.kind).toBe('note');
    expect(solution.exercise.voices[follower]?.events[0]?.kind).toBe('note');
  });

  it('is deterministic for a seed', () => {
    const a = generateCanon({ spec: retro({ delay: 16 }), tonality: D, seed: 4 });
    const b = generateCanon({ spec: retro({ delay: 16 }), tonality: D, seed: 4 });
    expect(a).toBeDefined();
    expect(JSON.stringify(a?.leader)).toBe(JSON.stringify(b?.leader));
  });

  it('gives up on a setup with no cadence (one free bar and a follower note before the final on the tonic)', () => {
    expect(generateCanon({ spec: retro({ delay: 0, coda: 1 }), tonality: C, seed: 1, deadline: Date.now() + 2000 })).toBeUndefined();
  });

  it('the mistake of the theory page works on a retrograde canon', () => {
    const options = { spec: retro({ interval: 4 }), tonality: C, seed: 1 };
    const solution = generateCanon(options)!;
    const wrong = canonWithMistake(solution, options, 'dissonance', 3);
    expect(wrong).toBeDefined();
    expect(checkExercise(wrong!.exercise, 'tonal').filter((v) => v.severity === 'error').map((v) => v.ruleId)).toEqual(['dissonance']);
  });
});
