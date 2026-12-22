/**
 * Examples from Théodore Dubois, *Traité de contrepoint et de fugue* (Italian edition, Ricordi, E.R. 2634), used as test fixtures.
 * Dubois died in 1924: the notes are public domain (owner's decision, 2026-12-17). Only the notes are kept here, never the text.
 *
 * Transcribed from the scan with a note grid laid over the enlarged page; clefs read from the clef notch and the key signature,
 * every note cross-checked with the consonance rules. Page numbers: "p." = printed page, "PDF" = page of the PDF file.
 * See docs/rule-check.md for what each example shows.
 */
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass, type Exercise } from '../../core';
import { semibreves } from './fux';

export interface DuboisExample {
  readonly name: string;
  readonly tonic: string;
  readonly mode: 'major' | 'minor';
  /** The counterpoint, in Dubois' notation for the species (see `species`). */
  readonly counterpoint: string;
  readonly cantus: string;
  /** True when the given melody is the upper voice. */
  readonly cantusAbove: boolean;
  readonly species: 1 | 2 | 3 | 4 | 5;
}

/**
 * Species 2 and 4 shorthand: "R" a minim rest, a pitch a minim, a pitch with "~" a minim tied to the next note, a pitch with
 * "!" a semibreve.
 */
function minims(text: string): string {
  return text
    .trim()
    .split(/\s+/)
    .map((t) => (t === 'R' ? 'R:1/2' : t.endsWith('!') ? `${t.slice(0, -1)}:1` : t.endsWith('~') ? `${t.slice(0, -1)}:1/2~` : `${t}:1/2`))
    .join(' ');
}

/** Species 3 shorthand: "R" a crotchet rest, a pitch a crotchet, a pitch with "!" a semibreve. */
function crotchets(text: string): string {
  return text
    .trim()
    .split(/\s+/)
    .map((t) => (t === 'R' ? 'R:1/4' : t.endsWith('!') ? `${t.slice(0, -1)}:1` : `${t}:1/4`))
    .join(' ');
}

/** Species 5 shorthand: "A4_4" a note (or "R_4" a rest) and its length in eighths of a bar, "~" tied to the next note. */
function eighths(text: string): string {
  return text
    .trim()
    .split(/\s+/)
    .filter((t) => t !== '|')
    .map((t) => {
      const [, name, units, tie] = /^(\S+?)_(\d+)(~?)$/.exec(t) ?? [];
      if (name === undefined) throw new RangeError(`Bad species 5 token: ${t}`);
      return `${name}:${Number(units)}/8${tie}`;
    })
    .join(' ');
}

export function duboisExercise(example: DuboisExample): Exercise {
  const notation = { 1: semibreves, 2: minims, 3: crotchets, 4: minims, 5: eighths }[example.species];
  const cp = parseEvents(notation(example.counterpoint));
  const cf = parseEvents(semibreves(example.cantus));
  return exercise({
    tonality: key(parsePitchClass(example.tonic), example.mode),
    voices: example.cantusAbove
      ? [cantusFirmus(cf), counterpoint(example.species, cp)]
      : [counterpoint(example.species, cp), cantusFirmus(cf)],
    source: { kind: 'generated', seed: 0 },
  });
}

/** First species, two voices: the six complete examples (p. 10, PDF 14). */
export const SPECIES1: readonly DuboisExample[] = [
  { name: 'C major, above', tonic: 'C', mode: 'major', species: 1, cantusAbove: false,
    counterpoint: 'C5 G4 A4 B4 C5 C5 B4 D5 G5 C5 D5 B4 C5', cantus: 'C3 E3 D3 G3 E3 A3 G3 F3 E3 A3 F3 D3 C3' },
  { name: 'G major, above', tonic: 'G', mode: 'major', species: 1, cantusAbove: false,
    counterpoint: 'D5 G4 C5 A4 D5 G4 F#4 A4 G4 C4 E4 F#4 G4', cantus: 'G3 B3 A3 D4 B3 E4 D4 C4 B3 E4 C4 A3 G3' },
  { name: 'B flat major, above', tonic: 'Bb', mode: 'major', species: 1, cantusAbove: false,
    counterpoint: 'Bb4 Bb4 Eb5 C5 Bb4 Bb4 C5 G5 F5 D5 C5 A4 Bb4', cantus: 'Bb3 D4 C4 F4 D4 G4 F4 Eb4 D4 G4 Eb4 C4 Bb3' },
  { name: 'B flat major, below', tonic: 'Bb', mode: 'major', species: 1, cantusAbove: true,
    counterpoint: 'Bb4 Bb3 Eb4 D4 G4 Eb4 D4 G4 Bb4 Eb4 G4 A4 Bb4', cantus: 'Bb4 D5 C5 F5 D5 G5 F5 Eb5 D5 G5 Eb5 C5 Bb4' },
  { name: 'E flat major, below', tonic: 'Eb', mode: 'major', species: 1, cantusAbove: true,
    counterpoint: 'Eb3 C3 Ab2 G2 Eb3 C3 D3 F3 Eb3 Eb3 F3 D3 Eb3', cantus: 'Eb4 G4 F4 Bb4 G4 C5 Bb4 Ab4 G4 C5 Ab4 F4 Eb4' },
  { name: 'A major, below', tonic: 'A', mode: 'major', species: 1, cantusAbove: true,
    counterpoint: 'A3 A2 E3 G#2 A2 D3 E3 F#3 A3 A3 F#3 G#3 A3', cantus: 'A3 C#4 B3 E4 C#4 F#4 E4 D4 C#4 F#4 D4 B3 A3' },
];

/** Second species, two voices: the four complete examples (p. 12, PDF 16). Example A touches B minor and A major. */
export const SPECIES2: readonly DuboisExample[] = [
  { name: 'A: D major, above', tonic: 'D', mode: 'major', species: 2, cantusAbove: false,
    counterpoint: 'R D4 C#4 E4 D4 A4 G4 E4 F#4 E4 D4 B3 C#4 F#3 D4 B3 G#3 E3 F#3 G#3 A3 C#4 E4 D4 C#4 A3 G3 F#3 G3 E3 A3 G3 F#3 G3 A3 D4 B3 A3 B3 C#4 D4!',
    cantus: 'D3 A3 F#3 E3 D3 B2 A#2 B2 E3 D3 C#3 G#2 A2 B2 E3 C#3 D3 F#3 G3 E3 D3' },
  { name: 'B: D major, below', tonic: 'D', mode: 'major', species: 2, cantusAbove: true,
    counterpoint: 'R D3 F#3 E3 D3 F#3 G3 A3 B3 A3 G3 E3 F#3 E3 D3 B2 C#3 A3 F#3 G#3 A3 A2 E3 D3 C#3 A3 G3 F#3 G3 E3 A3 G3 F#3 E3 D3 C#3 B2 C#3 D3 F#3 A3 C#4 D4!',
    cantus: 'D4 A4 F#4 E4 D4 B3 A#3 B3 E4 D4 C#4 G#3 A3 B3 E4 C#4 D4 F#4 G4 F#4 E4 D4' },
  { name: 'C: A minor, above', tonic: 'A', mode: 'minor', species: 2, cantusAbove: false,
    counterpoint: 'R A4 C5 D5 E5 D5 C5 A4 A5 G5 F5 E5 D5 G4 A4 B4 C5 E5 G5 F5 E5 C5 A4 D5 C5 B4 D5 F5 E5 E4 F#4 G#4 A4!',
    cantus: 'A2 A3 G#3 A3 F3 D3 G3 F3 E3 B2 C3 F3 E3 D3 C3 B2 A2' },
  { name: 'D: E minor, below', tonic: 'E', mode: 'minor', species: 2, cantusAbove: true,
    counterpoint: 'R E4 C4 A3 B3 A3 G3 E3 A3 B3 C4 D4 B3 D4 E4 F#4 G4 G3 D4 C4 B3 G3 E3 F#3 G3 E3 C4 A3 E3 E4 D#4 B3 E4!',
    cantus: 'E4 E5 D#5 E5 C5 A4 D5 C5 B4 F#4 G4 C5 B4 A4 G4 F#4 E4' },
];

/**
 * Third species, two voices: the four complete examples (p. 15, PDF 19). The cantus firmus of A and B is in F major and touches
 * D minor (C sharp) and C major (B natural); C and D share a D minor melody, D a fourth higher in G minor.
 */
export const SPECIES3: readonly DuboisExample[] = [
  { name: 'A: F major, above', tonic: 'F', mode: 'major', species: 3, cantusAbove: false,
    counterpoint: 'R C4 D4 E4 F4 G4 A4 F4 Bb4 C5 Bb4 G4 F4 C4 F4 E4 D4 D5 C5 D5 Bb4 A4 G4 A4 Bb4 A4 G4 F4 E4 F4 G4 A4 F4 D4 F4 E4 D4 C4 Bb3 A3 C4 D4 C4 F4 D4 E4 F4 G4 E4 D4 C4 C5 Bb4 A4 Bb4 G4 F4 C4 D4 C4 Bb3 C4 D4 E4 F4!',
    cantus: 'F3 A3 G3 A3 Bb3 G3 D3 C#3 D3 F3 A2 B2 C3 G3 A3 G3 F3' },
  { name: 'B: F major, below', tonic: 'F', mode: 'major', species: 3, cantusAbove: true,
    counterpoint: 'R F3 E3 F3 F2 G2 A2 Bb2 C3 D3 E3 C3 F3 G3 F3 E3 D3 Bb2 G2 A2 Bb2 C3 D3 E3 F3 E3 F3 D3 A3 Bb3 A3 G3 F3 E3 F3 D3 A2 Bb2 A2 G2 F2 F3 E3 F3 G3 D3 G3 F3 E3 C3 D3 C3 Bb2 A2 Bb2 G2 F2 F3 G3 F3 E3 C3 D3 E3 F3!',
    cantus: 'F4 A4 G4 A4 Bb4 G4 D4 C#4 D4 F4 A3 B3 C4 G4 A4 G4 F4' },
  { name: 'C: D minor, above', tonic: 'D', mode: 'minor', species: 3, cantusAbove: false,
    counterpoint: 'R A4 F4 G4 A4 E4 A4 G4 F4 G4 F4 E4 D4 A4 D5 C5 Bb4 C5 D5 E5 F5 G5 F5 E5 D5 C5 Bb4 A4 G4 A4 Bb4 C5 A4 F4 F5 E5 D5 E5 F5 D5 G5 F5 E5 D5 C#5 A4 G4 F4 E4 F4 G4 E4 A4 D4 E4 F4 G4 A4 B4 C#5 D5!',
    cantus: 'D3 C#3 D3 F3 G3 A3 F3 E3 F3 Bb3 G3 A3 G3 F3 E3 D3' },
  { name: 'D: G minor, below', tonic: 'G', mode: 'minor', species: 3, cantusAbove: true,
    counterpoint: 'R G3 Bb3 C4 D4 Eb4 D4 C4 Bb3 A3 Bb3 G3 G4 F4 Eb4 D4 C4 Bb3 A3 G3 F#3 D3 E3 F#3 G3 A3 Bb3 G3 F3 F4 Eb4 F4 D4 Bb3 A3 Bb3 G3 F3 Eb3 D3 Eb3 F3 G3 A3 Bb3 A3 G3 Bb3 C4 D4 Eb4 C4 G4 G3 A3 G3 F#3 E3 F#3 D3 G3!',
    cantus: 'G4 F#4 G4 Bb4 C5 D5 Bb4 A4 Bb4 Eb5 C5 D5 C5 Bb4 A4 G4' },
];

/**
 * Fourth species, two voices: the complete examples (p. 18, PDF 22). One cantus firmus in C major, below (A) and above (B); A comes
 * with Dubois' alternative counterpoint ("Oppure"), written over bars 1-6 and 10-15 and joining the first in bars 7-9. C is in D minor
 * (counterpoint above, alto clef), D in C minor (cantus firmus in the tenor clef above a bass counterpoint). Every example interrupts the
 * syncopation at least once; the alternative of A shows the way round the interruption of bars 10-11.
 */
export const SPECIES4: readonly DuboisExample[] = [
  { name: 'A: C major, above', tonic: 'C', mode: 'major', species: 4, cantusAbove: false,
    counterpoint: 'R G4~ G4 F4~ F4 E4~ E4 D4~ D4 G4~ G4 F#4~ F#4 A4~ A4 G4~ G4 C5~ C5 C4 D4 E4~ E4 D4~ D4 C4~ C4 B3 C4!',
    cantus: 'C3 D3 E3 F3 G3 A3 D3 G3 E3 A3 G3 F3 E3 D3 C3' },
  { name: "A': C major, above (Oppure)", tonic: 'C', mode: 'major', species: 4, cantusAbove: false,
    counterpoint: 'R C5~ C5 B4~ B4 G4~ G4 F4~ F4 E4~ E4 F#4~ F#4 A4~ A4 G4~ G4 C5~ C5 F4~ F4 E4~ E4 D4~ D4 C4~ C4 B3 C4!',
    cantus: 'C3 D3 E3 F3 G3 A3 D3 G3 E3 A3 G3 F3 E3 D3 C3' },
  { name: 'B: C major, below', tonic: 'C', mode: 'major', species: 4, cantusAbove: true,
    counterpoint: 'R C5~ C5 B4~ B4 A4~ A4 F4~ F4 E4~ E4 D4~ D4 F4 E4 G4~ G4 A4~ A4 F4~ F4 E4~ E4 D4 C4 C5~ C5 B4 C5!',
    cantus: 'C5 D5 E5 F5 G5 A5 D5 G5 E5 A5 G5 F5 E5 D5 C5' },
  { name: 'C: D minor, above', tonic: 'D', mode: 'minor', species: 4, cantusAbove: false,
    counterpoint: 'R A4~ A4 G4~ G4 C5~ C5 A4~ A4 G4~ G4 F4~ F4 E4~ E4 G4~ G4 A4 Bb4 F4~ F4 E4~ E4 D4~ D4 C#4 D4!',
    cantus: 'D3 G3 E3 F3 E3 A3 G3 E3 C3 D3 E3 F3 E3 D3' },
  { name: 'D: C minor, below', tonic: 'C', mode: 'minor', species: 4, cantusAbove: true,
    counterpoint: 'R C3 Ab2 F2~ F2 G2~ G2 C3~ C3 B2~ B2 G2 Ab2 Bb2~ Bb2 D3~ D3 G3~ G3 F3~ F3 D3~ D3 C3~ C3 B2 C3!',
    cantus: 'C4 F4 D4 Eb4 D4 G4 F4 D4 B3 C4 D4 Eb4 D4 C4' },
];

/**
 * Fifth species, two voices: the four complete examples (p. 21, PDF 25), "examples of some combinations". A: F major, counterpoint
 * above in the soprano clef; B: C major, cantus firmus in the tenor clef above a bass counterpoint; C: C major, counterpoint above in
 * the tenor clef; D: C minor, cantus firmus in the soprano clef above a tenor-clef counterpoint. Bars are separated by "|" for reading.
 * Every one shows suspensions shortened to a crotchet and resolved through a variant (rule 7); B bar 4 has the octave leap in
 * crotchets of Dubois' footnote ("only with much discretion").
 */
export const SPECIES5: readonly DuboisExample[] = [
  { name: 'A: F major, above', tonic: 'F', mode: 'major', species: 5, cantusAbove: false,
    counterpoint: 'R_4 C5_4~ | C5_2 D5_2 Bb4_2 A4_2 | G4_4 C5_2 Bb4_2 | A4_2 G4_2 F4_4~ | F4_4 E4_2 D4_2 | E4_2 F4_2 G4_2 A4_2 | Bb4_2 C5_2 D5_4~ | D5_4 C5_4~ | C5_2 F4_2 F5_4~ | F5_4 E5_4 | F5_8',
    cantus: 'F3 D3 E3 F3 G3 C3 D3 E3 A3 G3 F3' },
  { name: 'B: C major, below', tonic: 'C', mode: 'major', species: 5, cantusAbove: true,
    counterpoint: 'R_4 C3_4 | F3_2 E3_2 D3_4~ | D3_4 G3_4 | A3_2 A2_2 A3_2 G3_2 | F3_2 E3_2 D3_2 C3_2 | B2_4 G3_4~ | G3_4 F3_2 E3_2 | D3_4 D4_4~ | D4_2 G3_2 C4_4~ | C4_2 B3_1 A3_1 B3_4 | C4_8',
    cantus: 'C4 A3 B3 C4 D4 G3 A3 B3 E4 D4 C4' },
  { name: 'C: C major, above', tonic: 'C', mode: 'major', species: 5, cantusAbove: false,
    counterpoint: 'R_4 C4_4~ | C4_4 B3_4 | C4_2 D4_2 E4_4~ | E4_2 A3_2 D4_2 E4_2 | F4_2 E4_2 D4_4~ | D4_2 B3_2 C4_4~ | C4_2 D4_2 E4_2 F4_2 | G4_4 D4_2 C4_2 | B3_2 C4_2 B3_2 A3_2 | G3_4 C4_4 | A3_2 B3_1 C4_1 D4_2 E4_2 | F4_4 D4_4~ | D4_2 G3_2 C4_4~ | C4_4 B3_4 | C4_8',
    cantus: 'C3 D3 E3 F3 D3 E3 C3 B2 D3 E3 F3 D3 E3 D3 C3' },
  { name: 'D: C minor, below', tonic: 'C', mode: 'minor', species: 5, cantusAbove: true,
    counterpoint: 'R_4 C4_4 | G4_2 Ab4_2 G4_2 F4_2 | Eb4_4 C4_4~ | C4_4 Bb3_4~ | Bb3_2 Eb3_2 Ab3_2 G3_2 | F3_4 Bb3_2 Ab3_2 | G3_2 Eb3_2 Eb4_4~ | Eb4_4 D4_2 C4_2 | B3_4 G3_4~ | G3_2 A3_2 B3_2 G3_2 | C4_2 D4_2 Eb4_4~ | Eb4_2 D4_1 C4_1 D4_4~ | D4_2 Eb4_2 C4_4~ | C4_4 B3_4 | C4_8',
    cantus: 'C5 B4 C5 G4 C5 D5 Eb5 F5 G5 D5 Eb5 F5 Eb5 D5 C5' },
];

/** A first-species example in three voices: the voices from the highest to the lowest, `cantus` the number of the given voice. */
export interface DuboisChorale {
  readonly name: string;
  readonly tonic: string;
  readonly mode: 'major' | 'minor';
  readonly voices: readonly string[];
  readonly cantus: number;
  /**
   * The species of each voice (default 1); species 2 and 4 voices use the `minims` shorthand, species 3 the `crotchets` one,
   * species 5 the `eighths` one.
   */
  readonly species?: readonly (1 | 2 | 3 | 4 | 5)[];
}

export function duboisChorale(example: DuboisChorale): Exercise {
  return exercise({
    tonality: key(parsePitchClass(example.tonic), example.mode),
    voices: example.voices.map((row, index) => {
      if (index === example.cantus) return cantusFirmus(parseEvents(semibreves(row)));
      const species = example.species?.[index] ?? 1;
      const notation = species === 2 || species === 4 ? minims : species === 3 ? crotchets : species === 5 ? eighths : semibreves;
      return counterpoint(species, parseEvents(notation(row)));
    }),
    source: { kind: 'generated', seed: 0 },
  });
}

/**
 * First species, three voices (pp. 23-24, PDF 27-28): the three combinations in major and in minor (the cantus firmus in the bass,
 * the middle and the top voice) and the complete example of the nine combinations of clefs (each the same melody, transposed).
 */
