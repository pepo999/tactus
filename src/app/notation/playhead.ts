/**
 * The playhead: a thin line that follows the music while it plays. Pure: from where the notes were drawn and when each one
 * sounds, it says where the line is at a given time.
 */
import type { NotationGeometry } from './render';

/** Anything with events that last: a voice, or the cells of a melody (rests and empty cells count, they take time). */
export interface TimedSequence {
  readonly events: readonly { readonly duration: { readonly numerator: number; readonly denominator: number } }[];
}

export interface PlayheadAnchor {
  readonly seconds: number;
  readonly x: number;
  readonly systemIndex: number;
}

export interface PlayheadTrack {
  readonly anchors: readonly PlayheadAnchor[];
  /** The time of the end of the music, in seconds. */
  readonly end: number;
}

export interface PlayheadPosition {
  readonly x: number;
  readonly systemIndex: number;
}

/**
 * Anchors (time -> x) from the notes of all the voices: at each onset the leftmost one, because a whole-bar rest is drawn in
 * the middle of its bar (the line would start there). `voiceMap` gives, for each voice of `voices`, the index it has in the
 * drawing (they differ when the drawing leaves a voice out). Events with nothing drawn are skipped.
 */
export function buildTrack(
  geometry: NotationGeometry,
  voices: readonly TimedSequence[],
  tempo: number,
  /** Seconds of music before the first event (a chord played first). */
  lead = 0,
  voiceMap: (voice: number) => number = (voice) => voice,
): PlayheadTrack {
  const secondsPerWhole = (4 * 60) / tempo;
  const fraction = (value: { numerator: number; denominator: number }): number => (value.numerator / value.denominator) * secondsPerWhole;
  /** By onset, rounded so that sums of different durations meet. */
  const onsets = new Map<number, PlayheadAnchor>();
  let end = 0;
  voices.forEach((voice, voiceIndex) => {
    let time = lead;
    voice.events.forEach((event, eventIndex) => {
      const note = geometry.notes.find((n) => n.voiceIndex === voiceMap(voiceIndex) && n.eventIndex === eventIndex);
      if (note) {
        const bar = geometry.bars.find((b) => b.voiceIndex === note.voiceIndex && b.measureIndex === note.measureIndex);
        const key = Math.round(time * 1e6);
        const other = onsets.get(key);
        if (!other || note.x < other.x) onsets.set(key, { seconds: time, x: note.x, systemIndex: bar?.systemIndex ?? 0 });
      }
      time += fraction(event.duration);
    });
    end = Math.max(end, time);
  });
  return { anchors: [...onsets.values()].sort((a, b) => a.seconds - b.seconds), end };
}

/** The place of the line at `seconds`: it glides between two notes of the same system and waits at the last note of a system. */
export function positionAt(track: PlayheadTrack, seconds: number): PlayheadPosition | undefined {
  const { anchors, end } = track;
  const first = anchors[0];
  if (!first) return undefined;
  if (seconds <= first.seconds) return { x: first.x, systemIndex: first.systemIndex };
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i] as PlayheadAnchor;
    const b = anchors[i + 1];
    const until = b ? b.seconds : end;
    if (seconds >= until) continue;
    if (!b || b.systemIndex !== a.systemIndex) return { x: a.x, systemIndex: a.systemIndex };
    const share = (seconds - a.seconds) / (b.seconds - a.seconds);
    return { x: a.x + (b.x - a.x) * share, systemIndex: a.systemIndex };
  }
  const last = anchors[anchors.length - 1] as PlayheadAnchor;
  return { x: last.x, systemIndex: last.systemIndex };
}

/** How far before and after the present the movement of the sheet looks, in seconds, and in how many steps. */
const GLIDE_SECONDS = 0.8;
const GLIDE_STEPS = 8;

/** The moments around `seconds` whose places decide where the sheet is. */
export function glideMoments(seconds: number): number[] {
  return Array.from({ length: 2 * GLIDE_STEPS + 1 }, (_, i) => seconds + (GLIDE_SECONDS * (i - GLIDE_STEPS)) / GLIDE_STEPS);
}

/**
 * How far a scrolling sheet is moved so that the line stays in the middle, from the places of the line around the present. The
 * line changes speed at every note (notes are not spaced like time), which would make the sheet lurch: the mean of the places
 * moves evenly. The ends of the sheet are taken into account place by place, so it also starts and stops moving gently.
 */
export function sheetScroll(places: readonly number[], width: number, sheetWidth: number): number {
  const most = Math.max(0, sheetWidth - width);
  return places.reduce((sum, x) => sum + Math.min(most, Math.max(0, x - width / 2)), 0) / Math.max(1, places.length);
}

/** The vertical extent of a system of the drawing (all its staves), so the line crosses them all. */
export function systemBox(geometry: NotationGeometry, systemIndex: number): { top: number; height: number } | undefined {
  const bars = geometry.bars.filter((bar) => bar.systemIndex === systemIndex);
  if (bars.length === 0) return undefined;
  const top = Math.min(...bars.map((bar) => bar.topLineY - 2 * bar.lineSpacing));
  const bottom = Math.max(...bars.map((bar) => bar.topLineY + 6 * bar.lineSpacing));
  return { top, height: bottom - top };
}
