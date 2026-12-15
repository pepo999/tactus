/**
 * The key of a note in an exercise that modulates (`Exercise.sections`, see `docs/modulation-design.md`). Bars are semibreves; the
 * tonal exercises have one cantus firmus note per bar, so the bar of a note is where it starts.
 */
import { keyAt, tonalityAt, type Exercise, type Tonality } from '../../core';
import type { NoteRef } from '../types';

/** The bar (0-based) in which an event of a voice begins. */
export function barOfNote(exercise: Exercise, ref: NoteRef): number {
  const events = exercise.voices[ref.voiceIndex]?.events ?? [];
  let start = 0;
  for (let i = 0; i < ref.eventIndex; i++) start += (events[i]?.duration.numerator ?? 0) / (events[i]?.duration.denominator ?? 1);
  return Math.floor(start + 1e-9);
}

/** The key in force where the note begins (the home key when the exercise does not modulate). */
export function keyOfNote(exercise: Exercise, ref: NoteRef): Tonality {
  return tonalityAt(exercise, barOfNote(exercise, ref));
}

/**
 * The keys a note of the bar may belong to: the key of the bar and, at the bar where a section begins and at the bar before it, the
 * key on the other side too (the pivot: the new key is prepared by its own notes and the old one is not left abruptly).
 */
export function keysOfNote(exercise: Exercise, ref: NoteRef): Tonality[] {
  const bar = barOfNote(exercise, ref);
  const here = keyAt(exercise.tonality, exercise.sections, bar);
  const keys = [here];
  for (const section of exercise.sections ?? []) {
    if (section.bar === bar) keys.push(keyAt(exercise.tonality, exercise.sections, bar - 1));
    if (section.bar === bar + 1) keys.push(section.tonality);
  }
  return keys;
}