export const THREE_SPECIES1: readonly DuboisChorale[] = [
  { name: 'C major, cantus firmus in the bass', tonic: 'C', mode: 'major', cantus: 2, voices: [
    'G4 B4 C5 C5 B4 F#4 G4 G4 B4 C5', 'E4 D4 G4 A4 D4 C4 B3 C4 F4 E4', 'C3 G3 E3 F3 G3 A3 G3 E3 D3 C3'] },
  { name: 'G major, cantus firmus in the middle', tonic: 'G', mode: 'major', cantus: 1, voices: [
    'G4 A4 B4 G4 G4 A4 F#4 G4 D5 B4', 'G3 D4 B3 C4 D4 E4 D4 B3 A3 G3', 'G3 F#3 G3 E3 B2 C3 D3 E3 F#3 G3'] },
  { name: 'G major, cantus firmus on top', tonic: 'G', mode: 'major', cantus: 0, voices: [
    'G4 D5 B4 C5 D5 E5 D5 B4 A4 G4', 'G4 F#4 G4 C4 G3 C4 D4 E4 F#4 G4', 'G3 B2 E3 E3 B2 A2 B2 G2 D3 G3'] },
  { name: 'D minor, cantus firmus in the bass', tonic: 'D', mode: 'minor', cantus: 2, voices: [
    'A4 G4 F4 D4 G4 A4 F4 D4 G4 F4', 'F4 C4 A3 Bb3 C4 E4 D4 A3 C#4 D4', 'D3 E3 F3 G3 E3 C3 D3 F3 E3 D3'] },
  { name: 'D minor, cantus firmus in the middle', tonic: 'D', mode: 'minor', cantus: 1, voices: [
    'D5 C#5 D5 Bb4 C5 A4 D5 Bb4 A4 F4', 'D4 E4 F4 G4 E4 C4 D4 F4 E4 D4', 'D4 A3 D3 G3 C3 F3 F3 D3 C#3 D3'] },
  { name: 'A minor, cantus firmus on top', tonic: 'A', mode: 'minor', cantus: 0, voices: [
    'A4 B4 C5 D5 B4 G4 A4 C5 B4 A4', 'C4 E4 E4 A4 F4 C4 F4 E4 G#4 A4', 'A3 G#3 A3 F3 D3 E3 D3 A2 E3 A3'] },
  { name: 'Nine combinations, C major', tonic: 'C', mode: 'major', cantus: 2, voices: [
    'E4 C4 F4 D4 G4 F#4 G4 A4 C5 C4 D4 B3 C4', 'C4 G3 A3 B3 C4 C4 B3 C4 G3 F3 A3 F3 E3', 'C3 E3 D3 G3 E3 A3 G3 F3 E3 A3 F3 D3 C3'] },
  { name: 'Nine combinations, F major', tonic: 'F', mode: 'major', cantus: 2, voices: [
    'F5 C5 D5 E5 C5 A4 A4 G4 C5 Bb4 D5 E5 F5', 'F4 F4 Bb4 G4 A4 F4 E4 D4 E4 F4 F4 Bb3 C4', 'F3 A3 G3 C4 A3 D4 C4 Bb3 A3 D4 Bb3 G3 F3'] },
  // PDF 28: the other seven combinations
  { name: 'Nine combinations, A major', tonic: 'A', mode: 'major', cantus: 2, voices: [
    'A5 E5 D5 B4 E5 D#5 E5 F#5 A5 C#5 F#5 G#5 A5', 'C#5 A4 B4 G#4 A4 A4 G#4 B4 E4 A4 A4 D5 C#5', 'A3 C#4 B3 E4 C#4 F#4 E4 D4 C#4 F#4 D4 B3 A3'] },
  { name: 'Nine combinations, G major', tonic: 'G', mode: 'major', cantus: 1, voices: [
    'G4 G4 D5 A4 G4 A4 B4 C5 G4 G4 A4 F#4 G4', 'G3 B3 A3 D4 B3 E4 D4 C4 B3 E4 C4 A3 G3', 'G3 E3 F#3 F#3 G3 C3 B2 A2 E3 C3 A2 D3 G2'] },
  { name: 'Nine combinations, B flat major', tonic: 'Bb', mode: 'major', cantus: 1, voices: [
    'F5 Bb4 A4 Bb4 Bb4 C5 D5 G4 F#4 D5 C5 A4 Bb4', 'Bb3 D4 C4 F4 D4 G4 F4 Eb4 D4 G4 Eb4 C4 Bb3', 'Bb2 Bb3 F3 D3 G3 Eb3 Bb2 C3 D3 B2 C3 F3 Bb2'] },
  { name: 'Nine combinations, D major', tonic: 'D', mode: 'major', cantus: 1, voices: [
    'F#5 D5 A5 C#5 D5 E5 D5 D5 A4 G4 D5 A4 A4', 'D4 F#4 E4 A4 F#4 B4 A4 G4 F#4 B4 G4 E4 D4', 'D4 B3 C#4 A3 B3 G3 F#3 B3 D4 G3 B3 C#4 D4'] },
  { name: 'Nine combinations, F major, cantus firmus on top', tonic: 'F', mode: 'major', cantus: 0, voices: [
    'F4 A4 G4 C5 A4 D5 C5 Bb4 A4 D5 Bb4 G4 F4', 'A3 C4 C4 E4 F4 D4 F#4 G4 F#4 A4 D4 E4 F4', 'F3 F3 E3 C3 D3 Bb2 A2 G2 D3 F#2 G2 C3 F3'] },
  { name: 'Nine combinations, A flat major', tonic: 'Ab', mode: 'major', cantus: 0, voices: [
    'Ab4 C5 Bb4 Eb5 C5 F5 Eb5 Db5 C5 F5 Db5 Bb4 Ab4', 'C4 Ab4 F4 G4 Ab4 Bb4 G4 Ab4 Ab4 C4 F4 Eb4 Eb4', 'Ab3 F3 Db4 C4 F4 D4 Eb4 F4 F3 Ab3 Bb3 G3 Ab3'] },
  { name: 'Nine combinations, C major, cantus firmus on top', tonic: 'C', mode: 'major', cantus: 0, voices: [
    'C5 E5 D5 G5 E5 A5 G5 F5 E5 A5 F5 D5 C5', 'G4 C5 B4 D5 G4 C5 D5 B4 C5 C4 C5 G4 E4', 'C4 C4 G4 B3 C4 A3 B3 D4 C4 F3 A3 B3 C4'] },
];

/**
 * Second species, three voices (pp. 25-26, PDF 29-30): the complete example and the five other combinations of the exercise,
 * each the same cantus firmus transposed (the minims in the middle, top, top, bass, middle, bass voice).
 */
export const THREE_SPECIES2: readonly DuboisChorale[] = [
  { name: 'C major, minims in the middle, cantus firmus in the bass', tonic: 'C', mode: 'major', cantus: 2, species: [1, 2, 1], voices: [
    'C5 G4 A4 B4 C5 C5 Bb4 A4 C5 C5 A4 B4 C5',
    'R G4 C4 E4 F4 E4 D4 E4 C4 G4 F4 C4 D4 E4 F4 A4 G4 F4 E4 C4 D4 E4 F4 D4 E4!',
    'C3 E3 D3 G3 E3 A3 G3 F3 E3 A3 F3 D3 C3'] },
  // PDF 30
  { name: 'D major, minims on top, cantus firmus in the bass', tonic: 'D', mode: 'major', cantus: 2, species: [2, 1, 1], voices: [
    'R A4 D4 D5 E5 D5 C#5 B4 A4 F#4 G4 D5 C5 A4 B4 C#5 D5 A4 G4 F#4 G4 A4 B4 C#5 D5!',
    'D4 A4 G4 E4 F#4 D4 F#4 G4 A4 D4 B3 G4 F#4',
    'D3 F#3 E3 A3 F#3 B3 A3 G3 F#3 B3 G3 E3 D3'] },
  { name: 'G major, minims on top, cantus firmus in the middle', tonic: 'G', mode: 'major', cantus: 1, species: [2, 1, 1], voices: [
    'R G4 D4 E4 F#4 G4 A4 D4 G4 B4 C5 A4 G4 D5 E5 F#5 G5 G4 C5 B4 A4 E4 F#4 A4 B4!',
    'G3 B3 A3 D4 B3 E4 D4 C4 B3 E4 C4 A3 G3',
    'G2 G3 D3 F#3 E3 C3 B2 A2 E3 C3 C3 D3 G2'] },
  { name: 'D flat major, minims in the bass, cantus firmus in the middle', tonic: 'Db', mode: 'major', cantus: 1, species: [1, 1, 2], voices: [
    'F4 Ab4 C5 Db5 Db5 Eb5 F5 Db5 Ab4 Db5 Bb4 C5 Db5',
    'Db4 F4 Eb4 Ab4 F4 Bb4 Ab4 Gb4 F4 Bb4 Gb4 Eb4 Db4',
    'R Db4 Db3 F3 Ab3 Gb3 F3 Eb3 Db3 Bb2 Gb2 Gb3 Db3 C3 Bb2 C3 Db3 C3 Bb2 Db3 Eb3 Gb3 Ab3 Ab2 Db3!'] },
  { name: 'E flat major, minims in the middle, cantus firmus on top', tonic: 'Eb', mode: 'major', cantus: 0, species: [1, 2, 1], voices: [
    'Eb4 G4 F4 Bb4 G4 C5 Bb4 Ab4 G4 C5 Ab4 F4 Eb4',
    'R Bb3 Eb3 Eb4 D4 C4 Bb3 F4 Eb4 G4 F4 Eb4 D4 Bb3 C4 D4 Eb4 F4 Eb4 D4 C4 Ab3 Bb3 Ab3 G3!',
    'Eb3 C3 F3 D3 Eb3 Ab2 Bb2 F3 Eb3 C3 F3 D3 Eb3'] },
  { name: 'B major, minims in the bass, cantus firmus on top', tonic: 'B', mode: 'major', cantus: 0, species: [1, 1, 2], voices: [
    'B4 D#5 C#5 F#5 D#5 G#5 F#5 E5 D#5 G#5 E5 C#5 B4',
    'B3 B4 F#4 A#4 B4 C#5 C#5 G#4 B#4 C#5 G#4 A#4 B4',
    'R B3 G#3 B3 A#3 G#3 F#3 F#4 G#4 F#4 E4 C#4 A#3 B#3 C#4 E4 G#4 F#4 E4 D#4 C#4 E4 F#4 F#3 B3!'] },
];

/**
 * Third species, three voices (pp. 27-29, PDF 31-33). A, B and C: one cantus firmus (F major, then transposed to E and D major) in
 * the bass, the middle and the top voice. Then the complete example in C minor, "the six combinations": the cantus firmus in the
 * bass, middle and top voice, each with the crotchets in each of the other two (the fourth transposed to A minor, the sixth to E
 * minor). B touches F sharp major (A sharp).
 */
export const THREE_SPECIES3: readonly DuboisChorale[] = [
  // PDF 31
  { name: 'A: F major, crotchets in the middle, cantus firmus in the bass', tonic: 'F', mode: 'major', cantus: 2, species: [1, 3, 1], voices: [
    'F4 F4 G4 E4 D4 E4 C4 F4 G4 A4',
    'R C4 D4 C4 Bb3 A3 Bb3 C4 D4 C4 Bb3 A3 G3 A3 Bb3 C4 F3 G3 A3 Bb3 C4 D4 C4 Bb3 A3 G3 A3 F3 C4 D4 C4 F4 Bb3 C4 D4 E4 F4!',
    'F3 D3 Bb2 C3 D3 C3 F3 A3 G3 F3'] },
  // PDF 32
  { name: 'B: E major, crotchets on top, cantus firmus in the middle', tonic: 'E', mode: 'major', cantus: 1, species: [3, 1, 1], voices: [
    'R E4 F#4 G#4 A4 G#4 A4 B4 C#5 D#5 E5 F#5 E5 D#5 C#5 B4 A#4 F#4 G#4 A#4 B4 D#5 E5 F#5 G#5 A5 G#5 F#5 E5 D#5 E5 C#5 B4 F#4 B4 A4 G#4!',
    'E4 C#4 A3 B3 C#4 B3 E4 G#4 F#4 E4',
    'E3 F#3 F#3 G#3 F#3 D#3 C#3 E3 D#3 E3'] },
  { name: 'C: D major, crotchets in the bass, cantus firmus on top', tonic: 'D', mode: 'major', cantus: 0, species: [1, 1, 3], voices: [
    'D5 B4 G4 A4 B4 A4 D5 F#5 E5 D5',
    'D4 E4 D4 D4 G4 F#4 A4 A4 C#4 D4',
    'R D3 E3 F#3 G3 F#3 G3 A3 B3 G3 A3 G3 F#3 E3 D3 C#3 B2 A2 B2 C#3 D3 C#3 D3 E3 F#3 G3 F#3 E3 D3 E3 F#3 G3 A3 G3 A3 A2 D3!'] },
  { name: 'C minor 1: crotchets on top, cantus firmus in the bass', tonic: 'C', mode: 'minor', cantus: 2, species: [3, 1, 1], voices: [
    'R C5 D5 C5 B4 C5 D5 Eb5 F5 G5 F5 Eb5 D5 Eb5 F5 D5 C5 G4 C5 Bb4 Ab4 G4 F4 Eb4 F4 G4 A4 B4 C5!',
    'Eb4 D4 C4 Ab4 G4 C4 D4 Eb4',
    'C3 G3 Ab3 F3 Eb3 F3 D3 C3'] },
  { name: 'C minor 2: crotchets in the middle, cantus firmus in the bass', tonic: 'C', mode: 'minor', cantus: 2, species: [1, 3, 1], voices: [
    'C5 B4 C5 F5 G5 C5 B4 C5',
    'R G3 G4 F4 G4 Ab4 G4 F4 Eb4 D4 C4 Eb4 D4 C4 Bb3 Ab3 G3 F3 G3 C4 Ab3 Bb3 Ab3 G3 F3 F4 Eb4 D4 Eb4!',
    'C3 G3 Ab3 F3 Eb3 F3 D3 C3'] },
  // PDF 33
  { name: 'C minor 3: crotchets in the bass, cantus firmus in the middle', tonic: 'C', mode: 'minor', cantus: 1, species: [1, 1, 3], voices: [
    'G5 C5 D5 B4 C5 D5 G5 Eb5',
    'C4 G4 Ab4 F4 Eb4 F4 D4 C4',
    'R C4 C3 D3 Eb3 D3 Eb3 C3 F3 G3 F3 Eb3 D3 Eb3 F3 G3 Ab3 G3 F3 Eb3 D3 Eb3 D3 C3 B2 A2 B2 G2 C3!'] },
  { name: 'C minor 4 (in A minor): crotchets on top, cantus firmus in the middle', tonic: 'A', mode: 'minor', cantus: 1, species: [3, 1, 1], voices: [
    'R E5 C5 D5 E5 F5 E5 D5 C5 A4 A5 G5 F5 E5 D5 F5 E5 A4 B4 A4 G#4 F#4 G#4 A4 B4 C5 D5 E5 C5!',
    'A3 E4 F4 D4 C4 D4 B3 A3',
    'A2 G#2 A2 D3 A3 B3 G#3 A3'] },
  { name: 'C minor 5: crotchets in the middle, cantus firmus on top', tonic: 'C', mode: 'minor', cantus: 0, species: [1, 3, 1], voices: [
    'C5 G5 Ab5 F5 Eb5 F5 D5 C5',
    'R G4 F4 Eb4 D4 G3 G4 F4 Eb4 F4 G4 Ab4 Bb4 C5 Bb4 Ab4 G4 C5 Bb4 C5 F4 G4 F4 D4 G4 Ab4 G4 F4 Eb4!',
    'C4 B3 C4 D4 Eb4 D4 B3 C4'] },
  { name: 'C minor 6 (in E minor): crotchets in the bass, cantus firmus on top', tonic: 'E', mode: 'minor', cantus: 0, species: [1, 1, 3], voices: [
    'E4 B4 C5 A4 G4 A4 F#4 E4',
    'E4 G4 F#4 E4 B3 A3 B3 G3',
    'R E3 G3 F#3 E3 D3 C3 B2 A2 G2 A2 B2 C3 D3 E3 F#3 G3 A3 G3 E3 F#3 G3 F#3 E3 D#3 B2 C#3 D#3 E3!'] },
];

/**
 * Fourth species, three voices (pp. 33-35, PDF 37-39): the six combinations of the exercise, ten bars each. The first two use one
 * cantus firmus in E flat major in the bass; the third and the fourth transpose it to C minor and C major in the middle voice (tenor
 * clef in the fourth); the fifth (G major) and the sixth (E flat major) put it on top. In bar 9 of the fifth the middle voice passes
 * through C over F sharp in the bass; in bar 5 of the sixth the bass leaps over the tenor (C4 above A flat 3).
 */
export const THREE_SPECIES4: readonly DuboisChorale[] = [
  { name: 'E flat major, syncopes on top, cantus firmus in the bass', tonic: 'Eb', mode: 'major', cantus: 2, species: [4, 1, 1], voices: [
    'R Eb5~ Eb5 D5~ D5 C5~ C5 Bb4~ Bb4 Ab4~ Ab4 C5~ C5 Bb4~ Bb4 Eb5~ Eb5 D5 Eb5!',
    'G4 Ab4 F4 G4 Eb4 F4 D4 Eb4 Ab4 G4',
    'Eb3 F3 Ab3 G3 C4 Ab3 Bb3 G3 F3 Eb3'] },
  { name: 'E flat major, syncopes in the middle, cantus firmus in the bass', tonic: 'Eb', mode: 'major', cantus: 2, species: [1, 4, 1], voices: [
    'Eb5 C5 F5 G5 Eb5 F5 D5 Eb5 F5 G5',
    'R Bb4~ Bb4 Ab4~ Ab4 F4~ F4 Eb4~ Eb4 Ab4~ Ab4 F4~ F4 Bb4~ Bb4 Eb4~ Eb4 D4 Eb4!',
    'Eb3 F3 Ab3 G3 C4 Ab3 Bb3 G3 F3 Eb3'] },
  { name: 'C minor, syncopes in the bass, cantus firmus in the middle', tonic: 'C', mode: 'minor', cantus: 1, species: [1, 1, 4], voices: [
    'C5 G4 Ab4 Bb4 C5 D5 Eb5 Ab5 G5 Eb5',
    'C4 D4 F4 Eb4 Ab4 F4 G4 Eb4 D4 C4',
    'R C3~ C3 Bb2 Ab2 Ab3~ Ab3 G3~ G3 F3~ F3 D3~ D3 C3~ C3 C4~ C4 B3 C4!'] },
  { name: 'C major, syncopes on top, cantus firmus in the middle', tonic: 'C', mode: 'major', cantus: 1, species: [4, 1, 1], voices: [
    'R G4~ G4 D5~ D5 A4~ A4 A5~ A5 E5~ E5 D5~ D5 C5~ C5 A4~ A4 G4 E4!',
    'C4 D4 F4 E4 A4 F4 G4 E4 D4 C4',
    'C3 B2 D3 C3 A2 D3 E3 A3 B3 C4'] },
  { name: 'G major, syncopes in the middle, cantus firmus on top', tonic: 'G', mode: 'major', cantus: 0, species: [1, 4, 1], voices: [
    'G4 A4 C5 B4 E5 C5 D5 B4 A4 G4',
    'R G4~ G4 F#4~ F#4 A4~ A4 G4~ G4 E4~ E4 A4~ A4 G4~ G4 D4~ D4 C4 B3!',
    'G4 D4 A3 B3 G3 C4 B3 G3 F#3 G3'] },
  { name: 'E flat major, syncopes in the bass, cantus firmus on top', tonic: 'Eb', mode: 'major', cantus: 0, species: [1, 1, 4], voices: [
    'Eb4 F4 Ab4 G4 C5 Ab4 Bb4 G4 F4 Eb4',
    'Eb4 Bb3 Eb3 Eb4 Ab3 C4 Bb3 Eb4 Ab3 G3',
    'R Eb3~ Eb3 D3~ D3 C3~ C3 C4~ C4 F3~ F3 Ab3~ Ab3 G3~ G3 Eb3~ Eb3 D3 Eb3!'] },
];

