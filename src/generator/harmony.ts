/**
 * Armonia, the generator side: the given melody (generated, or a famous one reduced to one note per chord), and the solver that
 * writes the other three voices. One chord per bar, every note a semibreve (v1: the melody is reduced to its beat notes).
 * The solver never re-implements a rule: it tests every candidate chord and every move with `slotFindings` / `moveFindings` /
 * `cadenceFindings` of `rules/harmony.ts`, the same functions the checker uses.
 */
import {
  cantusFirmus,
  counterpoint,
  duration,
  exercise,
  key,
  midi,
  scalePitchClasses,
  seededRandom,
  STEP_SEMITONES,
  VOICE_RANGES,
  type Alter,
  type Exercise,
  type Pitch,
  type PitchClass,
  type Source,
  type Step,
  type Tonality,
  type VoiceEvent,
} from '../core';
import { FAMOUS_MELODIES, famousMelody } from '../ear';
import { cadenceFindings, chordTable, contextOf, harmonyScale, moveFindings, pitchClassOf, slotFindings, checkHarmony, type Bar, type Finding, type HarmonyContext } from '../rules';

/** The given melody of an exercise: one note per bar, already in the register of its voice. */
export interface HarmonyMelody {
  readonly tonality: Tonality;
  readonly pitches: readonly Pitch[];
  /** 0 = soprano ... 3 = bass. */
  readonly voice: number;
  readonly source: Source;
}

// ---------------------------------------------------------------- spelling

/** The note a pitch class is written as in a key: a note of the scale, or the raised 6th or 7th of the minor scale. */
function spell(tonality: Tonality, pc: number): { step: Step; alter: Alter } | undefined {
  const scale = scalePitchClasses(tonality);
  const semis = (p: PitchClass) => pitchClassOf(STEP_SEMITONES[p.step] + p.alter);
  const found = scale.find((p) => semis(p) === pc);
  if (found) return { step: found.step, alter: found.alter };
  if (harmonyScale(tonality) === 'minor') {
    for (const degree of [5, 6]) {
      const natural = scale[degree] as PitchClass;
      const alter = natural.alter + 1;
      if (alter <= 1 && semis({ step: natural.step, alter: alter as Alter }) === pc) return { step: natural.step, alter: alter as Alter };
    }
  }
  return undefined;
}

/** The pitch of a midi number in a key (undefined if it is not a note the key's chords use). */
export function pitchInKey(tonality: Tonality, midiNumber: number): Pitch | undefined {
  const spelled = spell(tonality, pitchClassOf(midiNumber));
  if (!spelled) return undefined;
  const octave = Math.round((midiNumber - STEP_SEMITONES[spelled.step] - spelled.alter) / 12) - 1;
  return { step: spelled.step, alter: spelled.alter, octave };
}

const events = (pitches: readonly Pitch[]): VoiceEvent[] => pitches.map((pitch) => ({ kind: 'note', pitch, duration: duration(1, 1), tiedToNext: false }));

/** The exercise holding only the given melody (what the editor starts from). */
export function melodyExercise(melody: HarmonyMelody): Exercise {
  return exercise({ tonality: melody.tonality, voices: [cantusFirmus(events(melody.pitches))], source: melody.source });
}

// ---------------------------------------------------------------- melodies

/** Moves a melody (midi numbers) by whole octaves into the range of the voice, as near its middle as possible; undefined if it does not fit. */
function placeInVoice(notes: readonly number[], voice: number): number | undefined {
  const [low, high] = VOICE_RANGES[voice] as readonly [number, number];
  let best: { octaves: number; distance: number } | undefined;
  for (let octaves = -4; octaves <= 4; octaves++) {
    const lowest = Math.min(...notes) + 12 * octaves;
    const highest = Math.max(...notes) + 12 * octaves;
    if (lowest < low || highest > high) continue;
    const distance = Math.abs((lowest + highest) / 2 - (low + high) / 2);
    if (!best || distance < best.distance) best = { octaves, distance };
  }
  return best?.octaves;
}

function toMelody(tonality: Tonality, notes: readonly number[], voice: number, source: Source): HarmonyMelody | undefined {
  const octaves = placeInVoice(notes, voice);
  if (octaves === undefined) return undefined;
  const pitches: Pitch[] = [];
  for (const note of notes) {
    const pitch = pitchInKey(tonality, note + 12 * octaves);
    if (!pitch) return undefined;
    pitches.push(pitch);
  }
  return { tonality, pitches, voice, source };
}

