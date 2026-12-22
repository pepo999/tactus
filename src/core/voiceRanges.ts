import { cantusFirmusOf, exercise, type Exercise } from './exercise';
import type { VoiceEvent } from './note';
import { midi } from './pitch';
import { cantusFirmus as cantusFirmusVoice } from './voice';

/** The usual ranges of the four voices of a choir (midi numbers, inclusive): soprano C4-G5, alto G3-D5, tenor C3-G4, bass E2-C4. */
export const VOICE_RANGES: readonly (readonly [low: number, high: number])[] = [
  [60, 79],
  [55, 74],
  [48, 67],
  [40, 60],
];

/** The ranges Dubois gives the four voices in the harmony treatise (paragraph 12): soprano C4-A5, alto G3-D5, tenor C3-A4, bass F2-D4. */
export const HARMONY_RANGES: readonly (readonly [low: number, high: number])[] = [
  [60, 81],
  [55, 74],
  [48, 69],
  [41, 62],
];

/**
 * The range of voice number `voice` (0 = highest) in an exercise of `voices` voices: soprano, alto, tenor, bass for four; soprano,
 * alto and bass for three (so the middle voice sings the alto's range).
 */
export function voiceRangeOf(voices: number, voice: number): readonly [low: number, high: number] | undefined {
  const choir = voices === 3 ? [0, 1, 3] : voices === 4 ? [0, 1, 2, 3] : undefined;
  const index = choir?.[voice];
  return index === undefined ? undefined : VOICE_RANGES[index];
}

/**
 * The mean pitch the cantus firmus should have in each voice of two, three or four voices (soprano, alto, tenor, bass): the treble clef
 * for the upper half, the bass clef for the lower. With two voices: the upper voice sits around G4 (treble clef), the lower around D3 (bass clef).
 */
const VOICE_REGISTERS: Readonly<Record<number, readonly number[]>> = { 2: [67, 50], 3: [67, 62, 48], 4: [67, 62, 52, 45] };

/**
 * The cantus firmus is moved by whole octaves to the register of its voice, so a cantus firmus in the
 * bass is low (written in the bass clef, at the bottom) and one in the soprano is high. Only the octave changes: every rule
 * and the solver look at intervals, so nothing else is affected, and doing it again changes nothing.
 */
export function placeCantus(cantus: Exercise, voices: number, cantusVoice: number): Exercise {
  const target = VOICE_REGISTERS[voices]?.[cantusVoice];
  if (target === undefined) return cantus;
  const voice = cantusFirmusOf(cantus);
  const pitches = voice.events.flatMap((event) => (event.kind === 'note' ? [midi(event.pitch)] : []));
  if (pitches.length === 0) return cantus;
  const nearest = Math.round((target - pitches.reduce((sum, value) => sum + value, 0) / pitches.length) / 12);
  // among the nearest octaves, the one that keeps every note inside the range of the voice
  // (only the bass: measured with four voices, a bass cantus firmus below its range had no solution in most cases, while the upper voices tolerate a few notes outside)
  const range = cantusVoice === voices - 1 ? voiceRangeOf(voices, cantusVoice) : undefined;
  const outside = (octaves: number): number =>
    range ? pitches.reduce((sum, value) => sum + Math.max(0, range[0] - (value + 12 * octaves), value + 12 * octaves - range[1]), 0) : 0;
  const octaves = [nearest, nearest + 1, nearest - 1].reduce((best, candidate) => (outside(candidate) < outside(best) ? candidate : best), nearest);
  if (octaves === 0) return cantus;
  const moved = voice.events.map((event): VoiceEvent => (event.kind === 'note' ? { ...event, pitch: { ...event.pitch, octave: event.pitch.octave + octaves } } : event));
  return exercise({ ...cantus, voices: cantus.voices.map((v) => (v.role === 'cantusFirmus' ? cantusFirmusVoice(moved) : v)) });
}


/**
 * Where a cantus firmus is heading: the mean pitch of its second half minus that of its first half, in semitones. Positive = it
 * climbs towards the end, negative = it sinks. (It starts and ends on the tonic, so the ends say nothing; where the bulk lies does.)
 */
export function cantusDrift(cantus: Exercise): number {
  const pitches = cantusFirmusOf(cantus).events.flatMap((event) => (event.kind === 'note' ? [midi(event.pitch)] : []));
  if (pitches.length < 4) return 0;
  const mean = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;
  const half = Math.floor(pitches.length / 2);
  return mean(pitches.slice(pitches.length - half)) - mean(pitches.slice(0, half));
}

/** A drift of at least this many semitones counts as "clearly" going up or down. */
export const CLEAR_DRIFT = 2;