/**
 * Mixture of minims and crotchets, three voices (pp. 30-32, PDF 34-36): the example of one combination (PDF 35, C major, cantus
 * firmus in the bass) and the complete example of the six combinations (PDF 36), each the same cantus firmus, transposed. The minims and crotchets change places from one combination to the next.
 */
export const THREE_MIXED23: readonly DuboisChorale[] = [
  { name: 'C major, minims on top, crotchets in the middle, cantus firmus in the bass', tonic: 'C', mode: 'major', cantus: 2, species: [2, 3, 1], voices: [
    'R G4 F4 F5 E5 D5 C5 B4 C5 E5 G5 G4 A4 D5 C5 G4 A4 B4 C5!',
    'R C4 B3 C4 A3 G3 F3 G3 A3 B3 C4 D4 E4 A4 G4 F4 E4 D4 C4 A3 B3 C4 D4 E4 D4 C4 B3 A3 G3 A3 B3 C4 F4 E4 F4 D4 E4!',
    'C3 D3 C3 A2 A3 G3 F3 E3 D3 C3'] },
  // PDF 36
  { name: 'G major, crotchets on top, minims in the middle, cantus firmus in the bass', tonic: 'G', mode: 'major', cantus: 2, species: [3, 2, 1], voices: [
    'R G5 F#5 E5 D5 C5 B4 A4 B4 C5 B4 D5 C5 B4 A4 G4 F#4 D4 E4 D4 G4 A4 B4 D5 C5 B4 A4 C5 B4!',
    'R D4 A4 G4 F#4 D4 G4 A4 B4 C5 D5 D4 E4 F#4 G4!',
    'G3 F#3 D3 E3 D3 B2 A2 G2'] },
  { name: 'G major, minims on top, crotchets in the middle, cantus firmus in the bass', tonic: 'G', mode: 'major', cantus: 2, species: [2, 3, 1], voices: [
    'R D5 D4 E4 F#4 B4 G4 A4 B4 A4 G4 D5 E5 C5 B4!',
    'R D4 C4 B3 A3 B3 C4 D4 B3 A3 G3 F#3 G3 E3 F#3 G3 F#3 E3 F#3 D3 D4 C4 B3 D4 C4 D4 E4 F#4 G4!',
    'G3 F#3 D3 E3 D3 B2 A2 G2'] },
  { name: 'A major, crotchets on top, cantus firmus in the middle, minims in the bass', tonic: 'A', mode: 'major', cantus: 1, species: [3, 1, 2], voices: [
    'R E5 C#5 B4 C#5 D5 C#5 B4 A4 E4 F#4 G#4 A4 B4 C#5 D5 C#5 B4 A4 G#4 F#4 F#5 E5 D5 E5 B4 E5 D5 C#5!',
    'A4 G#4 E4 F#4 E4 C#4 B3 A3',
    'R A3 E3 D3 C#3 B2 A2 G#2 A2 B2 A2 A3 G#3 E3 A3!'] },
  { name: 'F major, minims on top, cantus firmus in the middle, crotchets in the bass', tonic: 'F', mode: 'major', cantus: 1, species: [2, 1, 3], voices: [
    'R C5 E5 F5 G5 A5 G5 F5 G5 G4 A4 Bb4 C5 Bb4 A4!',
    'F4 E4 C4 D4 C4 A3 G3 F3',
    'R F3 E3 F3 G3 A3 G3 F3 E3 D3 C3 A2 Bb2 C3 D3 F3 E3 D3 E3 C3 F3 A3 G3 F3 E3 C3 D3 E3 F3!'] },
  { name: 'G major, cantus firmus on top, crotchets in the middle, minims in the bass', tonic: 'G', mode: 'major', cantus: 0, species: [1, 3, 2], voices: [
    'G5 F#5 D5 E5 D5 B4 A4 G4',
    'R G4 A4 B4 C5 B4 A4 F#4 G4 A4 B4 C5 B4 A4 G4 E4 A4 B4 A4 G4 F#4 E4 D4 B3 C4 E4 D4 C4 B3!',
    'R G3 A3 D4 B3 A3 G3 E3 F#3 E3 D3 G3~ G3 F#3 G3!'] },
  { name: 'C major, cantus firmus on top, minims in the middle, crotchets in the bass', tonic: 'C', mode: 'major', cantus: 0, species: [1, 2, 3], voices: [
    'C5 B4 G4 A4 G4 E4 D4 C4',
    'R G4 D4 B3 C4 D4 C4 F4 E4 G4 G3 C4 G3 F3 E3!',
    'R C3 E3 F3 G3 A3 G3 F3 E3 D3 C3 B2 A2 G2 A2 B2 C3 D3 E3 D3 C3 B2 A2 C3 B2 A2 B2 G2 C3!'] },
];


/**
 * Mixture of minims and syncopes, three voices (p. 36-37, PDF 40-41): the example of one combination (PDF 40, C major, cantus firmus
 * in the middle) and the complete example of the six combinations (PDF 41, one cantus firmus transposed). The second moving part
 * enters a bar after the first (a whole-bar rest, then a minim rest).
 */
export const THREE_MIXED24: readonly DuboisChorale[] = [
  { name: 'C major, syncopes on top, cantus firmus in the middle, minims in the bass', tonic: 'C', mode: 'major', cantus: 1, species: [4, 1, 2], voices: [
    'R C5~ C5 B4~ B4 A4~ A4 D5~ D5 C5 D5 E5~ E5 D5~ D5 C5~ C5 B4 C5!',
    'C4 D4 E4 F4 E4 G4 F4 E4 D4 C4',
    'R R R G3 C4 C3 D3 F3 G3 C4 B3 C4 A3 B3 C4 E3 F3 G3 C3!'] },
  // PDF 41
  { name: 'A major, minims on top, syncopes in the middle, cantus firmus in the bass', tonic: 'A', mode: 'major', cantus: 2, species: [2, 4, 1], voices: [
    'R R R E5 A4 D5 B4 D5 E5 A5 F#5 E5 D5 B4 C#5!',
    'R A4~ A4 G#4~ G#4 F#4~ F#4 B3~ B3 A3~ A3 A4~ A4 G#4 A4!',
    'A3 E3 F#3 D3 C#3 D3 B2 A2'] },
  { name: 'A major, syncopes on top, minims in the middle, cantus firmus in the bass', tonic: 'A', mode: 'major', cantus: 2, species: [4, 2, 1], voices: [
    'R R R E5~ E5 D5~ D5 B4~ B4 A4~ A4 F#4~ F#4 G#4 A4!',
    'R A4 B4 G#4 A4 A3 B3 F#4 E4 C#4 A3 B3 D4 B3 C#4!',
    'A3 E3 F#3 D3 C#3 D3 B2 A2'] },
  { name: 'A major, minims on top, cantus firmus in the middle, syncopes in the bass', tonic: 'A', mode: 'major', cantus: 1, species: [2, 1, 4], voices: [
    'R A4 B4 C#5 A4 C#5 D5 B4 E5 C#5 B4 A4 G#4 B4 C#5!',
    'A4 E4 F#4 D4 C#4 D4 B3 A3',
    'R R R A3~ A3 F#3~ F#3 B3~ B3 A3 B3 F#3~ F#3 E3 A3!'] },
  { name: 'F major, syncopes on top, cantus firmus in the middle, minims in the bass', tonic: 'F', mode: 'major', cantus: 1, species: [4, 1, 2], voices: [
    'R C5~ C5 A4~ A4 G4~ G4 F4~ F4 D4~ D4 F4~ F4 E4 F4!',
    'F4 C4 D4 Bb3 A3 Bb3 G3 F3',
    'R R R F3 Bb2 Bb3 G3 D3 F3 F2 Bb2 A2 Bb2 C3 F2!'] },
  { name: 'G major, cantus firmus on top, minims in the middle, syncopes in the bass', tonic: 'G', mode: 'major', cantus: 0, species: [1, 2, 4], voices: [
    'G5 D5 E5 C5 B4 C5 A4 G4',
    'R R R G4 C4 E4 F#4 G4 F#4 B3 A3 G3 F#3 A3 B3!',
    'R G3~ G3 B3~ B3 A3~ A3 E3~ E3 D3 C3 E3~ E3 D3 G3!'] },
  { name: 'G major, cantus firmus on top, syncopes in the middle, minims in the bass', tonic: 'G', mode: 'major', cantus: 0, species: [1, 4, 2], voices: [
    'G5 D5 E5 C5 B4 C5 A4 G4',
    'R R R G4~ G4 B4~ B4 A4~ A4 G4~ G4 F#4~ F#4 D4 B3!',
    'R G3 F#3 B3 E3 D3 E3 F#3 G3 E3 A3 A2 D3 F#3 G3!'] },
];

/**
 * Mixture of crotchets and syncopes, three voices (p. 38-39, PDF 42-43): two of the combinations (PDF 42) and the complete example of
 * the six combinations (PDF 43, one cantus firmus transposed).
 */
export const THREE_MIXED34: readonly DuboisChorale[] = [
  { name: 'A flat major, cantus firmus on top, crotchets in the middle, syncopes in the bass', tonic: 'Ab', mode: 'major', cantus: 0, species: [1, 3, 4], voices: [
    'Ab4 Bb4 Ab4 Db5 C5 Eb5 Db5 C5 Bb4 Ab4',
    'R C4 F4 Eb4 Db4 F4 Eb4 Db4 C4 Bb3 Ab3 G3 Ab3 Ab4 G4 F4 Eb4 F4 G4 Ab4 C4 Db4 Eb4 G4 F4 Ab4 G4 F4 Eb4 C4 F4 Eb4 Db4 C4 Bb3 Db4 C4!',
    'R Ab3~ Ab3 G3~ G3 F3~ F3 Bb2~ Bb2 Ab2~ Ab2 C3~ C3 Bb2~ Bb2 Ab2~ Ab2 G2 Ab2!'] },
  { name: 'C major, cantus firmus on top, syncopes in the middle, crotchets in the bass', tonic: 'C', mode: 'major', cantus: 0, species: [1, 4, 3], voices: [
    'C5 D5 C5 F5 E5 A5 G5 F5 E5 F5 E5 D5 C5',
    'R G4~ G4 B4~ B4 A4~ A4 C5~ C5 G4~ G4 F4~ F4 E4~ E4 D4~ D4 C4~ C4 C5~ C5 G4~ G4 F4 E4!',
    'R C3 E3 C3 B2 A2 G2 G3 A3 G3 F3 E3 D3 F3 A3 B3 C4 C3 D3 E3 F3 E3 D3 C3 B2 G2 C3 E3 D3 E3 F3 G3 A3 A2 C3 B2 A2 G2 A2 B2 C3 D3 E3 F3 G3 A3 B3 G3 C4!'] },  // PDF 43: the six combinations, the same cantus firmus in D minor and in C minor
  { name: 'D minor, crotchets on top, syncopes in the middle, cantus firmus in the bass', tonic: 'D', mode: 'minor', cantus: 2, species: [3, 4, 1], voices: [
    'R D5 C5 Bb4 A4 G4 F4 D4 G4 F4 G4 C5 F4 G4 A4 Bb4 A4 D4 D5 C5 Bb4 A4 G4 F4 G4 A4 B4 C#5 D5!',
    'R A3~ A3 D4~ D4 C4~ C4 F4~ F4 D4~ D4 E4~ E4 G4 F4!',
    'D3 F3 E3 A3 F3 G3 E3 D3'] },
  { name: 'D minor, syncopes on top, crotchets in the middle, cantus firmus in the bass', tonic: 'D', mode: 'minor', cantus: 2, species: [4, 3, 1], voices: [
    'R D4~ D4 D5~ D5 C#5~ C#5 E5~ E5 D5~ D5 G4~ G4 G5 F5!',
    'R A3 Bb3 A3 A4 G4 F4 D4 G4 A4 G4 F4 E4 D4 C#4 A3 A4 G4 F4 E4 D4 C4 Bb3 A3 G3 A3 B3 C#4 D4!',
    'D3 F3 E3 A3 F3 G3 E3 D3'] },
  { name: 'C minor, crotchets on top, cantus firmus in the middle, syncopes in the bass', tonic: 'C', mode: 'minor', cantus: 1, species: [3, 1, 4], voices: [
    'R G4 Eb4 F4 G4 Ab4 Bb4 C5 D5 Eb5 F5 D5 C5 B4 C5 D5 Eb5 D5 C5 Bb4 Ab4 G4 Ab4 C5 B4 C5 D5 G5 Eb5!',
    'C4 Eb4 D4 G4 Eb4 F4 D4 C4',
    'R C3~ C3 G3~ G3 F3~ F3 Eb3~ Eb3 Ab3~ Ab3 Ab2~ Ab2 G2 C3!'] },
  { name: 'D minor, syncopes on top, cantus firmus in the middle, crotchets in the bass', tonic: 'D', mode: 'minor', cantus: 1, species: [4, 1, 3], voices: [
    'R A4~ A4 D5~ D5 C#5~ C#5 E5~ E5 D5~ D5 C#5~ C#5 E5 F5!',
    'D4 F4 E4 A4 F4 G4 E4 D4',
    'R D3 F3 E3 D3 E3 F3 D3 A2 G2 A2 Bb2 A2 A3 G3 A3 Bb3 C4 Bb3 A3 G3 F3 E3 D3 C#3 B2 A2 A3 D3!'] },
  { name: 'C minor, cantus firmus on top, crotchets in the middle, syncopes in the bass', tonic: 'C', mode: 'minor', cantus: 0, species: [1, 3, 4], voices: [
    'C5 Eb5 D5 G5 Eb5 F5 D5 C5',
    'R C4 C5 Bb4 Ab4 Bb4 Ab4 G4 F4 Eb4 D4 C4 D4 Bb3 Eb4 D4 Eb4 Bb4 Ab4 G4 F4 Eb4 D4 C4 B3 C4 B3 D4 Eb4!',
    'R C3~ C3 C4~ C4 Bb3~ Bb3 G3~ G3 Ab3~ Ab3 Ab2~ Ab2 G2 C3!'] },
  { name: 'C minor, cantus firmus on top, syncopes in the middle, crotchets in the bass', tonic: 'C', mode: 'minor', cantus: 0, species: [1, 4, 3], voices: [
    'C5 Eb5 D5 G5 Eb5 F5 D5 C5',
    'R C4~ C4 C5~ C5 B4~ B4 G4~ G4 Ab4~ Ab4 C5~ C5 B4 C5!',
    'R C3 Eb3 D3 C3 C4 Ab3 G3 F3 Eb3 D3 C3 B2 G2 A2 B2 C3 D3 C3 C4 Ab3 Bb3 Ab3 G3 F3 D3 G3 G2 C3!'] },
];

/**
 * Fifth species, three voices (p. 41-43, PDF 44-47): the combinations of PDF 45 (one of each manner, and a second of the second manner),
 * the complete example of the first manner and its combinations (PDF 46: one florid part over two in semibreves), the complete examples of
 * the second manner (PDF 46-47: semibreves, minims and a florid part) and of the third (PDF 47: two florid parts).
 */
