/**
 * The only place that makes sound. The notes are played by our own light synth on the browser's audio nodes (`synth.ts`); Tone.js
 * keeps the clocks: the audio contexts, the transport that hands out the notes of a piece, the metronome and its clicks.
 * Browsers and iOS need a user gesture before audio starts, so `Tone.start()` is called from the play actions, never at load.
 */
import * as Tone from 'tone';
import {
  frequencyOf,
  temperedFrequency,
  DEFAULT_TUNING,
  masterVolumeToDb,
  DEFAULT_MASTER_VOLUME,
  tickAt,
  type MetronomeSettings,
  type MetronomeVoice,
  type SoundSettings,
  type Tick,
  type TickKind,
  type TimedNote,
} from '../core';
import { LATENCY_HINTS, loadSettings } from './settings';
import { createRunGuard } from './runGuard';
import { ceilingCurve, createOutput, createSynth, type Synth, type SynthNote } from './synth';

/**
 * The audio context asks the phone for a large output buffer ('playback'): on the owner's phone a single sine through the earphones
 * had popping sounds like a fire crackling, and the synth's own output measured clean (no jump between samples at the note
 * changes), so the pops came from buffer underruns of the small 'interactive' buffer. The delay this adds is not a problem:
 * the solfeggio takes the real output delay from the browser (`heardAt`), and the notes are scheduled ahead.
 */
const SHORT_LOOK_AHEAD = 0.1;
/**
 * Three audio engines, each on its own audio context because the size of the output buffer belongs to the context:
 *  - 'music': pieces, intervals, written notes, the test note. A large output buffer (the "Buffer audio" setting): the owner's
 *    phone crackled with a small one. The notes are heard a little later for it.
 *  - 'live': the metronome and the solfeggio, which need exact time and a short delay.
 *  - 'keys': the keyboard, which must answer the finger.
 * Only the one in use runs (`quietOthers`). Every Tone node belongs to the context that was current when it was made: `use` makes
 * an engine the current one before anything is built or scheduled.
 */
type EngineKind = 'music' | 'live' | 'keys';

/**
 * 'keys': the keyboard's own engine. The smallest buffer ('interactive') crackled like a machine gun on the owner's phone, the
 * large one ('playback') delays the sound, so it asks for a buffer in between: 50 ms (the browser rounds it to what the device offers).
 * If it still crackles, raise it; if the delay bothers, lower it.
 */
const KEYS_LATENCY = 0.05;
/** The keys are played directly on the audio clock, so almost nothing is scheduled ahead. */
const KEYS_LOOK_AHEAD = 0.02;
/** A key's note is put this far ahead of the clock, so that its attack is never already late. */
const KEYS_AHEAD = 0.005;

interface Engine {
  readonly kind: EngineKind;
  readonly context: Tone.Context;
  /** Built at the first sound of the engine, on its own context. */
  synth: Synth | undefined;
  clickSynth: Tone.MembraneSynth | undefined;
  clickCeiling: Tone.WaveShaper | undefined;
  /** Where the click players and the rhythm clicks join, before the ceiling: it carries the master volume. */
  clickGain: Tone.Gain | undefined;
  readonly clickPlayers: Map<MetronomeVoice, ClickPlayer>;
  /** Where the score clock started: the audio time of the position `from` (seconds in the music). */
  scoreStart: { audioTime: number; from: number; until: number } | undefined;
  metronomeOn: boolean;
}

/** The output buffer is the owner's setting (read when the app starts, so a change reloads the app). */
function chosenLatencyHint(): 'playback' | number {
  try {
    return LATENCY_HINTS[loadSettings(localStorage).audioBuffer];
  } catch {
    return 'playback';
  }
}

const MUSIC_LOOK_AHEAD = 0.4;
/** Anything shorter than this (a note preview, an interval) goes to the engine that answers at once. */
const LONG_PIECE_SECONDS = 2;

