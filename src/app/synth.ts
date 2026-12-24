/**
 * The instrument: plays notes with the sound settings straight on the browser's own audio nodes. A note is one oscillator and
 * one gain for each oscillator that is on, made when the note starts and gone when it ends, so nothing runs while nothing
 * sounds. (Tone.js' synths did the same with about thirty nodes for each oscillator of each voice, running all the time: some ten
 * times the work, on the thread that must never be late.)
 *
 * The path: notes -> level -> filter (if used) -> tremolo (if used) -> limiter -> soft ceiling -> output, and beside it, if used,
 * tremolo -> room (reverb) -> limiter.
 */
import {
  HEADROOM_DB,
  LFO_CUTOFF_CENTS,
  heldLevel,
  overlapDb,
  partialsOf,
  roomResponse,
  semitoneRatio,
  timeConstant,
  usesFilter,
  volumeToDb,
  type Oscillator,
  type SoundSettings,
} from '../core';

const dbToGain = (db: number): number => 10 ** (db / 20);

/** The shortest attack and release: with none at all a start or a stop is a click. */
const MIN_ATTACK = 0.004;
const MIN_RELEASE = 0.03;
/** How fast a note is taken away by a stop. */
const CUT_SECONDS = 0.02;
/** With more notes than this sounding, tails included, the oldest is cut: a glissando with a long release would pile up. */
const MAX_NOTES = 20;

/**
 * The limiter. Below `threshold` (dB) it does nothing; above, `ratio`. The release is long on purpose: a short one follows the
 * waves of low notes and is heard as a buzz. The browser adds a gain of its own to a compressor, taken back by `MAKEUP`.
 */
const LIMITER = { threshold: -8, knee: 4, ratio: 12, attack: 0.002, release: 0.2 } as const;
/** What the compressor does to a level of 0 dB, which the browser gives back in part (the 0.6 is in the Web Audio standard). */
const makeupDb = (): number => {
  const { threshold, knee, ratio } = LIMITER;
  return -0.6 * (threshold + knee / 2 + (-threshold - knee / 2) / ratio);
};
/** Up to here the soft ceiling changes nothing; above, it bends towards 1 and never passes it. */
const CEILING_START = 0.8;

/** The curve of the ceiling for inputs from -`range` to `range`. */
export function ceilingCurve(range: number, points = 4097): Float32Array<ArrayBuffer> {
  const room = 1 - CEILING_START;
  return Float32Array.from({ length: points }, (_, i) => {
    const x = ((2 * i) / (points - 1) - 1) * range;
    const size = Math.abs(x);
    return size <= CEILING_START ? x : Math.sign(x) * (CEILING_START + room * Math.tanh((size - CEILING_START) / room));
  });
}
/** Louder than this into the ceiling is not possible after the limiter. */
const CEILING_RANGE = 4;

/** The level of the room against the sound itself, at the full amount. */
const ROOM_LEVEL = 0.7;
/** The last room made: it is the same for every engine, and long to make (some hundredths of a second). */
let lastRoom: AudioBuffer | undefined;
let lastRoomSeconds = 0;
function roomBuffer(context: BaseAudioContext, seconds: number): AudioBuffer {
  if (lastRoom?.sampleRate !== context.sampleRate || lastRoomSeconds !== seconds) {
    const ears = [0, 1].map((channel) => roomResponse(context.sampleRate, seconds, channel));
    lastRoom = context.createBuffer(2, (ears[0] as Float32Array).length, context.sampleRate);
    ears.forEach((samples, channel) => lastRoom?.copyToChannel(samples, channel));
    lastRoomSeconds = seconds;
  }
  return lastRoom as AudioBuffer;
}

/** The end of every sound path of the app: limiter and soft ceiling. Gives the node to connect to. */
export function createOutput(context: BaseAudioContext): AudioNode {
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = LIMITER.threshold;
  limiter.knee.value = LIMITER.knee;
  limiter.ratio.value = LIMITER.ratio;
  limiter.attack.value = LIMITER.attack;
  limiter.release.value = LIMITER.release;
  const back = context.createGain();
  // the shaper reads its curve for inputs from -1 to 1
  back.gain.value = dbToGain(-makeupDb()) / CEILING_RANGE;
  const ceiling = context.createWaveShaper();
  ceiling.curve = ceilingCurve(CEILING_RANGE);
  limiter.connect(back).connect(ceiling).connect(context.destination);
  return limiter;
}

