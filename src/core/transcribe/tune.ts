/**
 * Transcription, step 3: from the fractional pitch of each note to a note of the 12-note grid. The singer's mean offset (how far
 * sharp or flat the whole recording is) is found first, as a circular mean of the distance of every note from its nearest note,
 * weighted by length, and taken away; then each note is rounded. A note that stays near the boundary between two notes after
 * that is marked uncertain. A4 is already in the frames (`midiOfFrequency`), so the temperament and the tuning of the settings
 * apply without more work here.
 */
import type { RawNote } from './segment';

/** A rounded note is uncertain when it is within this many semitones of the boundary (15 cents). */
export const UNCERTAIN_SEMITONES = 0.15;

export interface TunedNote {
  readonly start: number;
  readonly end: number;
  /** The MIDI number of the written note. */
  readonly midi: number;
  readonly uncertain: boolean;
  readonly level: number;
}

/** The mean offset of the notes from the grid, in semitones, in -0.5..0.5 (0 for no notes). */
export function meanOffset(notes: readonly RawNote[]): number {
  let x = 0;
  let y = 0;
  for (const note of notes) {
    const weight = Math.max(0.05, note.end - note.start);
    const angle = 2 * Math.PI * (note.midi - Math.floor(note.midi));
    x += weight * Math.cos(angle);
    y += weight * Math.sin(angle);
  }
  if (x === 0 && y === 0) return 0;
  const offset = Math.atan2(y, x) / (2 * Math.PI); // -0.5..0.5 around the grid
  return offset;
}

export function tuneNotes(notes: readonly RawNote[]): TunedNote[] {
  const offset = meanOffset(notes);
  return notes.map((note) => {
    const corrected = note.midi - offset;
    const midi = Math.round(corrected);
    const away = Math.abs(corrected - midi);
    return { start: note.start, end: note.end, midi, uncertain: away > 0.5 - UNCERTAIN_SEMITONES, level: note.level };
  });
}
