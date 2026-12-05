/**
 * The only place that makes sound (Tone.js). It applies the sound settings to a
 * polyphonic synth. Browsers and iOS need a user gesture before audio starts,
 * so `Tone.start()` is called from the play actions, never at load.
 */
import * as Tone from 'tone';
import {
  frequencyOf,
  DEFAULT_TUNING,
  HEADROOM_DB,
  SUPERSAW_OSCILLATORS,
  supersawSpreadCents,
  tickAt,
  type MetronomeSettings,
  type MetronomeVoice,
  type SoundSettings,
  type Tick,
  type TickKind,
  type TimedNote,
} from '../core';

let synth: Tone.PolySynth | undefined;
/** The frequency of A4, set from the settings. */
let tuning = DEFAULT_TUNING;

export function setTuning(hz: number): void {
  tuning = hz;
}

/** Safety net before the speakers: if the voices still add up too high, they are limited, not clipped. */
const LIMITER_DB = -2;

function oscillatorFor(settings: SoundSettings) {
  return settings.waveform === 'supersaw'
    ? ({ type: 'fatsawtooth', count: SUPERSAW_OSCILLATORS, spread: supersawSpreadCents(settings.supersawWidth) } as const)
    : ({ type: settings.waveform } as const);
}

/**
 * A polyphonic synth with headroom, going through a limiter to the output.
 * Every voice peaks at full level, so without headroom two voices and the tail of
 * the previous notes overlap past the maximum: heard as distortion.
 */
export function buildInstrument(settings: SoundSettings): Tone.PolySynth {
  const limiter = new Tone.Limiter(LIMITER_DB).toDestination();
  const instrument = new Tone.PolySynth(Tone.Synth, { oscillator: oscillatorFor(settings), envelope: settings.envelope });
  instrument.maxPolyphony = 16;
  instrument.volume.value = HEADROOM_DB[settings.waveform];
  instrument.connect(limiter);
  return instrument;
}

/** Creates the synth on first use, then updates it when the settings change. */
export function applySound(settings: SoundSettings): Tone.PolySynth {
  if (!synth) {
    synth = buildInstrument(settings);
  } else {
    synth.set({ oscillator: oscillatorFor(settings), envelope: settings.envelope });
    synth.volume.value = HEADROOM_DB[settings.waveform];
  }
  return synth;
}

/** Plays a short middle C so the user can hear the current settings. */
export async function playTestNote(settings: SoundSettings): Promise<void> {
  await Tone.start();
  applySound(settings).triggerAttackRelease(frequencyOf(60, tuning), 1);
}

/** Starts the playback this many seconds after the call, so the first notes are not clipped. */
const LEAD_IN = 0.1;

/**
 * Plays timed notes (see `toSeconds` in core/playback.ts) with the current sound
 * settings. A new call replaces the playback in progress. `onEnd` runs when the
 * last note has finished, and not when the playback is stopped.
 */
export async function playNotes(notes: readonly TimedNote[], settings: SoundSettings, onEnd?: () => void, fromSeconds = 0): Promise<void> {
  await Tone.start();
  stopPlayback();
  const instrument = applySound(settings);
  const transport = Tone.getTransport();
  let end = 0;
  for (const timed of notes) {
    const finish = timed.startSeconds + timed.durationSeconds;
    end = Math.max(end, finish);
    if (finish <= fromSeconds) continue; // already played before the point we start from
    const start = Math.max(timed.startSeconds, fromSeconds);
    const frequency = frequencyOf(timed.midi, tuning);
    transport.schedule((time) => instrument.triggerAttackRelease(frequency, finish - start, time), LEAD_IN + start - fromSeconds);
  }
  transport.schedule((time) => Tone.getDraw().schedule(() => onEnd?.(), time), LEAD_IN + Math.max(0, end - fromSeconds) + 0.8);
  scoreStart = { audioTime: Tone.now() + LEAD_IN, from: fromSeconds };
  transport.start();
}

/** Where the score clock started: the audio time of the position `from` (seconds in the music). */
let scoreStart: { audioTime: number; from: number } | undefined;