/** A time in seconds is accepted by the browser but Tone's types only list the named hints. */
function makeContext(kind: EngineKind): Tone.Context {
  if (kind === 'live') return new Tone.Context({ latencyHint: 'playback', lookAhead: SHORT_LOOK_AHEAD });
  if (kind === 'keys') return new Tone.Context({ latencyHint: KEYS_LATENCY as unknown as 'interactive', lookAhead: KEYS_LOOK_AHEAD });
  const hint = chosenLatencyHint();
  // the look-ahead has to be longer than the output buffer
  return new Tone.Context({ latencyHint: hint as 'playback', lookAhead: typeof hint === 'number' ? hint + 0.15 : MUSIC_LOOK_AHEAD });
}

const engines: Partial<Record<EngineKind, Engine>> = {};
function engine(kind: EngineKind): Engine {
  let found = engines[kind];
  if (!found) {
    found = { kind, context: makeContext(kind), synth: undefined, clickSynth: undefined, clickCeiling: undefined, clickGain: undefined, clickPlayers: new Map(), scoreStart: undefined, metronomeOn: false };
    engines[kind] = found;
  }
  return found;
}
/** The engine in use: the one whose context Tone has as its current one. */
let active: Engine | undefined;
function use(kind: EngineKind): Engine {
  const wanted = engine(kind);
  if (active !== wanted) {
    Tone.setContext(wanted.context);
    active = wanted;
  }
  return wanted;
}
/** Makes an engine current and wakes its context (browsers want a user gesture for that). */
async function ready(kind: EngineKind): Promise<Engine> {
  // a rebuild after the microphone is still under way: wait for it, or the sound would go to engines that are about to be replaced
  if (resetting) await resetting;
  use(kind);
  await Tone.start();
  return use(kind);
}
const everyEngine = (): Engine[] => Object.values(engines);

try {
  use('live');
} catch {
  // no Web Audio here (a test): the default context stays
}

/** The frequency of A4, set from the settings. */
let tuning = DEFAULT_TUNING;

export function setTuning(hz: number): void {
  tuning = hz;
}

/** The browser's own context under Tone's wrapper: the synth builds its nodes there, without the wrapper's work for each of them. */
function nativeContext(e: Engine): AudioContext {
  const raw = e.context.rawContext as unknown as AudioContext & { _nativeAudioContext?: AudioContext };
  return raw._nativeAudioContext ?? raw;
}

/**
 * One level for every note, whatever plays it: a written note, a key of the keyboard or a voice of a piece. The limiter of the
 * synth holds back the chords (`synth.ts`), so nothing has to be turned down for the number of voices, and the keyboard is as loud as an exercise.
 */
const NOTE_DB = -1.5;
let masterVolumeDb = masterVolumeToDb(DEFAULT_MASTER_VOLUME);
/** The ceiling of the clicks reads its curve for inputs from -1 to 1, which stand for levels up to this. */
const CLICK_RANGE = 8;
const clickLevel = (): number => 10 ** (masterVolumeDb / 20) / CLICK_RANGE;

/** Sets the master volume (0..1, the setting) on every engine: the synth and the clicks, all before their limits. */
export function setMasterVolume(volume: number): void {
  masterVolumeDb = masterVolumeToDb(volume);
  for (const e of everyEngine()) {
    e.synth?.setLevel(NOTE_DB + masterVolumeDb);
    e.clickGain?.gain.setValueAtTime(clickLevel(), e.context.currentTime);
  }
}

/** The input of the clicks' chain: a gain with the master volume, then the soft ceiling, then the output. */
function clickInput(e: Engine): Tone.Gain {
  if (!e.clickCeiling) {
    // a click is too short for a limiter: the soft ceiling alone keeps it from being cut off
    e.clickCeiling = new Tone.WaveShaper(ceilingCurve(CLICK_RANGE)).toDestination();
  }
  e.clickGain ??= new Tone.Gain(clickLevel()).connect(e.clickCeiling);
  return e.clickGain;
}

/** The synth of an engine, with these settings. */
function synthOf(e: Engine, settings: SoundSettings): Synth {
  if (e.synth) e.synth.setSound(settings);
  else {
    const context = nativeContext(e);
    e.synth = createSynth(context, createOutput(context), settings);
    e.synth.setLevel(NOTE_DB + masterVolumeDb);
  }
  return e.synth;
}

