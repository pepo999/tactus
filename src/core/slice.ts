import { addDurations, compareDurations, durationEquals, type Offset } from './duration';
import type { VoiceEvent } from './note';
import { eventOffsets, type Voice } from './voice';

/** What one voice is doing at the moment of a slice. */
export interface SliceEntry {
  readonly voiceIndex: number;
  readonly eventIndex: number;
  readonly event: VoiceEvent;
  /** The event begins exactly at this slice. */
  readonly startsHere: boolean;
  /**
   * A note is sounded anew here: it starts here and is not the continuation
   * of a tie. A note that is sounding but not struck (held, or tied over from
   * the previous note) is what forms a suspension when another voice moves.
   */
  readonly struck: boolean;
}

/** All voices at one moment where at least one voice starts an event. */
export interface Slice {
  readonly offset: Offset;
  /** One entry per voice, in the same order as the voices. */
  readonly entries: readonly SliceEntry[];
}

/**
 * Cuts the voices into vertical slices: one at every point where any voice
 * starts a note or rest. Voices are expected to have the same total length.
 */
export function verticalSlices(voices: readonly Voice[]): Slice[] {
  const offsetsPerVoice = voices.map(eventOffsets);
  const onsets = uniqueSorted(offsetsPerVoice.flat());

  return onsets.map((offset) => ({
    offset,
    entries: voices.map((voice, voiceIndex) =>
      entryAt(voice, offsetsPerVoice[voiceIndex] ?? [], voiceIndex, offset),
    ),
  }));
}

function entryAt(voice: Voice, offsets: readonly Offset[], voiceIndex: number, time: Offset): SliceEntry {
  const eventIndex = findLastIndex(offsets, (start) => compareDurations(start, time) <= 0);
  const event = voice.events[eventIndex];
  const start = offsets[eventIndex];
  if (!event || !start || compareDurations(time, addDurations(start, event.duration)) >= 0) {
    throw new RangeError(`Voice ${voiceIndex} has no event at the given time`);
  }
  const startsHere = durationEquals(start, time);
  const previous = voice.events[eventIndex - 1];
  const tiedFromPrevious = previous?.kind === 'note' && previous.tiedToNext;
  return {
    voiceIndex,
    eventIndex,
    event,
    startsHere,
    struck: event.kind === 'note' && startsHere && !tiedFromPrevious,
  };
}

function uniqueSorted(offsets: readonly Offset[]): Offset[] {
  const sorted = [...offsets].sort(compareDurations);
  return sorted.filter((offset, index) => index === 0 || !durationEquals(offset, sorted[index - 1] ?? offset));
}

function findLastIndex<T>(items: readonly T[], predicate: (item: T) => boolean): number {
  for (let index = items.length - 1; index >= 0; index--) {
    const item = items[index];
    if (item !== undefined && predicate(item)) return index;
  }
  return -1;
}