/** The position, in seconds of the music, of the playback in progress (0 before the first note; undefined when nothing plays). */
export function playbackPosition(): number | undefined {
  if (!scoreStart || Tone.getTransport().state !== 'started') return undefined;
  return Math.max(scoreStart.from, scoreStart.from + Tone.immediate() - scoreStart.audioTime);
}

let clickSynth: Tone.MembraneSynth | undefined;

function clicker(): Tone.MembraneSynth {
  clickSynth ??= new Tone.MembraneSynth({
    pitchDecay: 0.008,
    octaves: 2,
    envelope: { attack: 0.001, decay: 0.09, sustain: 0, release: 0.05 },
  }).toDestination();
  clickSynth.volume.value = -6;
  return clickSynth;
}

export interface RhythmPlayback {
  /** Seconds of one beat. */
  readonly beatSeconds: number;
  /** Beats of clicks before the rhythm (the count-in). */
  readonly countInBeats: number;
  /** Seconds of one pass of the rhythm, and the beats it has (clicks go on during it). */
  readonly passSeconds: number;
  readonly beatsPerBar: number;
  /** Click during the passes too. */
  readonly metronome: boolean;
  /** The times (seconds from the start of a pass) of the notes to play as a guide; none when the user plays alone. */
  readonly guideTimes: readonly number[];
  /** Go on with new passes until `stopPlayback` (otherwise the playback ends after one pass). */
  readonly loop: boolean;
}

/**
 * Plays the count-in and the passes of a rhythm: clicks on the beats and, if asked, the notes of the rhythm. Resolves when
 * it has been scheduled, with the `performance.now()` time at which the heard start (second 0 of the playback) happens, so
 * taps can be put on the same clock; the delay of the output device is included.
 */
export async function playRhythm(rhythm: RhythmPlayback, settings: SoundSettings, onEnd?: () => void): Promise<{ startedAt: number }> {
  await Tone.start();
  stopPlayback();
  const instrument = applySound(settings);
  const click = clicker();
  const transport = Tone.getTransport();
  const countIn = rhythm.countInBeats * rhythm.beatSeconds;
  const beatsInPass = Math.round(rhythm.passSeconds / rhythm.beatSeconds);
  const clickAt = (time: number, accent: boolean) =>
    transport.schedule((at) => click.triggerAttackRelease(accent ? 'G5' : 'C5', 0.03, at), time);
  for (let beat = 0; beat < rhythm.countInBeats; beat++) clickAt(beat * rhythm.beatSeconds, beat === 0);
  if (rhythm.metronome) {
    for (let beat = 0; beat < beatsInPass; beat++) clickAt(countIn + beat * rhythm.beatSeconds, beat % rhythm.beatsPerBar === 0);
  }
  for (const time of rhythm.guideTimes) {
    transport.schedule((at) => instrument.triggerAttackRelease(frequencyOf(72, tuning), 0.18, at), countIn + time);
  }
  if (rhythm.loop) {
    transport.loop = true;
    transport.loopStart = countIn;
    transport.loopEnd = countIn + rhythm.passSeconds;
  } else {
    transport.schedule((time) => Tone.getDraw().schedule(() => onEnd?.(), time), countIn + rhythm.passSeconds + 0.5);
  }
  const lead = 0.15;
  const audioStart = Tone.now() + lead;
  const latency = Number((Tone.getContext().rawContext as AudioContext).outputLatency ?? 0) || 0;
  const startedAt = performance.now() + (audioStart - Tone.now() + latency) * 1000;
  transport.start(audioStart);
  return { startedAt };
}

// ---------------------------------------------------------------- the metronome

/** How loud each kind of tick is, 0..1: the first beat of a bar stands out, the subdivisions stay in the background. */
const TICK_LEVEL: Readonly<Record<TickKind, number>> = { bar: 1, beat: 0.75, sub: 0.35 };

type ClickPlayer = (time: number, kind: TickKind) => void;
let clickLimiter: Tone.Limiter | undefined;
const clickPlayers = new Map<MetronomeVoice, ClickPlayer>();

