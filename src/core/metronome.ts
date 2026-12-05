/**
 * The metronome, without any sound or page: its settings (with the validation of what was saved), the beats of a bar and
 * which of them are accented, and the time between two ticks. The sound itself is in `app/audio.ts`.
 */
import { clampTempo } from './playback';

/** The click sounds the user can choose from (all synthesized, no sample files). */
export const METRONOME_VOICES = ['wood', 'beep', 'tick', 'bell'] as const;
export type MetronomeVoice = (typeof METRONOME_VOICES)[number];

/** Ticks per beat: 1 = only the beats, 2 = eighths, 3 = triplets, 4 = sixteenths. */
export const SUBDIVISIONS = [1, 2, 3, 4] as const;
export type Subdivision = (typeof SUBDIVISIONS)[number];

export const MIN_BEATS_PER_BAR = 1;
export const MAX_BEATS_PER_BAR = 12;
export const DEFAULT_METRONOME_TEMPO = 100;

export interface MetronomeSettings {
  /** Quarter notes per minute. */
  readonly bpm: number;
  /** Click on every tick. */
  readonly sound: boolean;
  /** Flash the screen on every beat. */
  readonly flash: boolean;
  readonly beatsPerBar: number;
  readonly subdivision: Subdivision;
  /** The first beat of a bar is stronger (higher and louder). */
  readonly accentFirst: boolean;
  readonly voice: MetronomeVoice;
  /** Keep playing when the screen is left (owner's request; otherwise it stops). */
  readonly keepPlaying: boolean;
}

export const DEFAULT_METRONOME: MetronomeSettings = {
  bpm: DEFAULT_METRONOME_TEMPO,
  sound: true,
  flash: false,
  beatsPerBar: 4,
  subdivision: 1,
  accentFirst: true,
  voice: 'wood',
  keepPlaying: false,
};

export function clampBeatsPerBar(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_METRONOME.beatsPerBar;
  return Math.min(MAX_BEATS_PER_BAR, Math.max(MIN_BEATS_PER_BAR, Math.round(value)));
}

/** Reads saved settings; anything damaged or missing falls back to the default, field by field. */
export function parseMetronomeSettings(data: unknown): MetronomeSettings {
  const source = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  const flag = (value: unknown, fallback: boolean): boolean => (typeof value === 'boolean' ? value : fallback);
  return {
    bpm: source.bpm === undefined ? DEFAULT_METRONOME.bpm : clampTempo(source.bpm),
    sound: flag(source.sound, DEFAULT_METRONOME.sound),
    flash: flag(source.flash, DEFAULT_METRONOME.flash),
    beatsPerBar: clampBeatsPerBar(source.beatsPerBar),
    subdivision: SUBDIVISIONS.find((s) => s === source.subdivision) ?? DEFAULT_METRONOME.subdivision,
    accentFirst: flag(source.accentFirst, DEFAULT_METRONOME.accentFirst),
    voice: METRONOME_VOICES.find((v) => v === source.voice) ?? DEFAULT_METRONOME.voice,
    keepPlaying: flag(source.keepPlaying, DEFAULT_METRONOME.keepPlaying),
  };
}

/** How strong a tick is: the first beat of a bar, another beat, or a subdivision between the beats. */
export type TickKind = 'bar' | 'beat' | 'sub';

export interface Tick {
  /** Position in the bar, from 0. */
  readonly beat: number;
  /** Position inside the beat, from 0 (0 = on the beat). */
  readonly sub: number;
  readonly kind: TickKind;
}

/** The tick with this number (counted from the start, 0 = the first beat of the first bar). */
export function tickAt(tick: number, subdivision: number, beatsPerBar: number, accentFirst: boolean): Tick {
  const beatNumber = Math.floor(tick / subdivision);
  const beat = beatNumber % beatsPerBar;
  const sub = tick % subdivision;
  const kind: TickKind = sub !== 0 ? 'sub' : beat === 0 && accentFirst ? 'bar' : 'beat';
  return { beat, sub, kind };
}

/** Seconds between two ticks. */
export function tickSeconds(bpm: number, subdivision: number): number {
  return 60 / (bpm * subdivision);
}

/** Taps further apart than this (seconds) start a new count. */
export const TAP_RESET_SECONDS = 2;
/** The last taps that count towards the tempo. */
export const TAP_WINDOW = 6;

/**
 * The tempo of a series of taps (times in seconds, oldest first): the mean gap of the last `TAP_WINDOW` taps, as bpm. Taps
 * before a pause longer than `TAP_RESET_SECONDS` are forgotten. Undefined until there are two taps.
 */
export function tapTempo(times: readonly number[]): number | undefined {
  let start = times.length - 1;
  while (start > 0 && (times[start] as number) - (times[start - 1] as number) <= TAP_RESET_SECONDS) start--;
  const recent = times.slice(Math.max(start, times.length - TAP_WINDOW));
  if (recent.length < 2) return undefined;
  const gap = ((recent[recent.length - 1] as number) - (recent[0] as number)) / (recent.length - 1);
  return gap > 0 ? clampTempo(60 / gap) : undefined;
}
