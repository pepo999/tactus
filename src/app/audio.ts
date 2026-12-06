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
  overlapDb,
  semitoneRatio,
  volumeToDb,
  tickAt,
  type MetronomeSettings,
  type MetronomeVoice,
  type Oscillator,
  type SoundSettings,
  type Tick,
  type TickKind,
  type TimedNote,
  type Waveform,
} from '../core';
import { LATENCY_HINTS, loadSettings } from './settings';

/** The oscillators: each a polyphonic synth with its own waveform and envelope, all going through the limiter. */
interface Instrument {
  readonly synths: Tone.PolySynth[];
  /** The waveform and envelope each synth was last given: `set` rebuilds the oscillators of every voice, even those still fading out, which is heard as a click. */
  applied: string[];
  /** Whether each is on and its pitch offset, as last applied (read when a note is played). */
  offsets: { on: boolean; semitones: number; cents: number }[];
}
/**
 * The audio context asks the phone for a large output buffer ('playback'): on the owner's phone a single sine through the earphones
 * had popping sounds like a fire crackling, and the synth's own output measured clean (no jump between samples at the note
 * changes), so the pops came from buffer underruns of the small 'interactive' buffer. The delay this adds is not a problem:
 * the solfeggio takes the real output delay from the browser (`heardAt`), and the notes are scheduled ahead.
 */
const SHORT_LOOK_AHEAD = 0.1;
/**
 * Tone starts every note a little after it is scheduled (the look-ahead) so that a late page cannot make it late. With four voices
 * and several oscillators every chord change is a burst of work for the page, and a delay over the look-ahead makes the note start
 * badly (a crackle at a chord change; owner's tests on harmony). Pieces longer than `LONG_PIECE_SECONDS` use the long one.
 */
const LONG_LOOK_AHEAD = 0.4;
const LONG_PIECE_SECONDS = 2;
/** The output buffer is the owner's setting (read when the app starts, so a change reloads the app). */
function chosenLatencyHint(): 'playback' | number {
  try {
    return LATENCY_HINTS[loadSettings(localStorage).audioBuffer];
  } catch {
    return 'playback';
  }
}
// a time in seconds is accepted by the browser but Tone's types only list the named hints
const CONTEXT_OPTIONS = { latencyHint: chosenLatencyHint() as 'playback', lookAhead: SHORT_LOOK_AHEAD };
function makeContext(): Tone.Context {
  return new Tone.Context(CONTEXT_OPTIONS);
}

/** What the audio output is doing now, for the settings screen: sample rate in Hz and the output delay in ms. */
/**
 * The browser's own count of the times the output ran out of sound to play (an underrun: heard as a crackle), since the start of
 * the last playback of music. Only some browsers have it (`playoutStats`); undefined elsewhere. This tells a crackle that comes
 * from the device failing to keep up from one that is in the sound itself.
 */
export function underruns(): { events: number; ms: number } | undefined {
  const raw = Tone.getContext().rawContext as unknown as { playoutStats?: PlayoutStats; _nativeContext?: { playoutStats?: PlayoutStats } };
  const stats = raw.playoutStats ?? raw._nativeContext?.playoutStats;
  if (!stats) return undefined;
  return { events: stats.fallbackFramesEvents - (statsAtStart?.events ?? 0), ms: Math.round(stats.fallbackFramesDuration - (statsAtStart?.ms ?? 0)) };
}
interface PlayoutStats {
  readonly fallbackFramesEvents: number;
  readonly fallbackFramesDuration: number;
}
let statsAtStart: { events: number; ms: number } | undefined;

export function audioInfo(): { sampleRate: number; latencyMs: number } {
  const raw = Tone.getContext().rawContext as AudioContext;
  const latency = (raw.baseLatency ?? 0) + (raw.outputLatency ?? 0);
  return { sampleRate: raw.sampleRate, latencyMs: Math.round(latency * 1000) };
}

try {
  Tone.setContext(makeContext());
} catch {
  // no Web Audio here (a test): the default context stays
}

/**
 * Tone's polyphonic synth keeps a pool of voices and its garbage collector (every second) throws away the free ones beyond the
 * number recently in use. Building a voice (an oscillator, an envelope and a gain, connected to the output) while music plays
 * makes the audio glitch on a phone, and with a release time the old notes are still sounding when the new ones start, so every
 * change of chord needed new voices, and the first chord of a piece the most (owner's tests: a crackle just after the start of a
 * bar, most at the last bar of a four-voice piece where all the voices change together, only with many oscillators, and gone
 * with every release at 0). The voices are kept instead (at most `maxPolyphony` of them) and made before the music starts (`warmUp`).
 */
(Tone.PolySynth.prototype as unknown as { _collectGarbage: () => void })._collectGarbage = () => {};

