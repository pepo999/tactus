/** Applies the temperament of the settings to timed notes, right after `toSeconds`, before they are played. */
import { temperNotes, tonicOf, type TimedNote, type Tonality } from '../core';
import type { AppContext } from './context';

/** `tonality` gives the tonic of the music (exercises, Armonia, canon, dictation); without it the tonic of the instruments setting is used. Equal temperament returns the notes untouched. */
export function tempered(context: AppContext, notes: readonly TimedNote[], tonality?: Tonality): TimedNote[] {
  const { id, tonic, followExercise } = context.settings().temperament;
  return temperNotes(notes, id, tonality && followExercise ? tonicOf(tonality) : tonic);
}
