/**
 * The microphone, for the tuner: asks for it (only after a tap), and calls back with a window of samples about 30 times a second.
 * The browser's echo cancellation, noise suppression and automatic gain are turned off: they change the pitch, and the automatic gain also made some phones stop listening to a held note (a steady tone looks like noise to it). The pitch detector does not depend on the level.
 * Nothing is recorded or kept; the samples go straight to the pitch detector.
 */
export type MicrophoneError = 'unsupported' | 'denied' | 'failed';

export interface Microphone {
  stop(): void;
}

/** What the last opening of the microphone found (shown in the settings, to see which input was used): the names of the inputs and the one opened. */
export const microphoneInfo: { inputs: string[]; used: string; released: boolean } = { inputs: [], used: '', released: true };

const WINDOW = 2048;
const FRAME_MS = 33;

/** How long the microphone may give nothing but exact zeros before it is taken to have stopped (a muted or suspended input). */
const STALL_SECONDS = 1.5;

/** Inputs that are the earphones' ("Headset earpiece" is the phone's own earpiece, not Bluetooth). */
const BLUETOOTH = /bluetooth|hands-?free|buds|airpods|earbud|\bbt\b/i;
/** The names Android gives to the phone's own microphones, best first (the owner's phone lists "Speakerphone" and "Headset earpiece"). */
const PHONE_FIRST = [/speakerphone|vivavoce/i, /earpiece|built-?in|interno/i];

/**
 * Bluetooth earphones switch to their low-quality call mode when their microphone is opened, and the app's sound suffers
 * (owner's report). Where the browser lists the inputs, one that is not a Bluetooth device is opened instead. The names
 * are only readable after the permission is given, so the first stream is opened, looked at and, if it is Bluetooth, replaced.
 * A browser that gives no choice keeps the first stream.
 */
async function preferPhoneMicrophone(first: MediaStream): Promise<MediaStream> {
  try {
    const track = first.getAudioTracks()[0];
    const inputs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput');
    microphoneInfo.inputs = inputs.map((d) => d.label || '?');
    const current = inputs.find((d) => d.deviceId === track?.getSettings().deviceId) ?? inputs.find((d) => d.label === track?.label);
    microphoneInfo.used = current?.label ?? track?.label ?? '';
    // the default input follows the earphones when they are connected: when a Bluetooth input exists, leave the default too
    const earphones = inputs.some((d) => BLUETOOTH.test(d.label));
    if (!current || !(BLUETOOTH.test(current.label) || (earphones && (current.deviceId === 'default' || current.deviceId === 'communications' || current.label === 'Default' || current.label === 'Predefinito')))) return first;
    const phone = phoneInput(inputs);
    if (!phone) return first;
    first.getTracks().forEach((t) => t.stop());
    microphoneInfo.used = phone.label;
    return await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: phone.deviceId }, ...AUDIO_CONSTRAINTS } });
  } catch {
    return first;
  }
}

/** An input that is not Bluetooth and not one of the "default" aliases (those can point to the headset). */
const phoneInput = (inputs: readonly MediaDeviceInfo[]): MediaDeviceInfo | undefined => {
  const usable = inputs.filter((d) => d.label !== '' && !BLUETOOTH.test(d.label) && d.deviceId !== 'default' && d.deviceId !== 'communications');
  for (const pattern of PHONE_FIRST) {
    const found = usable.find((d) => pattern.test(d.label));
    if (found) return found;
  }
  return usable[0];
};

const AUDIO_CONSTRAINTS = { echoCancellation: false, noiseSuppression: false, autoGainControl: false } as const;

/**
 * Once the permission has been given the names of the inputs are readable before anything is opened: then the phone's own
 * microphone is asked for straight away, so the earphones are never switched to their call mode (opening a Bluetooth input
 * even for a moment does that). Without names (first time) the old way is used: open, look, replace.
 */
async function openStream(): Promise<MediaStream> {
  try {
    const inputs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput');
    microphoneInfo.inputs = inputs.map((d) => d.label || '?');
    const phone = phoneInput(inputs);
    if (phone && inputs.some((d) => BLUETOOTH.test(d.label))) {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: phone.deviceId }, ...AUDIO_CONSTRAINTS } });
      microphoneInfo.used = phone.label;
      return stream;
    }
  } catch {
    // fall through to the default input
  }
  return navigator.mediaDevices.getUserMedia({ audio: AUDIO_CONSTRAINTS });
}

/** Asks for the microphone and gives its stream. */
async function openInput(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw 'unsupported' satisfies MicrophoneError;
  let stream: MediaStream;
  try {
    stream = await openStream();
  } catch (error) {
    const name = (error as DOMException).name;
    throw (name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'failed') satisfies MicrophoneError;
  }
  stream = await preferPhoneMicrophone(stream);
  microphoneInfo.released = false;
  return stream;
}

