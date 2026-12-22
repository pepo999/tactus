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
  slotCount,
  slotDuration,
  slotPosition,
  type Metre,
  scalePitchClasses,
  seededRandom,
  STEP_SEMITONES,
  HARMONY_RANGES,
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
import { analyse, chromaticLines } from '../rules/harmonyKeys';
import { analyseChord, cadenceFindings, chordTable, contextOf, harmonyScale, moveFindings, pitchClassOf, seventhInTwoLeaps, slotFindings, checkHarmony, type Bar, type Finding, type HarmonyContext } from '../rules';

/**
 * The given melody of an exercise, already in the register of its voice. Without a `metre` it is one note per bar (the first
 * version of Armonia: one semibreve chord per bar). With a `metre` there is one entry per slot (see `core/timeSignature.ts`):
 * a beat each, the last the whole final bar; a note longer than a beat is several equal entries, `held` marking those that
 * only continue the note before (so a minim is two entries, the second held), because every beat has a chord of its own.
 */
export interface HarmonyMelody {
  readonly tonality: Tonality;
  readonly pitches: readonly Pitch[];
  /** 0 = soprano ... 3 = bass. */
  readonly voice: number;
  readonly source: Source;
  readonly metre?: Metre;
  /** With a metre: `held[i]` is true when slot i continues the note of slot i - 1 (the same pitch, not struck again). */
  readonly held?: readonly boolean[];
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

/** The events of a voice that has these pitches, one per slot: a semibreve each without a metre, with one a beat (the last the whole bar), tied where the melody is held. */
export function slotEvents(pitches: readonly Pitch[], metre?: Metre, held?: readonly boolean[]): VoiceEvent[] {
  return pitches.map((pitch, index) => ({
    kind: 'note',
    pitch,
    duration: metre ? slotDuration(metre, index, pitches.length) : duration(1, 1),
    tiedToNext: held?.[index + 1] === true,
  }));
}


/** The exercise holding only the given melody (what the editor starts from). */
export function melodyExercise(melody: HarmonyMelody): Exercise {
  const voice = cantusFirmus(slotEvents(melody.pitches, melody.metre, melody.held));
  return exercise({ tonality: melody.tonality, voices: [voice], source: melody.source, ...(melody.metre ? { metre: melody.metre } : {}) });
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

function toMelody(tonality: Tonality, notes: readonly number[], voice: number, source: Source, measured?: { metre: Metre; held: readonly boolean[] }): HarmonyMelody | undefined {
  // a published melody in the soprano stays at its own height when it can (Bach's voices go under it)
  const [low, high] = VOICE_RANGES[0] as readonly [number, number];
  const asWritten = voice === 0 && source.kind === 'published' && notes.every((note) => note >= low && note <= high);
  const octaves = asWritten ? 0 : placeInVoice(notes, voice);
  if (octaves === undefined) return undefined;
  const pitches: Pitch[] = [];
  for (const note of notes) {
    const pitch = pitchInKey(tonality, note + 12 * octaves);
    if (!pitch) return undefined;
    pitches.push(pitch);
  }
  return measured ? { tonality, pitches, voice, source, metre: measured.metre, held: measured.held } : { tonality, pitches, voice, source };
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

/** How a bar of the melody is cut into notes, as lengths in beats (the final bar is always one note). */
const BAR_PATTERNS: Readonly<Record<3 | 4, readonly (readonly number[])[]>> = {
  4: [[4], [2, 2], [2, 2], [2, 1, 1], [1, 1, 2], [1, 1, 1, 1], [1, 1, 1, 1], [3, 1]],
  3: [[3], [2, 1], [1, 2], [1, 1, 1], [1, 1, 1], [2, 1]],
};

export interface MeasuredMelodyOptions {
  readonly metre: Metre;
  /** Full bars, the final one included (default 4 or 5, at random). */
  readonly bars?: number;
}

/**
 * A melody in 4/4 or 3/4 (owner's decision: only these), with real note values: each bar is cut into notes of one or more
 * beats, there may be an upbeat, and the last bar is one note. The notes are chosen as in `generateHarmonyMelody`: mostly
 * steps, no repeated note, ending 2-1 or 7-1 so the cadence V-I can harmonize it. Returns the melody with one entry per slot.
 */
export function generateMeasuredMelody(tonality: Tonality, voice: number, seed: number, options: MeasuredMelodyOptions): HarmonyMelody | undefined {
  const scale = harmonyScale(tonality);
  if (!scale) return undefined;
  const { metre } = options;
  const tonic = tonality.kind === 'key' ? tonality.tonic : tonality.final;
  const tonicMidi = 60 + pitchClassOf(STEP_SEMITONES[tonic.step] + tonic.alter);
  const random = seededRandom(seed);
  const semitones = (degree: number) => (degree === -1 ? -1 : (SCALE_SEMITONES[scale][((degree % 7) + 7) % 7] as number) + 12 * Math.floor(degree / 7));
  for (let attempt = 0; attempt < 200; attempt++) {
    const bars = options.bars ?? 4 + random.int(2);
    // the lengths, in beats, of every note except the last (the whole final bar)
    const lengths: number[] = [];
    for (let beat = 0; beat < metre.upbeat; beat++) lengths.push(1);
    for (let bar = 1; bar < bars; bar++) lengths.push(...(BAR_PATTERNS[metre.beats][random.int(BAR_PATTERNS[metre.beats].length)] as readonly number[]));
    const count = lengths.length + 1;
    // the degrees: a start on the tonic chord, a walk, then 2 or 7 and the tonic
    const degrees: number[] = [[0, 2, 4][random.int(3)] as number];
    for (let index = 1; index < count - 2; index++) {
      const previous = degrees[index - 1] as number;
      const move = [1, -1, 1, -1, 2, -2, 3, -3][random.int(8)] as number;
      const next = previous + move;
      degrees.push(next < 0 || next > 7 ? previous - move : next);
    }
    const penultimate = random.next() < 0.5 ? 1 : -1;
    const before = degrees[degrees.length - 1] as number;
    if (degrees.length === 0 || Math.abs(penultimate - before) > 3 || penultimate === before) continue;
    degrees.push(penultimate, 0);
    if (degrees.length !== count || degrees.some((degree, index) => index > 0 && degree === degrees[index - 1])) continue;
    // one entry per slot: a note of n beats is n entries, the later ones held; the final note is one entry (the whole bar)
    const notes: number[] = [];
    const held: boolean[] = [];
    lengths.forEach((length, index) => {
      for (let beat = 0; beat < length; beat++) {
        notes.push(tonicMidi + semitones(degrees[index] as number));
        held.push(beat > 0);
      }
    });
    notes.push(tonicMidi + semitones(0));
    held.push(false);
    if (notes.length !== slotCount(metre, bars)) continue;
    const made = toMelody(tonality, notes, voice, { kind: 'generated', seed }, { metre, held });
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

const MIN_FAMOUS_SLOTS = 9;
const MAX_FAMOUS_SLOTS = 21;

/**
 * Famous melodies as harmony exercises with real measures (4/4 or 3/4, the metre read from the length of the bars, an upbeat when
 * the first bar is short). The melody is simplified (owner's decision, labelled "semplificata"): it is reduced to the note
 * sounding on each beat, a note held across beats stays held, and it is cut at a bar line where a tonic note follows a dominant-chord
 * note, so the exercise ends on a cadence V-I with the last bar a single chord. Only melodies whose beat notes are all notes of the key's
 * chords are kept. Longer melodies are cut at the last such bar line that keeps the exercise within 21 slots.
 */
export function famousMeasuredMelodies(voice: number): HarmonyMelody[] {
  const result: HarmonyMelody[] = [];
  for (const entry of FAMOUS_MELODIES) {
    if (entry.mode !== 'ionian' && entry.mode !== 'aeolian') continue;
    const tonality = key(entry.tonic, entry.mode === 'ionian' ? 'major' : 'minor');
    const melody = famousMelody(entry);
    const lengths = melody.rhythm.map((bar) => bar.reduce((sum, value) => sum + value, 0));
    const full = lengths.length > 2 ? (lengths[1] as number) : (lengths[0] as number);
    const beats = full === 16 ? 4 : full === 12 ? 3 : 0;
    const first = lengths[0] as number;
    if (beats === 0 || first % 4 !== 0 || first > full || lengths.slice(1, -1).some((length) => length !== full)) continue;
    const metre: Metre = { beats, upbeat: first === full ? 0 : first / 4 };
    // every note with its start (sixteenths) and its end
    const notes: { start: number; end: number; midi: number }[] = [];
    let time = 0;
    melody.pitches.forEach((pitch, index) => {
      const value = melody.values[index] as number;
      notes.push({ start: time, end: time + value, midi: midi(pitch) });
      time += value;
    });
    const covering = (at: number): number => notes.findIndex((note) => note.start <= at && at < note.end);
    const table = chordTable(tonality);
    const allowed = new Set(table.flatMap((chord) => chord.tones));
    const tonicChord = table.find((chord) => chord.tonic);
    const dominant = table.find((chord) => chord.roman === 'V7');
    if (!tonicChord || !dominant) continue;
    // bar lines, as beat counts from the start: the upbeat, then every bar
    let cut: { slots: number; held: boolean[]; notes: number[] } | undefined;
    for (let barLine = metre.upbeat || beats; barLine * 4 < time; barLine += beats) {
      const slots = barLine + 1;
      if (slots > MAX_FAMOUS_SLOTS) break;
      const finalIndex = notes.findIndex((note) => note.start === barLine * 4);
      if (finalIndex < 0 || slots < MIN_FAMOUS_SLOTS) continue;
      const indexes = Array.from({ length: barLine }, (_, beat) => covering(beat * 4));
      const sounding = [...indexes.map((index) => (notes[index] as { midi: number }).midi), (notes[finalIndex] as { midi: number }).midi];
      if (sounding.some((note) => !allowed.has(pitchClassOf(note)))) continue;
      if (!tonicChord.tones.includes(pitchClassOf(sounding[sounding.length - 1] as number)) || !dominant.tones.includes(pitchClassOf(sounding[sounding.length - 2] as number))) continue;
      cut = { slots, notes: sounding, held: [...indexes.map((index, beat) => beat > 0 && index === indexes[beat - 1]), false] };
    }
    if (!cut) continue;
    const source: Source = { kind: 'published', author: entry.composer, work: entry.title, location: 'semplificata' };
    const made = toMelody(tonality, cut.notes, voice, source, { metre, held: cut.held });
    if (made) result.push(made);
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
  // the solver writes with the plain chords only (triads and the dominant seventh)
  const classes = new Set(chordTable(melody.tonality).flatMap((chord) => chord.tones));
  const pitchesOf = (voice: number): number[] => {
    // comfortable notes only: inside the choir's usual range and the treatise's
    const low = Math.max((VOICE_RANGES[voice] as readonly [number, number])[0], (HARMONY_RANGES[voice] as readonly [number, number])[0]);
    const high = Math.min((VOICE_RANGES[voice] as readonly [number, number])[1], (HARMONY_RANGES[voice] as readonly [number, number])[1]);
    const out: number[] = [];
    for (let note = low; note <= high; note++) if (classes.has(pitchClassOf(note))) out.push(note);
    return out;
  };
  const free = [0, 1, 2, 3].filter((voice) => voice !== given);
  const choices = free.map(pitchesOf);
  // the chords that can go with a melody note depend only on the note, so a note that comes again (a held one, or the tonic at the end) shares its list
  const byNote = new Map<number, Bar[]>();
  const candidatesFor = (fixed: number): Bar[] => {
    const cached = byNote.get(fixed);
    if (cached) return cached;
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
          if (analyseChord(context.table, bar, bar[3] as number)?.chord.extended) continue;
          if (!bad(slotFindings(context, bar as unknown as Bar), strict)) list.push(bar as unknown as Bar);
        }
      }
    }
    byNote.set(fixed, list);
    return list;
  };
  const candidates: Bar[][] = notes.map(candidatesFor);
  const metre = melody.metre;
  const position = (index: number) => (metre ? slotPosition(metre, index, notes.length) : undefined);
  if (candidates.some((list) => list.length === 0)) return undefined;

  const path: Bar[] = [];
  /** Chords from which the rest cannot be completed, so they are never tried twice. The rest depends on the chord and, for the rule on two leaps in a row, on how the written voices came to it. */
  const dead = new Set<string>();
  const leapsInto = (previous: Bar | undefined, bar: Bar): string => (previous ? free.map((voice) => (bar[voice] as number) - (previous[voice] as number)).map((move) => move).join('/') : '');
  const oneBeat = (note: number) => ({ note, length: 1 });
  /** A written voice makes a seventh or a ninth in two leaps (`seventhInTwoLeaps`) with the two chords before. */
  const twoLeaps = (first: Bar, second: Bar, third: Bar): boolean => free.some((voice) => seventhInTwoLeaps(oneBeat(first[voice] as number), oneBeat(second[voice] as number), oneBeat(third[voice] as number)));
  const home = [{ context }, { context }, { context }];
  /** The chromatic semitones of the written voices over three chords. */
  const chromatic = (bars: readonly Bar[]): Finding[] => chromaticLines(home, bars, bars.map((bar) => analyse(context, bar))).map(({ found }) => found);
  let nodes = 0;
  /** How little a chord is wanted (only the order the search tries chords in, never what is allowed): tonic, subdominant and dominant first, the weak degrees last, root position before inversions. */
  const taste = new Map<string, number>();
  const tasteOf = (bar: Bar): number => {
    const id = bar.join(',');
    let value = taste.get(id);
    if (value === undefined) {
      const analysis = analyseChord(context.table, bar, bar[3]);
      const roman = analysis?.chord.roman ?? '';
      const degree = /^(I|i)$/.test(roman) ? 0 : /^(V|V7|IV|iv)$/.test(roman) ? 1 : /^(ii|ii°|vi|VI)$/.test(roman) ? 3 : 6;
      value = degree + (analysis ? [0, 2, 5, 6][analysis.inversion] ?? 6 : 6);
      taste.set(id, value);
    }
    return value;
  };
  const cost = (from: Bar, to: Bar): number => free.reduce((sum, voice) => sum + Math.abs((to[voice] as number) - (from[voice] as number)), 0) + tasteOf(to) + random.next() * 4;
  const go = (index: number): boolean => {
    if (index === notes.length) return true;
    if (++nodes > NODE_LIMIT || (deadline !== undefined && nodes % 16 === 0 && Date.now() > deadline)) return false;
    const previous = path[index - 1];
    let options = candidates[index] as Bar[];
    if (previous) {
      const here = position(index);
      const before = position(index - 1);
      const positions = here && before ? { from: before, to: here } : undefined;
      options = options.filter((bar) => !bad(moveFindings(context, previous, bar, positions, path[index - 2]), strict));
      const earlier = path[index - 2];
      if (earlier) options = options.filter((bar) => !twoLeaps(earlier, previous, bar) && !bad(chromatic([earlier, previous, bar]), strict));
      if (index === notes.length - 1) options = options.filter((bar) => !bad(cadenceFindings(context, previous, bar), strict));
      options = options.map((bar) => ({ bar, key: cost(previous, bar) })).sort((x, y) => x.key - y.key).map((x) => x.bar);
    } else {
      options = options.map((bar) => ({ bar, key: tasteOf(bar) * 2 + random.next() * 6 })).sort((x, y) => x.key - y.key).map((x) => x.bar);
    }
    for (const bar of options) {
      const id = `${index}:${bar.join(',')}:${leapsInto(previous, bar)}`;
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
      if (voice === melody.voice) return cantusFirmus(slotEvents(melody.pitches, melody.metre, melody.held));
      const pitches: Pitch[] = [];
      for (const bar of bars) {
        const pitch = pitchInKey(melody.tonality, bar[voice] as number);
        if (!pitch) return undefined;
        pitches.push(pitch);
      }
      return counterpoint(1, slotEvents(pitches, melody.metre));
    });
    if (voices.some((voice) => voice === undefined)) return undefined;
    return { exercise: exercise({ tonality: melody.tonality, voices: voices as NonNullable<(typeof voices)[number]>[], source: melody.source, ...(melody.metre ? { metre: melody.metre } : {}) }), strict };
  };
  for (const strict of errorsOnly ? [false] : [true, false]) {
    const bars = search(melody, context, strict, seed, deadline);
    const solution = bars && build(bars, strict);
    if (!solution) continue;
    const found = checkHarmony(solution.exercise);
    if (!found.some((v) => v.severity === 'error')) return { ...solution, strict: !found.some((v) => v.severity === 'suggestion') };
  }
  return undefined;
}

/** True when the melody can be harmonized (without errors) in its voice. */
export function harmonizable(melody: HarmonyMelody, deadline?: number): boolean {
  return solveHarmony({ melody, errorsOnly: true, ...(deadline !== undefined ? { deadline } : {}) }) !== undefined;
}