const SCALE_SEMITONES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] } as const;

/** A melody in a major or minor key for one voice: 6 to 9 notes, mostly steps, ending 2-1 or 7-1 (the raised 7th in minor) so that the cadence V-I can harmonize it. */
export function generateHarmonyMelody(tonality: Tonality, voice: number, seed: number): HarmonyMelody | undefined {
  const scale = harmonyScale(tonality);
  if (!scale) return undefined;
  const tonic = tonality.kind === 'key' ? tonality.tonic : tonality.final;
  const tonicMidi = 60 + pitchClassOf(STEP_SEMITONES[tonic.step] + tonic.alter);
  const random = seededRandom(seed);
  const semitones = (degree: number) => (degree === -1 ? -1 : (SCALE_SEMITONES[scale][((degree % 7) + 7) % 7] as number) + 12 * Math.floor(degree / 7));
  for (let attempt = 0; attempt < 200; attempt++) {
    const length = 6 + random.int(4);
    const degrees: number[] = [[0, 2, 4][random.int(3)] as number];
    for (let index = 1; index < length - 2; index++) {
      const previous = degrees[index - 1] as number;
      const move = [1, -1, 1, -1, 2, -2, 3, -3][random.int(8)] as number;
      const next = previous + move;
      degrees.push(next < 0 || next > 7 ? previous - move : next);
    }
    const penultimate = random.next() < 0.5 ? 1 : -1;
    if (Math.abs(penultimate - (degrees[degrees.length - 1] as number)) > 3 || penultimate === degrees[degrees.length - 1]) continue;
    degrees.push(penultimate, 0);
    if (degrees.some((degree, index) => index > 0 && degree === degrees[index - 1])) continue;
    const made = toMelody(tonality, degrees.map((degree) => tonicMidi + semitones(degree)), voice, { kind: 'generated', seed });
    if (made) return made;
  }
  return undefined;
}

/** Every famous melody that can be turned into a harmony exercise in a voice: major or minor, one note per beat, its notes all in the key's chords, ending on a tonic note after a note of the dominant chord. */
export function famousHarmonyMelodies(voice: number): HarmonyMelody[] {
  const result: HarmonyMelody[] = [];
  for (const entry of FAMOUS_MELODIES) {
    if (entry.mode !== 'ionian' && entry.mode !== 'aeolian') continue;
    const tonality = key(entry.tonic, entry.mode === 'ionian' ? 'major' : 'minor');
    const source = famousMelody(entry).source;
    const rhythm = famousMelody(entry);
    // the notes that start on a crotchet beat
    const beats: number[] = [];
    let time = 0;
    rhythm.pitches.forEach((pitch, index) => {
      if (time % 4 === 0) beats.push(midi(pitch));
      time += rhythm.values[index] as number;
    });
    if (beats.length < 5 || beats.length > 14) continue;
    const table = chordTable(tonality);
    const allowed = new Set(table.flatMap((chord) => chord.tones));
    if (beats.some((note) => !allowed.has(pitchClassOf(note)))) continue;
    const tonicChord = table.find((chord) => chord.tonic);
    const dominant = table.find((chord) => chord.roman === 'V7');
    if (!tonicChord || !dominant) continue;
    if (!tonicChord.tones.includes(pitchClassOf(beats[beats.length - 1] as number)) || !dominant.tones.includes(pitchClassOf(beats[beats.length - 2] as number))) continue;
    const melody = toMelody(tonality, beats, voice, source);
    if (melody) result.push(melody);
  }
  return result;
}

// ---------------------------------------------------------------- the solver

export interface HarmonySolveOptions {
  readonly melody: HarmonyMelody;
  readonly seed?: number;
  /** Stop looking after this time (`Date.now()`). */
  readonly deadline?: number;
  /** Look for a solution with no errors only; without it, one with no suggestions is tried first. */
  readonly errorsOnly?: boolean;
}

export interface HarmonySolution {
  readonly exercise: Exercise;
  /** True when the solution has no suggestions either. */
  readonly strict: boolean;
}

const NODE_LIMIT = 150_000;

const bad = (findings: readonly Finding[], strict: boolean): boolean => findings.some((f) => f.severity === 'error' || (strict && f.severity === 'suggestion'));

