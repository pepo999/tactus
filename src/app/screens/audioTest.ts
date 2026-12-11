/**
 * Hidden diagnostic page (`#audiotest`, no menu entry, English only): to find out where the keyboard's glitches come from. Each
 * button holds one steady 440 Hz note while it is pressed, built a different way, on its own audio context (the others are
 * suspended while one plays), without the app's own engines. If the plain oscillator already glitches, the phone's output is the
 * cause; if only the Tone chains do, the fault is in our chain. Delete this file and its deep link when the question is settled.
 */
import * as Tone from 'tone';
import { keyDown, keyUp, keyboardOff, keyboardOn, keysDebug, stopPlayback } from '../audio';
import type { AppContext, Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';

const FREQUENCY = 440;
const LEVEL = 0.15;
const FADE = 0.02;

type Stop = () => void;

interface Variant {
  readonly id: string;
  readonly label: string;
  readonly hint: AudioContextLatencyCategory | number;
  /** Starts the note on the context and returns what stops it. */
  readonly start: (ctx: AudioContext) => Stop;
  /** The app's own keyboard engine: no context of its own is made here. */
  readonly appEngine?: 'plain' | 'limiter-off' | 'quiet';
}

/** Native oscillator notes (one per frequency, a chord if several) with a short fade in and out, through `tail` to the output. */
function nativeNote(ctx: AudioContext, tail: (node: AudioNode) => AudioNode, frequencies: readonly number[] = [FREQUENCY]): Stop {
  const mix = new GainNode(ctx, { gain: 1 });
  tail(mix).connect(ctx.destination);
  const stops = frequencies.map((frequency) => {
    const osc = new OscillatorNode(ctx, { type: 'triangle', frequency });
    const gain = new GainNode(ctx, { gain: 0 });
    osc.connect(gain);
    gain.connect(mix);
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(LEVEL / Math.sqrt(frequencies.length), now + FADE);
    osc.start(now);
    return () => {
      const t = ctx.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value, t);
      gain.gain.linearRampToValueAtTime(0, t + FADE);
      osc.stop(t + FADE + 0.01);
    };
  });
  return () => stops.forEach((stop) => stop());
}

/** A looped one-second buffer of a triangle wave: 440 whole cycles, so the loop has no seam. */
function bufferNote(ctx: AudioContext): Stop {
  const length = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const phase = (i * FREQUENCY) / ctx.sampleRate;
    data[i] = 2 * Math.abs(2 * (phase - Math.floor(phase + 0.5))) - 1;
  }
  const source = new AudioBufferSourceNode(ctx, { buffer, loop: true });
  const gain = new GainNode(ctx, { gain: 0 });
  source.connect(gain).connect(ctx.destination);
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(LEVEL, now + FADE);
  source.start(now);
  return () => {
    const t = ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + FADE);
    source.stop(t + FADE + 0.01);
  };
}

/**
 * The app's own kind of note (a Tone synth with a long sustain), built on this context only, through a master gain and a limiter.
 * `idle` more synths are built and connected but never played (the keyboard keeps 12 per oscillator); `lookAhead` is Tone's.
 */
function toneNote(ctx: AudioContext, options: { limited: boolean; idle?: number; lookAhead?: number; frequencies?: readonly number[]; fresh?: boolean; polySynths?: number }): Stop {
  // `fresh`: a Tone context made the way the app's engines are (Tone makes the audio context itself), not one wrapped round a native one
  const context = options.fresh ? new Tone.Context({ latencyHint: 'playback', lookAhead: 0.02 }) : new Tone.Context({ context: ctx, ...(options.lookAhead === undefined ? {} : { lookAhead: options.lookAhead }) });
  const master = new Tone.Gain({ context, gain: 1 });
  let limiter: Tone.Limiter | undefined;
  if (options.limited) {
    limiter = new Tone.Limiter({ context, threshold: -2 });
    master.connect(limiter);
    limiter.connect(context.destination);
  } else {
    master.connect(context.destination);
  }
  const make = (): Tone.Synth => {
    const synth = new Tone.Synth({ context, oscillator: { type: 'triangle' }, envelope: { attack: FADE, decay: 0.1, sustain: 1, release: 0.05 } });
    synth.volume.value = -16 - 10 * Math.log10(Math.max(1, (options.frequencies ?? [FREQUENCY]).length));
    synth.connect(master);
    return synth;
  };
  const frequencies = options.frequencies ?? [FREQUENCY];
  const played = frequencies.map(() => make());
  const idle = Array.from({ length: options.idle ?? 0 }, make);
  // the app's engine also builds four polyphonic synths that stay idle
  const polys = Array.from({ length: options.polySynths ?? 0 }, () => {
    const poly = new Tone.PolySynth(Tone.Synth, { context, oscillator: { type: 'triangle' } } as never);
    poly.maxPolyphony = 16;
    poly.connect(master);
    return poly;
  });
  played.forEach((synth, i) => synth.triggerAttack(frequencies[i] as number, context.now()));
  return () => {
    for (const synth of played) synth.triggerRelease(context.now());
    window.setTimeout(() => {
      for (const one of [...played, ...idle, ...polys]) one.dispose();
      master.dispose();
      limiter?.dispose();
      if (options.fresh) void context.close().catch(() => undefined);
    }, 500);
  };
}

