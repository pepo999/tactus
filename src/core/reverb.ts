/**
 * The room of the reverb: what a hand clap would sound like in it, as samples. It is noise that dies away, the bright part sooner
 * than the dark one as in a real room, with nothing in the lows, which would only make chords muddy. The synth lets the browser
 * play every sound through it (`app/synth.ts`).
 */
import { seededRandom } from './random';

/** Before the first echo: the way to the nearest wall and back. */
const PRE_DELAY = 0.012;
const FADE_IN = 0.008;
/** The cutoff of the room at the start and at the end of the tail, and what is taken away at the bottom (Hz). */
const BRIGHT_START = 7000;
const BRIGHT_END = 1200;
const LOW_CUT = 200;

/** The room for one ear (`channel` 0 or 1: different noise, the same room). It falls by 60 dB in `seconds`. Its energy is 1, so that a long tail is not louder than a short one. */
export function roomResponse(sampleRate: number, seconds: number, channel: number): Float32Array<ArrayBuffer> {
  const random = seededRandom(1725 + channel);
  const samples = new Float32Array(Math.ceil(sampleRate * (PRE_DELAY + seconds)));
  const first = Math.round(PRE_DELAY * sampleRate);
  const share = (hz: number): number => 1 - Math.exp((-2 * Math.PI * hz) / sampleRate);
  const lowShare = share(LOW_CUT);
  let smooth = 0;
  let low = 0;
  let energy = 0;
  let bright = 0;
  for (let i = first; i < samples.length; i++) {
    const time = (i - first) / sampleRate;
    if ((i - first) % 64 === 0) bright = share(BRIGHT_START * (BRIGHT_END / BRIGHT_START) ** (time / seconds));
    smooth += bright * (random.next() * 2 - 1 - smooth);
    low += lowShare * (smooth - low);
    const value = (smooth - low) * 10 ** ((-3 * time) / seconds) * Math.min(1, time / FADE_IN);
    samples[i] = value;
    energy += value * value;
  }
  const scale = 1 / Math.sqrt(energy);
  return samples.map((value) => value * scale);
}
