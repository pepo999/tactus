/**
 * Transcription, step 2: the pitch line. Each frame offers a few pitches that would explain it; the line is the cheapest path
 * through the whole recording (dynamic programming): little doubt in every frame, no jumps without a reason, silence where the
 * sound is not periodic or far below the level of the recording. So an octave error of one frame, a breathy moment or a passing
 * harmonic is settled by what comes before and after it. Pure.
 */
import type { Frame } from './analyser';

/** The price of an octave lower: every multiple of the period explains the sound as well, the shortest is the pitch. */
const OCTAVE_COST = 0.09;
/** The price of a silent frame (a pitch with more doubt than this is not a pitch): for a clear recording, and at most for a breathy or noisy one. */
const SILENCE_COST = 0.36;
const NOISY_SILENCE_COST = 0.5;
/** ... in between, this much above the usual doubt of the loud frames. */
const DOUBT_MARGIN = 0.16;
/** The price of starting or ending a pitch. */
const SWITCH_COST = 0.25;
const JUMP_COST = 0.08;
const MAX_JUMP_COST = 0.8;
/** Sound this many dB under the loud parts of the recording starts to count as silence (a room's echo, the tail of a note). */
const QUIET_DB = 28;

export const decibels = (level: number): number => 20 * Math.log10(Math.max(level, 1e-7));

/** The level of the loud parts (dB): what a tenth of the frames that have a pitch are above. */
export function loudness(frames: readonly Frame[]): number {
  const levels = frames.filter((f) => f.candidates.some((c) => c.doubt < 0.5)).map((f) => decibels(f.level));
  if (levels.length === 0) return -120;
  levels.sort((a, b) => a - b);
  return levels[Math.floor(levels.length * 0.9)] as number;
}

/** What silence costs in this recording: the noisier its loud parts, the more doubt a pitch may have. */
function silenceCost(frames: readonly Frame[], loud: number): number {
  const doubts = frames.filter((f) => decibels(f.level) > loud - 10).map((f) => f.candidates.reduce((least, c) => Math.min(least, c.doubt), 1));
  if (doubts.length === 0) return SILENCE_COST;
  doubts.sort((a, b) => a - b);
  return Math.max(SILENCE_COST, Math.min(NOISY_SILENCE_COST, (doubts[doubts.length >> 1] as number) + DOUBT_MARGIN));
}

/** The pitch of every frame as a fractional MIDI number, or undefined where nothing sounds. */
export function pitchLine(frames: readonly Frame[]): (number | undefined)[] {
  if (frames.length === 0) return [];
  const loud = loudness(frames);
  const silence = silenceCost(frames, loud);
  // the states of a frame: silence, then its candidates
  let costs: number[] = [];
  let pitches: (number | undefined)[] = [];
  const back: number[][] = [];
  const states: (number | undefined)[][] = [];
  for (const frame of frames) {
    const faint = Math.max(0, loud - QUIET_DB - decibels(frame.level)) * 0.03;
    const nextPitches: (number | undefined)[] = [undefined, ...frame.candidates.map((c) => c.midi)];
    // the pitches below the highest believable one of the same frame are the ones that may be multiples of it
    const best = Math.min(...frame.candidates.map((c) => c.doubt));
    const top = Math.max(...frame.candidates.filter((c) => c.doubt <= best + 0.15).map((c) => c.midi));
    const own = [silence, ...frame.candidates.map((c) => c.doubt + faint + (OCTAVE_COST * Math.max(0, top - c.midi)) / 12)];
    const from: number[] = [];
    const next = own.map((cost, to) => {
      if (costs.length === 0) return cost;
      let best = Infinity;
      let origin = 0;
      const pitch = nextPitches[to];
      for (let i = 0; i < costs.length; i++) {
        const before = pitches[i];
        const move =
          pitch === undefined ? (before === undefined ? 0 : SWITCH_COST) : before === undefined ? SWITCH_COST : Math.min(MAX_JUMP_COST, JUMP_COST * Math.abs(pitch - before));
        const total = (costs[i] as number) + move;
        if (total < best) {
          best = total;
          origin = i;
        }
      }
      from[to] = origin;
      return best + cost;
    });
    back.push(from);
    states.push(nextPitches);
    costs = next;
    pitches = nextPitches;
  }
  const line = new Array<number | undefined>(frames.length);
  let state = costs.indexOf(Math.min(...costs));
  for (let i = frames.length - 1; i >= 0; i--) {
    line[i] = (states[i] as (number | undefined)[])[state];
    state = back[i]?.[state] ?? 0;
  }
  return line;
}