/** A note that was started. Times are on the audio clock. */
export interface SynthNote {
  release(time: number): void;
  /** Takes the note away at once, or before it starts. */
  cut(time: number): void;
}

interface Part {
  readonly sources: readonly OscillatorNode[];
  readonly gain: GainNode;
  readonly level: number;
  readonly oscillator: Oscillator;
}

interface Effects {
  /** Which nodes there are: they are built again only when this changes. */
  readonly shape: string;
  readonly filter?: BiquadFilterNode;
  readonly tremolo?: GainNode;
  readonly lfo?: OscillatorNode;
  readonly lfoDepth?: GainNode;
  /** The end of the chain, which goes to the output and to the room. */
  readonly last: AudioNode;
}

interface Room {
  readonly convolver: ConvolverNode;
  readonly wet: GainNode;
  readonly seconds: number;
  amount: number;
}

export interface Synth {
  setSound(settings: SoundSettings): void;
  /** The level of everything, in decibels. */
  setLevel(db: number): void;
  /** Starts a note; with a duration it also ends by itself. */
  start(frequency: number, time: number, durationSeconds?: number): SynthNote;
  /** Takes away every note, the ones still to start too. */
  silence(): void;
  /** Takes away what still rings in the room (before the context is put to sleep: it would be heard when it wakes up). */
  clearRoom(): void;
  dispose(): void;
}

