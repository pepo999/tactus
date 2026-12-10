import { describe, expect, it } from 'vitest';
import { key, parsePitchClass, type Exercise } from '../core';
import { famousMeasuredMelodies, generateMeasuredMelody, solveHarmony } from '../generator/harmony';
import { analysisLine, checkHarmony, scoreHarmony } from './harmony';
import type { Violation } from './types';

const canonical = (violations: readonly Violation[]): string[] => violations.map((v) => JSON.stringify([v.ruleId, v.severity, v.notes, Object.entries(v.params).sort()])).sort();

/** The plain level and the level with decorations must agree on an exercise that has no decoration: the same findings plus one remark. */
function expectEquivalent(ex: Exercise, label: string): void {
  const plain = checkHarmony(ex);
  const decorated = checkHarmony(ex, { ornaments: true });
  const extra = decorated.filter((v) => v.ruleId === 'noOrnaments');
  expect(extra, label).toHaveLength(1);
  expect(extra[0]?.severity, label).toBe('remark');
  expect(canonical(decorated.filter((v) => v.ruleId !== 'noOrnaments')), label).toEqual(canonical(plain));
  expect(analysisLine(ex, { ornaments: true }), label).toBe(analysisLine(ex));
  const score = scoreHarmony(ex, plain);
  const other = scoreHarmony(ex, decorated, { ornaments: true });
  expect(other.score, label).toBe(score.score);
  expect(other.passed, label).toBe(score.passed);
}

describe('the level with decorations on exercises that have none', () => {
  it('judges the solver solutions of generated melodies exactly as the plain level, plus one remark', () => {
    let done = 0;
    for (let seed = 0; seed < 200 && done < 72; seed++) {
      const tonality = key(parsePitchClass(['C', 'G', 'D', 'F', 'A'][seed % 5] as string), seed % 2 === 0 ? 'major' : 'minor');
      const melody = generateMeasuredMelody(tonality, seed % 4, seed, { metre: { beats: seed % 3 === 0 ? 3 : 4, upbeat: seed % 5 === 0 ? 1 : 0 } });
      if (!melody) continue;
      const solution = solveHarmony({ melody, seed, deadline: Date.now() + 5000 });
      if (!solution) continue;
      expectEquivalent(solution.exercise, `generated ${seed}`);
      done++;
    }
    expect(done).toBe(72);
  });

  it('judges the solutions of famous melodies the same way', () => {
    let done = 0;
    for (const melody of famousMeasuredMelodies(0)) {
      if (done >= 50) break;
      const solution = solveHarmony({ melody, deadline: Date.now() + 5000 });
      if (!solution) continue;
      expectEquivalent(solution.exercise, String(melody.source.kind === 'published' ? melody.source.work : 'famous'));
      done++;
    }
    expect(done).toBe(50);
  });

  it('judges flawed exercises the same way too (the plain findings are all there)', () => {
    // take the solutions and scramble the alto and tenor by a tone so that errors appear
    let flawed = 0;
    for (let seed = 0; seed < 40; seed++) {
      const melody = generateMeasuredMelody(key(parsePitchClass('C'), 'major'), 0, seed, { metre: { beats: 4, upbeat: 0 } });
      const solution = melody && solveHarmony({ melody, seed, deadline: Date.now() + 5000 });
      if (!solution) continue;
      const voices = solution.exercise.voices.map((voice, index) =>
        index === 1 ? { ...voice, events: voice.events.map((event, at) => (event.kind === 'note' && at % 3 === 1 ? { ...event, pitch: { ...event.pitch, step: ((event.pitch.step + 1) % 7) as 0 } } : event)) } : voice,
      );
      const ex = { ...solution.exercise, voices } as Exercise;
      if (checkHarmony(ex).length === 0) continue;
      expectEquivalent(ex, `flawed ${seed}`);
      flawed++;
    }
    expect(flawed).toBeGreaterThan(10);
  });
});
