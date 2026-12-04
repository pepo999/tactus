import { formatDuration, parseDuration, type Duration } from './duration';
import { formatPitch, parsePitch, type Pitch } from './pitch';

/** A pitched note. `tiedToNext` ties it to the following note of the same voice. */
export interface Note {
  readonly kind: 'note';
  readonly pitch: Pitch;
  readonly duration: Duration;
  readonly tiedToNext: boolean;
}

export interface Rest {
  readonly kind: 'rest';
  readonly duration: Duration;
}

/** One item in a voice: a note or a rest. */
export type VoiceEvent = Note | Rest;

export function note(pitch: Pitch, duration: Duration, tiedToNext = false): Note {
  return { kind: 'note', pitch, duration, tiedToNext };
}

export function rest(duration: Duration): Rest {
  return { kind: 'rest', duration };
}

/**
 * Parses one event:
 * - note: "C4:1/2"; tied to the next note: "C4:1/2~"
 * - rest: "R:1/2"
 */
export function parseEvent(text: string): VoiceEvent {
  const parts = text.trim().split(':');
  if (parts.length !== 2) {
    throw new SyntaxError(`Invalid event: "${text}" (expected e.g. "C4:1/2", "C4:1/2~" or "R:1/2")`);
  }
  const [head = '', tail = ''] = parts;
  const tied = tail.endsWith('~');
  const length = parseDuration(tied ? tail.slice(0, -1) : tail);
  if (head === 'R') {
    if (tied) throw new SyntaxError(`A rest cannot be tied: "${text}"`);
    return rest(length);
  }
  return note(parsePitch(head), length, tied);
}

/** Parses a note only; throws if the text is a rest. */
export function parseNote(text: string): Note {
  const event = parseEvent(text);
  if (event.kind !== 'note') {
    throw new SyntaxError(`Expected a note, got a rest: "${text}"`);
  }
  return event;
}

export function formatEvent(event: VoiceEvent): string {
  if (event.kind === 'rest') return `R:${formatDuration(event.duration)}`;
  return `${formatPitch(event.pitch)}:${formatDuration(event.duration)}${event.tiedToNext ? '~' : ''}`;
}
