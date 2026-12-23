/**
 * The only place that makes sound (Tone.js). It applies the sound settings to a
 * polyphonic synth. Browsers and iOS need a user gesture before audio starts,
 * so `Tone.start()` is called from the play actions, never at load.
 */
import * as Tone from 'tone';
import {
  frequencyOf,
  temperedFrequency,
  DEFAULT_TUNING,
  HEADROOM_DB,
  overlapDb,
  semitoneRatio,
  volumeToDb,
  masterVolumeToDb,
  DEFAULT_MASTER_VOLUME,
  VIBRATO_MAX_DELAY,
  vibratoDepth,
  usesFilter,
  partialsOf,
  LFO_CUTOFF_CENTS,
  tickAt,
  type MetronomeSettings,
  type MetronomeVoice,
  type LfoTarget,
  type Oscillator,
  type SoundSettings,
  type Tick,
  type TickKind,
  type TimedNote,
  type Waveform,
} from '../core';
import { LATENCY_HINTS, loadSettings } from './settings';
import { createVoiceTable, heldKeys, release, take, type VoiceTable } from './keyboard/voices';
import { createRunGuard } from './runGuard';

/** The oscillators: each a polyphonic synth with its own waveform and envelope, all going through the limiter. */
interface Instrument {
  readonly synths: Tone.PolySynth[];
  /** The waveform and the envelope each synth was last given. */
  applied: { wave: string; envelope: string }[];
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
 * Two audio engines, each on its own audio context (owner's tests on the phone, where a small output buffer made harmony and
 * counterpoint crackle while a large one cured it, but made everything that must answer at once late or crackly):
 *  - 'music': the playback of a piece (counterpoint, harmony, a dictation melody). A large output buffer (the "Buffer audio"
 *    setting) and a look-ahead longer than that buffer, so a hold-up of the phone's audio cannot leave a gap.
 *  - 'live': what must answer at once or keep exact time: interval questions, the metronome, the solfeggio. The small buffer the
 *    app always had. Written notes and the test note are NOT here any more: they sound on 'music' (see `playPreview`).
 * Every Tone node belongs to the context that was current when it was made, so each engine keeps its own synths, limiter and
 * transport; `use` makes one of them the current one before anything is built or scheduled.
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

interface Effects {
  vibrato?: Tone.Vibrato | undefined;
  filter?: Tone.Filter | undefined;
  /** The gain the LFO moves (a tremolo). */
  tremolo?: Tone.Gain | undefined;
  lfo?: Tone.LFO | undefined;
  /** What the LFO is joined to. */
  lfoTarget?: LfoTarget | undefined;
}

interface Engine {
  readonly kind: EngineKind;
  readonly context: Tone.Context;
  instrument: Instrument | undefined;
  limiter: Tone.Limiter | undefined;
  /** Every oscillator goes through this gain, which follows the number of voices of the music being played, and then through the limiter. */
  master: Tone.Gain | undefined;
  /** Synths replaced by a change of the sound, still finishing their notes. */
  readonly retired: Set<Tone.PolySynth>;
  /** What the whole sound goes through between the master gain and the limiter; each exists only while the sound uses it. */
  readonly effects: Effects;
  clickSynth: Tone.MembraneSynth | undefined;
  clickLimiter: Tone.Limiter | undefined;
  /** Where the click players and the rhythm clicks join, before `clickLimiter`: it carries the master volume. */
  clickGain: Tone.Gain | undefined;
  readonly clickPlayers: Map<MetronomeVoice, ClickPlayer>;
  /** The keyboard's own voices (monophonic synths addressed by key), built by `keyboardOn`. */
  keys: KeyPool | undefined;
  /** The voices of the written notes (see `playPreview`). */
  previews: PreviewPool | undefined;
  /** Where the score clock started: the audio time of the position `from` (seconds in the music). */
  scoreStart: { audioTime: number; from: number } | undefined;
  metronomeOn: boolean;
  /** The audio time of the latest note handed to the synths by a playback: attacks up to this time may still be pending after a stop. */
  lastPlayTime: number;
  /** True from a stop until the next start: the master gain is held at 0 so notes already handed to Web Audio are not heard. */
  gated: boolean;
  /** The audio time before which the gain stays down after a stop (the pending attacks of the old playback have passed). */
  gateUntil: number;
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
    found = { kind, context: makeContext(kind), instrument: undefined, limiter: undefined, master: undefined, retired: new Set(), effects: {}, clickSynth: undefined, clickLimiter: undefined, clickGain: undefined, clickPlayers: new Map(), keys: undefined, previews: undefined, scoreStart: undefined, metronomeOn: false, lastPlayTime: 0, gated: false, gateUntil: 0 };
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
function warmUp(current: Instrument, notes: readonly TimedNote[], now: number): void {
  const starts = new Map<string, number>();
  for (const timed of notes) {
    const key = timed.startSeconds.toFixed(3);
    starts.set(key, (starts.get(key) ?? 0) + 1);
  }
  // the notes of a change and the ones still fading out
  const wanted = Math.min(16, 2 * Math.max(1, ...starts.values()));
  const frequencies = Array.from({ length: wanted }, (_, i) => 100 + i);
  current.offsets.forEach((offset, index) => {
    if (offset.on) current.synths[index]?.triggerAttackRelease(frequencies, 0.01, now, 0);
  });
}

/** The frequency of A4, set from the settings. */
let tuning = DEFAULT_TUNING;

export function setTuning(hz: number): void {
  tuning = hz;
}

/** Safety net before the speakers: if the voices still add up too high, they are limited, not clipped. */
const LIMITER_DB = -2;

type Wave = Pick<Oscillator, 'waveform' | 'harmonics'>;
/** What makes an oscillator what it is: a synth is built again when this changes, while a new envelope is only set. */
const waveKey = ({ waveform, harmonics }: Wave): string => `${waveform} ${harmonics}`;

function oscillatorFor({ waveform, harmonics }: Wave): Tone.SynthOptions['oscillator'] {
  const partials = partialsOf(waveform, harmonics);
  if (partials) return { type: 'custom', partials } as Tone.SynthOptions['oscillator'];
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
 * notes before (owner's report of clicking with four voices; measured offline with the worst sound, four oscillators: with no
 * attenuation the peak was 0.9 with two voices and 1.23 with four, the limiter's ceiling being 0.79).
 * It was -10 log10(voices) (-3 dB for two, -6 dB for four); the owner found two voices much quieter than one, so it is now
 * 1.5 dB less per extra voice (0, -1.5, -3, -4.5 dB for one to four voices). Even for the worst measured sound the peak then stays
 * at about 0.76 or less, under the ceiling (0.9 x 0.84, and 1.23 x 0.6); sounds with fewer oscillators peak far lower.
 */
export function voiceDb(voices: number): number {
  return voices <= 1 ? 0 : -1.5 * (voices - 1);
}

/** The level of an oscillator in dB: its waveform's headroom, turned down more when several sound, and by its own volume. */
function levelOf(oscillator: Oscillator, onCount: number): number {
  return HEADROOM_DB[oscillator.waveform] + overlapDb(onCount) + volumeToDb(oscillator.volume);
}

/**
 * Gives a synth its level from this very moment. `volume.value =` would do it one look-ahead later (Tone writes at its `now()`),
 * and a written note starts before that: the first note after a start of the app, on new synths, sounded at full level
 * (owner's report: dangerously loud).
 */
function setLevelNow(synth: { readonly volume: Tone.Param<'decibels'>; readonly context: { readonly currentTime: number } }, db: number): void {
  const now = synth.context.currentTime;
  synth.volume.cancelScheduledValues(now);
  synth.volume.setValueAtTime(db, now);
}

/**
 * Polyphonic synths with headroom, going through a limiter to the output.
 * Every voice peaks at full level, so without headroom two voices and the tail of
 * the previous notes overlap past the maximum: heard as distortion.
 */
function buildInstrument(settings: SoundSettings, e: Engine): Instrument {
  e.limiter ??= new Tone.Limiter(LIMITER_DB).toDestination();
  const master = (e.master ??= new Tone.Gain(masterLinear()).connect(e.limiter));
  const synths = settings.oscillators.map((o) => buildSynth(o, master));
  return { synths, offsets: [], applied: settings.oscillators.map((o) => ({ wave: waveKey(o), envelope: JSON.stringify(o.envelope) })) };
}

function buildSynth(o: Oscillator, master: Tone.Gain): Tone.PolySynth {
  const synth = new Tone.PolySynth({ context: master.context, voice: Tone.Synth, options: { oscillator: oscillatorFor(o), envelope: o.envelope } });
  synth.maxPolyphony = 16;
  synth.connect(master);
  return synth;
}

/** A synth replaced while music plays finishes the notes it has (some are already on the audio clock), then it is thrown away. */
function retire(e: Engine, synth: Tone.PolySynth): void {
  e.retired.add(synth);
  let checks = 0;
  const check = (): void => {
    if (synth.disposed) return;
    // idle for good, or a note longer than any we write
    if (synth.activeVoices > 0 && ++checks < 30) {
      window.setTimeout(check, 500);
      return;
    }
    e.retired.delete(synth);
    synth.dispose();
  };
  check();
}

/**
 * Silences a synth at the audio clock's present time: the notes sounding are released, and the ones already handed out for the
 * next moments (a playback is scheduled up to the look-ahead early) are taken back; `releaseAll` alone leaves those to start,
 * and they were heard together with the next note.
 */
function hush(synth: Tone.PolySynth, now: number): void {
  const { _activeVoices } = synth as unknown as { _activeVoices: { voice: Tone.Synth }[] };
  for (const { voice } of _activeVoices) voice.envelope.cancel(now);
  synth.releaseAll(now);
}

/** Sets the level for the number of voices of the music about to play (see `voiceDb`); `applySound` leaves it alone, so a change of settings during playback does not make the level jump. */
export function setVoices(voices: number): void {
  voiceLevelDb = voiceDb(voices);
  for (const e of everyEngine()) setLevel(e);
}

/** The attenuation for the voices of the music last started, and the master volume of the settings (a boost, see `masterVolumeToDb`): both go into the master gain, before the limiter. */
let voiceLevelDb = 0;
let masterVolumeDb = masterVolumeToDb(DEFAULT_MASTER_VOLUME);
const masterLinear = (): number => 10 ** ((voiceLevelDb + masterVolumeDb) / 20);

/** Sets the master volume (0..1, the setting) on every engine: the synth's master gain and the clicks' gain, all before their limiters. */
export function setMasterVolume(volume: number): void {
  masterVolumeDb = masterVolumeToDb(volume);
  for (const e of everyEngine()) {
    setLevel(e);
    e.clickGain?.gain.setValueAtTime(10 ** (masterVolumeDb / 20), e.context.currentTime);
  }
}

/** Puts the master gain at its level; while a stop holds it down (`gated`) the next start does it, and a level change just before that start waits for `gateUntil`. */
function setLevel(e: Engine): void {
  if (!e.master || e.gated) return;
  const gain = e.master.gain;
  const at = Math.max(e.context.currentTime, e.gateUntil);
  gain.cancelScheduledValues(at);
  gain.setValueAtTime(masterLinear(), at);
}

/** Ends the hold of a stop: the gain comes back to its level once the notes of the old playback have gone by. */
function openGate(e: Engine): void {
  if (!e.gated) return;
  e.gated = false;
  setLevel(e);
}

/** Time the gain takes to go down on a stop, in seconds (long enough not to click). */
const GATE_RAMP = 0.02;

/**
 * A real cut-off for a stop of the 'music' and 'live' playback: the master gain goes to 0 within `GATE_RAMP`, so notes that were
 * already handed to Web Audio (attacks are scheduled up to the look-ahead early) and the attacks PolySynth still has in its own
 * timers are not heard. It stays down until the next start (`openGate`) and, after that, not before the last note handed out.
 */
function closeGate(e: Engine): void {
  const gain = e.master?.gain;
  if (!gain || (e.kind !== 'music' && e.kind !== 'live')) return;
  const now = e.context.currentTime;
  gain.cancelScheduledValues(now);
  gain.setValueAtTime(gain.getValueAtTime(now), now);
  gain.linearRampToValueAtTime(0, now + GATE_RAMP);
  e.gated = true;
  e.gateUntil = Math.max(now, e.lastPlayTime) + GATE_RAMP + 0.01;
}

/** The input of the clicks' chain: a gain with the master volume, then a limiter, then the output. */
function clickInput(e: Engine): Tone.Gain {
  e.clickLimiter ??= new Tone.Limiter(LIMITER_DB).toDestination();
  e.clickGain ??= new Tone.Gain(10 ** (masterVolumeDb / 20)).connect(e.clickLimiter);
  return e.clickGain;
}

/** What a player of notes needs: sound one note on every oscillator that is on. */
export interface Sound {
  play(frequency: number, durationSeconds: number, time?: number): void;
}

/** Creates the synths on first use, then updates them when the settings change; gives the way to play a note. */
export function applySound(settings: SoundSettings): Sound {
  // the settings go to every engine that has synths; the way to play is the one of the engine in use. An engine with none yet is
  // left alone: Tone makes new nodes on the CURRENT context, so building them here would tie that engine to another one's context,
  // and it would be silent whenever that context is suspended (owner: no sound for written notes after a recording)
  for (const e of everyEngine()) if (e !== active && e.instrument) applyTo(e, settings);
  return applyTo(active ?? use('live'), settings);
}

/**
 * The vibrato (a delay line swung by an LFO), the filter and the tremolo, in this order between the master gain and the limiter.
 * They work on the mixed sound, so they cost the same however many voices play, and only the ones in use exist: with none the
 * signal path is the plain one. The chain is joined again only when one comes or goes (which can click once, on a change of the
 * settings); otherwise the values just move.
 */
function applyEffects(e: Engine, settings: SoundSettings): void {
  const { master, limiter, effects } = e;
  if (!master || !limiter) return;
  // made on the context of the nodes they join, which is not always the current one
  const context = master.context;
  const { vibrato, filter, lfo } = settings;
  const depth = vibratoDepth(vibrato.depthCents, vibrato.rateHz);
  const target = lfo.depth > 0 ? lfo.target : undefined;
  const wanted = { vibrato: depth > 0, filter: usesFilter(settings), tremolo: target === 'volume' };
  const same = (['vibrato', 'filter', 'tremolo'] as const).every((name) => wanted[name] === (effects[name] !== undefined)) && effects.lfoTarget === target;
  if (!same) {
    master.disconnect();
    disposeEffects(effects);
    if (wanted.vibrato) effects.vibrato = new Tone.Vibrato({ context, frequency: vibrato.rateHz, depth, maxDelay: VIBRATO_MAX_DELAY });
    if (wanted.filter) effects.filter = new Tone.Filter({ context, type: 'lowpass', frequency: filter.cutoff, Q: filter.resonance, rolloff: -12 });
    if (wanted.tremolo) effects.tremolo = new Tone.Gain({ context, gain: 0 }); // the LFO is added to it, so it must start at 0
    if (target) {
      effects.lfoTarget = target;
      effects.lfo = new Tone.LFO({ context, type: 'sine', frequency: lfo.rateHz, min: 0, max: 1 });
      if (target === 'volume') effects.lfo.connect((effects.tremolo as Tone.Gain).gain);
      else effects.lfo.connect((effects.filter as Tone.Filter).detune);
      effects.lfo.start();
    }
    let last: Tone.ToneAudioNode = master;
    for (const node of [effects.vibrato, effects.filter, effects.tremolo]) {
      if (!node) continue;
      last.connect(node);
      last = node;
    }
    last.connect(limiter);
  }
  if (effects.vibrato) {
    effects.vibrato.frequency.value = vibrato.rateHz;
    effects.vibrato.depth.value = depth;
  }
  if (effects.filter) {
    effects.filter.frequency.value = filter.cutoff;
    effects.filter.Q.value = filter.resonance;
  }
  if (effects.lfo) {
    const [min, max] = target === 'volume' ? [1 - lfo.depth, 1] : [-LFO_CUTOFF_CENTS * lfo.depth, LFO_CUTOFF_CENTS * lfo.depth];
    if (effects.lfo.min !== min) effects.lfo.min = min;
    if (effects.lfo.max !== max) effects.lfo.max = max;
    effects.lfo.frequency.value = lfo.rateHz;
  }
}

function disposeEffects(effects: Effects): void {
  effects.lfo?.dispose();
  effects.vibrato?.dispose();
  effects.filter?.dispose();
  effects.tremolo?.dispose();
  effects.lfo = effects.vibrato = effects.filter = effects.tremolo = effects.lfoTarget = undefined;
}

function applyTo(e: Engine, settings: SoundSettings): Sound {
  e.instrument ??= buildInstrument(settings, e);
  applyEffects(e, settings);
  openGate(e);
  const current = e.instrument;
  const onCount = settings.oscillators.filter((o) => o.on).length;
  settings.oscillators.forEach((o, index) => {
    let synth = current.synths[index] as Tone.PolySynth;
    const known = current.applied[index];
    const envelope = JSON.stringify(o.envelope);
    if (known?.wave !== waveKey(o)) {
      retire(e, synth);
      synth = current.synths[index] = buildSynth(o, e.master as Tone.Gain);
    } else if (known.envelope !== envelope) synth.set({ envelope: o.envelope });
    current.applied[index] = { wave: waveKey(o), envelope };
    setLevelNow(synth, levelOf(o, onCount));
  });
  current.offsets = settings.oscillators.map((o) => ({ on: o.on, semitones: o.semitones, cents: o.cents }));
  if (e.keys) refreshKeys(e, e.keys, settings);
  return {
    play(frequency, durationSeconds, time) {
      current.offsets.forEach((offset, index) => {
        if (offset.on) current.synths[index]?.triggerAttackRelease(frequency * semitoneRatio(offset.semitones, offset.cents), durationSeconds, time);
      });
    },
  };
}

// ---------------------------------------------------------------- the keyboard

/**
 * The keyboard's voices (owner's requirement: a note sounds while the finger is down and is released when it lifts). For each
 * oscillator, `KEY_VOICES` monophonic synths, joined to the engine's master gain (so the vibrato, the master volume and the limiter
 * apply as for any note). They are built when the screen opens, never while sounding. The voice of a key is found by key
 * (`keyboard/voices.ts`), not by frequency.
 */
const KEY_VOICES = 12;
/** The level of the keyboard is the four-voice level (ten fingers with four oscillators lean on the limiter; to be heard on the phone). */
const KEYBOARD_VOICES = 4;

interface KeyPool {
  readonly synths: Tone.Synth[][];
  readonly applied: string[];
  offsets: { on: boolean; semitones: number; cents: number }[];
  readonly table: VoiceTable;
  /** Which voices are joined to the master gain, and the timers that take a released voice off it again. */
  readonly joined: boolean[][];
  readonly leaving: (number | undefined)[][];
  /** The release time of each oscillator's envelope, in seconds. */
  readonly releases: number[];
}

function buildKeys(): KeyPool {
  // the voices of an oscillator are made by `refreshKeys` only while that oscillator is on
  return { synths: [[], [], [], []], applied: ['', '', '', ''], offsets: [], table: createVoiceTable(KEY_VOICES), joined: [[], [], [], []], leaving: [[], [], [], []], releases: [0, 0, 0, 0] };
}

/**
 * Gives the sound settings to the pool. An oscillator that is on has its `KEY_VOICES` synths (each one keeps signal nodes running
 * while connected, so 4 x 12 of them, whatever was on, was a load the phone could not carry: owner's tests, the keyboard glitched
 * on the real engine and not with 12 synths); one that is off has none. The waveform and envelope are set only when they changed.
 */
function refreshKeys(e: Engine, pool: KeyPool, settings: SoundSettings): void {
  const master = e.master as Tone.Gain;
  const onCount = settings.oscillators.filter((o) => o.on).length;
  settings.oscillators.forEach((o, index) => {
    const wave = waveKey(o);
    const shape = JSON.stringify([wave, o.envelope]);
    const row = pool.synths[index];
    if (!row) return;
    // off, or another waveform: these voices go
    if (!o.on || (row.length > 0 && !(pool.applied[index] ?? '').startsWith(JSON.stringify([wave]).slice(0, -1)))) {
      row.forEach((synth, voice) => {
        window.clearTimeout(pool.leaving[index]?.[voice]);
        synth.dispose();
      });
      row.length = 0;
      pool.joined[index] = [];
      pool.leaving[index] = [];
      pool.applied[index] = '';
    }
    if (!o.on) return;
    if (row.length === 0) {
      for (let i = 0; i < KEY_VOICES; i++) {
        const synth = new Tone.Synth({ context: master.context, oscillator: oscillatorFor(o), envelope: o.envelope });
        // not joined to the master gain until a key uses it: a synth that is not joined costs nothing, and 12 per oscillator all joined was too much for the phone
        row.push(synth);
      }
      pool.joined[index] = row.map(() => false);
      pool.leaving[index] = row.map(() => undefined);
      pool.applied[index] = shape;
    } else if (pool.applied[index] !== shape) {
      for (const synth of row) synth.set({ envelope: o.envelope });
      pool.applied[index] = shape;
    }
    for (const synth of row) setLevelNow(synth, levelOf(o, onCount));
    pool.releases[index] = o.envelope.release;
  });
  pool.offsets = settings.oscillators.map((o) => ({ on: o.on, semitones: o.semitones, cents: o.cents }));
}

/** The engine the keyboard sounds on. */
let keysEngine: Engine | undefined;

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
 * Prepares the keyboard: makes the audio context ready (call it from a tap, for the browser's gesture rule), builds the voices once and
 * sets the level. It sounds on the 'keys' engine (a 50 ms output buffer).
 */
export async function keyboardOn(settings: SoundSettings): Promise<void> {
  let e = await ready('keys');
  // self-heal (owner: after glitches at low battery the keyboard stayed silent until the app was restarted): a context that
  // does not run after the wake-up is given a moment, then every engine is built again
  if (!(await isRunning(e))) {
    await resetAudio();
    e = await ready('keys');
  }
  applyTo(e, settings);
  e.keys ??= buildKeys();
  refreshKeys(e, e.keys, settings);
  setVoices(KEYBOARD_VOICES);
  keysEngine = e;
  quietOthers(e);
}

/**
 * Every engine has its own audio context, and each one is a running output stream even when nothing plays. On some phones several
 * streams to the same output make the mixer underrun at random (owner: a single held triangle note glitched in the keyboard). While
 * the keyboard is open the other contexts are suspended; a running metronome keeps its context. `ready` wakes any of them again
 * the moment it is needed (`Tone.start` resumes the current context), and `keyboardOff` wakes them all on leaving the screen.
 */
const suspendedForKeys = new Set<Engine>();

function quietOthers(keep: Engine): void {
  for (const other of everyEngine()) {
    if (other === keep || other.metronomeOn) continue;
    const raw = other.context.rawContext as AudioContext;
    if (raw.state !== 'running') continue;
    suspendedForKeys.add(other);
    void raw.suspend().catch(() => undefined);
  }
}

/** Leaving the keyboard: the contexts that were suspended for it run again. */
export function keyboardOff(): void {
  allKeysUp();
  for (const other of suspendedForKeys) {
    const raw = other.context.rawContext as AudioContext;
    if (raw.state === 'suspended') void raw.resume().catch(() => undefined);
  }
  suspendedForKeys.clear();
}

/** The time of the last key event: the synths refuse a start that is not later than the one before, and a suspended context's clock stands still. */
let lastKeyTime = 0;

/**
 * Makes the keyboard's engine sound again if something else took the audio while the screen was open (a test note from the
 * options sheet suspends the other engines and sets the level for one voice). Called from the press itself, the gesture the
 * browser wants for a resume.
 */
function wakeKeys(e: Engine): void {
  const raw = e.context.rawContext as AudioContext;
  if (raw.state === 'suspended') {
    quietOthers(e);
    suspendedForKeys.delete(e);
    void raw.resume().catch(() => undefined);
  }
  if (voiceLevelDb !== voiceDb(KEYBOARD_VOICES)) setVoices(KEYBOARD_VOICES);
}

/** A key goes down: its note starts at once on every oscillator that is on and sounds until `keyUp`. `frequency` is the written note (tuning and temperament applied by the caller). */
export function keyDown(key: number, frequency: number): void {
  const e = keysEngine;
  const pool = e?.keys;
  if (!e || !pool) return;
  wakeKeys(e);
  keyUp(key); // a key that is already down (another finger) is released and struck again
  const now = Math.max(e.context.now(), lastKeyTime + 0.001);
  lastKeyTime = now;
  const { voice } = take(pool.table, key);
  pool.offsets.forEach((offset, index) => {
    const synth = pool.synths[index]?.[voice];
    if (!offset.on || !synth) return;
    window.clearTimeout(pool.leaving[index]?.[voice]);
    if (!pool.joined[index]?.[voice]) {
      synth.connect(e.master as Tone.Gain);
      (pool.joined[index] as boolean[])[voice] = true;
    }
    synth.triggerAttack(frequency * semitoneRatio(offset.semitones, offset.cents), now);
  });
}

/** A key goes up: its voice plays its release. */
export function keyUp(key: number): void {
  const e = keysEngine;
  const pool = e?.keys;
  if (!e || !pool) return;
  const voice = release(pool.table, key);
  if (voice === undefined) return;
  const now = Math.max(e.context.now(), lastKeyTime);
  pool.synths.forEach((row, index) => {
    const synth = row[voice];
    if (!synth) return;
    synth.triggerRelease(now);
    // once the release has died away the voice leaves the output again (a key that takes it meanwhile cancels this)
    window.clearTimeout(pool.leaving[index]?.[voice]);
    (pool.leaving[index] as (number | undefined)[])[voice] = window.setTimeout(() => {
      if (!pool.joined[index]?.[voice]) return;
      synth.disconnect();
      (pool.joined[index] as boolean[])[voice] = false;
    }, ((pool.releases[index] ?? 0) + 0.2) * 1000);
  });
}

/** Releases every key (the page was hidden, the screen was left...). */
export function allKeysUp(): void {
  const pool = keysEngine?.keys;
  if (!pool) return;
  for (const key of heldKeys(pool.table)) keyUp(key);
}

// ---------------------------------------------------------------- written notes and the test note

/**
 * A written note does NOT go through `playNotes`: that stops everything, mutes the output for a moment and schedules on the
 * transport with PolySynth's own timers, and with notes written fast all of it happened in the middle of the note before
 * (owner: every few notes crackled). Like a key of the keyboard, it is played by a voice that is already built, straight on
 * the audio clock, with a margin longer than the output buffer; the note before is released, never cut. It sounds on the
 * 'music' engine, with the output buffer of playback (the "Buffer audio" setting): on the smaller buffer of 'live' it still
 * crackled now and then, although the signal itself measured clean (rendered offline: no clipping and no jump), while playback
 * on this phone never does. The price is that a written note is heard a little later.
 */
const PREVIEW_VOICES = 6;
/** How far ahead of the clock a note is put, on top of the output buffer. Raise it if written notes still crackle. */
const PREVIEW_AHEAD = 0.05;
/** The shortest attack and release of these voices: a stop or start with none is heard as a click. */
const MIN_ATTACK = 0.005;
const MIN_RELEASE = 0.04;

interface PreviewPool {
  /** `PREVIEW_VOICES` synths for each oscillator that is on, none for one that is off. */
  readonly synths: Tone.Synth[][];
  readonly applied: string[];
  next: number;
  /** The voice of the last note, to be released when the next one starts. */
  last: number | undefined;
}

function refreshPreviews(e: Engine, pool: PreviewPool, settings: SoundSettings): void {
  const master = e.master as Tone.Gain;
  const onCount = settings.oscillators.filter((o) => o.on).length;
  settings.oscillators.forEach((o, index) => {
    const row = pool.synths[index] as Tone.Synth[];
    const wave = waveKey(o);
    if (!o.on || (row.length > 0 && !(pool.applied[index] ?? '').startsWith(JSON.stringify([wave]).slice(0, -1)))) {
      for (const synth of row) synth.dispose();
      row.length = 0;
      pool.applied[index] = '';
    }
    if (!o.on) return;
    const envelope = { ...o.envelope, attack: Math.max(MIN_ATTACK, o.envelope.attack), release: Math.max(MIN_RELEASE, o.envelope.release) };
    const shape = JSON.stringify([wave, envelope]);
    if (row.length === 0) {
      for (let i = 0; i < PREVIEW_VOICES; i++) row.push(new Tone.Synth({ context: master.context, oscillator: oscillatorFor(o), envelope }).connect(master));
    } else if (pool.applied[index] !== shape) {
      for (const synth of row) synth.set({ envelope });
    }
    pool.applied[index] = shape;
    for (const synth of row) setLevelNow(synth, levelOf(o, onCount));
  });
}

/** Sounds one written note (`frequency` with tuning and temperament applied). */
async function playPreview(frequency: number, durationSeconds: number, settings: SoundSettings): Promise<void> {
  const token = runs.begin();
  const e = await ready('music');
  if (!runs.isCurrent(token)) return;
  // a playback in progress gives way, as it always did
  if (engines.music?.context.transport.state === 'started') silence();
  quietOthers(e);
  applyTo(e, settings);
  setVoices(1);
  const pool = (e.previews ??= { synths: [[], [], [], []], applied: ['', '', '', ''], next: 0, last: undefined });
  refreshPreviews(e, pool, settings);
  const raw = e.context.rawContext as AudioContext;
  const at = raw.currentTime + PREVIEW_AHEAD + (Number(raw.baseLatency ?? 0) || 0);
  const voice = pool.next;
  settings.oscillators.forEach((o, index) => {
    if (!o.on) return;
    const row = pool.synths[index] as Tone.Synth[];
    if (pool.last !== undefined) row[pool.last]?.triggerRelease(at);
    row[voice]?.triggerAttackRelease(frequency * semitoneRatio(o.semitones, o.cents), durationSeconds, at);
  });
  pool.last = voice;
  pool.next = (voice + 1) % PREVIEW_VOICES;
}

/** Plays a short middle C so the user can hear the current settings. */
export async function playTestNote(settings: SoundSettings, cents = 0): Promise<void> {
  await playPreview(temperedFrequency(60, tuning, cents), 1, settings);
}

/** Starts the playback this many seconds after the call, so the first notes are not clipped. */
const LEAD_IN = 0.1;
/** A short piece (an interval, a cadence) starts almost at once. */
const SHORT_LEAD_IN = 0.005;

/**
 * Plays timed notes (see `toSeconds` in core/playback.ts) with the current sound
 * settings. A new call replaces the playback in progress. `onEnd` runs when the
 * last note has finished, and not when the playback is stopped.
 */
export async function playNotes(notes: readonly TimedNote[], settings: SoundSettings, onEnd?: () => void, fromSeconds = 0): Promise<void> {
  // one note and nothing to tell at its end: a written note
  const [only] = notes;
  if (only && notes.length === 1 && !onEnd && fromSeconds === 0) return playPreview(temperedFrequency(only.midi, tuning, only.cents ?? 0), only.durationSeconds, settings);
  const token = runs.begin();
  // a long piece goes to the engine with the large buffer; a short one (a preview of a note, an interval) must answer at once
  const longPiece = notes.reduce((end, timed) => Math.max(end, timed.startSeconds + timed.durationSeconds), 0) - fromSeconds > LONG_PIECE_SECONDS;
  const e = await ready(longPiece ? 'music' : 'live');
  const leadIn = longPiece ? LEAD_IN : SHORT_LEAD_IN;
  // a stop or a newer start that came while we waited for the audio context wins
  if (!runs.isCurrent(token)) return;
  silence();
  // the other engines' contexts are idle output streams: on some phones several streams make the mixer underrun (see `quietOthers`)
  quietOthers(e);
  const sound = applySound(settings);
  setVoices(new Set(notes.map((timed) => timed.voiceIndex)).size);
  if (e.instrument) warmUp(e.instrument, notes, Tone.now());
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
      e.lastPlayTime = Math.max(e.lastPlayTime, time);
      sound.play(frequency, finish - start, time);
    }, leadIn + start - fromSeconds);
  }
  transport.schedule((time) => draw.schedule(() => (runs.isCurrent(token) ? onEnd?.() : undefined), time), leadIn + Math.max(0, end - fromSeconds) + 0.8);
  e.scoreStart = { audioTime: Tone.now() + leadIn, from: fromSeconds };
  playing = e;
  transport.start();
}

/** The engine that played last, whose clock the playhead follows. */
let playing: Engine | undefined;

/** The position, in seconds of the music, of the playback in progress (0 before the first note; undefined when nothing plays). */
export function playbackPosition(): number | undefined {
  const e = playing;
  if (!e || !e.scoreStart || e.context.transport.state !== 'started') return undefined;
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
  const sound = applySound(settings);
  setVoices(1);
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
    transport.schedule((at) => sound.play(frequencyOf(72, tuning), 0.18, at), countIn + time);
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
    for (const synth of [...(e.instrument?.synths ?? []), ...e.retired]) synth.dispose();
    for (const row of e.keys?.synths ?? []) for (const synth of row) synth.dispose();
    for (const row of e.previews?.synths ?? []) for (const synth of row) synth.dispose();
    disposeEffects(e.effects);
    e.master?.dispose();
    e.limiter?.dispose();
    e.clickSynth?.dispose();
    e.clickGain?.dispose();
    e.clickLimiter?.dispose();
  }
  const kinds = old.map((e) => e.kind);
  for (const kind of kinds) delete engines[kind];
  active = undefined;
  playing = undefined;
  keysEngine = undefined;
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

/** Stops the playback in progress (on either engine) and silences the notes still sounding. */
export function stopPlayback(): void {
  runs.cancel();
  silence();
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
    const wasPlaying = e.scoreStart !== undefined || transport.state === 'started';
    if (wasPlaying) closeGate(e);
    transport.stop();
    transport.cancel();
    transport.loop = false;
    // released at the context's own time, not at Tone's look-ahead `now()` (which is later than the notes already handed out)
    for (const synth of [...(e.instrument?.synths ?? []), ...e.retired]) hush(synth, e.context.currentTime);
  }
}
