/** The transcribed melody as the page needs it: the key as a `Tonality`, the notation events and the voice to play. Pure. */
import { counterpoint, duration, key as makeKey, modal, note, rest, type Tonality, type Voice, type VoiceEvent } from '../core';
import { layoutBars, spellMidi, type BarPiece, type GuessedKey, type Melody } from '../core/transcribe';
import type { NotationSource } from './notation/model';
import { buildNotation, type BuildOptions } from './notation/model';

/** How each tonic is written (the owner's list of tonics: no D flat and no G sharp). */
const TONICS: readonly { step: 0 | 1 | 2 | 3 | 4 | 5 | 6; alter: -1 | 0 | 1 }[] = [
  { step: 0, alter: 0 },
  { step: 0, alter: 1 },
  { step: 1, alter: 0 },
  { step: 2, alter: -1 },
  { step: 2, alter: 0 },
  { step: 3, alter: 0 },
  { step: 3, alter: 1 },
  { step: 4, alter: 0 },
  { step: 5, alter: -1 },
  { step: 5, alter: 0 },
  { step: 6, alter: -1 },
  { step: 6, alter: 0 },
];

export const tonicOfClass = (pc: number): { step: 0 | 1 | 2 | 3 | 4 | 5 | 6; alter: -1 | 0 | 1 } => TONICS[((pc % 12) + 12) % 12] as { step: 0 | 1 | 2 | 3 | 4 | 5 | 6; alter: -1 | 0 | 1 };

/** The key of the melody as a tonality; with no key signature the page is written in C major (the notes carry their own accidentals). */
export const tonalityOf = (guess: GuessedKey | undefined): Tonality => {
  const tonic = tonicOfClass(guess?.tonic ?? 0);
  const scale = guess?.scale ?? 'major';
  return scale === 'major' || scale === 'minor' ? makeKey(tonic, scale) : modal(scale, tonic);
};

export interface Laid {
  readonly pieces: readonly BarPiece[];
  readonly events: readonly VoiceEvent[];
  readonly source: NotationSource;
  readonly options: BuildOptions;
  readonly voice: Voice;
}

export function layoutMelody(melody: Melody): Laid {
  const tonality = melody.key ? tonalityOf(melody.key) : undefined;
  const pieces = layoutBars(melody.items, melody.beats, melody.perBeat, melody.unit ?? 4);
  const events: VoiceEvent[] = pieces.map((piece) => {
    const length = duration(piece.length, 4 * melody.perBeat);
    return piece.midi === undefined ? rest(length) : note(spellMidi(piece.midi, tonality), length, piece.tiedToNext);
  });
  return {
    pieces,
    events,
    source: { events, clef: pieces.some((p) => p.midi !== undefined && p.midi < 57) && pieces.every((p) => p.midi === undefined || p.midi < 62) ? 'bass' : 'treble' },
    options: melody.free
      ? { measureLength: { numerator: melody.beats, denominator: melody.unit ?? 4 }, noBarlines: true }
      : { measureLength: { numerator: melody.beats, denominator: melody.unit ?? 4 }, timeSignature: `${melody.beats}/${melody.unit ?? 4}`, numberMeasures: true },
    voice: counterpoint(5, events),
  };
}

export const notationOf = (melody: Melody) => {
  const laid = layoutMelody(melody);
  return { laid, model: buildNotation([laid.source], tonalityOf(melody.key), laid.options) };
};
