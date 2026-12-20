import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, duration, exercise, key, note, parsePitch, parsePitchClass, type Exercise } from '../../core';
import { messageEn } from '../messages.en';
import { messageIt } from '../messages.it';
import { chordSuccession, compoundOutline, figureReturns, impliedSixFour, sequence } from './dubois';

const whole = duration(1, 1);
const crotchet = duration(1, 4);
const tonality = key(parsePitchClass('C'), 'major');
const source = { kind: 'generated', seed: 1 } as const;

const notes = (bars: readonly string[]) =>
  bars.flatMap((bar) => {
    const names = bar.split(' ');
    return names.map((name) => note(parsePitch(name), names.length === 1 ? whole : crotchet));
  });

/** A line above a cantus firmus in semibreves, in C major. */
const written = (cantus: string, ...bars: string[]): Exercise =>
  exercise({ tonality, voices: [counterpoint(3, notes(bars)), cantusFirmus(notes(cantus.split(' ')))], source });

/** Three voices in semibreves, from the top. */
const chords = (top: string, middle: string, bass: string): Exercise =>
  exercise({
    tonality,
    voices: [counterpoint(1, notes(top.split(' '))), counterpoint(1, notes(middle.split(' '))), cantusFirmus(notes(bass.split(' ')))],
    source,
  });

describe('sequences', () => {
  it('finds a bar heard three times running a step higher', () => {
    const e = written('C4 D4 E4 C4', 'E5 F5 G5 E5', 'F5 G5 A5 F5', 'G5 A5 B5 G5', 'C5');
    expect(sequence(e).map((v) => v.severity)).toEqual(['error']);
  });

  it('leaves two statements and a plain repetition of the cantus alone', () => {
    expect(sequence(written('C4 D4 G4 C4', 'E5 F5 G5 E5', 'F5 G5 A5 F5', 'D5 B4 D5 F5', 'C5'))).toEqual([]);
    expect(sequence(written('C4 D4 E4 C4', 'E5', 'F5', 'G5', 'C5'))).toEqual([]);
  });
});

describe('a figure that returns', () => {
  it('finds the same figure three times in five bars, at any height', () => {
    const e = written('C4 F4 D4 G4 E4 C4', 'E5 F5 G5 E5', 'A4 B4 C5 D5', 'F5 G5 A5 F5', 'B4 C5 D5 F5', 'G4 A4 B4 G4', 'C5');
    expect(figureReturns(e)).toHaveLength(1);
  });

  it('allows it twice', () => {
    expect(figureReturns(written('C4 F4 D4 C4', 'E5 F5 G5 E5', 'A4 B4 C5 D5', 'F5 G5 A5 F5', 'C5'))).toEqual([]);
  });
});

describe('an implied six-four', () => {
  it('flags a sixth over the fifth degree after its fourth', () => {
    expect(impliedSixFour(written('C4 G3', 'C5', 'E4'))).toHaveLength(1);
  });

  it('names the degree, the two notes and the note still in the ear', () => {
    const [found] = impliedSixFour(written('C4 G3', 'C5', 'E4'));
    expect(messageEn(found!)).toContain('5th degree (G–E): the C heard just before');
    expect(messageIt(found!)).toContain('5° grado (Sol–Mi): il Do sentito subito prima');
  });

  it('accepts it when the fourth was not heard, or on another degree', () => {
    expect(impliedSixFour(written('D4 G3', 'F4', 'E4'))).toEqual([]);
    expect(impliedSixFour(written('D4 E4', 'F5', 'C5'))).toEqual([]);
  });
});

describe('V followed by IV', () => {
  const successions = (e: Exercise) => chordSuccession(e).map((v) => `${v.severity}:${v.params.reason}`);

  it('suggests avoiding it, and refuses IV V IV', () => {
    expect(successions(chords('E5 D5 C5 C5', 'G4 B4 A4 G4', 'C4 G3 F3 C3'))).toEqual(['suggestion:fiveFour']);
    expect(successions(chords('C5 D5 C5 C5', 'A4 B4 A4 G4', 'F3 G3 F3 C3'))).toEqual(['error:fourFiveFour']);
  });

  it('leaves ii6 after V alone', () => {
    expect(successions(chords('E5 D5 D5 C5', 'G4 B4 A4 G4', 'C4 G3 F3 C3'))).toEqual([]);
  });
});

describe('a seventh outlined in semibreves', () => {
  const severities = (...bars: string[]) => compoundOutline(written('C4 C4 C4', ...bars)).map((v) => v.severity);

  it('tolerates the minor seventh only', () => {
    expect(severities('D4', 'G4', 'C5')).toEqual(['suggestion']);
    expect(severities('C4', 'F4', 'B4')).toEqual(['error']);
    expect(severities('C4', 'G4', 'D5')).toEqual(['error']);
  });
});