/** Makes the voices a playback will need, silent (velocity 0), so none has to be built while the music plays. */
function warmUp(current: Instrument, notes: readonly TimedNote[]): void {
  const starts = new Map<string, number>();
  for (const timed of notes) {
    const key = timed.startSeconds.toFixed(3);
    starts.set(key, (starts.get(key) ?? 0) + 1);
  }
  // the notes of a change and the ones still fading out
  const wanted = Math.min(16, 2 * Math.max(1, ...starts.values()));
  const frequencies = Array.from({ length: wanted }, (_, i) => 100 + i);
  current.offsets.forEach((offset, index) => {
    if (offset.on) current.synths[index]?.triggerAttackRelease(frequencies, 0.01, Tone.now(), 0);
  });
}

let instrument: Instrument | undefined;
let limiter: Tone.Limiter | undefined;
/** Every oscillator goes through this gain, which follows the number of voices of the music being played, and then through the limiter. */
let master: Tone.Gain | undefined;
/** The frequency of A4, set from the settings. */
let tuning = DEFAULT_TUNING;

export function setTuning(hz: number): void {
  tuning = hz;
}

/** Safety net before the speakers: if the voices still add up too high, they are limited, not clipped. */
const LIMITER_DB = -2;

function oscillatorFor(waveform: Waveform): Tone.SynthOptions['oscillator'] {
  switch (waveform) {
    case 'pulse':
      return { type: 'pulse', width: 0.3 } as Tone.SynthOptions['oscillator'];
    case 'pwm':
      return { type: 'pwm', modulationFrequency: 0.6 } as Tone.SynthOptions['oscillator'];
    default:
      return { type: waveform } as Tone.SynthOptions['oscillator'];
  }
}

/**
 * Attenuation for the number of voices sounding together: the oscillators of every voice add up, and so do the tails of the
 * notes before (owner's report of clicking with four voices; measured offline: four voices with four oscillators peaked at 1.23,
 * 300 samples clipped). Nothing for one voice, then 10 log10(voices): -3 dB for two, -6 dB for four (two voices with four oscillators still peaked at 0.9 without it).
 */
export function voiceDb(voices: number): number {
  return voices <= 1 ? 0 : -10 * Math.log10(voices);
}

/** The level of an oscillator in dB: its waveform's headroom, turned down more when several sound, and by its own volume. */
function levelOf(oscillator: Oscillator, onCount: number): number {
  return HEADROOM_DB[oscillator.waveform] + overlapDb(onCount) + volumeToDb(oscillator.volume);
}

/**
 * Polyphonic synths with headroom, going through a limiter to the output.
 * Every voice peaks at full level, so without headroom two voices and the tail of
 * the previous notes overlap past the maximum: heard as distortion.
 */
function buildInstrument(settings: SoundSettings): Instrument {
  limiter ??= new Tone.Limiter(LIMITER_DB).toDestination();
  master ??= new Tone.Gain(1).connect(limiter);
  const synths = settings.oscillators.map((o) => {
    const synth = new Tone.PolySynth(Tone.Synth, { oscillator: oscillatorFor(o.waveform), envelope: o.envelope });
    synth.maxPolyphony = 16;
    synth.connect(master as Tone.Gain);
    return synth;
  });
  return { synths, offsets: [], applied: settings.oscillators.map((o) => JSON.stringify([o.waveform, o.envelope])) };
}

/** Sets the level for the number of voices of the music about to play (see `voiceDb`); `applySound` leaves it alone, so a change of settings during playback does not make the level jump. */
export function setVoices(voices: number): void {
  if (master) master.gain.value = 10 ** (voiceDb(voices) / 20);
}

/** What a player of notes needs: sound one note on every oscillator that is on. */
export interface Sound {
  play(frequency: number, durationSeconds: number, time?: number): void;
}

/** Creates the synths on first use, then updates them when the settings change; gives the way to play a note. */
export function applySound(settings: SoundSettings): Sound {
  instrument ??= buildInstrument(settings);
  const current = instrument;
  const onCount = settings.oscillators.filter((o) => o.on).length;
  settings.oscillators.forEach((o, index) => {
    const synth = current.synths[index] as Tone.PolySynth;
    const shape = JSON.stringify([o.waveform, o.envelope]);
    if (current.applied[index] !== shape) {
      synth.set({ oscillator: oscillatorFor(o.waveform), envelope: o.envelope });
      current.applied[index] = shape;
    }
    synth.volume.value = levelOf(o, onCount);
  });
  current.offsets = settings.oscillators.map((o) => ({ on: o.on, semitones: o.semitones, cents: o.cents }));
  return {
    play(frequency, durationSeconds, time) {
      current.offsets.forEach((offset, index) => {
        if (offset.on) current.synths[index]?.triggerAttackRelease(frequency * semitoneRatio(offset.semitones, offset.cents), durationSeconds, time);
      });
    },
  };
}

