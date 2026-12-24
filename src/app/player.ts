/**
 * Play, pause and stop for a score on the page, with the playhead: a thin translucent line that follows the music.
 * One player per screen. The music itself is scheduled by `playNotes` (audio.ts); here are the state (stopped, playing,
 * paused), the place where a pause left off, and the line.
 */
import { writtenTime, type PhraseBreath, type TimedNote } from '../core';
import { playNotes, playbackPosition, stopPlayback } from './audio';
import { h } from './dom';
import { icon, type IconName } from './icons';
import { buildTrack, glideMoments, positionAt, systemBox, type PlayheadTrack, type TimedSequence } from './notation/playhead';
import type { NotationView } from './notation/view';
import { createSteadyClock } from './steadyClock';

export type PlayerState = 'stopped' | 'playing' | 'paused';

export interface PlayRequest {
  /** What is played; a pause is resumed only by a request of the same kind. */
  readonly mode: string;
  readonly notes: readonly TimedNote[];
  /** The sequences drawn, to place the line (index = voice of the drawing). */
  readonly sequences: readonly TimedSequence[];
  readonly tempo: number;
  /** Seconds of music before the first event in `sequences`. */
  readonly lead?: number;
  /** The notes go on after the sheet, back over this part of it again and again (seconds of the sheet). */
  readonly loop?: { readonly from: number; readonly to: number };
  /** Silences in the notes that the sheet does not have: the line waits there. */
  readonly breaths?: readonly PhraseBreath[];
}

export interface Player {
  readonly state: () => PlayerState;
  /** The line: put it in the sheet with `view.mount(overlay, player.playhead)`. */
  readonly playhead: HTMLElement;
  play(request: PlayRequest, sound: Parameters<typeof playNotes>[1]): void;
  pause(): void;
  stop(): void;
}

/** A transport button: an icon with its name as label and tooltip. */
export function transportButton(name: IconName, label: string, action: () => void): HTMLButtonElement {
  return h('button', { class: 'chip transport', 'aria-label': label, title: label, onclick: action }, icon(name));
}

export function createPlayer(view: NotationView, onChange: () => void, playheadOn: () => boolean = () => true): Player {
  const playhead = h('div', { class: 'playhead', hidden: '' });
  let state: PlayerState = 'stopped';
  /** Where a pause left off, as a share of the whole music (so a change of tempo does not break it). */
  let resumeShare = 0;
  let pausedMode = '';
  let request: PlayRequest | undefined;
  let track: PlayheadTrack | undefined;
  let trackGeometry: unknown;
  let frame = 0;
  let sounded = false;
  let started = 0;
  let clock = createSteadyClock();

  const notesEnd = (): number => request?.notes.reduce((end, n) => Math.max(end, n.startSeconds + n.durationSeconds), 0) ?? 0.001;
  const total = (): number => Math.max(0.001, request?.loop || request?.breaths ? notesEnd() : (track?.end ?? notesEnd()));
  /** Where on the sheet the music is: after its end it goes round the repeated part. */
  const onSheet = (seconds: number): number => {
    const loop = request?.loop;
    return loop && seconds >= loop.to ? loop.from + ((seconds - loop.from) % (loop.to - loop.from)) : writtenTime(seconds, request?.breaths ?? []);
  };

  /** The moments of the sheet around this one; going round a repeated part, those on this side of the jump back. */
  const around = (seconds: number): number[] => {
    const loop = request?.loop;
    if (!loop) return glideMoments(seconds).map(onSheet);
    const from = seconds >= loop.to ? loop.from : 0;
    return glideMoments(onSheet(seconds)).map((moment) => Math.min(loop.to, Math.max(from, moment)));
  };

  function set(next: PlayerState): void {
    state = next;
    onChange();
  }

  function place(seconds: number): void {
    const geometry = view.geometry();
    if (!geometry || !request) return;
    if (geometry !== trackGeometry) {
      track = buildTrack(geometry, request.sequences, request.tempo, request.lead ?? 0);
      trackGeometry = geometry;
    }
    const where = positionAt(track as PlayheadTrack, onSheet(seconds));
    const box = where ? systemBox(geometry, where.systemIndex) : undefined;
    if (!where || !box) return;
    playhead.hidden = false;
    playhead.style.left = `${where.x}px`;
    playhead.style.top = `${box.top}px`;
    playhead.style.height = `${box.height}px`;
    if (state === 'playing') view.follow(around(seconds).map((moment) => positionAt(track as PlayheadTrack, moment)?.x ?? where.x));
  }

  function tick(): void {
    frame = 0;
    if (state !== 'playing') return;
    const seconds = playbackPosition();
    if (seconds === undefined) {
      // not started yet (the audio is waking up), or ended by someone else (another sound replaced it)
      if (sounded || performance.now() - started > 3000) {
        finish();
        return;
      }
    } else {
      sounded = true;
      place(clock(seconds, performance.now() / 1000));
    }
    frame = requestAnimationFrame(tick);
  }

  function finish(): void {
    cancelAnimationFrame(frame);
    frame = 0;
    playhead.hidden = true;
    resumeShare = 0;
    set('stopped');
  }

  return {
    state: () => state,
    playhead,
    play(next, sound) {
      const resuming = state === 'paused' && pausedMode === next.mode;
      request = next;
      track = undefined;
      trackGeometry = undefined;
      const end = total();
      const from = resuming ? resumeShare * end : 0;
      sounded = false;
      started = performance.now();
      clock = createSteadyClock();
      set('playing');
      void playNotes(next.notes, sound, finish, from);
      cancelAnimationFrame(frame);
      // with the line off nothing is drawn or scrolled while the music plays; the end comes from the audio
      frame = playheadOn() ? requestAnimationFrame(tick) : 0;
    },
    pause() {
      if (state !== 'playing') return;
      const seconds = playbackPosition() ?? 0;
      resumeShare = Math.min(0.999, seconds / total());
      pausedMode = request?.mode ?? '';
      cancelAnimationFrame(frame);
      frame = 0;
      stopPlayback();
      set('paused');
    },
    stop() {
      if (state === 'stopped') return;
      stopPlayback();
      finish();
    },
  };
}