export const THREE_SPECIES5: readonly DuboisChorale[] = [  { name: 'First manner, A flat major, florid on top, cantus firmus in the bass', tonic: 'Ab', mode: 'major', cantus: 2, species: [5, 1, 1], voices: [
    'R_4 Ab4_4~ | Ab4_4 G4_4~ | G4_2 C4_2 F4_2 Eb4_2 | Db4_4 Db5_4~ | Db5_4 C5_2 Bb4_2 | Ab4_2 G4_2 F4_4~ | F4_4 G4_4 | Ab4_2 Eb4_2 Ab4_4~ | Ab4_4 G4_4 | Ab4_8',
    'Eb4 Db4 Ab4 Ab3 G3 Ab3 Bb3 Eb4 Db4 C4',
    'Ab3 Bb3 Ab3 F3 Eb3 F3 Db3 C3 Bb2 Ab2'] },
  { name: 'First manner, E flat major, florid in the middle, cantus firmus in the bass', tonic: 'Eb', mode: 'major', cantus: 2, species: [1, 5, 1], voices: [
    'Eb5 D5 Eb5 Eb4 Bb4 G4 Ab4 Bb4 Ab4 G4',
    'R_4 Bb4_4 | Ab4_4 G4_2 F4_2 | G4_2 Ab4_2 Bb4_4~ | Bb4_4 Ab4_4~ | Ab4_2 Bb4_2 G4_2 F4_2 | Eb4_4 G4_4~ | G4_4 F4_4~ | F4_2 Bb3_2 Eb4_4~ | Eb4_2 D4_1 C4_1 D4_4 | Eb4_8',
    'Eb4 F4 Eb4 C4 Bb3 C4 Ab3 G3 F3 Eb3'] },
  { name: 'First manner, A flat major, florid in the bass, cantus firmus in the middle', tonic: 'Ab', mode: 'major', cantus: 1, species: [1, 1, 5], voices: [
    'Ab5 Eb5 F5 C5 Eb5 Ab4 Db5 Ab4 Bb4 C5',
    'Ab4 Bb4 Ab4 F4 Eb4 F4 Db4 C4 Bb3 Ab3',
    'R_4 Ab2_4~ | Ab2_4 G2_4 | F2_4 F3_4~ | F3_4 G3_2 Ab3_2 | G3_2 F3_2 Eb3_4~ | Eb3_4 Db3_2 C3_2 | Bb2_2 C3_2 Db3_2 Eb3_2 | F3_4 Ab3_4~ | Ab3_4 G3_4 | Ab3_8'] },
  { name: 'First manner, E flat major, florid on top, cantus firmus in the middle', tonic: 'Eb', mode: 'major', cantus: 1, species: [5, 1, 1], voices: [
    'R_4 Bb4_4~ | Bb4_2 C5_2 Bb4_2 Ab4_2 | G4_4 Eb5_4~ | Eb5_4 F5_4~ | F5_2 G5_2 Eb5_2 D5_2 | Eb5_4 C5_4~ | C5_4 D5_4 | Eb5_4 Eb4_4 | F4_2 G4_2 Ab4_2 Bb4_2 | G4_8',
    'Eb4 F4 Eb4 C4 Bb3 C4 Ab3 G3 F3 Eb3',
    'Eb3 D3 Eb3 Ab3 G3 C3 F3 C3 D3 Eb3'] },
  { name: 'First manner, A flat major, florid in the middle, cantus firmus on top', tonic: 'Ab', mode: 'major', cantus: 0, species: [1, 5, 1], voices: [
    'Ab4 Bb4 Ab4 F4 Eb4 F4 Db4 C4 Bb3 Ab3',
    'R_4 Eb4_4~ | Eb4_4 F4_4 | Eb4_2 Db4_2 C4_4~ | C4_4 Bb3_4~ | Bb3_2 Db4_2 C4_2 Bb3_2 | Ab3_4 C4_4~ | C4_4 Bb3_4~ | Bb3_2 Eb3_2 Ab3_4~ | Ab3_2 G3_1 F3_1 G3_4 | Ab3_8',
    'Ab3 G3 Ab3 Db3 C3 F2 Bb2 C3 Eb3 Ab2'] },
  { name: 'First manner, F major, florid in the bass, cantus firmus on top', tonic: 'F', mode: 'major', cantus: 0, species: [1, 1, 5], voices: [
    'F5 G5 F5 D5 C5 D5 Bb4 A4 G4 F4',
    'F4 E4 F4 A4 E4 D4 G3 A3 Bb3 A3',
    'R_4 F4_4 | C4_4 Bb3_2 C4_2 | D4_4 F4_4~ | F4_4 F3_2 G3_2 | A3_2 Bb3_2 C4_4~ | C4_4 Bb3_4~ | Bb3_2 C4_2 D4_2 E4_2 | F4_4 F3_4~ | F3_4 E3_4 | F3_8'] },
  { name: 'Second manner, B minor, florid on top, minims in the middle, cantus firmus in the bass', tonic: 'B', mode: 'minor', cantus: 2, species: [5, 2, 1], voices: [
    'R_4 F#5_4~ | F#5_2 G5_2 F#5_2 E5_2 | D5_6 B4_2 | A4_4 G4_2 A4_2 | B4_2 C#5_2 D5_4~ | D5_4 C#5_2 D5_2 | E5_2 D5_2 E5_2 C#5_2 | F#5_8',
    'R R R F#4 B3 C#4 D4 E4 F#4 F#3 G#3 C#4 A#3 C#4 D4!',
    'B3 F#3 G3 F#3 D3 E3 C#3 B2'] },
  { name: 'Second manner, B minor, minims on top, cantus firmus in the middle, florid bass', tonic: 'B', mode: 'minor', cantus: 1, species: [2, 1, 5], voices: [
    'R B4 C#5 D5 E5 E4 B4 C#5 D5 B4 C#5 B4 A#4 C#5 D5!',
    'B4 F#4 G4 F#4 D4 E4 C#4 B3',
    'R_8 | R_2 F#3_2 B3_2 A3_2 | G3_4 F#3_2 E3_2 | D3_2 C#3_2 B2_4~ | B2_4 B3_4 | E3_4 D3_2 E3_2 | F#3_4 F#2_4 | B2_8'] },
  { name: 'Second manner, C minor, cantus firmus on top, florid middle, minims in the bass', tonic: 'C', mode: 'minor', cantus: 0, species: [1, 5, 2], voices: [
    'C5 G4 Ab4 G4 Eb4 F4 D4 C4',
    'R_4 C4_4~ | C4_4 Eb4_2 D4_2 | C4_6 Bb3_2 | C4_2 D4_2 Eb4_2 F4_2 | G4_4 G3_4 | C4_6 Bb3_2 | Ab3_4 G3_2 F3_2 | Eb3_8',
    'R R R C3 F2 F3 Eb3 D3 C3 Bb2 Ab2 G2 F2 G2 C3!'] },
  { name: 'Third manner, C major, cantus firmus in the bass', tonic: 'C', mode: 'major', cantus: 2, species: [5, 5, 1], voices: [
    'R_4 C5_4 | B4_6 C5_2 | D5_4 E5_2 F5_2 | G5_4 C5_4~ | C5_4 F5_4~ | F5_4 E5_2 D5_2 | C5_2 B4_2 A4_2 G4_2 | A4_4 B4_4 | C5_8',
    'R_8 | R_4 D4_4 | A3_6 A4_2 | G4_2 F4_2 E4_2 D4_2 | E4_4 D4_2 C4_2 | B3_4 G4_4~ | G4_4 C4_4 | F4_6 E4_1 D4_1 | E4_8',
    'C3 D3 F3 E3 A3 G3 E3 D3 C3'] },
  { name: 'Third manner, C major, cantus firmus in the middle', tonic: 'C', mode: 'major', cantus: 1, species: [5, 1, 5], voices: [
    'R_8 | R_4 G4_4 | C5_4 B4_2 A4_2 | G4_4 G5_4 | F5_2 E5_2 F5_2 D5_2 | G5_4 G4_4~ | G4_4 A4_4 | F4_6 G4_2 | E4_8',
    'C4 D4 F4 E4 A4 G4 E4 D4 C4',
    'R_4 C4_4~ | C4_4 B3_4 | A3_2 G3_2 A3_2 B3_2 | C4_2 D4_2 E4_4~ | E4_4 D4_4 | E4_6 D4_2 | C4_2 G3_2 C4_4~ | C4_2 B3_1 A3_1 B3_4 | C4_8'] },
  { name: 'Third manner, G major, cantus firmus on top', tonic: 'G', mode: 'major', cantus: 0, species: [1, 5, 5], voices: [
    'G4 A4 C5 B4 E5 D5 B4 A4 G4',
    'R_4 G4_4 | D4_2 C4_2 B3_2 A3_2 | G3_4 A3_4 | B3_4 R_2 G3_2 | C4_6 B3_2 | A3_4 D4_4 | G3_4 G4_4~ | G4_4 F#4_4 | G4_8',
    'R_8 | R_4 D3_4 | E3_6 F#3_2 | G3_2 A3_2 B3_4~ | B3_4 A3_2 G3_2 | F#3_2 E3_2 F#3_2 D3_2 | E3_6 D3_2 | C3_4 D3_4 | G3_8'] },
  { name: 'Third manner, B flat minor, cantus firmus in the bass', tonic: 'Bb', mode: 'minor', cantus: 2, species: [5, 5, 1], voices: [
    'R_8 | R_4 F4_4~ | F4_4 Eb4_4 | Db4_4 Eb4_2 F4_2 | Gb4_2 Ab4_2 Bb4_4~ | Bb4_2 F4_2 Bb4_4~ | Bb4_4 A4_4 | Bb4_8',
    'R_4 Bb3_4 | F4_2 Eb4_2 Db4_2 C4_2 | Db4_6 C4_2 | Bb3_4 Gb3_4~ | Gb3_4 Gb4_4 | F4_6 Db4_2 | Eb4_6 F4_1 Eb4_1 | Db4_8',
    'Bb3 Ab3 F3 Gb3 Eb3 Db3 C3 Bb2'] },
  { name: 'Third manner, B flat minor, cantus firmus in the middle', tonic: 'Bb', mode: 'minor', cantus: 1, species: [5, 1, 5], voices: [
    'R_4 F5_4~ | F5_2 Gb5_2 F5_2 Eb5_2 | Db5_2 C5_2 Bb4_4~ | Bb4_4 C5_2 Db5_2 | Eb5_4 C5_4 | Bb4_2 Ab4_2 Gb4_2 F4_2 | Eb4_4 F4_2 Eb4_2 | Db4_8',
    'Bb4 Ab4 F4 Gb4 Eb4 Db4 C4 Bb3',
    'R_8 | R_4 F3_4 | Bb3_6 Ab3_2 | Gb3_2 F3_2 Eb3_4~ | Eb3_2 Db3_2 Eb3_2 F3_2 | Gb3_4 Bb3_4~ | Bb3_4 A3_4 | Bb3_8'] },
  { name: 'Third manner, F minor, cantus firmus on top', tonic: 'F', mode: 'minor', cantus: 0, species: [1, 5, 5], voices: [
    'F5 Eb5 C5 Db5 Bb4 Ab4 G4 F4',
    'R_2 F4_2 G4_2 Ab4_2 | G4_4 Bb4_4~ | Bb4_4 Ab4_2 G4_2 | F4_4 Db4_4 | Eb4_6 Db4_1 Eb4_1 | F4_2 C4_2 F4_4~ | F4_2 G4_2 E4_4 | F4_8',
    'R_8 | R_4 G3_4 | Ab3_2 Bb3_2 C4_4~ | C4_2 F3_2 Bb3_2 Ab3_2 | G3_2 F3_2 Eb3_4~ | Eb3_4 Db3_2 C3_2 | Bb2_4 C3_4 | F3_8'] },
  { name: 'Combinations, first manner, G major, florid in the middle, cantus firmus on top', tonic: 'G', mode: 'major', cantus: 0, species: [1, 5, 1], voices: [
    'G4 A4 B4 G4 E4 F#4 G4 D5 B4 G4 A4 G4',
    'R_4 G4_4~ | G4_4 F#4_2 E4_2 | D4_2 E4_2 D4_4~ | D4_2 C4_2 B3_2 A3_2 | G3_2 E3_2 E4_4~ | E4_4 D#4_4 | E4_2 D4_2 C4_2 B3_2 | A3_4 A4_4~ | A4_4 G4_4 | R_2 B3_2 E4_4~ | E4_4 D4_2 C4_2 | B3_8',
    'G3 D3 G2 B2 C3 B2 E3 F#3 G3 G3 F#3 G3'] },
  { name: 'Combinations, second manner, D minor, minims on top, cantus firmus in the middle, florid bass', tonic: 'D', mode: 'minor', cantus: 1, species: [2, 1, 5], voices: [
    'R R R D5 C5 A4 F4 G4 Bb4 C5 A4 D5~ D5 C#5 D5!',
    'D4 F4 E4 D4 G4 F4 E4 D4',
    'R_4 D4_4~ | D4_2 D3_2 F3_2 G3_2 | A3_2 Bb3_2 C4_4~ | C4_4 Bb3_2 A3_2 | G3_2 F3_2 E3_2 C3_2 | D3_2 E3_2 F3_2 G3_2 | A3_4 A2_4 | D3_8'] },
  { name: 'Combinations, second manner, F major, minims on top, florid middle, cantus firmus in the bass', tonic: 'F', mode: 'major', cantus: 2, species: [2, 5, 1], voices: [
    'R R R G5 F5 D5 E5 A4 F5 D5 G5 A5 G5 D5 C#5 E5 D5 Bb4 D5 G5 E5 C5 D5 E5 F5 C5 Bb4 G4 A4!',
    'R_4 C5_4~ | C5_2 D5_2 C5_2 G4_2 | A4_6 B4_2 | C5_2 D5_2 C5_2 Bb4_2 | A4_4 F4_4~ | F4_4 E4_4 | D4_2 E4_2 F4_2 G4_2 | A4_6 G4_2 | F4_2 E4_2 D4_2 C4_2 | Bb3_4 Bb4_4~ | Bb4_2 C5_2 A4_4~ | A4_4 G4_4 | C4_2 D4_1 E4_1 F4_4~ | F4_4 E4_4 | F4_8',
    'F4 E4 D4 C4 D4 C4 Bb3 A3 Bb3 G3 C4 Bb3 A3 G3 F3'] },
  { name: 'Combinations, third manner, A minor, cantus firmus in the middle', tonic: 'A', mode: 'minor', cantus: 1, species: [5, 1, 5], voices: [
    'R_8 | R_2 E4_2 E5_4~ | E5_4 A4_4~ | A4_4 A5_4~ | A5_4 G5_2 F5_2 | E5_4 C5_4 | R_2 A4_2 B4_4~ | B4_2 E4_2 A4_4~ | A4_4 G#4_4 | A4_8',
    'A3 B3 C4 F4 D4 E4 D4 C4 B3 A3',
    'R_2 A2_2 A3_4~ | A3_4 G#3_4 | A3_2 G3_2 F3_2 E3_2 | D3_2 E3_2 D3_2 C3_2 | B2_4 B3_4 | C4_2 B3_2 A3_2 G3_2 | F3_4 D3_4 | E3_6 C3_1 D3_1 | E3_8 | A2_8'] },
];

/** First species, four voices (p. 44, PDF 48): the complete example (cantus firmus in the bass) and a second one in B flat. */
export const FOUR_SPECIES1: readonly DuboisChorale[] = [
  { name: 'C major, cantus firmus in the bass', tonic: 'C', mode: 'major', cantus: 3, voices: [
    'G4 B4 C5 A4 C5 C5 B4 D5 G4 A4 C5 B4 C5',
    'E4 F4 E4 C4 G4 F#4 G4 D4 E4 C4 C4 F4 E4',
    'G3 F3 G3 A3 G3 C4 D4 A3 C4 A3 G3 D4 G3',
    'C3 D3 C3 F3 E3 A3 G3 F3 E3 F3 E3 D3 C3'] },
  { name: 'B flat major, cantus firmus in the tenor', tonic: 'Bb', mode: 'major', cantus: 2, voices: [
    'Bb4 A4 Bb4 C5 D5 Eb5 F5 C5 Bb4 C5 D5 F5 F4',
    'D4 F4 Eb4 G4 A4 Bb4 D4 G4 G4 A4 G4 F4 D4',
    'Bb3 C4 Bb3 Eb4 D4 G4 F4 Eb4 D4 Eb4 D4 C4 Bb3',
    'Bb3 F3 G3 Eb3 F3 Eb3 Bb2 Eb3 G3 C3 Bb2 A2 Bb2'] },
];

/**
 * Second species, four voices (pp. 45-47, PDF 49-51): twelve combinations, the cantus firmus three times in each voice and the
 * minims in each of the other three ("R" an opening minim rest, "~" a tie, "!" the last semibreve).
 */
export const FOUR_SPECIES2: readonly DuboisChorale[] = [
  { name: 'A minor, minims in the soprano, cantus firmus in the bass', tonic: 'A', mode: 'minor', cantus: 3, species: [2, 1, 1, 1], voices: [
    'R C5 B4 A4 G#4 E4 A4 B4 C5 E5 G5 F5 E5 C5 D5 E5 F5 D5 C5 G4 A4 B4 C5 E4 F#4 G#4 A4!',
    'A4 F4 E4 E4 A4 G4 G4 F4 A3 C4 F4 E4 D4 C4',
    'E4 D4 B3 A3 E4 D4 C4 A3 F3 G3 D4 G3 D3 E3',
    'A2 D3 E3 C3 A2 B2 C3 F3 D3 E3 D3 C3 B2 A2'] },
  { name: 'B minor, minims in the alto, cantus firmus in the bass', tonic: 'B', mode: 'minor', cantus: 3, species: [1, 2, 1, 1], voices: [
    'B4 C#5 F#4 B4 D5 E5 F#5 D5 E5 D5 G5 F#5 A#4 B4',
    'R F#4 G4 E4 C#4 A#3 F#4 E4 D4 D5 C#5 B4 A4 F#4 G4 A4 G4 B4 A4 F#4 G4 A4 B4 B3 C#4 E4 D4!',
    'D4 C#4 A#3 B3 F#4 E4 A3 B3 B3 D4 B3 B3 E3 F#3',
    'B2 E3 F#3 D3 B2 C#3 D3 G3 E3 F#3 E3 D3 C#3 B2'] },
  { name: 'A minor, minims in the tenor, cantus firmus in the bass', tonic: 'A', mode: 'minor', cantus: 3, species: [1, 1, 2, 1], voices: [
    'A4 A4 G#4 A4 C5 D5 E5 C5 D5 B4 D5 A4 B4 C5',
    'E4 F4 E4 A3 A4 G4 G4 F4 F4 E4 F4 E4 G#4 A4',
    'R E4 D4 C4 B3 E3 E4 D4 C4 E3 G3 F3 E3 C4 A3 C4 B3 A3 G#3 E3 A3 B3 C4 E4 D4 B3 E4!',
    'A2 D3 E3 C3 A2 B2 C3 F3 D3 E3 D3 C3 B2 A2'] },
  { name: 'B minor, minims in the bass, cantus firmus in the tenor', tonic: 'B', mode: 'minor', cantus: 2, species: [1, 1, 1, 2], voices: [
    'B4 A#4 C#5 D5 E5 F#5 F#4 D5 E5 A4 E5 B4 C#5 F#4',
    'D4 C#4 C#4 B3 B4 A#4 B4 B4 C#5 D5 B4 G4 F#4 D4',
    'B3 E4 F#4 D4 B3 C#4 D4 G4 E4 F#4 E4 D4 C#4 B3',
    'R B2 C#3 B2 A#2 F#2 B2 A2 G2 G3 F#3 E3 D3 C#3 B2 B3 A3 G3 F#3 D3 G3 F#3 G3 B3~ B3 A#3 B3!'] },
  { name: 'A minor, minims in the soprano, cantus firmus in the tenor', tonic: 'A', mode: 'minor', cantus: 2, species: [2, 1, 1, 1], voices: [
    'R E4 F4 G4 A4 B4 C5 D5 E5 F5 G5 A5 G5 E5 D5 C5 B4 A4 G4 E4 A4 B4 C5 D5 E5 D5 C5!',
    'C4 A3 C4 G3 C4 D4 E4 A3 B3 C4 A3 A4 G#4 A4',
    'A3 D4 E4 C4 A3 B3 C4 F4 D4 E4 D4 C4 B3 A3',
    'A3 F3 C3 E3 C3 G2 C3 D3 G3 E3 F3 A3 E3 A2'] },
  { name: 'A minor, minims in the alto, cantus firmus in the tenor', tonic: 'A', mode: 'minor', cantus: 2, species: [1, 2, 1, 1], voices: [
    'C5 G5 B4 A4 D5 G4 C5 A4 D5 C5 G5 F5 E5 C5',
    'R A4 G4 F4 G4 E4 F4 G4 A4 D4 E4 F4 E4 D4 C4 C5 B4 A4 G4 A4 B4 G4 C5 A4~ A4 G#4 A4!',
    'A3 D4 E4 C4 A3 B3 C4 F4 D4 E4 D4 C4 B3 A3',
    'A3 B3 G3 A3 F3 E3 A2 A2 G2 C3 B2 A2 E3 A3'] },
  { name: 'A minor, minims in the tenor, cantus firmus in the alto', tonic: 'A', mode: 'minor', cantus: 1, species: [1, 1, 2, 1], voices: [
    'C5 D5 C5 A4 D5 E5 C5 A4 D5 G4 A4 A4 B4 C5',
    'A3 D4 E4 C4 A3 B3 C4 F4 D4 E4 D4 C4 B3 A3',
    'R A3 B3 A3 G3 G4 F4 E4 F4 A4 G4 F4 E4 D4 C4 B3 A3 B3 C4 B3 A3 G#3 A3 E4 E3 F3 E3!',
    'A2 G2 C3 F2 F3 E3 A2 A3 F3 E3 F3 A2 G#2 A2'] },
  { name: 'B minor, minims in the bass, cantus firmus in the alto', tonic: 'B', mode: 'minor', cantus: 1, species: [1, 1, 1, 2], voices: [
    'D5 C#5 A4 A5 G5 F#5 D5 B4 A4 A4 B4 F#4 F#4 D5',
    'B3 E4 F#4 D4 B3 C#4 D4 G4 E4 F#4 E4 D4 C#4 B3',
    'B3 C#4 D4 A3 E4 F#4 F#3 E3 A3 C#4 B3 B3 A#3 B3',
    'R B3 A3 G3 F#3 E3 F#3 D3 E3 G3 A3 A2 B2 D3 E3 D3 C#3 B2 A2 F#2 G2 A2 B2 D3 F#3 F#2 B2!'] },
  { name: 'B minor, minims in the soprano, cantus firmus in the alto', tonic: 'B', mode: 'minor', cantus: 1, species: [2, 1, 1, 1], voices: [
    'R F#5 G5 E5 D5 C#5 B4 A4 G4 F#4 E4 F#4 G4 A4 B4 D5 C#5 B4 A4 F#4 G4 A4 G4 G5 F#5 E5 D5!',
    'B3 E4 F#4 D4 B3 C#4 D4 G4 E4 F#4 E4 D4 C#4 B3',
    'B3 B3 A#3 B3 E4 A3 G3 D3 A3 F#3 C#4 B3 F#4 F#3',
    'B3 G3 F#3 G3 G2 A2 B2 G2 A2 D3 E3 B2 A#2 B2'] },
  { name: 'A minor, minims in the alto, cantus firmus in the soprano', tonic: 'A', mode: 'minor', cantus: 0, species: [1, 2, 1, 1], voices: [
    'A4 D5 E5 C5 A4 B4 C5 F5 D5 E5 D5 C5 B4 A4',
    'R E4 A3 A4 G4 F4 E4 D4 E4 F4 G4 F4 E4 G4 F4 G4 A4 D5 C5 E4 F#4 G#4 A4 A3 B3 E4 C4!',
    'C4 D4 B3 C4 C4 D4 C4 A3 F3 G3 D4 E4 G#3 A3',
    'A2 F2 G2 A2 A3 G3 C3 D3 A3 E3 B2 C3 E3 A2'] },
  { name: 'B minor, minims in the tenor, cantus firmus in the soprano', tonic: 'B', mode: 'minor', cantus: 0, species: [1, 1, 2, 1], voices: [
    'B4 E5 F#5 D5 B4 C#5 D5 G5 E5 F#5 E5 D5 C#5 B4',
    'B4 A4 F#4 A4 D4 F#4 F#4 E4 B4 A4 B4 B3 C#4 F#4',
    'R F#4 E4 D4 C#4 B3 A3 G3 F#3 G#3 A#3 C#4 B3 A3 G3 A3 B3 C#4 D4 C#4 B3 E4 F#4 F#3 F#4 E4 D4!',
    'B2 C#3 A2 F#2 B2 F#2 B2 E3 G3 D3 G2 B2 A#2 B2'] },
  { name: 'A minor, minims in the bass, cantus firmus in the soprano', tonic: 'A', mode: 'minor', cantus: 0, species: [1, 1, 1, 2], voices: [
    'A4 D5 E5 C5 A4 B4 C5 F5 D5 E5 D5 C5 B4 A4',
    'E4 G4 E4 G4 C4 G4 F4 A4 F4 E4 F4 C4 E4 C4',
    'C4 B3 G3 E3 E4 D4 C4 D4 A3 C4 A3 E4 B3 E3',
    'R A2 B2 G2 C3 B2 C3 D3 C3 C4 B3 G3 A3 G3 F3 E3 F3 D3 C3 A2 F3 G3 A3 A2~ A2 G#2 A2!'] },
];

