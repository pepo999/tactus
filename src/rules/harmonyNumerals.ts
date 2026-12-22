/**
 * The roman numeral of every beat of an Armonia exercise, also of one still being written: the reading is the one the correction uses
 * (`checkHarmony`), so the numerals never say something else than the findings.
 */
import type { Exercise } from '../core';
import { plainLabels, type Bar } from './harmony';
import { isDecorated, ornamentLabels, readOrnaments } from './harmonyOrnaments';
import type { NoteRef } from './types';

export interface ChordNumeral {
  /** "V6/5/V"; "?" when the four notes make no chord; empty while a note is missing. */
  readonly label: string;
  /** The notes sounding at the start of the beat, the bass first. */
  readonly notes: readonly NoteRef[];
}

/** One numeral for each beat. A cell not written yet is a rest in the exercise. */
export function chordNumerals(exercise: Exercise): ChordNumeral[] {
  const read = readOrnaments(exercise, true);
  if (!read) return [];
  const { frames } = read;
  const labels = isDecorated(read) ? ornamentLabels(read) : plainLabels(exercise, frames.map((frame) => frame.voices.map((voice) => voice.onset) as unknown as Bar));
  const complete = frames.map((frame) => frame.voices.every((voice) => !Number.isNaN(voice.onset) && !Number.isNaN(voice.last)));
  return frames.map((frame, slot) => {
    const notes = frame.voices.map((voice, voiceIndex) => ({ voiceIndex, eventIndex: voice.onsetEvent })).reverse();
    // a held note may be a suspension whose resolution is still to be written: too early to say that it is no chord
    const waiting = labels[slot] === '?' && complete[slot + 1] === false && frame.voices.some((voice) => !voice.struck && voice.afterbeat === undefined);
    return { label: complete[slot] && !waiting ? (labels[slot] as string) : '', notes };
  });
}