/** The metronome clicks (synthesized, like everything else): made on first use, kept for the next time. */
function clickPlayer(voice: MetronomeVoice): ClickPlayer {
  const known = clickPlayers.get(voice);
  if (known) return known;
  clickLimiter ??= new Tone.Limiter(LIMITER_DB).toDestination();
  const output = clickLimiter;
  let player: ClickPlayer;
  switch (voice) {
    case 'wood': {
      const synth = new Tone.MembraneSynth({ pitchDecay: 0.008, octaves: 2, envelope: { attack: 0.001, decay: 0.09, sustain: 0, release: 0.05 } }).connect(output);
      player = (time, kind) => synth.triggerAttackRelease(kind === 'bar' ? 'G5' : 'C5', 0.03, time, TICK_LEVEL[kind]);
      break;
    }
    case 'beep': {
      const synth = new Tone.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.02 } }).connect(output);
      player = (time, kind) => synth.triggerAttackRelease(kind === 'bar' ? 1500 : kind === 'beat' ? 1000 : 800, 0.04, time, TICK_LEVEL[kind]);
      break;
    }
    case 'tick': {
      const synth = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.0005, decay: 0.025, sustain: 0, release: 0.01 } }).connect(output);
      player = (time, kind) => synth.triggerAttackRelease(0.02, time, TICK_LEVEL[kind]);
      break;
    }
    case 'bell': {
      const synth = new Tone.FMSynth({ harmonicity: 8, modulationIndex: 2, envelope: { attack: 0.001, decay: 0.25, sustain: 0, release: 0.1 } }).connect(output);
      player = (time, kind) => synth.triggerAttackRelease(kind === 'bar' ? 'C6' : 'G5', 0.1, time, TICK_LEVEL[kind]);
      break;
    }
  }
  clickPlayers.set(voice, player);
  return player;
}

let metronomeOn = false;
/** True while the metronome is sounding (any other playback stops it). */
export function isMetronomeRunning(): boolean {
  return metronomeOn;
}

/** What the page is told at every tick (at the moment it is heard). */
export interface MetronomeTick extends Tick {
  /** The screen should flash on this tick (only on the beats, not on the subdivisions). */
  readonly flash: boolean;
}

/**
 * Starts the metronome. `read` gives the settings at every tick, so the tempo, the sound and the flash can be changed while it
 * runs; the bar (beats and subdivision) is the one at the start: to change it, stop and start again. The ticks are scheduled on
 * the audio clock, not with timers, so they stay even when the page is busy; `onTick` runs when the tick is heard, so a flash
 * is in time with the click (and also when the click is turned off). Needs a user gesture, like any sound.
 */
export async function startMetronome(read: () => MetronomeSettings, onTick: (tick: MetronomeTick) => void): Promise<void> {
  await Tone.start();
  stopPlayback();
  const { beatsPerBar, subdivision } = read();
  const transport = Tone.getTransport();
  // one transport "quarter note" is one tick, so a change of tempo applies at once
  transport.bpm.value = read().bpm * subdivision;
  let counter = 0;
  transport.scheduleRepeat((time) => {
    const settings = read();
    transport.bpm.value = settings.bpm * subdivision;
    const tick = tickAt(counter++, subdivision, beatsPerBar, settings.accentFirst);
    if (settings.sound) clickPlayer(settings.voice)(time, tick.kind);
    Tone.getDraw().schedule(() => onTick({ ...tick, flash: settings.flash && tick.sub === 0 }), time);
  }, '4n');
  transport.start(Tone.now() + 0.1);
  metronomeOn = true;
}

/** Plays one click, to hear the sound that was chosen. */
export async function previewClick(voice: MetronomeVoice): Promise<void> {
  await Tone.start();
  clickPlayer(voice)(Tone.now() + 0.02, 'bar');
}

/** Stops the playback in progress and silences the notes still sounding. */
export function stopPlayback(): void {
  metronomeOn = false;
  scoreStart = undefined;
  const transport = Tone.getTransport();
  transport.stop();
  transport.cancel();
  transport.loop = false;
  synth?.releaseAll();
}