/** Third species, four voices (pp. 48-49, PDF 52-53): "some combinations", seven examples. */
export const FOUR_SPECIES3: readonly DuboisChorale[] = [
  { name: 'C minor, crotchets in the soprano, cantus firmus in the bass', tonic: 'C', mode: 'minor', cantus: 3, species: [3, 1, 1, 1], voices: [
    'R C5 D5 C5 B4 C5 D5 Eb5 F5 F4 F5 Eb5 D5 Eb5 D5 C5 D5 C5 Bb4 Ab4 G4 F4 G4 Eb4 Eb5 D5 C5 Bb4 Ab4 G4 Ab4 F4 G4 Ab4 G4 G5 F5 Eb5 F5 D5 Eb5!',
    'G4 G4 F4 Ab4 F4 Eb4 G4 F4 C5 D5 G4',
    'Eb4 D4 C4 F4 D4 Bb3 C4 C4 G3 B3 C4',
    'C3 G2 Ab2 F2 Bb2 Eb3 C3 F3 Eb3 D3 C3'] },
  { name: 'D minor, crotchets in the alto, cantus firmus in the bass', tonic: 'D', mode: 'minor', cantus: 3, species: [1, 3, 1, 1], voices: [
    'A4 C#5 D5 D5 C5 A4 F5 E5 A4 C#5 D5',
    'R D4 C#4 D4 E4 F4 G4 A4 D4 C4 D4 Bb3 Bb4 A4 G4 F4 E4 F4 E4 D4 C4 C5 D5 C5 Bb4 F4 Bb4 A4 G4 A4 Bb4 C5 D5 D4 C#4 D4 G4 F4 G4 E4 F4!',
    'F3 A3 F3 G3 G3 A3 D4 Bb3 A3 G3 A3',
    'D3 A2 Bb2 G2 C3 F3 D3 G3 F3 E3 D3'] },
  { name: 'D minor, crotchets in the tenor, cantus firmus in the bass', tonic: 'D', mode: 'minor', cantus: 3, species: [1, 1, 3, 1], voices: [
    'D5 C#5 D5 D5 C5 C5 Bb4 Bb4 D5 E5 F5',
    'F4 E4 D4 G4 E4 C4 D4 E4 F4 G4 F4',
    'R A3 F3 G3 A3 Bb3 A3 G3 F3 D3 D4 C4 Bb3 C4 Bb3 A3 G3 A3 Bb3 C4 A3 G3 A3 C4 F4 F3 G3 A3 Bb3 A3 Bb3 G3 A3 Bb3 A3 D4 G3 A3 B3 C#4 D4!',
    'D3 A2 Bb2 G2 C3 F3 D3 G3 F3 E3 D3'] },
  { name: 'B flat major, crotchets in the soprano, cantus firmus in the bass', tonic: 'Bb', mode: 'major', cantus: 3, species: [3, 1, 1, 1], voices: [
    'R Bb4 C5 D5 Eb5 F5 G5 Eb5 F5 G5 F5 Eb5 D5 C5 Bb4 G4 A4 Bb4 C5 A4 G4 F4 Eb4 D4 Eb4 F4 G4 A4 Bb4 C5 D5 F5 Eb5 D5 Eb5 C5 D5!',
    'F4 Bb4 F4 G4 F4 C5 C4 Bb3 C4 F4',
    'F4 Eb4 C4 D4 C4 C4 G3 F3 A3 Bb3',
    'Bb3 G3 A3 Bb3 F3 Eb3 C3 D3 C3 Bb2'] },
  { name: 'F major, crotchets in the alto, cantus firmus in the tenor', tonic: 'F', mode: 'major', cantus: 2, species: [1, 3, 1, 1], voices: [
    'F5 G5 A5 F5 G5 D5 E5 F5 G5 C5',
    'R C5 Bb4 A4 G4 F4 E4 D4 C4 Bb3 A3 G3 A3 Bb3 C4 D4 E4 F4 G4 A4 Bb4 A4 G4 A4 Bb4 C5 Bb4 G4 F4 E4 D4 D5 C5 G4 C5 Bb4 A4!',
    'F4 D4 E4 F4 C4 Bb3 G3 A3 G3 F3',
    'F3 Bb2 C3 F3 E3 G3 G2 D3 E3 F3'] },
  { name: 'B flat major, crotchets in the tenor, cantus firmus in the alto', tonic: 'Bb', mode: 'major', cantus: 1, species: [1, 1, 3, 1], voices: [
    'Bb4 D5 C5 F5 A4 Bb4 C5 Bb4 F4 D4',
    'Bb4 G4 A4 Bb4 F4 Eb4 C4 D4 C4 Bb3',
    'R F3 G3 A3 Bb3 C4 D4 Eb4 F4 G4 F4 Eb4 D4 C4 Bb3 C4 D4 F4 D4 C4 Bb3 A3 G3 F3 Eb3 F3 G3 A3 Bb3 D4 C4 Bb3 A3 Bb3 A3 G3 F3!',
    'Bb2 Bb2 A2 D3 F3 G3 G3 G2 A2 Bb2'] },
  { name: 'F major, crotchets in the bass, cantus firmus in the soprano', tonic: 'F', mode: 'major', cantus: 0, species: [1, 1, 1, 3], voices: [
    'F5 D5 E5 F5 C5 Bb4 G4 A4 G4 F4',
    'F4 F4 Bb3 Bb4 A4 G4 G3 C4 E4 C4',
    'F4 A4 G4 F4 E4 D4 C4 E4 C4 A3',
    'R F3 A3 G3 F3 E3 F3 D3 G3 G2 A2 G2 D3 C3 D3 Bb2 C3 D3 E3 F3 G3 A3 G3 F3 E3 D3 C3 Bb2 A2 G2 A2 Bb2 C3 D3 E3 C3 F3!'] },
];

/**
 * Fourth species, four voices (pp. 50-52, PDF 54-56): "some combinations", eight of the ten examples. The other two let a voice in
 * semibreves write two minims in a bar (rule 2, "in difficult cases"), which the app does not write (their notes are in rule-check.md).
 */
export const FOUR_SPECIES4: readonly DuboisChorale[] = [
  { name: 'G major, syncopes in the soprano, cantus firmus in the tenor', tonic: 'G', mode: 'major', cantus: 2, species: [4, 1, 1, 1], voices: [
    'R B4~ B4 A4~ A4 A5~ A5 G5~ G5 D5~ D5 C5~ C5 B4~ B4 A4~ A4 A5~ A5 G5~ G5 E5~ E5 D5~ D5 B4~ B4 A4~ A4 G4~ G4 F#4 G4!',
    'G4 E4 D4 B3 D4 G3 G4 E4 F#4 E4 E4 F#4 G4 E4 D4 D4 B3',
    'G3 C4 A3 D4 B3 E4 D4 C#4 D4 B3 C4 A3 B3 C4 B3 A3 G3',
    'G3 A3 F#3 G3 G3 E3 G3 A3 D3 E3 C3 D3 G3 C3 D3 D3 G2'] },
  { name: 'D major, syncopes in the soprano, cantus firmus in the bass', tonic: 'D', mode: 'major', cantus: 3, species: [4, 1, 1, 1], voices: [
    'R F#5~ F#5 E5~ E5 D5~ D5 A5~ A5 G5~ G5 B4~ B4 A4~ A4 D5~ D5 C#5 D5!',
    'A4 G4 B4 A4 B4 B3 E4 F#4 G4 F#4',
    'A3 C#4 B3 F#4 D4 E4 C#4 D4 E4 A3',
    'D3 E3 G3 F#3 B3 G3 A3 F#3 E3 D3'] },
  { name: 'A major, syncopes in the alto, cantus firmus in the tenor', tonic: 'A', mode: 'major', cantus: 2, species: [1, 4, 1, 1], voices: [
    'A4 E5 F#5 A5 F#5 G#5 E5 F#5 B4 C#5',
    'R E4~ E4 B4~ B4 A4~ A4 C#5~ C#5 B4~ B4 G#4~ G#4 A4~ A4 F#4~ F#4 E4 C#4!',
    'A3 B3 D4 C#4 F#4 D4 E4 C#4 B3 A3',
    'A2 G#2 F#2 F#3 D3 B2 C#3 F#2 G#2 A2'] },
  { name: 'D major, syncopes in the tenor, cantus firmus in the alto', tonic: 'D', mode: 'major', cantus: 1, species: [1, 1, 4, 1], voices: [
    'A4 A5 C#5 F#5 F#4 D5 D5 C#5 E5 F#5',
    'D4 E4 G4 F#4 B4 G4 A4 F#4 E4 D4',
    'R D4~ D4 C#4~ C#4 E4~ E4 D4~ D4 D3~ D3 G3~ G3 F#3~ F#3 A3~ A3 B3 A3!',
    'D3 A2 E3 B2 B3 B2 D3 A2 C#3 D3'] },
  { name: 'A major, syncopes in the bass, cantus firmus in the soprano', tonic: 'A', mode: 'major', cantus: 0, species: [1, 1, 1, 4], voices: [
    'A4 B4 D5 C#5 F#5 D5 E5 C#5 B4 A4',
    'E4 E4 A4 G#4 F#4 B4 E4 F#4 B3 E4',
    'C#4 B3 A3 C#4 A3 B3 C#4 A3 D4 C#4',
    'R A3~ A3 G#3~ G#3 F#3~ F#3 E3~ E3 D3~ D3 B2~ B2 A2~ A2 A3~ A3 G#3 A3!'] },
  { name: 'D minor, syncopes in the soprano, cantus firmus in the bass', tonic: 'D', mode: 'minor', cantus: 3, species: [4, 1, 1, 1], voices: [
    'R A4~ A4 F4~ F4 E4~ E4 E5~ E5 D5~ D5 A5~ A5 G5~ G5 F5~ F5 E5 D5!',
    'D4 F4 Bb4 G4 A4 F4 E4 A4 A3 F4',
    'D4 C4 Bb3 C4 A3 D4 C#4 D4 A4 A3',
    'D3 A3 G3 E3 F3 D3 E3 D3 C#3 D3'] },
  { name: 'C minor, syncopes in the alto, cantus firmus in the tenor', tonic: 'C', mode: 'minor', cantus: 2, species: [1, 4, 1, 1], voices: [
    'G5 Eb5 C5 B4 C5 F4 G4 G4 D5 C5',
    'R C5~ C5 Bb4~ Bb4 Ab4~ Ab4 G4~ G4 Ab4~ Ab4 C5~ C5 B4 C5 G4~ G4 F4 Eb4!',
    'C4 G4 F4 D4 Eb4 C4 D4 C4 B3 C4',
    'C3 Eb3 F3 G3 C3 Ab3 G3 Eb3 G2 C3'] },
  { name: 'D minor, syncopes in the tenor, cantus firmus in the alto', tonic: 'D', mode: 'minor', cantus: 1, species: [1, 1, 4, 1], voices: [
    'F5 D5 G5 C5 A4 G4 A4 D5 A4 F4',
    'D4 A4 G4 E4 F4 D4 E4 D4 C#4 D4',
    'R A3~ A3 D4~ D4 Bb3~ Bb3 A3~ A3 D3~ D3 D4 C4 A3~ A3 F3~ F3 E3 D3!',
    'D3 F3 Bb2 C3 F3 Bb2 C3 F2 A2 D3'] },
];

/**
 * Mixtures in four voices (p. 54, PDF 58): semibreves, minims, crotchets and syncopes, one part each.
 */
export const FOUR_MIXED: readonly DuboisChorale[] = [
  { name: 'Combination, C major, syncopes on top, cantus firmus in the bass', tonic: 'C', mode: 'major', cantus: 3, species: [4, 3, 2, 1], voices: [
    'R G5~ G5 E5~ E5 D5~ D5 G5~ G5 G4~ G4 F#4 G4 G5~ G5 C5~ C5 D5~ D5 C5~ C5 B4 C5!',
    'R G4 E4 G4 C5 D5 C5 B4 A4 G4 F4 E4 D4 D5 C5 B4 C5 G4 C5 B4 A4 B4 C5 A4 B4 C5 D5 B4 G4 F4 E4 G4 A4 B4 A4 D4 E4 F4 G4 C4 F4 G4 F4 D4 E4!',
    'R R R G3 A3 D4 B3 D4 G4 E4 C4 A3 D4 B3 C4 G4 F4 D4 G4 G3 A3 D4 G3!',
    'C3 E3 F3 G3 E3 A3 G3 E3 F3 E3 D3 C3'] },
  { name: 'E flat minor, crotchets on top, cantus firmus in the bass', tonic: 'Eb', mode: 'minor', cantus: 3, species: [3, 4, 2, 1], voices: [
    'R Eb5 Db5 Cb5 Bb4 Ab4 Gb4 F4 Eb4 Gb4 Ab4 Gb4 F4 Gb4 Ab4 F4 Bb4 Cb5 Db5 Eb5 Db5 Eb5 F5 Gb5 Ab5 Eb5 F5 Eb5 D5 C5 Db5 F5 Gb5!',
    'R Bb3~ Bb3 Bb4~ Bb4 Ab4~ Ab4 F4~ F4 Bb4~ Bb4 Gb4~ Gb4 F4~ F4 Ab4 Gb4!',
    'R R R Bb3 Cb4 Eb4 Ab3 Db4 Db3 F3 Gb3 Db4 Eb4 Cb4 Ab3 F3 Bb3!',
    'Eb3 Db3 Cb3 Db3 Bb2 Bb3 Ab3 F3 Eb3'] },
  { name: 'B flat minor, syncopes on top, cantus firmus in the tenor', tonic: 'Bb', mode: 'minor', cantus: 2, species: [4, 3, 1, 2], voices: [
    'R R R C5~ C5 Eb5~ Eb5 C5~ C5 F5~ F5 Bb4~ Bb4 Gb5~ Gb5 F5 Db5!',
    'R Bb3 Db4 Bb3 C4 F4 Eb4 Db4 C4 C5 Bb4 C5 Ab4 Bb4 Ab4 Gb4 Ab4 Ab3 Bb3 C4 Db4 Eb4 F4 Bb4 Gb4 F4 Gb4 Bb4 A4 Bb4 C5 C4 F4!',
    'Bb3 Ab3 Gb3 Ab3 F3 F4 Eb4 C4 Bb3',
    'R Bb2 F2 F3 Eb3 Db3 C3 Ab2 Ab3 Gb3 F3 Db3 Gb3 Eb3 F3 A2 Bb2!'] },
  { name: 'E flat minor, minims on top, cantus firmus in the alto', tonic: 'Eb', mode: 'minor', cantus: 1, species: [2, 1, 3, 4], voices: [
    'R Bb4 F4 Gb4 Eb4 Ab4 Bb4 Db5 Gb4 F4 Eb4 Bb4 Eb5 Eb4 Ab4 Bb4 Gb4!',
    'Eb4 Db4 Cb4 Db4 Bb3 Bb4 Ab4 F4 Eb4',
    'R Eb3 Gb3 Ab3 Bb3 Cb4 Bb3 Ab3 Gb3 Eb3 F3 Eb3 Db3 Db4 Bb3 Cb4 Db4 Eb4 Db4 Cb4 Bb3 Gb3 F3 Gb3 Ab3 Bb3 Cb4 Eb4 D4 Eb4 Db4 C4 Bb3!',
    'R R R Bb2~ Bb2 Ab2~ Ab2 Gb2~ Gb2 Gb3~ Gb3 Db3~ Db3 Cb3~ Cb3 Bb2 Eb3!'] },
  { name: 'C minor, cantus firmus on top, crotchets in the bass', tonic: 'C', mode: 'minor', cantus: 0, species: [1, 2, 4, 3], voices: [
    'C5 Bb4 Ab4 Bb4 G4 G5 F5 D5 C5',
    'R R R G4 C4 F4 Bb3 F4 Eb4 G4 Eb4 D4 C4 C5 Ab4 G4 Eb4!',
    'R G3~ G3 Eb4~ Eb4 D4~ D4 Bb3~ Bb3 C4~ C4 D4 F4 C4~ C4 B3 C4!',
    'R C3 Eb3 D3 Eb3 F3 G3 Eb3 F3 G3 F3 Eb3 D3 C3 D3 Bb3 Eb3 F3 Eb3 D3 C3 C4 Bb3 G3 Ab3 Bb3 Ab3 G3 F3 D3 G3 G2 C3!'] },
];

/**
 * Fifth species, four voices (pp. 55-58, PDF 59-62): one florid part, two, and three (the complete examples).
 */