/** Gives a change of the settings to the synths there are (the notes sounding keep their own waveform and envelope). */
export function applySound(settings: SoundSettings): void {
  for (const e of everyEngine()) e.synth?.setSound(settings);
}

// ---------------------------------------------------------------- the keyboard

/** The engine the keyboard sounds on. */
let keysEngine: Engine | undefined;
/** The notes held down, by key. */
const heldKeys = new Map<number, SynthNote>();

/** True when the engine's context is running (it gets up to 0.5 s and one `resume` to be). */
async function isRunning(e: Engine): Promise<boolean> {
  const raw = e.context.rawContext as AudioContext;
  for (let i = 0; i < 5; i++) {
    if (raw.state === 'running') return true;
    if (raw.state === 'closed') return false;
    await raw.resume().catch(() => undefined);
    await new Promise((done) => setTimeout(done, 100));
  }
  return raw.state === 'running';
}

/**
 * Prepares the keyboard: makes the audio context ready (call it from a tap, for the browser's gesture rule). It sounds on the 'keys' engine (a 50 ms output buffer).
 */
export async function keyboardOn(settings: SoundSettings): Promise<void> {
  let e = await ready('keys');
  // self-heal (owner: after glitches at low battery the keyboard stayed silent until the app was restarted): a context that
  // does not run after the wake-up is given a moment, then every engine is built again
  if (!(await isRunning(e))) {
    await resetAudio();
    e = await ready('keys');
  }
  synthOf(e, settings);
  keysEngine = e;
  quietOthers(e);
}

/**
 * Every engine has its own audio context, and each one is a running output stream even when nothing plays. On some phones several
 * streams to the same output make the mixer underrun at random (owner: a single held note glitched in the keyboard), so the engine
 * in use is the only one running, but for a running metronome. `ready` wakes any of them when it is needed (`Tone.start`).
 */
function quietOthers(keep: Engine): void {
  for (const other of everyEngine()) {
    if (other === keep || other.metronomeOn) continue;
    const raw = other.context.rawContext as AudioContext;
    if (raw.state !== 'running') continue;
    other.synth?.clearRoom();
    void raw.suspend().catch(() => undefined);
  }
}

/** Leaving the keyboard. */
export function keyboardOff(): void {
  allKeysUp();
}

/**
 * Makes the keyboard's engine sound again if something else took the audio while the screen was open (a test note from the
 * options sheet suspends the other engines). Called from the press itself, the gesture the
 * browser wants for a resume.
 */
function wakeKeys(e: Engine): void {
  const raw = e.context.rawContext as AudioContext;
  if (raw.state === 'suspended') {
    quietOthers(e);
    void raw.resume().catch(() => undefined);
  }
}

/** A key goes down: its note starts at once and sounds until `keyUp`. `frequency` is the written note (tuning and temperament applied by the caller). */
export function keyDown(key: number, frequency: number): void {
  const e = keysEngine;
  if (!e?.synth) return;
  wakeKeys(e);
  keyUp(key); // a key that is already down (another finger) is released and struck again
  heldKeys.set(key, e.synth.start(frequency, nativeContext(e).currentTime + KEYS_AHEAD));
}

/** A key goes up: its note plays its release. */
export function keyUp(key: number): void {
  const e = keysEngine;
  if (!e) return;
  heldKeys.get(key)?.release(nativeContext(e).currentTime + KEYS_AHEAD);
  heldKeys.delete(key);
}

/** Releases every key (the page was hidden, the screen was left...). */
export function allKeysUp(): void {
  for (const key of [...heldKeys.keys()]) keyUp(key);
}

// ---------------------------------------------------------------- written notes and the test note

/**
 * A short piece (a written note, an interval, a chord) is not scheduled on the transport: all its notes are put on the audio clock
 * at once, a margin ahead of the output buffer, so nothing the page does can make them late. The note before is released, not cut.
 */
const SHORT_AHEAD = 0.05;
let lastShort: SynthNote[] = [];

