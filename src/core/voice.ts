import { addDurations, ZERO, type Duration, type Offset } from './duration';
import { parseEvent, type VoiceEvent } from './note';
import { formatPitch, pitchEquals } from './pitch';

/** Fux's five species. 5 = florid counterpoint. */
export type Species = 1 | 2 | 3 | 4 | 5;

/**
 * A voice: an ordered list of notes and rests. Start times are derived from
 * the durations of the preceding events.
 * The species belongs to each counterpoint voice, because in three and four
 * voices Fux combines voices in different species.
 */
export type Voice =
  | { readonly role: 'cantusFirmus'; readonly events: readonly VoiceEvent[] }
  | { readonly role: 'counterpoint'; readonly species: Species; readonly events: readonly VoiceEvent[] };

export function cantusFirmus(events: readonly VoiceEvent[]): Voice {
  validateEvents(events);
  return { role: 'cantusFirmus', events };
}

export function counterpoint(species: Species, events: readonly VoiceEvent[]): Voice {
  validateEvents(events);
  return { role: 'counterpoint', species, events };
}

/** Parses space-separated events, e.g. "D4:1 F4:1/2~ F4:1/2 R:1". */
export function parseEvents(text: string): VoiceEvent[] {
  return text.trim().split(/\s+/).map(parseEvent);
}

/**
 * A voice must not be empty, and every tie must connect two notes of the
 * same pitch, with the same spelling.
 */
function validateEvents(events: readonly VoiceEvent[]): void {
  if (events.length === 0) {
    throw new RangeError('A voice needs at least one event');
  }
  events.forEach((event, index) => {
    if (event.kind !== 'note' || !event.tiedToNext) return;
    const next = events[index + 1];
    if (!next) {
      throw new RangeError(`The last note (${formatPitch(event.pitch)}) cannot be tied`);
    }
    if (next.kind !== 'note' || !pitchEquals(event.pitch, next.pitch)) {
      throw new RangeError(`Event ${index} is tied to an event that is not the same pitch`);
    }
  });
}

/** Start time of every event, from the beginning of the voice. */
export function eventOffsets(voice: Voice): Offset[] {
  const offsets: Offset[] = [];
  let time: Offset = ZERO;
  for (const event of voice.events) {
    offsets.push(time);
    time = addDurations(time, event.duration);
  }
  return offsets;
}

export function totalDuration(voice: Voice): Duration {
  return voice.events.reduce<Offset>((sum, event) => addDurations(sum, event.duration), ZERO);
}