function search(melody: HarmonyMelody, context: HarmonyContext, strict: boolean, seed: number, deadline: number | undefined): Bar[] | undefined {
  const random = seededRandom(seed);
  const given = melody.voice;
  const notes = melody.pitches.map(midi);
  const classes = new Set(context.table.flatMap((chord) => chord.tones));
  const pitchesOf = (voice: number): number[] => {
    const [low, high] = VOICE_RANGES[voice] as readonly [number, number];
    const out: number[] = [];
    for (let note = low; note <= high; note++) if (classes.has(pitchClassOf(note))) out.push(note);
    return out;
  };
  const free = [0, 1, 2, 3].filter((voice) => voice !== given);
  const choices = free.map(pitchesOf);
  const candidates: Bar[][] = notes.map((fixed) => {
    const list: Bar[] = [];
    for (const a of choices[0] as number[]) {
      for (const b of choices[1] as number[]) {
        for (const c of choices[2] as number[]) {
          const bar: number[] = [0, 0, 0, 0];
          bar[given] = fixed;
          bar[free[0] as number] = a;
          bar[free[1] as number] = b;
          bar[free[2] as number] = c;
          if (bar[0] as number < (bar[1] as number) || (bar[1] as number) < (bar[2] as number) || (bar[2] as number) < (bar[3] as number)) continue;
          if ((bar[0] as number) - (bar[1] as number) > 12 || (bar[1] as number) - (bar[2] as number) > 12) continue;
          if (!bad(slotFindings(context, bar as unknown as Bar), strict)) list.push(bar as unknown as Bar);
        }
      }
    }
    return list;
  });
  if (candidates.some((list) => list.length === 0)) return undefined;

  const path: Bar[] = [];
  /** Chords from which the rest cannot be completed (the rest depends only on the chord), so they are never tried twice. */
  const dead = new Set<string>();
  let nodes = 0;
  const cost = (from: Bar, to: Bar): number => free.reduce((sum, voice) => sum + Math.abs((to[voice] as number) - (from[voice] as number)), 0) + random.next() * 4;
  const go = (index: number): boolean => {
    if (index === notes.length) return true;
    if (++nodes > NODE_LIMIT || (deadline !== undefined && nodes % 256 === 0 && Date.now() > deadline)) return false;
    const previous = path[index - 1];
    let options = candidates[index] as Bar[];
    if (previous) {
      options = options.filter((bar) => !bad(moveFindings(context, previous, bar), strict));
      if (index === notes.length - 1) options = options.filter((bar) => !bad(cadenceFindings(context, previous, bar), strict));
      options = options.map((bar) => ({ bar, key: cost(previous, bar) })).sort((x, y) => x.key - y.key).map((x) => x.bar);
    } else {
      options = [...options].sort(() => random.next() - 0.5);
    }
    for (const bar of options) {
      const id = `${index}:${bar.join(',')}`;
      if (dead.has(id)) continue;
      path.push(bar);
      if (go(index + 1)) return true;
      path.pop();
      if (nodes > NODE_LIMIT) return false;
      dead.add(id);
    }
    return false;
  };
  return go(0) ? path : undefined;
}

/** Writes the three other voices over the given melody, or undefined when no way is found in the time and steps allowed. */
export function solveHarmony({ melody, seed = 0, deadline, errorsOnly = false }: HarmonySolveOptions): HarmonySolution | undefined {
  const context = contextOf(melody.tonality, melody.voice);
  const build = (bars: Bar[], strict: boolean): HarmonySolution | undefined => {
    const voices = [0, 1, 2, 3].map((voice) => {
      if (voice === melody.voice) return cantusFirmus(events(melody.pitches));
      const pitches: Pitch[] = [];
      for (const bar of bars) {
        const pitch = pitchInKey(melody.tonality, bar[voice] as number);
        if (!pitch) return undefined;
        pitches.push(pitch);
      }
      return counterpoint(1, events(pitches));
    });
    if (voices.some((voice) => voice === undefined)) return undefined;
    return { exercise: exercise({ tonality: melody.tonality, voices: voices as NonNullable<(typeof voices)[number]>[], source: melody.source }), strict };
  };
  for (const strict of errorsOnly ? [false] : [true, false]) {
    const bars = search(melody, context, strict, seed, deadline);
    const solution = bars && build(bars, strict);
    if (solution && !checkHarmony(solution.exercise).some((v) => v.severity === 'error')) return solution;
  }
  return undefined;
}

/** True when the melody can be harmonized (without errors) in its voice. */
export function harmonizable(melody: HarmonyMelody, deadline?: number): boolean {
  return solveHarmony({ melody, errorsOnly: true, ...(deadline !== undefined ? { deadline } : {}) }) !== undefined;
}
