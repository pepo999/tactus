/**
 * The canons of the theory page, one family at a time: a correct one and the same with a wrong note. They are fixed text (first
 * drafted with a generator of ours that no longer exists, never taken from a book) and the tests check them against the rules.
 * Each voice (the higher first) is written as "pitch:length in eighths", `R` a rest, `~` a tie to the next note.
 */
import { cantusFirmus, cantusIndex, counterpoint, duration, exercise, key, note, parsePitch, parsePitchClass, rest, type CanonSpec, type Exercise, type VoiceEvent } from '../../core';
import { checkExercise } from '../../rules';
import { markKey } from '../notation/render';
import type { TheoryExample } from './examples';

interface CanonExample {
  readonly spec: CanonSpec;
  readonly correct: readonly string[];
  readonly wrong: readonly string[];
}

/** With a cantus firmus the lines are the two that imitate and, in its place among them, the given one. */
/** The families in the order of their names on the page (`THEORY_CANON_FAMILIES`). */
export const CANON_EXAMPLES: readonly CanonExample[] = [
  {
    spec: { interval: 4, transposition: 'tonal', scale: 1, delay: 8, bars: 10, coda: 1 },
    correct: [
      'R:8 G5:2 E5:2 B4:4~ B4:4 D5:2 E5:2 F5:4 D5:4 C5:2 E5:1 D5:1 C5:2 B4:2 C5:2 D5:1 C5:1 B4:4~ B4:4 D5:2 E5:2 D5:4 F5:4~ F5:4 E5:2 D5:2 C5:8',
      'C5:2 A4:2 E4:4~ E4:4 G4:2 A4:2 B4:4 G4:4 F4:2 A4:1 G4:1 F4:2 E4:2 F4:2 G4:1 F4:1 E4:4~ E4:4 G4:2 A4:2 G4:4 B4:4~ B4:4 A4:2 G4:2 A4:4 G4:4 C5:8',
    ],
    wrong: [
      'R:8 G5:2 E5:2 B4:4~ B4:4 D5:2 E5:2 F5:4 D5:4 C5:2 E5:1 D5:1 C5:2 D5:2 C5:2 D5:1 C5:1 B4:4~ B4:4 D5:2 E5:2 D5:4 F5:4~ F5:4 E5:2 D5:2 C5:8',
      'C5:2 A4:2 E4:4~ E4:4 G4:2 A4:2 B4:4 G4:4 F4:2 A4:1 G4:1 F4:2 G4:2 F4:2 G4:1 F4:1 E4:4~ E4:4 G4:2 A4:2 G4:4 B4:4~ B4:4 A4:2 G4:2 A4:4 G4:4 C5:8',
    ],
  },
  {
    spec: { interval: 0, transposition: 'tonal', inversion: { axis: 1, register: 'below' }, scale: 1, delay: 8, bars: 10, coda: 1 },
    correct: [
      'C5:2 A4:2 G4:4~ G4:4 F4:2 G4:2 A4:4 D5:4 E5:2 C5:1 B4:1 D5:2 B4:2 C5:2 G4:1 F4:1 D5:4~ D5:4 B4:2 C5:2 B4:4 A4:4~ A4:4 G4:2 F4:2 G4:4 D5:4 C5:8',
      'R:8 C4:2 E4:2 F4:4~ F4:4 G4:2 F4:2 E4:4 B3:4 A3:2 C4:1 D4:1 B3:2 D4:2 C4:2 F4:1 G4:1 B3:4~ B3:4 D4:2 C4:2 D4:4 E4:4~ E4:4 F4:2 G4:2 C5:8',
    ],
    wrong: [
      'C5:2 A4:2 G4:4~ G4:4 F4:2 G4:2 A4:4 D5:4 C5:2 C5:1 B4:1 D5:2 B4:2 C5:2 G4:1 F4:1 D5:4~ D5:4 B4:2 C5:2 B4:4 A4:4~ A4:4 G4:2 F4:2 G4:4 D5:4 C5:8',
      'R:8 C4:2 E4:2 F4:4~ F4:4 G4:2 F4:2 E4:4 B3:4 C4:2 C4:1 D4:1 B3:2 D4:2 C4:2 F4:1 G4:1 B3:4~ B3:4 D4:2 C4:2 D4:4 E4:4~ E4:4 F4:2 G4:2 C5:8',
    ],
  },
  {
    spec: { interval: -4, transposition: 'tonal', scale: 1, delay: 8, bars: 10, coda: 1, retrograde: 1 },
    correct: [
      'E5:2 D5:2 E5:4 C5:4 B4:2 C5:2 D5:2 E5:2 D5:2 E5:2 F5:4 E5:4 F5:2 E5:2 G5:4 E5:4 F5:2 D5:2 E5:2 D5:2 E5:2 F5:2 D5:4 E5:2 F5:2 G5:4 E5:2 D5:2 C5:8',
      'R:8 A4:4 G4:2 A4:2 F4:2 E4:2 F4:4 A4:2 G4:2 A4:2 G4:2 A4:4 B4:4 C5:4 A4:2 B4:2 G4:2 B4:2 A4:4 B4:2 A4:2 G4:2 A4:2 B4:2 A4:2 G4:4 C4:8',
    ],
    wrong: [
      'E5:2 D5:2 E5:4 D5:4 B4:2 C5:2 D5:2 E5:2 D5:2 E5:2 F5:4 E5:4 F5:2 E5:2 G5:4 E5:4 F5:2 D5:2 E5:2 D5:2 E5:2 F5:2 D5:4 E5:2 F5:2 G5:4 E5:2 D5:2 C5:8',
      'R:8 A4:4 G4:2 A4:2 F4:2 E4:2 G4:4 A4:2 G4:2 A4:2 G4:2 A4:4 B4:4 C5:4 A4:2 B4:2 G4:2 B4:2 A4:4 B4:2 A4:2 G4:2 A4:2 B4:2 A4:2 G4:4 C4:8',
    ],
  },
  {
    spec: { interval: -7, transposition: 'tonal', scale: 2, delay: 8, bars: 10, coda: 1 },
    correct: [
      'E5:4 D5:2 E5:2 C5:2 B4:2 C5:4~ C5:4 B4:2 C5:2 A4:4 G4:2 B4:2 A4:4 G4:4~ G4:4 A4:2 B4:1 C5:1 D5:4 C5:4~ C5:4 A4:4~ A4:4 G4:2 D5:2 C5:8',
      'R:8 E4:8 D4:4 E4:4 C4:4 B3:4 C4:8~ C4:8 B3:4 C4:4 A3:8 G3:4 B3:4 C4:8',
    ],
    wrong: [
      'E5:4 D5:2 E5:2 C5:2 B4:2 C5:4~ C5:4 B4:2 C5:2 A4:4 C5:2 B4:2 A4:4 G4:4~ G4:4 A4:2 B4:1 C5:1 D5:4 C5:4~ C5:4 A4:4~ A4:4 G4:2 D5:2 C5:8',
      'R:8 E4:8 D4:4 E4:4 C4:4 B3:4 C4:8~ C4:8 B3:4 C4:4 A3:8 C4:4 B3:4 C4:8',
    ],
  },
  {
    spec: { interval: -7, transposition: 'tonal', scale: 0.5, delay: 40, bars: 10, coda: 1 },
    correct: [
      'E5:2 D5:2 C5:2 B4:2 G4:4 A4:4 B4:4 D5:4~ D5:4 E5:2 D5:2 B4:4 G4:4~ G4:4 B4:2 C5:2 D5:4 B4:4~ B4:4 A4:2 G4:2 B4:4 D5:4 C5:8',
      'R:8 R:8 R:8 R:8 R:8 E4:1 D4:1 C4:1 B3:1 G3:2 A3:2 B3:2 D4:2~ D4:2 E4:1 D4:1 B3:2 G3:2~ G3:2 B3:1 C4:1 D4:2 B3:2~ B3:2 A3:1 G3:1 C4:8',
    ],
    wrong: [
      'E5:2 D5:2 C5:2 B4:2 C5:4 A4:4 B4:4 D5:4~ D5:4 E5:2 D5:2 B4:4 G4:4~ G4:4 B4:2 C5:2 D5:4 B4:4~ B4:4 A4:2 G4:2 B4:4 D5:4 C5:8',
      'R:8 R:8 R:8 R:8 R:8 E4:1 D4:1 C4:1 B3:1 C4:2 A3:2 B3:2 D4:2~ D4:2 E4:1 D4:1 B3:2 G3:2~ G3:2 B3:1 C4:1 D4:2 B3:2~ B3:2 A3:1 G3:1 C4:8',
    ],
  },
  {
    spec: { interval: 4, transposition: 'tonal', scale: 1, delay: 6, bars: 10, coda: 1 },
    correct: [
      'R:4 R:2 G5:2~ G5:2 F5:2 G5:2 A5:2~ A5:2 G5:2~ G5:4~ G5:2 D5:2 E5:2 F5:2~ F5:2 E5:2~ E5:2 D5:2 B4:2 D5:2~ D5:2 A4:2~ A4:2 C5:2~ C5:4~ C5:2 E5:2 F5:2 E5:2 G5:2 E5:2~ E5:2 D5:2 C5:8',
      'C5:4 B4:2 C5:2 D5:4 C5:4~ C5:4 G4:2 A4:2 B4:4 A4:4 G4:2 E4:2 G4:4 D4:4 F4:4~ F4:4 A4:2 B4:2 A4:2 C5:2 A4:4 G4:2 A4:2 B4:4 C5:8',
    ],
    wrong: [
      'R:4 R:2 G5:2~ G5:2 F5:2 G5:2 A5:2~ A5:2 G5:2~ G5:4~ G5:2 D5:2 E5:2 F5:2~ F5:2 E5:2~ E5:2 D5:2 G4:2 D5:2~ D5:2 A4:2~ A4:2 C5:2~ C5:4~ C5:2 E5:2 F5:2 E5:2 G5:2 E5:2~ E5:2 D5:2 C5:8',
      'C5:4 B4:2 C5:2 D5:4 C5:4~ C5:4 G4:2 A4:2 B4:4 A4:4 G4:2 C4:2 G4:4 D4:4 F4:4~ F4:4 A4:2 B4:2 A4:2 C5:2 A4:4 G4:2 A4:2 B4:4 C5:8',
    ],
  },
  {
    spec: { interval: -3, transposition: 'tonal', scale: 1, delay: 8, bars: 10, coda: 1, cantus: 'bass' },
    correct: [
      'G4:4 A4:2 B4:2 A4:4 G4:2 F4:2 G4:2 A4:2 G4:2 F4:2 G4:4 F4:2 G4:2 B4:2 G4:2 A4:2 G4:2 A4:4 G4:2 A4:2 G4:2 A4:2 G4:4~ G4:4 D5:2 E5:2 F5:2 E5:2 F5:4 C5:8',
      'R:8 D4:4 E4:2 F4:2 E4:4 D4:2 C4:2 D4:2 E4:2 D4:2 C4:2 D4:4 C4:2 D4:2 F4:2 D4:2 E4:2 D4:2 E4:4 D4:2 E4:2 D4:2 E4:2 D4:4~ D4:4 A4:2 B4:2 E4:8',
      'C3:8 D3:8 C3:8 B2:8 G3:8 F3:8 C4:8 B3:8 D4:8 C4:8',
    ],
    wrong: [
      'G4:4 A4:2 G4:2 A4:4 G4:2 F4:2 G4:2 A4:2 G4:2 F4:2 G4:4 F4:2 G4:2 B4:2 G4:2 A4:2 G4:2 A4:4 G4:2 A4:2 G4:2 A4:2 G4:4~ G4:4 D5:2 E5:2 F5:2 E5:2 F5:4 C5:8',
      'R:8 D4:4 E4:2 D4:2 E4:4 D4:2 C4:2 D4:2 E4:2 D4:2 C4:2 D4:4 C4:2 D4:2 F4:2 D4:2 E4:2 D4:2 E4:4 D4:2 E4:2 D4:2 E4:2 D4:4~ D4:4 A4:2 B4:2 E4:8',
      'C3:8 D3:8 C3:8 B2:8 G3:8 F3:8 C4:8 B3:8 D4:8 C4:8',
    ],
  },
  {
    spec: { interval: -3, transposition: 'tonal', scale: 1, delay: 8, bars: 10, coda: 1, more: [{ interval: -7, delay: 24 }] },
    correct: [
      'C5:4 C6:4~ C6:2 B5:1 C6:1 B5:4~ B5:4 A5:4~ A5:4 G5:2 F5:2 E5:4 E5:4~ E5:2 D5:2 E5:2 F5:2 E5:2 C5:1 D5:1 E5:4~ E5:2 D5:1 C5:1 D5:4 C5:4 B4:2 D5:2 C5:8',
      'R:8 G4:4 G5:4~ G5:2 F5:1 G5:1 F5:4~ F5:4 E5:4~ E5:4 D5:2 C5:2 B4:4 B4:4~ B4:2 A4:2 B4:2 C5:2 C4:2 D4:1 E4:1 F4:4 E4:4 D4:4 E4:8',
      'R:8 R:8 R:8 C4:4 C5:4~ C5:2 B4:1 C5:1 B4:4~ B4:4 A4:4~ A4:4 G4:2 F4:2 E4:4 E4:4~ E4:2 D4:2 E4:2 F4:2 C4:8',
    ],
    wrong: [
      'C5:4 C6:4~ C6:2 B5:1 C6:1 B5:4~ B5:4 A5:4~ A5:4 G5:2 E5:2 E5:4 E5:4~ E5:2 D5:2 E5:2 F5:2 E5:2 C5:1 D5:1 E5:4~ E5:2 D5:1 C5:1 D5:4 C5:4 B4:2 D5:2 C5:8',
      'R:8 G4:4 G5:4~ G5:2 F5:1 G5:1 F5:4~ F5:4 E5:4~ E5:4 D5:2 B4:2 B4:4 B4:4~ B4:2 A4:2 B4:2 C5:2 C4:2 D4:1 E4:1 F4:4 E4:4 D4:4 E4:8',
      'R:8 R:8 R:8 C4:4 C5:4~ C5:2 B4:1 C5:1 B4:4~ B4:4 A4:4~ A4:4 G4:2 E4:2 E4:4 E4:4~ E4:2 D4:2 E4:2 F4:2 C4:8',
    ],
  },
  {
    spec: { interval: 0, transposition: 'tonal', scale: 1, delay: 8, bars: 10, coda: 1, more: [{ interval: 0, delay: 16 }, { interval: 0, delay: 24 }] },
    correct: [
      'G5:4 G4:4~ G4:2 A4:2 B4:4 E4:6 G4:1 A4:1 B4:6 E4:2 G4:2 F4:2 G4:4~ G4:4 G4:4 D4:6 E4:1 D4:1 E4:4 B4:2 A4:2 B4:6 D5:2 C5:8',
      'R:8 G5:4 G4:4~ G4:2 A4:2 B4:4 E4:4~ E4:2 G4:1 A4:1 B4:4~ B4:2 E4:2 G4:2 F4:2 G4:4~ G4:4 G4:4 B4:2 C5:2 B4:2 E4:1 F4:1 E4:4 D4:4 E4:8',
      'R:8 R:8 G5:4 G4:4~ G4:2 A4:2 B4:4 E4:4~ E4:2 G4:1 A4:1 B4:4~ B4:2 E4:2 G4:2 F4:2 G4:4~ G4:4 G4:4 B3:2 A3:1 B3:1 A3:2 B3:2 C4:8',
      'R:8 R:8 R:8 G5:4 G4:4~ G4:2 A4:2 B4:4 E4:4~ E4:2 G4:1 A4:1 B4:4~ B4:2 E4:2 G4:2 F4:2 G4:4~ G4:4 G4:4 C4:8',
    ],
    wrong: [
      'G5:4 G4:4~ G4:2 A4:2 B4:4 E4:6 G4:1 A4:1 B4:6 E4:2 G4:2 A4:2 G4:4~ G4:4 G4:4 D4:6 E4:1 D4:1 E4:4 B4:2 A4:2 B4:6 D5:2 C5:8',
      'R:8 G5:4 G4:4~ G4:2 A4:2 B4:4 E4:4~ E4:2 G4:1 A4:1 B4:4~ B4:2 E4:2 G4:2 A4:2 G4:4~ G4:4 G4:4 B4:2 C5:2 B4:2 E4:1 F4:1 E4:4 D4:4 E4:8',
      'R:8 R:8 G5:4 G4:4~ G4:2 A4:2 B4:4 E4:4~ E4:2 G4:1 A4:1 B4:4~ B4:2 E4:2 G4:2 A4:2 G4:4~ G4:4 G4:4 B3:2 A3:1 B3:1 A3:2 B3:2 C4:8',
      'R:8 R:8 R:8 G5:4 G4:4~ G4:2 A4:2 B4:4 E4:4~ E4:2 G4:1 A4:1 B4:4~ B4:2 E4:2 G4:2 A4:2 G4:4~ G4:4 G4:4 C4:8',
    ],
  },
];