async function playShort(notes: readonly TimedNote[], settings: SoundSettings, onEnd: (() => void) | undefined, fromSeconds: number): Promise<void> {
  const token = runs.begin();
  const e = await ready('music');
  if (!runs.isCurrent(token)) return;
  // a written note takes the place of a piece, but leaves the metronome alone; anything longer stops everything
  const single = notes.length === 1 && !onEnd;
  if (!single || engines.music?.context.transport.state === 'started') silence();
  quietOthers(e);
  const synth = synthOf(e, settings);
  const raw = nativeContext(e);
  const at = raw.currentTime + SHORT_AHEAD + (Number(raw.baseLatency) || 0);
  for (const note of lastShort) note.release(at);
  const sounding = notes.filter((timed) => timed.startSeconds + timed.durationSeconds > fromSeconds);
  lastShort = sounding.map((timed) => {
    const begin = Math.max(timed.startSeconds, fromSeconds);
    return synth.start(temperedFrequency(timed.midi, tuning, timed.cents ?? 0), at + begin - fromSeconds, timed.startSeconds + timed.durationSeconds - begin);
  });
  const end = Math.max(fromSeconds, ...sounding.map((timed) => timed.startSeconds + timed.durationSeconds));
  e.scoreStart = undefined;
  if (!onEnd) return;
  e.scoreStart = { audioTime: at, from: fromSeconds, until: at + end - fromSeconds + 0.8 };
  playing = e;
  window.setTimeout(() => (runs.isCurrent(token) ? onEnd() : undefined), (e.scoreStart.until - raw.currentTime) * 1000);
}

/** Plays a short middle C so the user can hear the current settings. */
export async function playTestNote(settings: SoundSettings, cents = 0): Promise<void> {
  await playShort([{ voiceIndex: 0, midi: 60, startSeconds: 0, durationSeconds: 1, cents }], settings, undefined, 0);
}

/** Starts the playback this many seconds after the call, so the first notes are not clipped. */
const LEAD_IN = 0.1;

/**
 * Plays timed notes (see `toSeconds` in core/playback.ts) with the current sound
 * settings. A new call replaces the playback in progress. `onEnd` runs when the
 * last note has finished, and not when the playback is stopped.
 */
export async function playNotes(notes: readonly TimedNote[], settings: SoundSettings, onEnd?: () => void, fromSeconds = 0): Promise<void> {
  const length = notes.reduce((end, timed) => Math.max(end, timed.startSeconds + timed.durationSeconds), 0) - fromSeconds;
  if (length <= LONG_PIECE_SECONDS) return playShort(notes, settings, onEnd, fromSeconds);
  const token = runs.begin();
  const e = await ready('music');
  // a stop or a newer start that came while we waited for the audio context wins
  if (!runs.isCurrent(token)) return;
  silence();
  // the other engines' contexts are idle output streams: on some phones several streams make the mixer underrun (see `quietOthers`)
  quietOthers(e);
  const synth = synthOf(e, settings);
  const transport = Tone.getTransport();
  const draw = Tone.getDraw();
  let end = 0;
  for (const timed of notes) {
    const finish = timed.startSeconds + timed.durationSeconds;
    end = Math.max(end, finish);
    if (finish <= fromSeconds) continue; // already played before the point we start from
    const start = Math.max(timed.startSeconds, fromSeconds);
    const frequency = temperedFrequency(timed.midi, tuning, timed.cents ?? 0);
    transport.schedule((time) => {
      if (!runs.isCurrent(token)) return;
      synth.start(frequency, time, finish - start);
    }, LEAD_IN + start - fromSeconds);
  }
  transport.schedule((time) => draw.schedule(() => (runs.isCurrent(token) ? onEnd?.() : undefined), time), LEAD_IN + Math.max(0, end - fromSeconds) + 0.8);
  e.scoreStart = { audioTime: Tone.now() + LEAD_IN, from: fromSeconds, until: Number.POSITIVE_INFINITY };
  playing = e;
  transport.start();
}

/** The engine that played last, whose clock the playhead follows. */
let playing: Engine | undefined;

/** The position, in seconds of the music, of the playback in progress (0 before the first note; undefined when nothing plays). */
export function playbackPosition(): number | undefined {
  const e = playing;
  if (!e?.scoreStart || e.context.currentTime > e.scoreStart.until) return undefined;
  return Math.max(e.scoreStart.from, e.scoreStart.from + e.context.immediate() - e.scoreStart.audioTime);
}