function release(stream: MediaStream): void {
  for (const track of stream.getTracks()) {
    track.enabled = false;
    track.stop();
  }
  microphoneInfo.released = true;
}

/** Samples handed over at a time by the recorder. */
const BLOCK = 2048;
/** The recorder's part that runs in the audio thread: it only collects the samples and sends them on. */
const RECORDER = `registerProcessor('tactus-recorder', class extends AudioWorkletProcessor {
  constructor() { super(); this.block = new Float32Array(${BLOCK}); this.filled = 0; }
  process(inputs) {
    const input = inputs[0] && inputs[0][0];
    if (input) for (let i = 0; i < input.length; i++) {
      this.block[this.filled++] = input[i];
      if (this.filled === ${BLOCK}) { this.port.postMessage(this.block, [this.block.buffer]); this.block = new Float32Array(${BLOCK}); this.filled = 0; }
    }
    return true;
  }
});`;

/**
 * The microphone for the transcription: every sample, in order and once, in blocks. They are collected in the audio thread, so a
 * page that is busy drawing gets them later but never loses any, and the time of a sound is its place among the samples.
 * `onStalled` as in `startMicrophone`.
 */
export async function startRecorder(onBlock: (samples: Float32Array, sampleRate: number) => void, onStalled?: () => void): Promise<Microphone> {
  const stream = await openInput();
  const context = new AudioContext();
  try {
    if (context.state === 'suspended') void context.resume();
    const source = context.createMediaStreamSource(stream);
    // the output stays silent: it is joined to the speakers only so that every browser keeps the recorder running
    const silent = context.createGain();
    silent.gain.value = 0;
    silent.connect(context.destination);
    let stopped = false;
    let reported = false;
    let dead = 0;
    const stall = (): void => {
      if (reported || stopped) return;
      reported = true;
      onStalled?.();
    };
    const take = (samples: Float32Array): void => {
      if (stopped) return;
      dead = samples.every((value) => value === 0) ? dead + samples.length : 0;
      onBlock(samples, context.sampleRate);
      if (dead > STALL_SECONDS * context.sampleRate) stall();
    };
    let node: AudioNode;
    if (context.audioWorklet) {
      const url = URL.createObjectURL(new Blob([RECORDER], { type: 'text/javascript' }));
      try {
        await context.audioWorklet.addModule(url);
      } finally {
        URL.revokeObjectURL(url);
      }
      const recorder = new AudioWorkletNode(context, 'tactus-recorder', { channelCount: 1, channelCountMode: 'explicit' });
      recorder.port.onmessage = (event: MessageEvent<Float32Array>) => take(event.data);
      node = recorder;
    } else {
      // an old browser: the same blocks, collected by the page
      const recorder = context.createScriptProcessor(BLOCK, 1, 1);
      recorder.onaudioprocess = (event) => take(event.inputBuffer.getChannelData(0).slice());
      node = recorder;
    }
    for (const track of stream.getAudioTracks()) track.addEventListener('ended', stall);
    source.connect(node);
    node.connect(silent);
    return {
      stop() {
        stopped = true;
        source.disconnect();
        node.disconnect();
        release(stream);
        void context.close();
      },
    };
  } catch {
    release(stream);
    void context.close();
    throw 'failed' satisfies MicrophoneError;
  }
}

/**
 * `onStalled` is called once if the input goes dead (every sample exactly zero for a while, or the track ends): some phones
 * silence a microphone that has been open for a while, and the caller can open it again.
 */
export async function startMicrophone(onFrame: (samples: Float32Array, sampleRate: number) => void, onStalled?: () => void): Promise<Microphone> {
  const stream = await openInput();
  const context = new AudioContext();
  if (context.state === 'suspended') void context.resume();
  const analyser = context.createAnalyser();
  analyser.fftSize = WINDOW;
  const source = context.createMediaStreamSource(stream);
  source.connect(analyser); // not connected to the speakers: no feedback
  const samples = new Float32Array(WINDOW);
  let last = 0;
  let frame = 0;
  let stopped = false;
  let deadSince: number | undefined;
  let reported = false;
  const stall = (): void => {
    if (reported || stopped) return;
    reported = true;
    onStalled?.();
  };
  for (const track of stream.getAudioTracks()) track.addEventListener('ended', stall);
  const tick = (now: number): void => {
    if (stopped) return;
    if (now - last >= FRAME_MS && !document.hidden) {
      last = now;
      analyser.getFloatTimeDomainData(samples);
      // a live input never gives exact zeros for long (there is always some noise): that is a dead input
      if (samples.every((value) => value === 0)) {
        deadSince ??= now;
        if (now - deadSince > STALL_SECONDS * 1000) stall();
        if (context.state === 'suspended') void context.resume();
      } else {
        deadSince = undefined;
      }
      onFrame(samples, context.sampleRate);
    }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return {
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      source.disconnect();
      release(stream);
      void context.close();
    },
  };
}