function eventsOf(line: string): VoiceEvent[] {
  return line.split(' ').map((token) => {
    const [name, value] = token.split(':') as [string, string];
    const length = duration(parseInt(value, 10), 8);
    return name === 'R' ? rest(length) : note(parsePitch(name), length, value.endsWith('~'));
  });
}

const exerciseOf = (spec: CanonSpec, lines: readonly string[]): Exercise =>
  exercise({
    tonality: key(parsePitchClass('C'), 'major'),
    voices: lines.map((line, index) => (index === cantusIndex(spec) ? cantusFirmus(eventsOf(line)) : counterpoint(5, eventsOf(line)))),
    source: { kind: 'generated', seed: 1 },
    canon: spec,
  });

/** The notes that differ between the two, to show in the colour of an error. */
function changed(a: readonly string[], b: readonly string[]): string[] {
  return a.flatMap((line, voiceIndex) => {
    const other = (b[voiceIndex] as string).split(' ');
    return line.split(' ').flatMap((token, eventIndex) => (token === other[eventIndex] ? [] : [markKey(voiceIndex, eventIndex)]));
  });
}

/** A correct canon of the family and the same with a wrong note (in red, with what is wrong). */
export function canonExamplesFor(family: number): TheoryExample[] {
  const found = CANON_EXAMPLES[family];
  if (!found) return [];
  const correct: TheoryExample = { caption: '', generated: true, exercise: exerciseOf(found.spec, found.correct) };
  const wrong = exerciseOf(found.spec, found.wrong);
  const mistake = checkExercise(wrong, 'tonal').find((v) => v.severity === 'error');
  return mistake ? [correct, { caption: '', mistake, exercise: wrong, errors: changed(found.correct, found.wrong) }] : [correct];
}