const CHORD = [261.63, 329.63, 392];
/** A five-note chord, each note on four oscillators (one an octave and a half below: the owner's sound): 20 or 10 voices. */
const FIVE = [261.63, 329.63, 392, 493.88, 587.33];
const voices = (count: number): number[] => FIVE.flatMap((f) => [f, f * 1.0006, f * 0.9994, f / 4]).slice(0, count);

const VARIANTS: readonly Variant[] = [
  { id: 'P20', label: 'P20. TWENTY Tone synths at once (5 notes x 4 oscillators), as the keyboard', hint: 'playback', start: (c) => toneNote(c, { limited: true, frequencies: voices(20) }) },
  { id: 'Q20', label: 'Q20. TWENTY plain native oscillators at once, no Tone', hint: 'playback', start: (c) => nativeNote(c, (n) => n, voices(20)) },
  { id: 'P10', label: 'P10. TEN Tone synths at once', hint: 'playback', start: (c) => toneNote(c, { limited: true, frequencies: voices(10) }) },
  { id: 'Q10', label: 'Q10. TEN plain native oscillators at once, no Tone', hint: 'playback', start: (c) => nativeNote(c, (n) => n, voices(10)) },
  { id: 'N2', label: 'N2. As N, but the Tone context made the way the app makes it (its own audio context)', hint: 'playback', start: (c) => toneNote(c, { limited: true, frequencies: CHORD, fresh: true }) },
  { id: 'N3', label: 'N3. As N2, plus four idle polyphonic synths (as the app engine)', hint: 'playback', start: (c) => toneNote(c, { limited: true, frequencies: CHORD, fresh: true, polySynths: 4 }) },
  { id: 'M', label: 'M. THREE plain oscillators (a C chord), no Tone', hint: 'playback', start: (c) => nativeNote(c, (n) => n, CHORD) },
  { id: 'N', label: 'N. THREE Tone synths (a C chord) + master gain + limiter', hint: 'playback', start: (c) => toneNote(c, { limited: true, frequencies: CHORD }) },
  { id: 'O', label: 'O. SIX plain oscillators (two C chords), no Tone', hint: 'playback', start: (c) => nativeNote(c, (n) => n, [...CHORD, 523.25, 659.25, 784]) },
  { id: 'J', label: 'J. Like D plus a master gain and 11 idle synths connected (12 in all, as the keyboard)', hint: 'playback', start: (c) => toneNote(c, { limited: true, idle: 11 }) },
  { id: 'K', label: 'K. Like D plus a master gain, Tone look-ahead 0.02 s (as the keyboard)', hint: 'playback', start: (c) => toneNote(c, { limited: true, lookAhead: 0.02 }) },
  { id: 'I', label: 'I. The app keyboard engine (your sound settings, no keyboard screen)', hint: 'playback', start: () => () => undefined, appEngine: 'plain' },
  { id: 'I2', label: 'I2. As I, but the limiter bypassed (master gain straight to the output)', hint: 'playback', start: () => () => undefined, appEngine: 'limiter-off' },
  { id: 'I3', label: 'I3. As I, but the master gain at -26 dB (limiter still in)', hint: 'playback', start: () => () => undefined, appEngine: 'quiet' },
  { id: 'A', label: 'A. Plain oscillator, no Tone', hint: 'playback', start: (c) => nativeNote(c, (n) => n) },
  { id: 'B', label: 'B. Plain oscillator + native compressor', hint: 'playback', start: (c) => nativeNote(c, (n) => n.connect(new DynamicsCompressorNode(c, { threshold: -2, ratio: 20, knee: 0, attack: 0.003, release: 0.01 }))) },
  { id: 'C', label: 'C. Tone synth, no limiter', hint: 'playback', start: (c) => toneNote(c, { limited: false }) },
  { id: 'D', label: 'D. Tone synth + Tone limiter, with a master gain', hint: 'playback', start: (c) => toneNote(c, { limited: true }) },
  { id: 'E', label: 'E. Looped buffer note', hint: 'playback', start: bufferNote },
  { id: 'F', label: 'F. Plain oscillator, buffer 0.1 s', hint: 0.1, start: (c) => nativeNote(c, (n) => n) },
  { id: 'G', label: 'G. Plain oscillator, buffer 0.3 s', hint: 0.3, start: (c) => nativeNote(c, (n) => n) },
  { id: 'H', label: 'H. Plain oscillator, "interactive" buffer', hint: 'interactive', start: (c) => nativeNote(c, (n) => n) },
];

