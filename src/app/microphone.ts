/**
 * The microphone, for the tuner: asks for it (only after a tap), and calls back with a window of samples about 30 times a second.
 * The browser's echo cancellation, noise suppression and automatic gain are turned off: they change the pitch, and the automatic gain also made some phones stop listening to a held note (a steady tone looks like noise to it). The pitch detector does not depend on the level.
 * Nothing is recorded or kept; the samples go straight to the pitch detector.
 */
export type MicrophoneError = 'unsupported' | 'denied' | 'failed';

export interface Microphone {
  stop(): void;
}

const WINDOW = 2048;
const FRAME_MS = 33;

/** How long the microphone may give nothing but exact zeros before it is taken to have stopped (a muted or suspended input). */
const STALL_SECONDS = 1.5;

/**
 * `onStalled` is called once if the input goes dead (every sample exactly zero for a while, or the track ends): some phones
 * silence a microphone that has been open for a while, and the caller can open it again.
 */
export async function startMicrophone(onFrame: (samples: Float32Array, sampleRate: number) => void, onStalled?: () => void): Promise<Microphone> {
  if (!navigator.mediaDevices?.getUserMedia) throw 'unsupported' satisfies MicrophoneError;
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  } catch (error) {
    const name = (error as DOMException).name;
    throw (name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'failed') satisfies MicrophoneError;
  }
  const context = new AudioContext();
  if (context.state === 'suspended') void context.resume();
  const analyser = context.createAnalyser();
  analyser.fftSize = WINDOW;
  context.createMediaStreamSource(stream).connect(analyser); // not connected to the speakers: no feedback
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
      for (const track of stream.getTracks()) track.stop();
      void context.close();
    },
  };
}