/** Plays a short middle C so the user can hear the current settings. */
export async function playTestNote(settings: SoundSettings): Promise<void> {
  await Tone.start();
  Tone.getContext().lookAhead = SHORT_LOOK_AHEAD;
  applySound(settings).play(frequencyOf(60, tuning), 1);
  setVoices(1);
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
  // a long piece is scheduled further ahead, so a busy page (the screen follows the music) cannot make a note late; a short one
  // (a preview of a note, an interval) keeps the small delay
  const longPiece = notes.reduce((end, timed) => Math.max(end, timed.startSeconds + timed.durationSeconds), 0) - fromSeconds > LONG_PIECE_SECONDS;
  Tone.getContext().lookAhead = longPiece ? LONG_LOOK_AHEAD : SHORT_LOOK_AHEAD;
  if (longPiece) {
    statsAtStart = undefined;
    const now = underruns();
    statsAtStart = now ? { events: now.events, ms: now.ms } : undefined;
  }
  const sound = applySound(settings);
  setVoices(new Set(notes.map((timed) => timed.voiceIndex)).size);
  if (instrument) warmUp(instrument, notes);
  const transport = Tone.getTransport();
  let end = 0;
  for (const timed of notes) {
    const finish = timed.startSeconds + timed.durationSeconds;
    end = Math.max(end, finish);
    if (finish <= fromSeconds) continue; // already played before the point we start from
    const start = Math.max(timed.startSeconds, fromSeconds);
    const frequency = frequencyOf(timed.midi, tuning);
    transport.schedule((time) => sound.play(frequency, finish - start, time), LEAD_IN + start - fromSeconds);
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
 * The `performance.now()` time at which something scheduled at context time `contextTime` is heard. The browser's own pairing of
 * the two clocks (`getOutputTimestamp`) is used when it has one, because it already includes the delay of the output device;
 * otherwise the current time and the reported output latency. (Before, the look-ahead of Tone was left out, which put every tap
 * 100 ms late.)
 */
function heardAt(contextTime: number): number {
  const raw = Tone.getContext().rawContext as AudioContext;
  const stamp = typeof raw.getOutputTimestamp === 'function' ? raw.getOutputTimestamp() : undefined;
  if (stamp && stamp.contextTime && stamp.performanceTime) return stamp.performanceTime + (contextTime - stamp.contextTime) * 1000;
  const latency = Number(raw.outputLatency ?? 0) || 0;
  return performance.now() + (contextTime - raw.currentTime + latency) * 1000;
}

/**
 * Plays the count-in and the passes of a rhythm: clicks on the beats and, if asked, the notes of the rhythm. Resolves when
 * it has been scheduled, with the `performance.now()` time at which the heard start (second 0 of the playback) happens, so
 * taps can be put on the same clock; the delay of the output device is included.
 */
export async function playRhythm(rhythm: RhythmPlayback, settings: SoundSettings, onEnd?: () => void): Promise<{ startedAt: number }> {
  await Tone.start();
  Tone.getContext().lookAhead = SHORT_LOOK_AHEAD;
  stopPlayback();
  const sound = applySound(settings);
  setVoices(1);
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
    transport.schedule((at) => sound.play(frequencyOf(72, tuning), 0.18, at), countIn + time);
  }
  if (rhythm.loop) {
    transport.loop = true;
    transport.loopStart = countIn;
    transport.loopEnd = countIn + rhythm.passSeconds;
  } else {
    transport.schedule((time) => Tone.getDraw().schedule(() => onEnd?.(), time), countIn + rhythm.passSeconds + 0.5);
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
  Tone.getContext().lookAhead = SHORT_LOOK_AHEAD;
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
  Tone.getContext().lookAhead = SHORT_LOOK_AHEAD;
  clickPlayer(voice)(Tone.now() + 0.02, 'bar');
}

/**
 * Builds the whole audio output again, on a new audio context. Used after the microphone has been used (the tuner): on a phone,
 * opening the microphone puts the audio in a call-like mode, and the output stream that existed before stays in it afterwards
 * (owner's report: thin, distorted sound until the app was restarted). A new context gets a normal output stream.
 */
export async function resetAudio(): Promise<void> {
  stopPlayback();
  for (const synth of instrument?.synths ?? []) synth.dispose();
  instrument = undefined;
  master?.dispose();
  master = undefined;
  limiter?.dispose();
  limiter = undefined;
  clickSynth?.dispose();
  clickSynth = undefined;
  clickLimiter?.dispose();
  clickLimiter = undefined;
  clickPlayers.clear();
  const old = Tone.getContext();
  // the earphones need a moment to leave their call mode after the microphone is released
  await new Promise((done) => setTimeout(done, 700));
  Tone.setContext(makeContext());
  try {
    await old.dispose();
  } catch {
    // the old context was already closed
  }
}

/** Stops the playback in progress and silences the notes still sounding. */
export function stopPlayback(): void {
  metronomeOn = false;
  scoreStart = undefined;
  const transport = Tone.getTransport();
  transport.stop();
  transport.cancel();
  transport.loop = false;
  instrument?.synths.forEach((synth) => synth.releaseAll());
}
