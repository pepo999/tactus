/**
 * The level of a note over time (0..1 of its full level), as the synth writes it on the audio clock: a straight attack, then an
 * exponential approach to the sustain, then one to silence. Kept here as plain numbers because a release that comes in the
 * middle of a note has to know the level reached, and the browser does not tell it everywhere.
 */
import type { Envelope } from './soundSettings';

/** The time constant of an approach that is practically over after `seconds`. */
export function timeConstant(seconds: number): number {
  return Math.log(seconds + 1) / Math.log(200);
}

/** The level `t` seconds after the start of a note that is still held. */
export function heldLevel({ attack, decay, sustain }: Envelope, t: number): number {
  if (t <= 0) return 0;
  if (t < attack) return t / attack;
  return sustain + (1 - sustain) * Math.exp(-(t - attack) / timeConstant(decay));
}