export const FOUR_SPECIES5: readonly DuboisChorale[] = [
  { name: 'One florid part, A major, on top, cantus firmus in the bass', tonic: 'A', mode: 'major', cantus: 3, species: [5, 1, 1, 1], voices: [
    'R_4 E5_4~ | E5_4 B4_4 | C#5_4 D5_2 E5_2 | F#5_4 D5_4~ | D5_4 C#5_2 B4_2 | A4_2 B4_2 A4_2 G#4_2 | F#4_4 G#4_4 | A4_4 E5_4 | D5_2 C#5_2 D5_2 B4_2 | C#5_8',
    'A4 B4 E4 D4 E4 E4 D4 E4 G#4 A4',
    'C#4 E4 A4 A3 G#3 A3 B3 C#4 D4 E4',
    'A3 G#3 A3 F#3 E3 C#3 D3 C#3 B2 A2'] },
  { name: 'One florid part, F major, in the bass, cantus firmus in the tenor', tonic: 'F', mode: 'major', cantus: 2, species: [1, 1, 1, 5], voices: [
    'A5 G5 F5 F5 F4 C5 D5 C5 C5 A4',
    'C5 C5 A4 Bb4 C5 C4 F4 F4 G4 C4',
    'F4 E4 F4 D4 C4 A3 Bb3 A3 G3 F3',
    'R_2 F3_2 A3_2 F3_2 | C4_4 C3_4 | D3_2 F3_2 D3_2 C3_2 | Bb2_4 Bb3_4 | A3_2 G3_2 F3_4~ | F3_4 E3_4 | D3_2 C3_2 D3_2 E3_2 | F3_2 C3_2 F3_4~ | F3_4 E3_4 | F3_8'] },
  { name: 'One florid part, B flat major, in the tenor, cantus firmus in the alto', tonic: 'Bb', mode: 'major', cantus: 1, species: [1, 1, 5, 1], voices: [
    'D5 C5 F5 Eb5 C5 Bb4 C5 G4 F4 D4',
    'Bb4 A4 Bb4 G4 F4 D4 Eb4 D4 C4 Bb3',
    'R_4 F4_4 | Eb4_4 D4_2 C4_2 | Bb3_2 F3_2 Bb3_4~ | Bb3_4 C4_4 | A3_4 G3_2 A3_2 | Bb3_2 C4_2 Bb3_2 A3_2 | G3_4 F3_4 | G3_2 A3_2 Bb3_4~ | Bb3_4 A3_4 | Bb3_8',
    'Bb2 C3 D3 Eb3 F3 G3 C3 Bb2 F3 Bb2'] },
  { name: 'One florid part, E flat major, in the alto, cantus firmus on top', tonic: 'Eb', mode: 'major', cantus: 0, species: [1, 5, 1, 1], voices: [
    'Eb5 D5 Eb5 C5 Bb4 G4 Ab4 G4 F4 Eb4',
    'R_4 Bb4_4~ | Bb4_2 C5_2 Bb4_2 Ab4_2 | G4_2 F4_2 Eb4_4~ | Eb4_4 F4_2 Eb4_2 | D4_2 C4_2 D4_2 Bb3_2 | C4_4 G4_4~ | G4_4 F4_4~ | F4_2 G4_2 Eb4_4~ | Eb4_2 D4_1 C4_1 D4_4 | Eb4_8',
    'Eb4 F4 Eb4 Ab3 Bb3 Eb4 C4 Bb3 F3 G3',
    'Eb3 Bb2 C3 F3 G3 Eb3 F3 Bb2 Bb2 Eb3'] },
  { name: 'Two florid parts, F major, soprano and tenor, cantus firmus in the bass', tonic: 'F', mode: 'major', cantus: 3, species: [5, 1, 5, 1], voices: [
    'R_8 | R_4 Bb4_4~ | Bb4_4 A4_2 G4_2 | A4_4 Bb4_4 | C5_2 D5_2 C5_2 Bb4_2 | A4_6 Bb4_2 | C5_4 F5_4~ | F5_2 E5_1 D5_1 E5_4 | F5_8',
    'F4 D4 F4 F4 E4 C4 C4 G4 A4',
    'R_2 F3_2 G3_2 A3_2 | Bb3_6 G3_2 | C4_4 D4_4~ | D4_2 C4_2 Bb3_2 D4_2 | G3_4 G4_4~ | G4_4 F4_4~ | F4_2 E4_2 D4_2 C4_2 | Bb3_6 G3_2 | C4_8',
    'F3 G3 F3 D3 C3 F3 A3 G3 F3'] },
  { name: 'Two florid parts, C major, alto and bass, cantus firmus in the tenor', tonic: 'C', mode: 'major', cantus: 2, species: [1, 5, 1, 5], voices: [
    'C5 G4 C5 F5 E5 C5 C5 D5 E5',
    'R_8 | R_2 D4_2 G4_2 F4_2 | E4_6 D4_2 | C4_4 C5_4~ | C5_4 B4_2 A4_2 | G4_4 A4_4~ | A4_4 C5_4~ | C5_4 B4_4 | C5_8',
    'C4 D4 C4 A3 G3 C4 E4 D4 C4',
    'R_4 C3_4~ | C3_4 B2_4~ | B2_2 C3_2 A2_4~ | A2_2 G2_2 A2_2 B2_2 | C3_4 D3_4 | E3_2 D3_2 C3_2 B2_2 | A2_4 A3_2 G3_2 | F3_2 D3_2 G3_2 G2_2 | C3_8'] },
  { name: 'Two florid parts, G major, soprano and tenor, cantus firmus in the alto', tonic: 'G', mode: 'major', cantus: 1, species: [5, 1, 5, 1], voices: [
    'R_2 D5_2 G5_4~ | G5_4 F#5_4 | G5_4 G4_4~ | G4_4 A4_2 G4_2 | F#4_2 D4_2 D5_4~ | D5_2 E5_2 F#5_2 G5_2 | E5_8~ | E5_2 A4_2 D5_2 C5_2 | B4_8',
    'G4 A4 G4 E4 D4 G4 B4 A4 G4',
    'R_8 | R_2 D3_2 D4_2 C4_2 | B3_2 G3_2 C4_4~ | C4_2 D4_2 C4_2 B3_2 | A3_4 B3_4~ | B3_2 C4_2 D4_4 | E4_2 F#4_2 G4_4~ | G4_4 F#4_4 | G4_8',
    'G3 D3 E3 C3 D3 B2 G2 D3 G3'] },
  { name: 'Two florid parts, D major, alto and bass, cantus firmus on top', tonic: 'D', mode: 'major', cantus: 0, species: [1, 5, 1, 5], voices: [
    'D5 E5 D5 B4 A4 D5 F#5 E5 D5',
    'R_4 D4_4 | A4_6 G4_2 | F#4_4 B3_4~ | B3_2 A3_2 B3_2 C#4_2 | D4_4 E4_4 | F#4_6 D4_2 | D5_2 C#5_2 B4_2 A4_2 | G4_2 B4_2 A4_2 G4_2 | F#4_8',
    'D4 C#4 D4 G3 A3 A3 B3 E4 A3',
    'R_8 | R_4 A2_4 | B2_4 C#3_2 D3_2 | E3_4 G3_4~ | G3_4 F#3_2 E3_2 | D3_4 C#3_4 | B2_4 D3_4~ | D3_4 C#3_4 | D3_8'] },
  { name: 'Three florid parts, C major, cantus firmus in the bass', tonic: 'C', mode: 'major', cantus: 3, species: [5, 5, 5, 1], voices: [
    'R_8 | R_4 A4_4~ | A4_2 B4_1 C5_1 D5_2 C5_2 | B4_4 G5_4~ | G5_2 E5_2 F5_4 | E5_4 B4_4~ | B4_4 A4_4 | R_2 G4_2 G5_4~ | G5_4 F5_4~ | F5_4 E5_4~ | E5_2 F5_2 D5_2 C5_2 | B4_2 C5_2 D5_4~ | D5_2 E5_2 C5_4~ | C5_4 B4_4 | C5_8',
    'R_4 E4_4~ | E4_2 C4_2 D4_2 E4_2 | F4_4 A4_4 | G4_2 A4_2 B4_4 | C5_8 | B4_4 E4_4 | F4_8~ | F4_4 E4_4 | R_2 D4_2 D5_4~ | D5_2 G4_2 C5_2 B4_2 | A4_8~ | A4_4 G4_2 D4_2 | G4_6 A4_1 G4_1 | F4_2 E4_2 F4_2 D4_2 | E4_8',
    'R_2 G3_2 C4_2 B3_2 | A3_8~ | A3_4 F4_4~ | F4_4 E4_2 D4_2 | C4_6 D4_2 | E4_2 F4_2 G4_2 B3_2 | C4_2 D4_2 C4_4~ | C4_4 B3_2 C4_2 | A3_4 B3_2 A3_2 | G3_4 G4_4~ | G4_4 F4_2 E4_2 | D4_2 C4_2 B3_4~ | B3_4 C4_4 | D4_4 D3_4 | G3_8',
    'C3 F3 D3 G3 A3 G3 F3 C3 D3 E3 F3 G3 E3 D3 C3'] },
  { name: 'Three florid parts, G major, cantus firmus in the tenor', tonic: 'G', mode: 'major', cantus: 2, species: [5, 5, 1, 5], voices: [
    'R_8 | R_8 | R_4 D5_4~ | D5_2 E5_2 D5_2 B4_2 | C5_8~ | C5_4 B4_4~ | B4_2 E4_2 A4_4 | G4_6 F#4_2 | E4_4 A4_4 | G4_8 | C5_4 G5_4~ | G5_4 F#5_4~ | F#5_2 G5_2 E5_4~ | E5_4 D5_2 C5_2 | B4_8',
    'R_4 G4_4~ | G4_2 E4_2 A4_2 G4_2 | F#4_8~ | F#4_4 G4_4~ | G4_4 A4_4~ | A4_2 D4_2 G4_2 F#4_2 | E4_8~ | E4_4 B3_4 | C4_4 D4_2 E4_2 | D4_4 G4_4~ | G4_2 F#4_2 G4_2 A4_2 | B4_6 A4_2 | G4_8~ | G4_4 F#4_4 | G4_8',
    'G3 C4 A3 D4 E4 D4 C4 G3 A3 B3 C4 D4 B3 A3 G3',
    'R_8 | R_4 A2_4 | D3_6 C3_2 | B2_4 B3_4~ | B3_4 A3_2 G3_2 | F#3_4 G3_4 | C3_6 D3_2 | E3_4 G3_4~ | G3_4 F#3_4~ | F#3_4 E3_2 D3_2 | E3_8 | B2_2 C3_2 D3_4 | E3_6 D3_2 | C3_4 D3_4 | G2_8'] },
  { name: 'Three florid parts, D major, cantus firmus in the alto', tonic: 'D', mode: 'major', cantus: 1, species: [5, 1, 5, 5], voices: [
    'R_4 D5_4~ | D5_4 C#5_2 D5_2 | E5_2 F#5_2 G5_4 | F#5_6 E5_2 | D5_8~ | D5_4 A4_4 | B4_4 C#5_4~ | C#5_2 D5_2 B4_4~ | B4_2 E5_2 C#5_2 B4_2 | A4_4 A5_4 | G5_6 F#5_2 | E5_4 A4_4~ | A4_4 B4_4 | G4_6 A4_1 G4_1 | F#4_8',
    'D4 G4 E4 A4 B4 A4 G4 D4 E4 F#4 G4 A4 F#4 E4 D4',
    'R_8 | R_4 E4_4 | B3_6 C#4_2 | D4_4 E4_4 | F#4_4 F#3_2 G3_2 | A3_6 B3_1 C#4_1 | D4_4 C#4_2 B3_2 | A3_4 G3_4~ | G3_4 E3_4 | A3_8 | D4_4 B3_4 | E4_8~ | E4_4 D4_2 C#4_2 | B3_4 E3_4 | A3_8',
    'R_2 D3_2 F#3_2 D3_2 | E3_6 F#3_2 | G3_4 G2_4 | D3_2 E3_2 D3_2 C#3_2 | B2_8 | F#2_4 F#3_4~ | F#3_4 E3_4 | F#3_4 G3_2 F#3_2 | E3_8~ | E3_4 D3_2 C#3_2 | B2_8 | C#3_6 B2_1 C#3_1 | D3_2 A2_2 D3_4~ | D3_4 C#3_4 | D3_8'] },
  { name: 'Three florid parts, A major, cantus firmus on top', tonic: 'A', mode: 'major', cantus: 0, species: [1, 5, 5, 5], voices: [
    'A4 D5 B4 E5 F#5 E5 D5 A4 B4 C#5 D5 E5 C#5 B4 A4',
    'R_4 E4_4 | A4_8~ | A4_4 G#4_4~ | G#4_2 F#4_1 E4_1 A4_2 B4_2 | C#5_4 B4_2 A4_2 | G#4_4 A4_4 | A3_4 B3_4 | E4_4 D4_4~ | D4_4 B3_4 | E4_6 F#4_1 G#4_1 | A4_4 G#4_4 | C#4_4 C#5_2 B4_2 | A4_6 G#4_2 | F#4_4 E4_2 D4_2 | C#4_8',
    'R_8 | R_4 A3_4 | B3_4 E3_4~ | E3_4 E4_2 D4_2 | C#4_4 D4_4 | B3_4 C#4_2 D4_1 E4_1 | F#4_4 F#3_2 G#3_2 | A3_6 F#3_2 | G#3_2 A3_2 G#3_4~ | G#3_4 C#4_4 | F#3_4 G#3_2 F#3_2 | E3_8 | F#3_2 G#3_2 A3_4~ | A3_4 G#3_4 | A3_8',
    'R_2 A2_2 A3_2 G#3_2 | F#3_6 E3_2 | D3_4 E3_2 D3_2 | C#3_2 D3_2 C#3_2 B2_2 | A2_4 D3_4~ | D3_4 C#3_4~ | C#3_2 D3_2 B2_4 | C#3_4 F#3_4~ | F#3_4 E3_2 D3_2 | C#3_8~ | C#3_4 B2_4~ | B2_2 C#3_2 A2_2 G#2_2 | A2_6 B2_1 C#3_1 | D3_4 E3_4 | A2_8'] },
];

/** An imitation (canon) of Dubois, second part of the treatise. Every bar here is a semibreve: his 4/2 bars are written as two. */
export interface DuboisCanon {
  readonly name: string;
  readonly tonic: string;
  readonly mode: 'major' | 'minor';
  /** The voices, the highest staff first, in the species 5 notation. */
  readonly voices: readonly string[];
  /** The interval of each answer in steps (one per follower); absent where the imitation is contrary, retrograde, interrupted or periodic. */
  readonly answers?: readonly number[];
  /** The voice with the given melody. */
  readonly cantus?: number;
  /** Absent: bars of a semibreve. */
  readonly metre?: '3/2' | '3/4';
}

export function duboisCanon(example: DuboisCanon): Exercise {
  const [interval = 0, ...others] = example.answers ?? [];
  return {
    tonality: key(parsePitchClass(example.tonic), example.mode),
    voices: example.voices.map((text, i) => (i === example.cantus ? cantusFirmus(parseEvents(eighths(text))) : counterpoint(5, parseEvents(eighths(text))))),
    source: { kind: 'generated', seed: 0 },
    // only a mark that this is a canon: his examples do not have the layout the app asks for
    canon: {
      interval, transposition: 'tonal', scale: 1, delay: 8, bars: 10, coda: 1, modulate: true,
      ...(others.length > 0 ? { more: others.map((answer, i) => ({ interval: answer, delay: 16 + 8 * i })) } : {}),
      ...(example.cantus === undefined ? {} : { cantus: 'bass' as const }),
      ...(example.metre ? { metre: example.metre } : {}),
    },
  };
}