const APP_KEY = 60;

export const audioTestScreen: Screen = (context: AppContext) => {
  stopPlayback();
  const contexts = new Map<string, AudioContext>();
  const info = h('p', { class: 'muted' }, 'Hold a button and listen for clicks, crackle or gaps. Try each for 20-30 seconds.');
  const root = h('main', { class: 'screen' });
  const stops = new Set<Stop>();

  const contextFor = (variant: Variant): AudioContext => {
    let ctx = contexts.get(variant.id);
    if (!ctx) {
      ctx = new AudioContext({ latencyHint: variant.hint });
      contexts.set(variant.id, ctx);
    }
    return ctx;
  };

  const press = async (variant: Variant): Promise<Stop> => {
    if (variant.appEngine) {
      await Promise.all([...contexts.values()].filter((other) => other.state === 'running').map((other) => other.suspend()));
      await keyboardOn(context.settings().sound, false);
      const sound = context.settings().sound;
      const summary = sound.oscillators.filter((o) => o.on).map((o) => `${o.waveform} vol ${o.volume}`).join(', ');
      info.textContent = `${variant.label}. On: ${summary}; master volume ${context.settings().masterVolume}; vibrato ${sound.vibrato.depthCents} cents`;
      const undo = variant.appEngine === 'plain' ? () => undefined : keysDebug(variant.appEngine);
      keyDown(APP_KEY, 261.63);
      return () => {
        keyUp(APP_KEY);
        undo();
      };
    }
    const ctx = contextFor(variant);
    // only this context runs, so the test is not disturbed by the others
    await Promise.all([...contexts.values()].filter((other) => other !== ctx && other.state === 'running').map((other) => other.suspend()));
    await ctx.resume();
    info.textContent = `${variant.label}: ${ctx.sampleRate} Hz, base latency ${(ctx.baseLatency * 1000).toFixed(0)} ms, output latency ${((ctx.outputLatency ?? 0) * 1000).toFixed(0)} ms`;
    return variant.start(ctx);
  };

  const buttons = VARIANTS.map((variant) => {
    const button = h('button', { class: 'wide', type: 'button', style: 'min-height:4.5rem;font-size:1rem' }, variant.label);
    let pending: Promise<Stop> | undefined;
    let held = false;
    const release = (): void => {
      if (!held) return;
      held = false;
      button.classList.remove('down');
      const started = pending;
      pending = undefined;
      void started?.then((stop) => {
        stops.delete(stop);
        stop();
      });
    };
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      held = true;
      button.classList.add('down');
      pending = press(variant).then((stop) => {
        stops.add(stop);
        if (!held) {
          stops.delete(stop);
          stop();
        }
        return stop;
      });
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) button.addEventListener(type, release);
    button.addEventListener('contextmenu', (event) => event.preventDefault());
    return button;
  });

  const back = h('button', {
    class: 'back',
    onclick: () => {
      for (const stop of stops) stop();
      stops.clear();
      keyboardOff();
      for (const ctx of contexts.values()) void ctx.close().catch(() => undefined);
      contexts.clear();
      context.back();
    },
  }, icon('arrowLeft'));

  root.append(h('header', { class: 'bar' }, back, h('h1', {}, 'Audio test')), info, h('div', { class: 'actions', style: 'flex-direction:column;align-items:stretch;gap:0.6rem' }, ...buttons));
  return root;
};
