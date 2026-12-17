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
      const [, name, units, tie] = /^(\S+?)_(\d)(~?)$/.exec(t) ?? [];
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