/** Two voices (pp. 74-80, PDF 78-84). The examples in 3/2 are in `CANON_TRIPLE`. */
export const CANON_TWO: readonly DuboisCanon[] = [
  { name: 'Unison, G major (1)', tonic: 'G', mode: 'major', answers: [0], voices: [
    'R_8 | R_8 | G4_4 D5_4~ | D5_2 E5_2 D5_2 C5_2 | B4_6 A4_1 G4_1 | F#4_8 | G4_2 F#4_2 E4_4~ | E4_4 D#4_4 | E4_4 C5_2 B4_2 | A4_2 G4_2 F#4_2 E4_1 F#4_1 | G4_4 E4_4 | C5_6 C5_2 | B4_2 C5_1 D5_1 E5_4~ | E5_4 D5_2 C5_2 | B4_8 | A4_8 | G4_8',
    'G4_4 D5_4~ | D5_2 E5_2 D5_2 C5_2 | B4_6 A4_1 G4_1 | F#4_8 | G4_2 F#4_2 E4_4~ | E4_4 D#4_4 | E4_4 C5_2 B4_2 | A4_2 G4_2 F#4_2 E4_1 F#4_1 | G4_4 E4_4 | C5_6 C5_2 | B4_2 C5_1 D5_1 E5_4~ | E5_4 D5_4~ | D5_4 C5_2 B4_2 | A4_2 G4_2 F#4_4 | G4_2 D4_2 G4_4~ | G4_4 F#4_4 | G4_8'] },
  { name: 'Unison, A minor (2)', tonic: 'A', mode: 'minor', answers: [0], voices: [
    'R_4 A4_4 | E5_4 D5_4 | C5_8~ | C5_4 B4_4~ | B4_4 E4_4 | A4_4 B4_2 A4_2 | G#4_4 R_2 E4_2 | F4_8 | E4_4 E5_4 | A4_2 G4_2 A4_2 B4_2 | C5_4 G5_4~ | G5_4 F5_4 | E5_6 C5_2 | A4_4 B4_4 | C5_6 D5_2 | B4_8 | A4_8',
    'R_8 | R_8 | R_4 A4_4 | E5_4 D5_4 | C5_8~ | C5_4 B4_4~ | B4_4 E4_4 | A4_4 B4_2 A4_2 | G#4_4 R_2 E4_2 | F4_8 | E4_4 E5_4 | A4_2 G4_2 A4_2 B4_2 | C5_4 G5_4~ | G5_4 F5_4 | E5_4 A4_4~ | A4_4 G#4_4 | A4_8'] },
  { name: 'Second above, G major', tonic: 'G', mode: 'major', answers: [1], voices: [
    'R_8 | R_8 | R_4 A4_4 | C5_4 E5_4~ | E5_4 D5_2 C5_2 | B4_4 A4_4 | G4_8 | A4_4 D5_4 | C5_4 A4_4~ | A4_4 G4_2 A4_2 | B4_2 C5_2 D5_2 E5_2 | F#5_2 G5_2 A5_4~ | A5_2 D5_2 G5_4~ | G5_4 F#5_4 | G5_8',
    'R_4 G4_4 | B4_4 D5_4~ | D5_4 C5_2 B4_2 | A4_4 G4_4 | F#4_8 | G4_4 C5_4 | B4_4 G4_4~ | G4_4 F#4_2 G4_2 | A4_2 B4_2 C5_2 D5_2 | E5_2 F#5_2 G5_4~ | G5_4 F#5_2 E5_2 | D5_2 E5_2 D5_2 C5_2 | B4_8 | A4_8 | G4_8'] },
  { name: 'Third above, A major', tonic: 'A', mode: 'major', answers: [2], voices: [
    'R_8 | R_8 | R_4 C#5_4 | B4_4 C#5_4 | A4_4 G#4_2 A4_2 | B4_4 G#4_4 | A4_4 G#4_4 | F#4_4 G#4_4 | E4_8 | F#4_4 D4_4 | E4_2 F#4_2 E4_2 D4_2 | C#4_8',
    'R_4 A4_4 | G#4_4 A4_4 | F#4_4 E4_2 F#4_2 | G#4_4 E4_4 | F#4_4 E4_4 | D4_4 E4_4 | C#4_8 | D4_4 B3_4 | C#4_2 D4_2 C#4_2 B3_2 | A3_4 B3_4 | G#3_8 | A3_8'] },
  { name: 'Third below, E flat major', tonic: 'Eb', mode: 'major', answers: [-2], voices: [
    'R_2 Eb4_2 F4_2 G4_2 | Ab4_4 Bb4_4 | Ab4_4 Eb5_4 | R_2 F5_2 Eb5_2 D5_1 C5_1 | Bb4_4 Eb5_4~ | Eb5_2 D5_2 Eb5_2 C5_2 | D5_8 | Eb5_8',
    'R_8 | R_2 C4_2 D4_2 Eb4_2 | F4_4 G4_4 | F4_4 C5_4 | R_2 D5_2 C5_2 Bb4_1 Ab4_1 | G4_4 C5_4~ | C5_2 F4_2 Bb4_2 Ab4_2 | G4_2 F4_2 Eb4_4'] },
  { name: 'Fourth above, G major', tonic: 'G', mode: 'major', answers: [3], voices: [
    'R_8 | R_8 | R_4 C5_4 | G4_4 F#4_2 G4_2 | A4_8~ | A4_4 G4_4 | F#4_4 D4_2 E4_2 | F#4_4 A4_4 | G4_8~ | G4_4 F#4_4 | E4_2 D4_2 E4_2 C4_2 | C5_8~ | C5_8 | A4_4 B4_2 C5_2 | D5_2 D4_2 D5_4~ | D5_4 C5_4 | B4_8',
    'R_4 G4_4 | D4_4 C4_2 D4_2 | E4_8~ | E4_4 D4_4 | C4_4 A3_2 B3_2 | C4_4 E4_4 | D4_8~ | D4_4 C4_4 | B3_2 A3_2 B3_2 G3_2 | G4_8~ | G4_8 | E4_4 F#4_2 G4_2 | A4_2 A3_2 A4_4~ | A4_4 G4_4 | F#4_8 | D4_8 | G4_8'] },
  { name: 'Fifth above, C major', tonic: 'C', mode: 'major', answers: [4], voices: [
    'R_8 | R_4 G4_4 | A4_4 B4_4 | C5_2 B4_2 A4_4 | B4_4 C5_2 E5_2 | D5_2 C5_2 B4_2 G4_2 | A4_4 D5_4~ | D5_4 C5_4 | B4_8 | C5_8',
    'R_4 C4_4 | D4_4 E4_4 | F4_2 E4_2 D4_4 | E4_4 F4_2 A4_2 | G4_2 F4_2 E4_2 C4_2 | D4_4 G4_4~ | G4_4 F4_4 | E4_4 A4_4~ | A4_4 G4_4 | C4_8'] },
  { name: 'Fifth below, F sharp major', tonic: 'F#', mode: 'major', answers: [-4], voices: [
    'C#5_8 | A#4_4 F#4_4 | F#5_6 E#5_2 | D#5_4 F#5_4 | E#5_4 D#5_4 | C#5_8~ | C#5_4 A#4_4 | D#5_6 C#5_2 | B4_4 A#4_2 B4_2 | C#5_4 B4_4 | A#4_4 C#5_4 | F#5_6 E#5_2 | D#5_4 F#5_4~ | F#5_4 E#5_4 | F#5_8',
    'R_8 | F#4_8 | D#4_4 B3_4 | B4_6 A#4_2 | G#4_4 B4_4 | A#4_4 G#4_4 | F#4_8~ | F#4_4 D#4_4 | G#4_6 F#4_2 | E#4_4 D#4_2 E#4_2 | F#4_4 E#4_4 | D#4_4 F#4_4 | B4_6 A#4_2 | G#4_4 C#5_4 | F#4_8'] },
  { name: 'Sixth below, C major', tonic: 'C', mode: 'major', answers: [-5], voices: [
    'C5_4 F5_4 | E5_4 D5_4~ | D5_4 C5_4 | B4_4 D5_4 | G4_6 G5_2 | F5_2 G5_2 A5_4~ | A5_4 G5_4 | F5_4 E5_4 | D5_8 | R_2 C5_2 E5_4~ | E5_4 D5_4 | C5_4 B4_4 | A4_6 B4_2 | C5_2 B4_2 C5_2 D5_2 | E5_4 E4_4 | R_8 | R_2 E5_2 D5_2 E5_2 | F5_2 E5_2 D5_2 C5_2 | B4_4 D5_4 | C5_8 | R_4 D5_4 | G4_2 A4_1 B4_1 C5_4~ | C5_4 B4_4 | C5_8',
    'R_8 | R_8 | E4_4 A4_4 | G4_4 F4_4~ | F4_4 E4_4 | D4_4 F4_4 | B3_6 B4_2 | A4_2 B4_2 C5_4~ | C5_4 B4_4 | A4_4 G4_4 | F4_8 | R_2 E4_2 G4_4~ | G4_4 F4_4 | E4_4 D4_4 | C4_6 D4_2 | E4_2 D4_2 E4_2 F4_2 | G4_4 G3_4 | R_8 | R_2 G4_2 F4_2 G4_2 | A4_2 G4_2 F4_2 E4_2 | D4_4 F4_4~ | F4_4 E4_4 | D4_8 | C4_8'] },
  { name: 'Seventh above, E major', tonic: 'E', mode: 'major', answers: [6], voices: [
    'R_8 | R_8 | R_4 D#5_4 | C#5_4 D#5_4 | E5_8~ | E5_4 A4_4 | B4_4 A4_2 G#4_2 | F#4_4 E4_4 | F#4_8 | G#4_4 B4_4 | A4_4 B4_2 C#5_2 | B4_4 A4_4 | G#4_8',
    'R_4 E4_4 | D#4_4 E4_4 | F#4_8~ | F#4_4 B3_4 | C#4_4 B3_2 A3_2 | G#3_4 F#3_4 | G#3_8 | A3_4 C#4_4 | B3_4 C#4_2 D#4_2 | E4_4 D#4_4 | C#4_8 | D#4_8 | E4_8'] },
  { name: 'Seventh below, A major', tonic: 'A', mode: 'major', answers: [-6], voices: [
    'E5_2 D5_2 C#5_2 B4_2 | A4_8 | D5_2 C#5_2 B4_2 A4_2 | G#4_2 B4_2 E5_4~ | E5_4 D5_2 C#5_2 | B4_2 A4_2 G#4_4 | A4_8~ | A4_4 G#4_2 F#4_2 | G#4_2 A4_1 B4_1 C#5_4~ | C#5_4 B4_2 C#5_1 D5_1 | E5_8 | D5_2 C#5_2 B4_2 A4_2 | G#4_4 A4_4~ | A4_4 G#4_4 | A4_8',
    'R_8 | F#4_2 E4_2 D4_2 C#4_2 | B3_8 | E4_2 D4_2 C#4_2 B3_2 | A3_2 C#4_2 F#4_4~ | F#4_4 E4_2 D4_2 | C#4_2 B3_2 A3_4 | B3_8~ | B3_4 A3_2 G#3_2 | A3_2 B3_1 C#4_1 D4_4~ | D4_4 C#4_2 D4_1 E4_1 | F#4_8 | E4_2 D4_2 C#4_2 A3_2 | B3_8 | A3_8'] },
  { name: 'Octave below (printed in C sharp, here in C major)', tonic: 'C', mode: 'major', answers: [-7], voices: [
    'C5_4 G5_4 | E5_6 D5_2 | C5_4 G4_4 | A4_4 B4_2 D5_2 | C5_2 B4_1 A4_1 G4_2 F4_2 | E4_4 G4_4~ | G4_2 C4_2 C5_4~ | C5_4 B4_4 | C5_8',
    'R_8 | C4_4 G4_4 | E4_6 D4_2 | C4_4 G3_4 | A3_4 B3_2 D4_2 | C4_2 B3_1 A3_1 G3_2 F3_2 | E3_8 | C3_4 G3_4 | C3_8'] },
  { name: 'Contrary motion, C major', tonic: 'C', mode: 'major', voices: [
    'E5_4 C5_4 | B4_4 A4_2 B4_2 | C5_8 | D5_2 C5_2 B4_2 A4_2 | G4_4 G5_4 | F5_4 D5_4 | C5_4 F5_2 E5_2 | D5_2 C5_2 B4_2 D5_2 | G4_8 | F4_2 G4_2 A4_2 B4_2 | C5_2 D5_2 E5_2 F5_2 | G5_8~ | G5_4 C5_4~ | C5_4 B4_4 | C5_8',
    'R_8 | R_8 | C4_4 E4_4 | F4_4 G4_2 F4_2 | E4_8 | D4_2 E4_2 F4_2 G4_2 | A4_4 A3_4 | B3_4 D4_4 | E4_4 B3_2 C4_2 | D4_2 E4_2 F4_2 D4_2 | A4_8 | B4_2 A4_2 G4_2 F4_2 | E4_8 | D4_8 | C4_8'] },
  { name: 'Contrary motion, A minor', tonic: 'A', mode: 'minor', voices: [
    'R_4 A4_4 | E5_4 D5_4 | C5_4 B4_2 C5_1 D5_1 | E5_2 C5_2 B4_2 A4_2 | G4_4 A4_2 B4_2 | C5_4 D5_2 E5_2 | F5_4 G5_4 | R_2 C5_2 B4_2 C5_2 | D5_4 C5_2 A4_2 | G#4_8~ | G#4_2 E4_2 A4_4~ | A4_4 G#4_4 | A4_8',
    'R_8 | R_8 | R_4 G4_4 | C4_4 D4_4 | E4_4 F4_2 E4_1 D4_1 | C4_2 E4_2 F4_2 G4_2 | A4_4 G4_2 F4_2 | E4_4 D4_2 C4_2 | B3_4 A3_4 | R_2 E4_2 F4_2 E4_2 | D4_4 C4_4 | B3_8 | A3_8'] },
  { name: 'Contrary motion, C major (irregular, 1)', tonic: 'C', mode: 'major', voices: [
    'R_4 C5_4~ | C5_4 D5_4 | E5_2 D5_2 E5_2 F5_2 | G5_6 G4_2 | C5_6 B4_2 | A4_2 G4_2 F4_4 | E4_4 E5_2 D5_2 | C5_4 R_2 B4_2 | C5_6 D5_2 | E5_2 C5_2 B4_2 A4_2 | G4_2 A4_1 B4_1 C5_4~ | C5_4 B4_4 | C5_8',
    'R_8 | R_8 | R_4 C4_4~ | C4_4 B3_4 | A3_2 B3_2 A3_2 G3_2 | F3_6 F4_2 | C4_6 D4_2 | E4_2 F4_2 G4_4 | A4_4 A3_2 B3_2 | C4_4 R_2 D4_2 | E4_8 | D4_8 | C4_8'] },
  { name: 'Contrary motion, C major (irregular, 3)', tonic: 'C', mode: 'major', voices: [
    'R_4 G4_4 | C5_4 B4_4 | C5_4 E4_4 | G4_4 F#4_4 | G4_4 R_2 G4_2 | A4_4 B4_2 C5_1 D5_1 | E5_4 A4_4 | B4_4 C5_4 | G4_4 R_2 G4_2 | F4_4 G4_2 F4_2 | E4_2 F4_2 G4_2 A4_2 | B4_4 C5_4~ | C5_2 G4_2 C5_4~ | C5_4 B4_4 | C5_8',
    'R_8 | R_8 | R_4 C4_4 | G3_4 A3_4 | G3_4 E4_4 | C4_4 D4_4 | C4_4 R_2 C4_2 | B3_4 A3_2 G3_1 F3_1 | E3_4 B3_4 | A3_4 G3_4 | C4_4 R_2 C4_2 | D4_4 C4_2 D4_2 | E4_8 | D4_8 | C4_8'] },
  { name: 'Contrary motion, B minor (irregular, 4)', tonic: 'B', mode: 'minor', voices: [
    'R_4 B4_4 | C#5_4 D5_4 | C#5_8~ | C#5_4 F#4_4 | G4_2 F#4_2 G4_2 A4_2 | B4_8 | C#5_8 | D5_4 E5_2 F#5_2 | G5_4 G4_2 A4_2 | B4_8 | C#5_8 | F#5_8 | B4_8',
    'R_8 | R_8 | R_4 F#4_4 | E4_4 D4_4 | E4_8~ | E4_4 B4_4 | A4_2 B4_2 A4_2 G4_2 | F#4_8 | E4_8 | D4_4 C#4_2 B3_2 | A#3_4 A#4_4~ | A#4_2 G#4_2 A#4_4 | B4_8'] },
  { name: 'Retrograde contrary motion, bar by bar, C major', tonic: 'C', mode: 'major', voices: [
    'C5_4 B4_2 C5_2 | D5_4 E5_4 | A4_4 F5_2 D5_2 | C5_4 G4_4 | C5_8 | D5_4 B4_4 | D5_2 E5_2 F5_2 D5_2 | G5_4 C5_4~ | C5_4 B4_4 | C5_8',
    'R_8 | R_8 | C4_4 D4_4 | E4_2 F4_2 E4_4 | A4_4 E4_4 | D4_2 B3_2 G4_4 | F4_4 D4_4 | E4_8 | D4_8 | C4_8'] },
  { name: 'Retrograde contrary motion, bar by bar, B flat major', tonic: 'Bb', mode: 'major', voices: [
    'Bb4_8 | C5_4 D5_4 | F5_8 | A4_4 G4_2 A4_2 | Bb4_4 Eb5_4 | D5_2 C5_2 Bb4_4 | A4_4 G4_4 | A4_8 | Bb4_4 C5_2 D5_2 | C5_4 Eb5_4~ | Eb5_4 G5_4~ | G5_4 C5_4 | F5_4 Bb4_4~ | Bb4_4 A4_4 | Bb4_8',
    'R_8 | R_8 | D4_4 Eb4_4 | F4_8 | G4_2 A4_2 G4_4 | Bb3_8 | F4_4 Eb4_2 D4_2 | C4_4 F4_4 | G4_8 | A4_4 G4_4 | C4_4 Eb4_2 D4_2 | Eb4_4 F4_4 | D4_8 | C4_8 | Bb3_8'] },
  { name: 'Retrograde contrary motion, by periods (regular)', tonic: 'C', mode: 'major', voices: [
    'R_4 G4_4~ | G4_4 C5_4 | B4_2 C5_2 D5_2 E5_2 | F5_4 D5_4 | G5_4 B4_4 | C5_4 G4_4 | A4_2 C5_2 F5_4~ | F5_2 D5_2 G5_2 F5_2 | E5_2 D5_2 C5_4~ | C5_2 G4_2 C5_2 D5_1 C5_1 | B4_8 | C5_2 B4_2 C5_2 C4_2 | D4_4 G4_2 F4_2 | E4_8',
    'R_8 | R_8 | R_8 | R_8 | R_8 | R_4 E4_4 | F4_4 A3_4 | D4_4 B3_4 | C4_2 D4_2 E4_2 F4_2 | E4_4 A4_4~ | A4_4 G4_2 F4_2 | E4_4 C4_4~ | C4_4 B3_4 | C4_8'] },
  { name: 'Retrograde contrary motion, by periods (irregular)', tonic: 'C', mode: 'major', voices: [
    'C5_8 | D5_2 E5_2 F5_4 | E5_2 D5_2 C5_2 B4_2 | A4_4 B4_4 | C5_4 A4_4 | G4_2 F4_2 E4_2 E5_2 | D5_2 B4_2 C5_2 D5_1 E5_1 | F5_8~ | F5_2 G5_2 F5_2 D5_2 | E5_4 C5_4 | D5_8 | C5_8',
    'R_8 | R_8 | R_8 | R_8 | R_8 | E4_4 C4_4 | D4_4 E4_4 | D4_2 C4_2 B3_2 A3_2 | G3_4 A3_2 B3_2 | C4_8~ | C4_4 B3_4 | C4_8'] },
  { name: 'Augmentation, C major', tonic: 'C', mode: 'major', answers: [-7], voices: [
    'C5_4 D5_2 C5_2 | B4_2 A4_2 G4_4 | G5_6 F5_2 | E5_4 D5_2 C5_2 | B4_4 C5_4 | D5_2 G5_4 F#5_2 | G5_4 G4_2 A4_2 | B4_2 C5_2 B4_2 A4_1 G4_1 | A4_4 D5_4~ | D5_2 G4_2 C5_4~ | C5_4 B4_4 | C5_8',
    'R_8 | R_8 | R_8 | C4_8 | D4_4 C4_4 | B3_4 A3_4 | G3_8 | G4_8~ | G4_4 F4_4 | E4_8 | D4_8 | C4_8'] },
  { name: 'Diminution, C major', tonic: 'C', mode: 'major', answers: [4], voices: [
    'R_8 | R_8 | R_8 | R_8 | R_8 | R_8 | R_8 | R_8 | G4_4 B4_4 | A4_4 D5_2 C5_2 | B4_4 A4_4 | G4_8 | C5_8 | D5_8 | E5_8~ | E5_8 | A4_8 | B4_8 | C5_8 | B4_4 C5_4 | D5_8~ | D5_4 C5_4 | F5_4 E5_4 | D5_4 C5_4 | B4_4 G4_4 | C5_8~ | C5_8 | B4_8 | C5_8',
    'C4_8 | E4_8 | D4_8 | G4_4 F4_4 | E4_8 | D4_8 | C4_8~ | C4_8 | B3_8 | F#3_8 | G3_8 | G4_4 F4_4 | E4_4 C4_4~ | C4_4 B3_4 | C4_4 D4_4 | E4_4 D4_2 C4_2 | F4_8~ | F4_4 G4_2 F4_2 | E4_8 | R_8 | F4_4 G4_4 | A4_8 | D4_4 E4_4 | F4_4 E4_2 F4_2 | G4_6 F4_2 | E4_4 C4_4 | D4_8~ | D4_8 | C4_8'] },
  { name: 'Counter-time, C major (1)', tonic: 'C', mode: 'major', answers: [-4], voices: [
    'C5_4 D5_4 | B4_4 C5_4 | A4_4 B4_4 | C5_2 E5_2 D5_2 C5_2 | B4_4 C5_4 | A4_4 D5_4 | B4_4 E5_4 | C5_4 D5_2 E5_1 F5_1 | G5_4 C5_4~ | C5_4 B4_4 | C5_8',
    'R_4 F4_4 | G4_4 E4_4 | F4_4 D4_4 | E4_4 F4_2 A4_2 | G4_2 F4_2 E4_4 | F4_4 D4_4 | G4_4 E4_4 | A4_4 F4_4~ | F4_4 E4_4 | D4_8 | C4_8'] },
  { name: 'Counter-time, C major (2)', tonic: 'C', mode: 'major', answers: [-11], voices: [
    'G4_4 A4_2 B4_2 | C5_4 B4_4 | A4_4 B4_2 C5_2 | D5_4 C5_4 | B4_4 C5_2 D5_2 | E5_4 D5_4 | C5_8 | D5_2 E5_2 D5_2 C5_2 | B4_4 D5_4 | G5_6 F5_2 | E5_8 | D5_8 | C5_8',
    'R_8 | C3_4 D3_2 E3_2 | F3_4 E3_4 | D3_4 E3_2 F3_2 | G3_4 F3_4 | E3_4 F3_2 G3_2 | A3_4 G3_4 | F3_8 | G3_2 A3_2 G3_2 F3_2 | E3_4 G3_4 | C4_4 C3_4~ | C3_4 B2_4 | C3_8'] },
  { name: 'Interrupted imitation, C major', tonic: 'C', mode: 'major', voices: [
    'C5_4 E5_4 | F5_4 G5_4 | A5_4 A4_4 | D5_4 B4_4 | C5_4 F5_2 E5_2 | D5_4 C5_4 | D5_2 E5_2 F5_2 D5_2 | G5_4 D5_4 | E5_6 C5_2 | D5_8 | C5_8',
    'R_4 C4_4 | R_4 E4_4 | R_4 F4_4 | R_4 G4_4 | R_4 A4_4 | R_4 A3_4 | R_4 D4_4 | R_4 B3_4 | R_4 C4_4~ | C4_4 B3_4 | C4_8'] },
  { name: 'Periodic imitation, Cherubini (1)', tonic: 'C', mode: 'major', voices: [
    'R_4 C5_4 | B4_2 G4_2 A4_4 | C5_4 B4_4 | A4_2 B4_1 C5_1 D5_2 C5_2 | B4_4 D5_4 | B4_2 G4_2 C5_4 | A4_4 F5_2 E5_2 | D5_4 E5_4 | D5_8 | C5_8',
    'R_8 | R_4 F4_4 | E4_2 C4_2 G4_4~ | G4_4 F#4_4 | G4_8 | R_4 A4_4 | F4_2 D4_2 A4_4 | B4_2 G4_2 C5_4~ | C5_4 B4_4 | C5_8'] },
  { name: 'Periodic imitation, Cherubini (2)', tonic: 'C', mode: 'major', voices: [
    'R_4 C5_4 | B4_2 G4_2 A4_2 B4_2 | C5_6 B4_2 | A4_2 B4_1 C5_1 D5_2 E5_2 | F5_4 D5_4~ | D5_2 G4_2 C5_4 | B4_8 | A4_8 | B4_8 | R_4 G5_4 | E5_2 D5_2 C5_2 E5_2 | F5_6 E5_2 | D5_4 C5_4~ | C5_4 B4_4 | C5_8',
    'R_8 | R_4 F4_4 | E4_2 C4_2 D4_2 E4_2 | F4_6 E4_2 | D4_2 E4_1 F4_1 G4_2 F4_2 | E4_4 A4_4~ | A4_2 D4_2 G4_4~ | G4_4 F#4_4 | G4_4 D5_4 | B4_2 A4_2 G4_2 B4_2 | C5_2 B4_2 A4_2 G4_2 | F4_2 E4_2 D4_2 E4_1 F4_1 | G4_4 A4_4 | D4_4 G4_4 | C4_8'] },
  { name: 'Infinite canon, C major', tonic: 'C', mode: 'major', answers: [-4], voices: [
    'R_4 G4_4 | C5_4 E5_4 | D5_4 C5_4 | B4_2 C5_2 D5_2 E5_1 F5_1 | G5_6 F5_2 | E5_2 F5_1 G5_1 A5_2 G5_2 | F5_6 E5_2 | D5_2 E5_2 D5_2 C5_2 | B4_6 A4_2 | G4_2 R_2 G4_4 | C5_4 E5_4',
    'R_8 | R_4 C4_4 | F4_4 A4_4 | G4_4 F4_4 | E4_2 F4_2 G4_2 A4_1 B4_1 | C5_6 B4_2 | A4_2 B4_1 C5_1 D5_2 C5_2 | B4_6 A4_2 | G4_2 A4_2 G4_2 F4_2 | E4_6 D4_2 | C4_2 R_2 C4_4'] },
];

