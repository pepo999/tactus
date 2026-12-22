/**
 * Bach's own harmonization of a chorale melody, as the solution of an Armonia exercise: the four voices as he wrote them (passing notes
 * and suspensions included), over the bars of the exercise. The notes come from `app/assets/choraleHarmonies.json`
 * (`scripts/extractChoraleHarmonies.py`). They are Bach's work, not judged by the rules of the exercise.
 */
import { counterpoint, duration, midi, note, rest, type Pitch, type Step, type Voice, type VoiceEvent } from '../core';
import { CHORALE_MELODIES } from '../ear/chorales';
import type { HarmonyMelody } from './harmony';

/** For every chorale id, the voices from the soprano to the bass: "D4:4 | D4:4 E4:4~ E4:4", sixteenths, "~" a tie, "r" a rest. */
export type ChoraleHarmonies = Readonly<Record<string, readonly string[]>>;

interface Written {
  /** In sixteenths, from the start of the piece. */
  readonly start: number;
  readonly units: number;
  readonly pitch?: Pitch;
  readonly tied: boolean;
}

const STEPS = 'CDEFGAB';

function read(text: string): Written[] {
  let start = 0;
  return text
    .split(/[\s|]+/)
    .filter(Boolean)
    .map((token): Written => {
      const match = /^(?:([A-G])([#b]?)(\d)|r):(\d+)(~?)$/.exec(token);
      if (!match) throw new Error(`Unreadable note ${token}`);
      const units = Number(match[4]);
      const at = start;
      start += units;
      const pitch = match[1] ? { step: STEPS.indexOf(match[1]) as Step, alter: match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0, octave: Number(match[3]) } : undefined;
      return { start: at, units, tied: match[5] === '~', ...(pitch ? { pitch: pitch as Pitch } : {}) };
    });
}

const soundingAt = (notes: readonly Written[], time: number): Pitch | undefined => notes.find((n) => n.start <= time && time < n.start + n.units)?.pitch;

/** A major or minor chord in root position or first inversion: what the last bar of an exercise can rest on. */
function restful(chord: readonly Pitch[]): boolean {
  const bass = midi(chord[3] as Pitch);
  const above = new Set(chord.map((pitch) => (((midi(pitch) - bass) % 12) + 12) % 12));
  return [[0, 4, 7], [0, 3, 7], [0, 3, 8], [0, 4, 9]].some((triad) => [...above].every((interval) => triad.includes(interval)) && above.size >= 2);
}

/** Bach's four voices for the melody of an exercise, or `undefined` when it is not one of his chorale melodies in the soprano, at its own height. */
export function bachHarmony(melody: HarmonyMelody, harmonies: ChoraleHarmonies): Voice[] | undefined {
  const { metre, source } = melody;
  if (melody.voice !== 0 || !metre || source.kind !== 'published') return undefined;
  const beats = melody.pitches.length - 1; // the last note is a whole bar
  const end = beats * 4;
  for (const entry of CHORALE_MELODIES) {
    const lines = entry.title === source.work ? harmonies[entry.id] : undefined;
    if (!lines) continue;
    const voices = lines.map(read);
    const soprano = voices[0] as Written[];
    if (!melody.pitches.every((pitch, beat) => {
      const sung = soundingAt(soprano, beat * 4);
      return sung !== undefined && midi(sung) === midi(pitch);
    })) continue;
    // the chord of the last bar: on the downbeat, or once a suspension on it has resolved
    const chord = [0, 2, 4, 6].map((later) => voices.map((voice) => soundingAt(voice, end + later))).find(
      (notes): notes is Pitch[] => notes.every((pitch) => pitch !== undefined) && midi(notes[0] as Pitch) === midi(melody.pitches[beats] as Pitch) && restful(notes as Pitch[]),
    );
    if (!chord) continue;
    return voices.map((voice, index) => {
      const last = chord[index] as Pitch;
      const before = voice.filter((n) => n.start < end);
      const events: VoiceEvent[] = before.map((n, at) => {
        const length = duration(n.units, 16);
        if (!n.pitch) return rest(length);
        return note(n.pitch, length, n.tied && (at < before.length - 1 || midi(last) === midi(n.pitch)));
      });
      return counterpoint(1, [...events, note(last, duration(metre.beats, 4), false)]);
    });
  }
  return undefined;
}
