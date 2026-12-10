/** The name shown for a note with no spelling (keyboard, tuner): the 12-key window of a tonic temperament, else the usual names. */
import { anchorOf, windowSpelling, type TemperamentSettings } from '../core';
import { it } from './strings.it';

export function tonicName(tonic: { readonly step: number; readonly alter: number }): string {
  return `${it.exercise.tonicLetters[tonic.step]}${tonic.alter === 1 ? '♯' : tonic.alter === -1 ? '♭' : ''}`;
}

export function noteLabel(pitchClass: number, temperament: TemperamentSettings): string {
  if (anchorOf(temperament.id) === 'tonic') {
    const spelled = windowSpelling(pitchClass, temperament.tonic);
    if (spelled) return tonicName(spelled);
  }
  return it.tuner.noteNames[pitchClass] ?? '';
}