/** Three and four voices (pp. 81-84, PDF 85-88). The first three-voice canon (3/2) and the four-voice one (3/4) are in `CANON_TRIPLE`. */
export const CANON_MORE: readonly DuboisCanon[] = [
  { name: 'Two at the unison over the second theme', tonic: 'C', mode: 'major', answers: [0], cantus: 2, voices: [
    'R_8 | R_8 | R_8 | R_8 | C5_2 B4_2 C5_2 D5_2 | E5_4 F5_4 | G5_8 | D5_8 | E5_6 D5_2 | C5_8~ | C5_4 B4_4~ | B4_2 C5_2 B4_2 A4_2 | G4_2 A4_2 G4_2 F4_2 | E4_4 E5_4~ | E5_4 D5_2 E5_2 | D5_6 C5_2 | B4_8~ | B4_4 C5_2 B4_2 | A4_8~ | A4_4 G4_4 | F4_2 G4_2 F4_2 E4_2 | F4_4 F5_4~ | F5_4 D5_4 | G5_4 F5_4 | E5_8',
    'C5_2 B4_2 C5_2 D5_2 | E5_4 F5_4 | G5_8 | D5_8 | E5_6 D5_2 | C5_8~ | C5_4 B4_4~ | B4_2 C5_2 B4_2 A4_2 | G4_2 A4_2 G4_2 F4_2 | E4_4 E5_4~ | E5_4 D5_2 E5_2 | D5_6 C5_2 | B4_8~ | B4_4 C5_2 B4_2 | A4_8~ | A4_4 G4_4 | F4_2 G4_2 F4_2 E4_2 | F4_8 | E4_4 E5_2 D5_2 | C5_8~ | C5_8 | F5_2 E5_2 D5_2 C5_2 | B4_8~ | B4_8 | C5_8',
    'C4_8~ | C4_8 | B3_8~ | B3_8 | A3_8~ | A3_8 | G3_8~ | G3_8 | C3_8~ | C3_8 | D3_8~ | D3_8 | E3_8~ | E3_8 | F3_8~ | F3_8 | D3_8~ | D3_8 | C3_8~ | C3_8 | A2_8~ | A2_8 | G2_8~ | G2_8 | C3_8'] },
  { name: 'Two at the sixth below over the first theme', tonic: 'C', mode: 'major', answers: [-5], cantus: 2, voices: [
    'R_4 E5_4~ | E5_2 D5_2 C5_4~ | C5_4 B4_2 C5_2 | B4_4 A4_4 | G4_4 R_4 | C5_6 B4_2 | A4_8~ | A4_4 A5_4~ | A5_4 G5_4~ | G5_2 A5_2 G5_2 F5_2 | E5_2 D5_2 C5_2 B4_2 | C5_2 D5_2 E5_2 F5_2 | G5_8 | D5_8 | E5_8',
    'R_8 | R_8 | R_8 | R_8 | R_4 G4_4~ | G4_2 F4_2 E4_4~ | E4_4 D4_2 E4_2 | D4_4 C4_4 | B3_4 R_4 | E4_6 D4_2 | C4_8~ | C4_4 C5_4~ | C5_4 B4_4~ | B4_2 C5_2 B4_2 A4_2 | G4_8',
    'C3_8~ | C3_8 | D3_8~ | D3_8 | E3_8~ | E3_8 | F3_8~ | F3_8 | G3_8~ | G3_8 | A3_8~ | A3_8 | G3_8~ | G3_8 | C3_8'] },
  { name: 'Two at the seventh below over the first theme', tonic: 'C', mode: 'major', answers: [-6], cantus: 2, voices: [
    'R_4 E5_2 F5_2 | E5_2 D5_2 C5_4~ | C5_4 A4_4 | B4_4 D5_4 | G5_8~ | G5_8~ | G5_2 C5_2 F5_2 E5_2 | D5_4 C5_4 | B4_8 | E5_8~ | E5_4 D5_4 | C5_4 B4_2 A4_2 | B4_8~ | B4_8 | C5_8',
    'R_8 | R_8 | R_4 F4_2 G4_2 | F4_2 E4_2 D4_4~ | D4_4 B3_4 | C4_4 E4_4 | A4_8~ | A4_8~ | A4_2 D4_2 G4_2 F4_2 | E4_4 D4_4 | C4_8 | F4_8~ | F4_4 E4_4 | D4_4 G4_2 F4_2 | E4_8',
    'C3_8~ | C3_8 | D3_8~ | D3_8 | E3_8~ | E3_8 | F3_8~ | F3_8 | G3_8~ | G3_8 | A3_8~ | A3_8 | G3_8~ | G3_8 | C3_8'] },
  { name: 'Two at the seventh above over the second theme', tonic: 'C', mode: 'major', answers: [6], cantus: 2, voices: [
    'R_8 | R_8 | R_4 D5_2 E5_2 | D5_4 G5_4~ | G5_4 C5_4 | F5_2 E5_2 D5_2 C5_2 | B4_4 R_4 | R_2 B4_2 A4_2 B4_2 | C5_2 B4_2 A4_2 B4_2 | C5_4 R_4 | R_4 B4_4~ | B4_2 C5_2 B4_2 A4_2 | G4_2 F4_2 E4_4 | E5_4 R_4 | R_8 | R_8 | D5_2 E5_2 F5_4~ | F5_2 D5_2 E5_2 F5_2 | G5_4 G4_4 | G5_8~ | G5_2 F5_2 E5_2 D5_2 | C5_2 A4_2 B4_2 C5_2 | C5_8 | B4_8 | C5_8',
    'R_4 E4_2 F4_2 | E4_4 A4_4~ | A4_4 D4_4 | G4_2 F4_2 E4_2 D4_2 | C4_4 R_4 | R_2 C4_2 B3_2 C4_2 | D4_2 C4_2 B3_2 C4_2 | D4_4 R_4 | R_4 C4_4~ | C4_2 D4_2 C4_2 B3_2 | A3_2 G3_2 F3_4 | F4_4 R_4 | E4_2 F4_2 G4_4~ | G4_2 E4_2 F4_2 G4_2 | A4_4 A3_4 | A4_8~ | A4_2 G4_2 F4_2 E4_2 | D4_2 B3_2 C4_2 D4_2 | E4_8~ | E4_2 F4_2 E4_2 D4_2 | C4_8~ | C4_8 | D4_4 G4_2 A4_2 | G4_4 F4_4 | E4_8',
    'C4_8~ | C4_8 | B3_8~ | B3_8 | A3_8~ | A3_8 | G3_8~ | G3_8 | C3_8~ | C3_8 | D3_8~ | D3_8 | E3_8~ | E3_8 | F3_8~ | F3_8 | D3_8~ | D3_8 | C3_8~ | C3_8 | A2_8~ | A2_8 | G2_8~ | G2_8 | C3_8'] },
  { name: 'Three-voice canon, C minor', tonic: 'C', mode: 'minor', answers: [-7, -14], voices: [
    'R_4 G4_4 | G5_4 Eb5_4 | C5_4 B4_2 A4_2 | B4_4 C5_2 D5_2 | Eb5_2 F5_2 G5_4~ | G5_4 G4_4 | R_8 | R_2 D5_2 Eb5_2 D5_2 | C5_4 B4_2 A4_2 | B4_4 C5_2 D5_2 | Eb5_2 C5_2 D5_4~ | D5_4 G4_4 | Ab4_4 G4_4~ | G4_2 F4_2 Eb4_4 | D4_8 | E4_8',
    'R_8 | R_8 | R_4 G3_4 | G4_4 Eb4_4 | C4_4 B3_2 A3_2 | B3_4 C4_2 D4_2 | Eb4_2 F4_2 G4_4~ | G4_4 G3_4 | R_8 | R_2 D4_2 Eb4_2 D4_2 | C4_4 B3_2 A3_2 | B3_4 C4_2 D4_2 | Eb4_2 C4_2 D4_4~ | D4_4 C4_4~ | C4_4 B3_4 | C4_8',
    'R_8 | R_8 | R_8 | R_8 | R_4 G2_4 | G3_4 Eb3_4 | C3_4 B2_2 A2_2 | B2_4 C3_2 D3_2 | Eb3_2 F3_2 G3_4~ | G3_4 G2_4 | R_8 | R_2 D3_2 Eb3_2 D3_2 | C3_4 B2_2 A2_2 | B2_4 C3_2 Eb3_2 | F3_4 G3_4 | C3_8'] },
  { name: 'Two at the second above and a free part over the first theme', tonic: 'C', mode: 'major', answers: [1], cantus: 3, voices: [
    'R_8 | R_8 | F5_6 E5_2 | D5_8~ | D5_4 C5_4~ | C5_2 D5_2 C5_2 B4_2 | A4_8 | A5_8~ | A5_4 D5_4 | G5_2 F5_2 E5_2 D5_2 | C5_8~ | C5_8~ | C5_4 B4_2 A4_2 | B4_8 | C5_8',
    'E5_6 D5_2 | C5_8~ | C5_4 B4_4~ | B4_2 C5_2 B4_2 A4_2 | G4_8 | G5_8~ | G5_4 C5_4 | F5_2 E5_2 D5_2 C5_2 | B4_8~ | B4_8~ | B4_4 A4_2 G4_2 | F4_4 C4_4 | D4_8 | G4_4 F4_4 | E4_8',
    'R_4 C4_4~ | C4_2 B3_2 A3_2 G3_2 | F3_8~ | F3_8 | G3_4 E4_2 D4_2 | C4_8~ | C4_4 A3_4 | D4_8~ | D4_4 B3_4 | E4_8~ | E4_4 C4_4 | F4_4 E4_2 F4_2 | G4_8~ | G4_8 | G3_8',
    'C3_8~ | C3_8 | D3_8~ | D3_8 | E3_8~ | E3_8 | F3_8~ | F3_8 | G3_8~ | G3_8 | A3_8~ | A3_8 | G3_8~ | G3_8 | C3_8'] },
  { name: 'Two at the third above and a free part over the first theme', tonic: 'C', mode: 'major', answers: [2], cantus: 3, voices: [
    'R_8 | R_8 | R_8 | R_8 | R_4 G5_2 F5_2 | G5_4 E5_4~ | E5_4 C5_4 | D5_2 E5_2 D5_2 C5_2 | B4_8~ | B4_8 | C5_8~ | C5_8~ | C5_4 B4_2 A4_2 | B4_8 | C5_8',
    'R_4 E5_2 D5_2 | E5_4 C5_4~ | C5_4 A4_4 | B4_2 C5_2 B4_2 A4_2 | G4_8~ | G4_8 | A4_8~ | A4_8~ | A4_4 D4_4 | G4_2 A4_2 G4_2 F4_2 | E4_4 D4_2 E4_2 | F4_4 E4_2 F4_2 | G4_4 D4_4 | G4_4 F4_4 | E4_8',
    'R_8 | R_8 | R_4 F4_2 E4_2 | F4_4 D4_4~ | D4_4 C4_4~ | C4_2 D4_2 C4_2 B3_2 | A3_8 | F4_6 E4_2 | D4_8 | E4_6 D4_2 | C4_8~ | C4_8 | D4_8~ | D4_8 | C4_8',
    'C3_8~ | C3_8 | D3_8~ | D3_8 | E3_8~ | E3_8 | F3_8~ | F3_8 | G3_8~ | G3_8 | A3_8~ | A3_8 | G3_8~ | G3_8 | C3_8'] },
  { name: 'Three in imitation over the first theme', tonic: 'C', mode: 'major', answers: [2, -6], cantus: 3, voices: [
    'R_8 | R_8 | R_8 | R_8 | R_4 G4_2 F4_2 | G4_4 E4_4 | A4_2 B4_2 C5_4~ | C5_4 D5_4~ | D5_4 G4_4 | G5_4 R_4 | R_4 C5_2 B4_2 | C5_8~ | C5_8 | B4_8 | C5_8',
    'R_4 E4_2 D4_2 | E4_4 C4_4 | F4_2 G4_2 A4_4~ | A4_4 B4_4~ | B4_4 E4_4 | E5_4 R_4 | R_4 A4_2 G4_2 | A4_8 | B4_2 C5_2 D5_4~ | D5_2 C5_2 D5_2 E5_2 | F5_4 E5_2 D5_2 | C5_4 C4_4 | D4_4 E4_4 | D4_4 G4_2 F4_2 | E4_8',
    'R_8 | R_8 | R_4 F3_2 E3_2 | F3_4 D3_4 | G3_2 A3_2 B3_4~ | B3_4 C4_4~ | C4_4 F3_4 | F4_4 R_4 | R_4 B3_2 A3_2 | B3_8 | C4_2 D4_2 E4_4~ | E4_2 D4_2 E4_2 F4_2 | G4_8~ | G4_8 | G3_8',
    'C3_8~ | C3_8 | D3_8~ | D3_8 | E3_8~ | E3_8 | F3_8~ | F3_8 | G3_8~ | G3_8 | A3_8~ | A3_8 | G3_8~ | G3_8 | C3_8'] },
  { name: 'Three in imitation over the second theme, D major', tonic: 'D', mode: 'major', answers: [0, -3], cantus: 3, voices: [
    'R_8 | R_8 | R_8 | R_8 | R_4 D5_4 | C#5_4 D5_4 | E5_8~ | E5_4 E4_4 | F#4_8 | E4_4 D4_4 | R_8 | R_8 | R_4 C#5_4 | D5_4 C#5_4~ | C#5_4 B4_2 A4_2 | B4_6 D5_2 | G4_8~ | G4_2 F#4_2 G4_2 E4_2 | A4_8~ | A4_4 R_4 | R_8 | D5_8~ | D5_4 E5_4 | C#5_8 | D5_8',
    'R_4 D5_4 | C#5_4 D5_4 | E5_8~ | E5_4 E4_4 | F#4_8 | E4_4 D4_4 | R_4 C#5_4 | D5_4 C#5_4~ | C#5_4 B4_2 A4_2 | B4_6 D5_2 | G4_8~ | G4_2 F#4_2 G4_2 E4_2 | A4_8~ | A4_4 R_4 | R_8 | D5_8~ | D5_4 E5_4 | C#5_8 | F#5_4 F#4_2 G4_2 | F#4_4 E4_4 | D4_8~ | D4_8 | E4_8 | A4_4 G4_4 | F#4_8',
    'R_8 | R_8 | R_4 A4_4 | G4_4 A4_4 | B4_8~ | B4_4 B3_4 | C#4_8 | B3_4 A3_4 | R_8 | R_8 | R_4 G4_4 | A4_4 G4_4~ | G4_4 F#4_2 E4_2 | F#4_6 A4_2 | D4_8~ | D4_2 C#4_2 D4_2 B3_2 | E4_8~ | E4_4 R_4 | R_8 | A4_8~ | A4_4 B4_4 | G4_4 F#4_2 G4_2 | A4_8~ | A4_8 | A3_8',
    'D4_8~ | D4_8 | C#4_8~ | C#4_8 | B3_8~ | B3_8 | A3_8~ | A3_8 | D3_8~ | D3_8 | E3_8~ | E3_8 | F#3_8~ | F#3_8 | G3_8~ | G3_8 | E3_8~ | E3_8 | D3_8~ | D3_8 | B2_8~ | B2_8 | A2_8~ | A2_8 | D3_8'] },
];

/** His canons in three (PDF 81, 82, 87, 88). The last one breaks off with an "etc." */
export const CANON_TRIPLE: readonly DuboisCanon[] = [
  { name: 'Contrary motion in 3/2, F minor', tonic: 'F', mode: 'minor', metre: '3/2', voices: [
    'R_4 F5_4 C5_4 | Db5_6 C5_2 Db5_2 Eb5_2 | F5_4 G5_4 Ab5_4 | Ab4_2 Bb4_2 C5_4 Db5_2 Eb5_2 | F5_4 G5_4 C5_4~ | C5_4 Eb5_4 Db5_4 | C5_6 Bb4_2 Ab4_4 | G4_12 | F4_12',
    'R_12 | R_4 F4_4 Bb4_4 | Ab4_6 Bb4_2 Ab4_2 G4_2 | F4_4 Eb4_4 Db4_4 | Db5_2 C5_2 Bb4_4 Ab4_2 G4_2 | F4_4 Eb4_4 Bb4_4~ | Bb4_4 Ab4_4 F4_4~ | F4_4 E4_2 D4_2 E4_4 | F4_12'] },
  { name: 'Retrograde by bar in 3/2, C major', tonic: 'C', mode: 'major', metre: '3/2', voices: [
    'C5_4 E5_4 D5_4 | C5_2 B4_2 A4_2 G4_2 A4_2 B4_2 | C5_4 F5_4 E5_2 D5_2 | C5_4 B4_4 D5_4 | C5_8 B4_2 A4_2 | G4_4 F4_2 G4_2 A4_2 B4_2 | C5_8 B4_4 | C5_12',
    'R_12 | E4_4 F4_4 D4_4 | C4_2 B3_2 A3_2 B3_2 C4_2 D4_2 | E4_2 F4_2 G4_4 D4_4 | E4_4 C4_4 D4_4 | B3_2 C4_2 D4_8 | E4_4 D4_8 | C4_12'] },
  { name: 'Three voices in 3/2, C major', tonic: 'C', mode: 'major', metre: '3/2', answers: [7, 14], voices: [
    'R_12 | R_12 | R_4 C5_4 G5_4 | E5_6 F5_2 E5_2 D5_2 | C5_2 B4_2 A4_4 G4_4 | A4_2 B4_2 C5_2 D5_2 E5_4 | F5_8 E5_4~ | E5_4 D5_4 C5_4~ | C5_4 B4_2 A4_2 B4_4 | C5_12',
    'R_12 | R_4 C4_4 G4_4 | E4_6 F4_2 E4_2 D4_2 | C4_2 B3_2 A3_4 G3_4 | A3_2 B3_2 C4_2 D4_2 E4_4 | F4_8 E4_4~ | E4_4 D4_4 C4_2 B3_2 | A3_4 B3_4 C4_4 | D4_12 | E4_12',
    'R_4 C3_4 G3_4 | E3_6 F3_2 E3_2 D3_2 | C3_2 B2_2 A2_4 G2_4 | A2_2 B2_2 C3_2 D3_2 E3_4 | F3_8 E3_4~ | E3_4 D3_4 C3_2 B2_2 | A2_4 B2_4 C3_4 | F2_4 R_2 F3_2 E3_4 | F3_4 G3_8 | C3_12'] },
  { name: 'Four voices in 3/4, G major', tonic: 'G', mode: 'major', metre: '3/4', answers: [-4, -7, -11], voices: [
    'D5_2 B4_2 C5_1 D5_1 | E5_4 D5_2 | C5_1 B4_1 C5_1 A4_1 B4_1 C5_1 | D5_4 R_2 | B4_2 E5_4~ | E5_3 C5_1 D5_1 E5_1 | A4_2 D5_2 R_2 | R_2 B4_1 E5_2 D5_1 | C5_6',
    'R_6 | G4_2 E4_2 F#4_1 G4_1 | A4_4 G4_2 | F#4_1 E4_1 F#4_1 D4_1 E4_1 F#4_1 | G4_4 R_2 | E4_2 A4_4~ | A4_3 F#4_1 G4_1 A4_1 | D4_2 G4_2 R_2 | R_2 E4_1 A4_2 G4_1',
    'R_6 | R_6 | R_6 | D4_2 B3_2 C4_1 D4_1 | E4_4 D4_2 | C4_1 B3_1 C4_1 A3_1 B3_1 C4_1 | D4_4 R_2 | B3_2 E4_4~ | E4_3 C4_1 D4_1 E4_1',
    'R_6 | R_6 | R_6 | R_6 | G3_2 E3_2 F#3_1 G3_1 | A3_4 G3_2 | F#3_1 E3_1 F#3_1 D3_1 E3_1 F#3_1 | G3_4 R_2 | E3_2 A3_4'] },
];