export function createSynth(context: BaseAudioContext, output: AudioNode, first: SoundSettings): Synth {
  const level = context.createGain();
  let settings = first;
  let effects: Effects | undefined;
  let room: Room | undefined;
  /** Until when the room can still ring, on the audio clock. */
  let ringsUntil = 0;
  /** One vibrato for all the notes, joined to the pitch of each oscillator (0 cents deep when there is none). */
  let vibrato: { readonly lfo: OscillatorNode; readonly depth: GainNode } | undefined;
  /** Oldest first. */
  const sounding = new Set<SynthNote>();
  const waves = new Map<string, PeriodicWave>();

  function waveOf(o: Oscillator): PeriodicWave | undefined {
    // a pulse is built from its harmonics too: the browser has no such oscillator
    const partials = partialsOf(o.waveform, o.harmonics);
    if (!partials) return undefined;
    const key = `${o.waveform} ${o.harmonics}`;
    let wave = waves.get(key);
    if (!wave) {
      const strengths = Float32Array.from([0, ...partials]);
      wave = context.createPeriodicWave(new Float32Array(strengths.length), strengths);
      if (waves.size > 40) waves.clear();
      waves.set(key, wave);
    }
    return wave;
  }

  function applyVibrato(): void {
    const { depthCents, rateHz } = settings.vibrato;
    if (depthCents <= 0) {
      vibrato?.lfo.stop();
      vibrato?.depth.disconnect();
      vibrato = undefined;
      return;
    }
    if (!vibrato) {
      const lfo = context.createOscillator();
      const depth = context.createGain();
      lfo.connect(depth);
      lfo.start();
      vibrato = { lfo, depth };
    }
    vibrato.lfo.frequency.value = rateHz;
    vibrato.depth.gain.value = depthCents;
  }

  function applyEffects(): void {
    const { filter, lfo } = settings;
    const target = lfo.depth > 0 ? lfo.target : 'none';
    const shape = `${usesFilter(settings)} ${target}`;
    if (effects?.shape !== shape) {
      level.disconnect();
      dropRoom();
      effects?.lfo?.stop();
      for (const node of [effects?.filter, effects?.tremolo, effects?.lfoDepth]) node?.disconnect();
      const filterNode = usesFilter(settings) ? context.createBiquadFilter() : undefined;
      const tremolo = target === 'volume' ? context.createGain() : undefined;
      const lfoNode = target === 'none' ? undefined : context.createOscillator();
      const lfoDepth = lfoNode && context.createGain();
      if (lfoNode && lfoDepth) {
        lfoNode.connect(lfoDepth);
        if (tremolo) lfoDepth.connect(tremolo.gain);
        else if (filterNode) lfoDepth.connect(filterNode.detune);
        lfoNode.start();
      }
      let last: AudioNode = level;
      for (const node of [filterNode, tremolo]) if (node) last = last.connect(node);
      last.connect(output);
      effects = { shape, ...(filterNode && { filter: filterNode }), ...(tremolo && { tremolo }), ...(lfoNode && { lfo: lfoNode }), ...(lfoDepth && { lfoDepth }), last };
    }
    if (effects.filter) {
      effects.filter.frequency.value = Math.min(filter.cutoff, context.sampleRate / 2);
      effects.filter.Q.value = filter.resonance;
    }
    if (effects.lfo && effects.lfoDepth) {
      effects.lfo.frequency.value = lfo.rateHz;
      effects.lfoDepth.gain.value = target === 'volume' ? lfo.depth / 2 : LFO_CUTOFF_CENTS * lfo.depth;
      // the volume goes between 1 - depth and 1
      if (effects.tremolo) effects.tremolo.gain.value = 1 - lfo.depth / 2;
    }
  }

  function dropRoom(): void {
    if (!room) return;
    const { convolver, wet } = room;
    room = undefined;
    effects?.last.disconnect(convolver);
    // a moment to fade, or it would click
    wet.gain.setTargetAtTime(0, context.currentTime, 0.01);
    setTimeout(() => wet.disconnect(), 100);
  }

  function applyRoom(): void {
    const { amount, seconds } = settings.reverb;
    if (amount <= 0 || (room && room.seconds !== seconds)) dropRoom();
    if (amount <= 0 || !effects) return;
    if (!room) {
      const convolver = context.createConvolver();
      const wet = context.createGain();
      // the room has its own level already (`roomResponse`); this must be said before the buffer is given
      convolver.normalize = false;
      convolver.buffer = roomBuffer(context, seconds);
      wet.gain.value = 0;
      effects.last.connect(convolver).connect(wet).connect(output);
      room = { convolver, wet, seconds, amount: 0 };
      ringsUntil = 0;
    }
    // this runs at every note played: nothing to do while the amount is the same
    if (room.amount !== amount) room.wet.gain.setTargetAtTime(ROOM_LEVEL * amount, context.currentTime, 0.01);
    room.amount = amount;
  }

  function setSound(next: SoundSettings): void {
    settings = next;
    applyVibrato();
    applyEffects();
    applyRoom();
  }

  /** One oscillator of a note: its sources (a PWM needs a second one's worth of help) going into its own gain. */
  function buildPart(o: Oscillator, frequency: number, onCount: number): Part {
    const gain = context.createGain();
    gain.gain.value = 0;
    gain.connect(level);
    const source = context.createOscillator();
    const wave = waveOf(o);
    if (wave) source.setPeriodicWave(wave);
    else source.type = o.waveform === 'pwm' ? 'sawtooth' : (o.waveform as OscillatorType);
    const pitch = frequency * semitoneRatio(o.semitones, o.cents);
    source.frequency.value = pitch;
    vibrato?.depth.connect(source.detune);
    const sources = [source];
    if (o.waveform === 'pwm') {
      // a sawtooth minus the same one a moment later is a pulse as wide as that moment, which an LFO moves
      const half = context.createGain();
      const minus = context.createGain();
      const later = context.createDelay(0.1);
      const sweep = context.createOscillator();
      const width = context.createGain();
      half.gain.value = 0.5;
      minus.gain.value = -1;
      later.delayTime.value = 0.5 / pitch;
      width.gain.value = 0.4 / pitch;
      sweep.frequency.value = 0.6;
      sweep.connect(width).connect(later.delayTime);
      source.connect(half).connect(gain);
      half.connect(later).connect(minus).connect(gain);
      sources.push(sweep);
    } else source.connect(gain);
    return { sources, gain, level: dbToGain(HEADROOM_DB[o.waveform] + overlapDb(onCount) + volumeToDb(o.volume)), oscillator: o };
  }

  function start(frequency: number, time: number, durationSeconds?: number): SynthNote {
    if (sounding.size >= MAX_NOTES) [...sounding][0]?.cut(context.currentTime);
    const on = settings.oscillators.filter((o) => o.on);
    const parts = on.map((o) => buildPart(o, frequency, on.length));
    let left = parts.length;
    let releasedAt = Number.POSITIVE_INFINITY;
    const envelopeOf = ({ oscillator: { envelope } }: Part) => ({ ...envelope, attack: Math.max(MIN_ATTACK, envelope.attack), release: Math.max(MIN_RELEASE, envelope.release) });
    /** The level a part has at `at`, wherever in the note that is. */
    const levelAt = (part: Part, at: number): number => {
      const envelope = envelopeOf(part);
      const held = heldLevel(envelope, Math.min(at, releasedAt) - time);
      return part.level * (at <= releasedAt ? held : held * Math.exp(-(at - releasedAt) / timeConstant(envelope.release)));
    };
    /** Clears what is written on a gain from `at` on, leaving it exactly where it is then. */
    const freeze = (part: Part, at: number): void => {
      const { gain } = part.gain;
      const { attack } = envelopeOf(part);
      gain.cancelScheduledValues(at);
      // cancelling inside the attack takes the whole ramp away: it is written again up to here
      if (at > time && at < Math.min(time + attack, releasedAt)) gain.linearRampToValueAtTime(levelAt(part, at), at);
      else gain.setValueAtTime(levelAt(part, at), at);
    };
    const note: SynthNote = {
      release(at) {
        const when = Math.max(at, time);
        if (when >= releasedAt) return;
        for (const part of parts) {
          const { release } = envelopeOf(part);
          freeze(part, when);
          part.gain.gain.setTargetAtTime(0, when, timeConstant(release));
          for (const source of part.sources) source.stop(when + release);
        }
        releasedAt = when;
        const end = when + settings.reverb.seconds + Math.max(...parts.map((part) => envelopeOf(part).release));
        ringsUntil = Math.max(ringsUntil, end);
      },
      cut(at) {
        sounding.delete(note);
        for (const part of parts) {
          if (at > time) {
            freeze(part, at);
            part.gain.gain.linearRampToValueAtTime(0, at + CUT_SECONDS);
          } else {
            part.gain.gain.cancelScheduledValues(0);
            part.gain.gain.value = 0;
          }
          for (const source of part.sources) source.stop(at + CUT_SECONDS + 0.005);
        }
      },
    };
    for (const part of parts) {
      const { attack, decay, sustain } = envelopeOf(part);
      const { gain } = part.gain;
      gain.setValueAtTime(0, time);
      gain.linearRampToValueAtTime(part.level, time + attack);
      gain.setTargetAtTime(part.level * sustain, time + attack, timeConstant(decay));
      const [source] = part.sources;
      if (source)
        source.onended = () => {
          part.gain.disconnect();
          vibratoOff(source);
          if (--left === 0) sounding.delete(note);
        };
      for (const s of part.sources) s.start(time);
    }
    sounding.add(note);
    if (durationSeconds !== undefined) note.release(time + durationSeconds);
    return note;
  }

  /** A finished oscillator leaves the vibrato, which would otherwise keep it alive. */
  function vibratoOff(source: OscillatorNode): void {
    try {
      vibrato?.depth.disconnect(source.detune);
    } catch {
      // it was joined to a vibrato that is gone
    }
  }

  setSound(first);
  return {
    setSound,
    setLevel(db) {
      const now = context.currentTime;
      level.gain.cancelScheduledValues(now);
      level.gain.setTargetAtTime(dbToGain(db), now, 0.01);
    },
    start,
    silence() {
      for (const note of [...sounding]) note.cut(context.currentTime);
    },
    clearRoom() {
      if (!room || context.currentTime > ringsUntil) return;
      dropRoom();
      applyRoom();
    },
    dispose() {
      for (const note of [...sounding]) note.cut(context.currentTime);
      vibrato?.lfo.stop();
      effects?.lfo?.stop();
      dropRoom();
      level.disconnect();
    },
  };
}
