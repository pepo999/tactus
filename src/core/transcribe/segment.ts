/**
 * Transcription, step 2: from frames to raw notes (start, end in seconds; pitch as a fractional MIDI number). A note is a run of
 * frames of one pitch. It ends when the pitch moves by more than `SPLIT_SEMITONES` and stays there, when the level dips and comes
 * back (the same pitch struck again), or when the sound stops for `GAP_SECONDS`. Shorter dropouts inside a note are bridged.
 * Pure and seeded by nothing: the same frames give the same notes.
 */
import type { Frame } from './frames';

export interface RawNote {
  readonly start: number;
  readonly end: number;
  /** Median fractional MIDI number of the note's frames. */
  readonly midi: number;
  /** Highest level in the note. */
  readonly level: number;
}

/** A move of the pitch of at least this many semitones (against the running median) is a candidate for a new note. */
export const SPLIT_SEMITONES = 0.7;
/** The new pitch must hold this long to count (a glide or a wobble does not). */
export const HOLD_SECONDS = 0.06;
/** A silence (no pitch) of at least this long ends the note; a shorter one is bridged. */
export const GAP_SECONDS = 0.1;
/** Notes shorter than this are dropped. */
export const MIN_NOTE_SECONDS = 0.08;
/** The level must fall under this share of the note's peak, then come back, to count as a new strike of the same pitch. */
export const DIP_FRACTION = 0.5;
/** ... and come back above this share of the peak (and clearly above the bottom of the dip). */
export const RISE_FRACTION = 0.7;

const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? (sorted[mid] as number) : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2;
};

interface Open {
  start: number;
  lastVoiced: number;
  pitches: number[];
  peak: number;
  dipped: boolean;
  dipLevel: number;
  dipTime: number;
}

export interface SegmentOptions {
  /** Seconds between frames; taken from the frames if not given. */
  readonly frameSeconds?: number;
}

export function segmentNotes(frames: readonly Frame[], options: SegmentOptions = {}): RawNote[] {
  const step = options.frameSeconds ?? (frames.length > 1 ? ((frames[frames.length - 1] as Frame).time - (frames[0] as Frame).time) / (frames.length - 1) : 1 / 30);
  const notes: RawNote[] = [];
  let open: Open | undefined;
  let pending: { frames: Frame[] } | undefined; // frames that look like a new pitch, not yet confirmed

  const close = (end: number): void => {
    if (!open) return;
    // the first frames of a note glide in: with enough frames they are left out of the pitch
    const used = open.pitches.length >= 6 ? open.pitches.slice(2) : open.pitches;
    if (end - open.start >= MIN_NOTE_SECONDS && used.length > 0) notes.push({ start: open.start, end, midi: median(used), level: open.peak });
    open = undefined;
  };
  const begin = (frame: Frame, midi: number): void => {
    open = { start: frame.time - step / 2, lastVoiced: frame.time, pitches: [midi], peak: frame.level, dipped: false, dipLevel: Infinity, dipTime: frame.time };
  };

  for (const frame of frames) {
    if (frame.midi === undefined) {
      if (open && frame.time - open.lastVoiced >= GAP_SECONDS) {
        close(open.lastVoiced + step / 2);
        pending = undefined;
      }
      continue;
    }
    if (!open) {
      begin(frame, frame.midi);
      continue;
    }
    if (frame.time - open.lastVoiced > GAP_SECONDS + step / 2) {
      close(open.lastVoiced + step / 2);
      pending = undefined;
      begin(frame, frame.midi);
      continue;
    }
    const running = median(open.pitches.slice(-9));
    if (Math.abs(frame.midi - running) >= SPLIT_SEMITONES) {
      // a different pitch: it becomes a new note when it holds
      pending = { frames: [...(pending?.frames ?? []), frame] };
      const held = pending.frames;
      const first = held[0] as Frame;
      const spread = Math.max(...held.map((f) => f.midi as number)) - Math.min(...held.map((f) => f.midi as number));
      if (spread >= SPLIT_SEMITONES) pending = { frames: [frame] }; // it keeps moving: a glide, start counting again
      else if (frame.time - first.time + step >= HOLD_SECONDS) {
        close(first.time - step / 2);
        const heldFrames = pending.frames;
        begin(first, first.midi as number);
        const now = open as Open | undefined;
        if (now) for (const f of heldFrames.slice(1)) {
          now.pitches.push(f.midi as number);
          now.lastVoiced = f.time;
          now.peak = Math.max(now.peak, f.level);
        }
        pending = undefined;
      }
      continue;
    }
    pending = undefined;
    // the same pitch: follow the level for a new strike
    if (frame.level < open.peak * DIP_FRACTION) {
      if (!open.dipped || frame.level < open.dipLevel) {
        open.dipped = true;
        open.dipLevel = frame.level;
        open.dipTime = frame.time;
      }
    } else if (open.dipped && frame.level >= open.peak * RISE_FRACTION && frame.level >= open.dipLevel * 1.6) {
      // the new note starts where the level came back up: a little before this frame, not at the bottom of the dip (which is in the consonant)
      const at = Math.max(open.dipTime, frame.time - 0.035);
      close(at);
      begin(frame, frame.midi);
      (open as Open | undefined)!.start = at;
      continue;
    }
    open.pitches.push(frame.midi);
    open.lastVoiced = frame.time;
    open.peak = Math.max(open.peak, frame.level);
  }
  if (open) close((open as Open).lastVoiced + step / 2);
  return dropGlides(dropOutliers(notes));
}

/** A note this short that runs straight into the next one, within this interval, is a slide into it, not a note of its own. */
export const GLIDE_SECONDS = 0.14;
export const GLIDE_JOIN_SECONDS = 0.06;
export const GLIDE_SEMITONES = 3;

/**
 * Singers slide into a note from below or above (a scoop): the detector sees a very short note of another pitch just before the
 * real one. Such a note is taken out and the note after it starts where the slide began.
 */
export function dropGlides(notes: readonly RawNote[]): RawNote[] {
  const result: RawNote[] = [];
  for (let i = 0; i < notes.length; i++) {
    const note = notes[i] as RawNote;
    const next = notes[i + 1];
    if (next && note.end - note.start <= GLIDE_SECONDS && next.start - note.end <= GLIDE_JOIN_SECONDS && Math.abs(next.midi - note.midi) <= GLIDE_SEMITONES && next.end - next.start > note.end - note.start) {
      result.push({ ...next, start: note.start });
      i++;
    } else result.push(note);
  }
  return result;
}

/** A note this short that sits far from the notes around it is a harmonic or a key click (a clarinet's third harmonic, 19 semitones up), not a note. */
export const OUTLIER_SECONDS = 0.2;
export const OUTLIER_SEMITONES = 7;
export const OUTLIER_NEIGHBOUR_SECONDS = 0.3;

export function dropOutliers(notes: readonly RawNote[]): RawNote[] {
  return notes.filter((note, i) => {
    if (note.end - note.start > OUTLIER_SECONDS) return true;
    const near = [notes[i - 1], notes[i + 1]].filter(
      (n): n is RawNote => n !== undefined && (n.end <= note.start ? note.start - n.end : n.start - note.end) <= OUTLIER_NEIGHBOUR_SECONDS,
    );
    return near.length === 0 || near.some((n) => Math.abs(n.midi - note.midi) < OUTLIER_SEMITONES);
  });
}
