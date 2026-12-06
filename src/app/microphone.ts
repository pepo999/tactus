/**
 * The microphone, for the tuner: asks for it (only after a tap), and calls back with a window of samples about 30 times a second.
 * Echo cancellation and noise suppression are turned off (they change the pitch); automatic gain is on, so a quiet instrument is still heard.
 * Nothing is recorded or kept; the samples go straight to the pitch detector.
 */
export type MicrophoneError = 'unsupported' | 'denied' | 'failed';

export interface Microphone {
  stop(): void;
}

const WINDOW = 2048;
const FRAME_MS = 33;

export async function startMicrophone(onFrame: (samples: Float32Array, sampleRate: number) => void): Promise<Microphone> {
  if (!navigator.mediaDevices?.getUserMedia) throw 'unsupported' satisfies MicrophoneError;
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
  } catch (error) {
    const name = (error as DOMException).name;
    throw (name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'failed') satisfies MicrophoneError;
  }
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = WINDOW;
  context.createMediaStreamSource(stream).connect(analyser); // not connected to the speakers: no feedback
  const samples = new Float32Array(WINDOW);
  let last = 0;
  let frame = 0;
  let stopped = false;
  const tick = (now: number): void => {
    if (stopped) return;
    if (now - last >= FRAME_MS && !document.hidden) {
      last = now;
      analyser.getFloatTimeDomainData(samples);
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
