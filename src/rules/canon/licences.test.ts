/**
 * Dubois' own imitations against the canon rules (PDF 78-88), and the limits of the licences they taught us (`licences.ts`). The
 * examples do not have the layout the app asks for, so the structure rule is left out. Every voice is judged for errors; the
 * melodic suggestions count for the voice that proposes only, as in the app, where an echo is charged once.
 */
import { describe, expect, it } from 'vitest';
import type { Exercise } from '../../core';
import { CANON_MORE, CANON_TWO, duboisCanon, type DuboisCanon } from '../fixtures/dubois';
import { scoreExercise } from '../score';
import type { Violation } from '../types';
import { canonMultiRules, canonRules } from './book';
import { eventStarts } from './clock';
import { licence } from './licences';
import { canonLineFindings } from './lines';

function findings(example: DuboisCanon): Violation[] {
  const exercise: Exercise = duboisCanon(example);
  const entry = exercise.voices.map((voice, i) => (i === example.cantus ? Infinity : (eventStarts(exercise, i)[voice.events.findIndex((event) => event.kind === 'note')] as number)));
  const proposer = entry.indexOf(Math.min(...entry));
  const lines = exercise.voices.flatMap((_voice, i) =>
    i === example.cantus
      ? []
      : canonLineFindings(exercise, { leaderIndex: i, followers: [] } as unknown as Parameters<typeof canonLineFindings>[1])
          .filter((v) => v.notes.every((n) => n.voiceIndex === i))
          .flatMap((v) => licence(exercise, v) ?? [])
          .filter((v) => v.severity === 'error' || i === proposer),
  );
  return [...(exercise.voices.length > 2 ? canonMultiRules : canonRules).flatMap((rule) => rule(exercise)), ...lines];
}

/** What is left, case by case, in docs/rule-check.md ("Canon"): single licences of his that no rule of ours follows. */
const EXCEPTIONS: Record<string, readonly string[]> = {
  'Unison, G major (1)': ['weakBeatDissonance', 'weakBeatDissonance'],
  'Unison, A minor (2)': ['weakBeatDissonance'],
  'Third below, E flat major': ['tonalCadence'], // the bass goes on moving in the last bar
  'Contrary motion, A minor': ['syncopation', 'weakBeatDissonance'],
  'Infinite canon, C major': ['tonalCadence'], // it has no close
  'Three in imitation over the second theme, D major': ['syncopation', 'syncopation', 'syncopation', 'syncopation'],
};
const ALL = [...CANON_TWO, ...CANON_MORE].map((e) => [e.name, e] as const);

describe('Dubois, imitations and canons (PDF 78-88)', () => {
  it.each(ALL)('%s: only the errors of the known exceptions', (name, example) => {
    const errors = findings(example).filter((v) => v.severity === 'error').map((v) => v.ruleId).sort();
    expect(errors).toEqual([...(EXCEPTIONS[name] ?? [])].sort());
  });

  // the last one (46 points without its errors) counts its dissonances by the breve, which our bar of a semibreve cannot show
  it.each(ALL.filter(([name]) => !name.endsWith('second theme, D major')))('%s passes, the known exceptions set aside', (_name, example) => {
    const kept = findings(example).filter((v) => v.severity !== 'error');
    expect(scoreExercise(duboisCanon(example), kept).passed).toBe(true);
  });
});

describe('the limits of the canon licences', () => {
  const two = (upper: string, lower: string, mode: 'major' | 'minor' = 'major'): Violation[] => findings({ name: 'x', tonic: 'C', mode, voices: [upper, lower] });
  const severities = (found: Violation[], ...ids: string[]) => found.filter((v) => ids.includes(v.ruleId)).map((v) => v.severity);

  it('a suspension may resolve after other notes, but it must resolve', () => {
    const lower = 'C4_8 | D4_8 | C4_8';
    expect(severities(two('R_4 C5_4~ | C5_2 A4_2 B4_4 | C5_8', lower), 'syncopation')).toEqual([]);
    expect(severities(two('R_4 C5_4~ | C5_2 A4_2 F4_4 | E4_8', lower), 'syncopation')).toEqual(['error']);
  });

  it('two voices may strike a dissonance off the downbeat by contrary motion and by step, not by leap or in similar motion', () => {
    const upper = 'E5_2 F5_2 E5_4 | E5_8';
    expect(severities(two(upper, 'A3_2 G3_2 A3_4 | C4_8'), 'dissonance')).toEqual([]);
    expect(severities(two(upper, 'E4_2 G4_2 E4_4 | C4_8'), 'dissonance')).toEqual(['error']);
    expect(severities(two(upper, 'C4_2 G3_2 A3_4 | C4_8'), 'dissonance')).toEqual(['error']);
  });

  it('never strikes a dissonance together on the downbeat', () => {
    expect(severities(two('E5_4 E5_4 | F5_4 E5_4 | E5_8', 'A3_4 A3_4 | G3_4 A3_4 | C4_8'), 'dissonance')).toEqual(['error']);
  });

  it.each([
    ['B4_8 | C5_8', 'G3_8 | C4_8', 0],
    ['F5_8 | E5_8', 'G3_8 | C4_8', 0],
    ['F5_8 | E5_8', 'B3_8 | C4_8', 0],
    ['G5_8 | C5_8', 'B3_8 | C4_8', 0],
    ['F5_8 | G5_8', 'G3_8 | C4_8', 1],
    ['B4_8 | G4_8', 'G3_8 | C4_8', 1],
    ['A4_8 | C5_8', 'F3_8 | C4_8', 1],
  ] as const)('the cadence %s over %s', (upper, lower, count) => {
    expect(severities(two(upper, lower), 'tonalCadence')).toHaveLength(count);
  });

  it('may close on a third over the tonic (a remark), not on a fifth or a sixth', () => {
    expect(severities(two('F5_8 | E5_8', 'G3_8 | C4_8'), 'closingInterval')).toEqual(['remark']);
    expect(severities(two('D5_8 | G4_8', 'B3_8 | C4_8'), 'closingInterval')).toEqual(['error']);
  });

  it('a repeated note is a suggestion, and free after a rest', () => {
    const lower = 'C4_8 | C4_8 | C4_8';
    expect(severities(two('E5_4 G5_2 G5_2 | E5_8 | C5_8', lower), 'repeatedNote')).toEqual(['suggestion']);
    expect(severities(two('E5_4 G5_4 | R_4 G5_4 | C5_8', lower), 'repeatedNote')).toEqual([]);
  });

  it('the dominant may have its seventh, but the penultimate bar must be a dominant', () => {
    const example = CANON_MORE.find((e) => e.name.startsWith('Two at the sixth below')) as DuboisCanon;
    const changed = { ...example, voices: example.voices.map((voice, i) => (i === 2 ? voice.replace('G3_8~ | G3_8 | C3_8', 'F3_8~ | F3_8 | C3_8') : voice)) };
    expect(severities(findings(example), 'multiCadence')).toEqual(['remark']);
    expect(severities(findings(changed), 'multiCadence')).toContain('error');
  });

  it('two fifths are free a whole bar apart, not side by side', () => {
    expect(severities(two('G4_4 A4_4 | A4_8 | C5_8', 'C4_4 F4_4 | D4_8 | C4_8'), 'parallelFifths')).toEqual([]);
    expect(severities(two('G4_8 | A4_8 | C5_8', 'C4_4 C4_4 | D4_8 | C4_8'), 'parallelFifths')).toContain('error');
  });
});
