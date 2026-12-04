/**
 * The only place that makes sound (Tone.js). It applies the sound settings to a
 * polyphonic synth. Browsers and iOS need a user gesture before audio starts,
 * so `Tone.start()` is called from the play actions, never at load.
 */
import * as Tone from 'tone';
import { frequencyOf, DEFAULT_TUNING, HEADROOM_DB, SUPERSAW_OSCILLATORS, supersawSpreadCents, type SoundSettings, type TimedNote } from '../core';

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
export async function playNotes(notes: readonly TimedNote[], settings: SoundSettings, onEnd?: () => void): Promise<void> {
  await Tone.start();
  stopPlayback();
  const instrument = applySound(settings);
  const transport = Tone.getTransport();
  let end = 0;
  for (const timed of notes) {
    const frequency = frequencyOf(timed.midi, tuning);
    transport.schedule((time) => instrument.triggerAttackRelease(frequency, timed.durationSeconds, time), LEAD_IN + timed.startSeconds);
    end = Math.max(end, timed.startSeconds + timed.durationSeconds);
  }
  transport.schedule((time) => Tone.getDraw().schedule(() => onEnd?.(), time), LEAD_IN + end + 0.8);
  transport.start();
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

/** Stops the playback in progress and silences the notes still sounding. */
export function stopPlayback(): void {
  const transport = Tone.getTransport();
  transport.stop();
  transport.cancel();
  transport.loop = false;
  synth?.releaseAll();
}