function clicker(e: Engine): Tone.MembraneSynth {
  e.clickSynth ??= new Tone.MembraneSynth({
    pitchDecay: 0.008,
    octaves: 2,
    envelope: { attack: 0.001, decay: 0.09, sustain: 0, release: 0.05 },
  }).connect(clickInput(e));
  e.clickSynth.volume.value = -6;
  return e.clickSynth;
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
 * The `performance.now()` time at which something scheduled at context time `contextTime` is heard. The browser's own pairing of
 * the two clocks (`getOutputTimestamp`) is used when it has one, because it already includes the delay of the output device;
 * otherwise the current time and the reported output latency. (Before, the look-ahead of Tone was left out, which put every tap
 * 100 ms late.)
 */
function heardAt(contextTime: number): number {
  const raw = (active ?? use('live')).context.rawContext as AudioContext;
  const stamp = typeof raw.getOutputTimestamp === 'function' ? raw.getOutputTimestamp() : undefined;
  // from the current time and the delays the browser reports (the output buffer is `baseLatency`, the device `outputLatency`)
  const latency = (Number(raw.baseLatency ?? 0) || 0) + (Number(raw.outputLatency ?? 0) || 0);
  const fromLatency = performance.now() + (contextTime - raw.currentTime + latency) * 1000;
  if (stamp && stamp.contextTime && stamp.performanceTime) {
    const fromStamp = stamp.performanceTime + (contextTime - stamp.contextTime) * 1000;
    // owner's phone: the line ran ahead of the sound by up to a second, so the stamp left out part of the delay; the later of the two wins
    return Math.max(fromStamp, fromLatency);
  }
  return fromLatency;
}

/**
 * Plays the count-in and the passes of a rhythm: clicks on the beats and, if asked, the notes of the rhythm. Resolves when
 * it has been scheduled, with the `performance.now()` time at which the heard start (second 0 of the playback) happens, so
 * taps can be put on the same clock; the delay of the output device is included.
 */
export async function playRhythm(rhythm: RhythmPlayback, settings: SoundSettings, onEnd?: () => void): Promise<{ startedAt: number }> {
  const token = runs.begin();
  const e = await ready('live');
  if (!runs.isCurrent(token)) return { startedAt: performance.now() };
  silence();
  quietOthers(e);
  const synth = synthOf(e, settings);
  const click = clicker(e);
  const transport = Tone.getTransport();
  const draw = Tone.getDraw();
  const countIn = rhythm.countInBeats * rhythm.beatSeconds;
  const beatsInPass = Math.round(rhythm.passSeconds / rhythm.beatSeconds);
  const clickAt = (time: number, accent: boolean) =>
    transport.schedule((at) => click.triggerAttackRelease(accent ? 'G5' : 'C5', 0.03, at), time);
  for (let beat = 0; beat < rhythm.countInBeats; beat++) clickAt(beat * rhythm.beatSeconds, beat === 0);
  if (rhythm.metronome) {
    for (let beat = 0; beat < beatsInPass; beat++) clickAt(countIn + beat * rhythm.beatSeconds, beat % rhythm.beatsPerBar === 0);
  }
  for (const time of rhythm.guideTimes) {
    transport.schedule((at) => void synth.start(frequencyOf(72, tuning), at, 0.18), countIn + time);
  }
  if (rhythm.loop) {
    transport.loop = true;
    transport.loopStart = countIn;
    transport.loopEnd = countIn + rhythm.passSeconds;
  } else {
    transport.schedule((time) => draw.schedule(() => onEnd?.(), time), countIn + rhythm.passSeconds + 0.5);
  }
  const lead = 0.15;
  // `Tone.now()` is the context time plus Tone's look-ahead (0.1 s), and an event scheduled at `audioStart` is heard at that context time
  const audioStart = Tone.now() + lead;
  transport.start(audioStart);
  return { startedAt: heardAt(audioStart) };
}

// ---------------------------------------------------------------- the metronome

/** How loud each kind of tick is, 0..1: the first beat of a bar stands out, the subdivisions stay in the background. */
const TICK_LEVEL: Readonly<Record<TickKind, number>> = { bar: 1, beat: 0.75, sub: 0.35 };

type ClickPlayer = (time: number, kind: TickKind) => void;

/** The metronome clicks (synthesized, like everything else): made on first use, kept for the next time. */
function clickPlayer(e: Engine, voice: MetronomeVoice): ClickPlayer {
  const known = e.clickPlayers.get(voice);
  if (known) return known;
  const output = clickInput(e);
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
  e.clickPlayers.set(voice, player);
  return player;
}

/** True while the metronome is sounding (any other playback stops it). */
export function isMetronomeRunning(): boolean {
  return everyEngine().some((e) => e.metronomeOn);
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
  const token = runs.begin();
  const e = await ready('live');
  if (!runs.isCurrent(token)) return;
  silence();
  quietOthers(e);
  const { beatsPerBar, subdivision } = read();
  const transport = Tone.getTransport();
  const draw = Tone.getDraw();
  // one transport "quarter note" is one tick, so a change of tempo applies at once
  transport.bpm.value = read().bpm * subdivision;
  let counter = 0;
  transport.scheduleRepeat((time) => {
    const settings = read();
    transport.bpm.value = settings.bpm * subdivision;
    const tick = tickAt(counter++, subdivision, beatsPerBar, settings.accentFirst);
    if (settings.sound) clickPlayer(e, settings.voice)(time, tick.kind);
    draw.schedule(() => onTick({ ...tick, flash: settings.flash && tick.sub === 0 }), time);
  }, '4n');
  transport.start(Tone.now() + 0.1);
  e.metronomeOn = true;
}

/** Plays one click, to hear the sound that was chosen. */
export async function previewClick(voice: MetronomeVoice): Promise<void> {
  const e = await ready('live');
  clickPlayer(e, voice)(Tone.now() + 0.02, 'bar');
}

/**
 * Builds the whole audio output again, on a new audio context. Used after the microphone has been used (the tuner): on a phone,
 * opening the microphone puts the audio in a call-like mode, and the output stream that existed before stays in it afterwards
 * (owner's report: thin, distorted sound until the app was restarted). A new context gets a normal output stream.
 */
let resetting: Promise<void> | undefined;
/** Rebuilds every engine; calls that overlap share one rebuild, and `ready` waits for it. */
export function resetAudio(): Promise<void> {
  if (!resetting) {
    resetting = rebuildAudio().finally(() => {
      resetting = undefined;
    });
  }
  return resetting;
}
async function rebuildAudio(): Promise<void> {
  stopPlayback();
  const old = everyEngine();
  for (const e of old) {
    e.synth?.dispose();
    e.clickSynth?.dispose();
    e.clickGain?.dispose();
    e.clickCeiling?.dispose();
  }
  const kinds = old.map((e) => e.kind);
  for (const kind of kinds) delete engines[kind];
  active = undefined;
  playing = undefined;
  keysEngine = undefined;
  heldKeys.clear();
  lastShort = [];
  // the earphones need a moment to leave their call mode after the microphone is released
  await new Promise((done) => setTimeout(done, 700));
  use('live');
  for (const kind of kinds) if (kind !== 'live') engine(kind);
  for (const e of old) {
    try {
      await e.context.dispose();
    } catch {
      // the old context was already closed
    }
  }
}

/** Stops the playback in progress (on either engine) and silences the notes still sounding; the room rings on, unless the microphone is about to listen (`roomToo`). */
export function stopPlayback(roomToo = false): void {
  runs.cancel();
  silence();
  if (roomToo) for (const e of everyEngine()) e.synth?.clearRoom();
}

/** The run counter: a start that awaited the audio context and finds it changed (a stop, a newer start) does nothing. */
const runs = createRunGuard();

/** The stop itself, without cancelling the run of the caller (a start calls it after its own check). */
function silence(): void {
  allKeysUp();
  for (const e of everyEngine()) {
    e.metronomeOn = false;
    e.scoreStart = undefined;
    const transport = e.context.transport;
    transport.stop();
    transport.cancel();
    transport.loop = false;
    e.synth?.silence();
  }
}
