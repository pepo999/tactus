/**
 * Solver for three or four voices, note against note: given a cantus firmus
 * and the voice it sings in (0 = highest), finds the other voices. It only uses
 * the rules of `rules/multivoice.ts`; the cantus firmus generator is unchanged.
 */
import {
  cantusFirmus,
  comparePitch,
  counterpoint,
  exercise,
  formatPitch,
  intervalBetween,
  midi,
  note,
  placeCantus,
  seededRandom,
  voiceRangeOf,
  type Exercise,
  type Note,
  type Pitch,
} from '../core';
import { checkExercise, DEFAULT_STYLE, isConsonance, multiCadence, multiClosing, multiVoiceRules, type CounterpointStyle, type Rule } from '../rules';
import {
  isDiminishedSix,
  OUTER_MAX,
  tonalChordDoubling,
  tonalMultiCadence,
  tonalMultiClosing,
  tonalMultiOpening,
  tonalMultiPrefix,
} from '../rules/tonal/multivoice';
import { cantusNotesOf, diatonicCandidates, type Solution } from './solver';

export interface MultiSolveOptions {
  readonly cantus: Exercise;
  /** Number of voices, the cantus firmus included. */
  readonly voices: 3 | 4;
  /** Where the cantus firmus is: 0 = highest voice. */
  readonly cantusVoice: number;
  readonly seed?: number;
  /** Skip the searches for a skeleton without suggestions (faster; used when only the chords matter). */
  readonly relaxed?: boolean;
  /** Look only for a counterpoint without errors, whatever the suggestions (enough to know that one exists; the fastest). */
  readonly errorsOnly?: boolean;
  /** A time (`Date.now()` value) after which the search gives up and returns undefined, so a caller can fall back to something else. */
  readonly deadline?: number;
  /** The rules to follow; absent = modal (Fux). */
  readonly style?: CounterpointStyle;
  /**
   * Extra condition on a chord at a bar, given the chord of the bar before (none for the first bar). Used when one voice
   * is going to be written in another species over these chords. The final check is still the one of the caller.
   */
  readonly accept?: (bar: number, chord: readonly Pitch[], previous: readonly Pitch[] | undefined) => boolean;
}

const STEPS = 4000;
const ATTEMPTS = 4;
/** Suggestions allowed in the successive searches; the last one is exhaustive. */
const TIERS = [0, 3, 8, Number.POSITIVE_INFINITY] as const;
const EXHAUSTIVE_NODE_LIMIT = 120_000;
/** Chords kept per bar before the search (the best by smoothness are tried first). */
const MAX_CHORDS_PER_BAR = 400;
/**
 * A voice may go this many semitones (a major third) beyond the range of its singer, but chords that stay inside are tried first.
 * Measured on 70 cantus firmi: with the strict range a third of the layouts that used to have a solution had none; with this
 * tolerance nearly all of them do and the solutions still sit in the voices' registers.
 */
const RANGE_TOLERANCE = 4;
/** Tonal setting: steps from the cantus firmus a voice may reach (two octaves, the widest spacing of the outer voices). */
const TONAL_REACH = 14;
const OUTSIDE_WEIGHT = 0.05;

export type Chord = readonly Pitch[]; // one pitch per voice, highest first

/** Every chord of the bar: strictly descending voices, each consonant with the bass, upper voices consonant or a perfect fourth apart. */
function chordsFor(cantus: Exercise, cantusNotes: readonly Note[], bar: number, voices: number, cantusVoice: number, last: boolean, style: CounterpointStyle): Chord[] {
  const tonal = style === 'tonal';
  const cf = (cantusNotes[bar] as Note).pitch;
  const pool = new Map<string, Pitch>();
  for (const position of ['above', 'below'] as const) {
    for (const pitch of diatonicCandidates(cantus, cf, position, bar === cantusNotes.length - 2, style, tonal ? TONAL_REACH : undefined, bar)) pool.set(formatPitch(pitch), pitch);
  }
  const candidates = [...pool.values()].filter((p) => intervalBetween(p, cf).number <= (tonal ? TONAL_REACH + 1 : 13));
  const chords: Chord[] = [];
  const bass = voices - 1;
  const build = (voice: number, chosen: Pitch[]): void => {
    if (voice === voices) {
      chords.push(chosen);
      return;
    }
    // each voice written stays in the range of its singer (owner: the solutions were all low)
    const base = voiceRangeOf(voices, voice);
    const range = base ? ([base[0] - RANGE_TOLERANCE, base[1] + RANGE_TOLERANCE] as const) : undefined;
    const options = voice === cantusVoice ? [cf] : range ? candidates.filter((p) => midi(p) >= range[0] && midi(p) <= range[1]) : candidates;
    for (const pitch of options) {
      const above = chosen[voice - 1];
      // tonal: a unison is allowed only in the first and the last chord (a doubled tonic)
      const equalAllowed = tonal ? bar === 0 || last : false;
      if (above && (last || equalAllowed ? comparePitch(above, pitch) < 0 : comparePitch(above, pitch) <= 0)) continue;
      const fits = chosen.every((higher) => {
        const interval = intervalBetween(higher, pitch);
        const perfectFourth = interval.number % 7 === 4 && interval.quality === 'perfect';
        const tritone = tonal && (interval.number % 7 === 4 ? interval.quality === 'augmented' : interval.number % 7 === 5 && interval.quality === 'diminished');
        return isConsonance(interval) || (voice !== bass && (perfectFourth || tritone));
      });
      if (fits) build(voice + 1, [...chosen, pitch]);
    }
  };
  build(0, []);
  // tonal: a tritone between upper voices is only for the diminished 6 chord
  return tonal ? chords.filter((chord) => !hasUpperTritone(chord) || isDiminishedSix(chord)) : chords;
}

function hasUpperTritone(chord: Chord): boolean {
  return chord.slice(0, -1).some((high, index) =>
    chord.slice(index + 1, -1).some((low) => {
      const interval = intervalBetween(high, low);
      return interval.number % 7 === 4 ? interval.quality === 'augmented' : interval.number % 7 === 5 && interval.quality === 'diminished';
    }),
  );
}

/**
 * A cheap necessary condition: some chord of the last bar closes correctly (the bass on the final, the outer voices in
 * octave or unison, the others unison, octave or fifth) and some chord of the penultimate bar makes the cadence with it.
 * Closing and cadence only look at the last two chords, so two-chord exercises are enough to test them. When no pair works
 * (it happens, for example, with four voices and the cantus firmus in the bass) the long search could only fail, after
 * spending its whole budget, so the solver gives up at once.
 */
function cadenceReachable(
  build: (line: readonly Chord[], from?: number) => Exercise,
  bars: number,
  penultimate: readonly Chord[],
  last: readonly Chord[],
): boolean {
  const closing = last.filter((chord) => multiClosing(build([chord], bars - 1)).length === 0);
  return penultimate.some((before) => closing.some((after) => multiCadence(build([before, after], bars - 2)).length === 0));
}

/**
 * The tonal chord lists: the first chord is the tonic chord, the last one closes, the next-to-last makes the cadence with one of
 * them, and every chord keeps the outer voices in the allowed distance, the leading tone single and a note from being tripled
 * (the rules decide; a list that comes out empty means no solution, found at once).
 */
function tonalChords(
  build: (line: readonly Chord[], from?: number) => Exercise,
  lists: readonly (readonly Chord[])[],
): Chord[][] {
  const bars = lists.length;
  const outer = (chord: Chord) => intervalBetween(chord[0] as Pitch, chord.at(-1) as Pitch).number <= OUTER_MAX;
  const tripled = (chord: Chord) => chord.some((a) => chord.filter((b) => b.step === a.step && b.alter === a.alter).length > 2);
  const single = (chord: Chord, bar: number) => !tripled(chord) && tonalChordDoubling(build([chord], bar)).length === 0;
  const first = (lists[0] ?? []).filter((chord) => outer(chord) && tonalChordDoubling(build([chord], 0)).length === 0 && tonalMultiOpening(build([chord], 0)).length === 0);
  const closing = (lists[bars - 1] ?? []).filter((chord) => outer(chord) && tonalChordDoubling(build([chord], bars - 1)).length === 0 && tonalMultiClosing(build([chord], bars - 1)).length === 0);
  const penultimate = (lists[bars - 2] ?? []).filter(
    (chord) => outer(chord) && single(chord, bars - 2) && closing.some((after) => tonalMultiCadence(build([chord, after], bars - 2)).every((v) => v.severity !== 'error')),
  );
  return lists.map((list, bar) =>
    bar === 0 ? [...first] : bar === bars - 1 ? [...closing] : bar === bars - 2 ? penultimate : list.filter((chord) => outer(chord) && single(chord, bar)),
  );
}

/** How many voices of the chord (the cantus firmus excepted) lie outside the range of their singer. */
function outsideRange(chord: Chord, voices: number, cantusVoice: number): number {
  return chord.filter((pitch, voice) => {
    const range = voiceRangeOf(voices, voice);
    return voice !== cantusVoice && range !== undefined && (midi(pitch) < range[0] || midi(pitch) > range[1]);
  }).length;
}

/** Smoothness of a move: steps and small leaps are good, repeated notes and big leaps less so. */
function smoothness(previous: Chord | undefined, chord: Chord, cantusVoice: number): number {
  if (!previous) return 1;
  let weight = 1;
  chord.forEach((pitch, voice) => {
    if (voice === cantusVoice) return;
    const before = previous[voice] as Pitch;
    const size = intervalBetween(before, pitch).number;
    weight *= size === 1 ? 0.2 : size === 2 ? 6 : size === 3 ? 3 : size <= 5 ? 1 : 0.3;
  });
  return weight;
}

/** Fux's harmony is the triad: a chord with a third and a fifth over the bass comes first. */
function triadWeight(chord: Chord): number {
  const bass = chord.at(-1) as Pitch;
  const numbers = new Set(chord.slice(0, -1).map((pitch) => intervalBetween(pitch, bass).number % 7 || 7));
  return numbers.has(3) && numbers.has(5) ? 6 : numbers.has(3) && numbers.has(6) ? 3 : 1;
}

/** A chord of three different notes comes first (tonal: first-inversion chords are as good as root position). */
function completeWeight(chord: Chord): number {
  return new Set(chord.map((pitch) => `${pitch.step}:${pitch.alter}`)).size >= 3 ? 6 : 1;
}

/** How much a chord is preferred after the one before it: smooth, complete, inside the singers' ranges, cadential at the end. */
export function chordWeight(previous: Chord | undefined, chord: Chord, bar: number, bars: number, cantusVoice: number, tonal: boolean): number {
  const voices = chord.length;
  let weight = smoothness(previous, chord, cantusVoice) * (tonal ? completeWeight(chord) : triadWeight(chord)) * OUTSIDE_WEIGHT ** outsideRange(chord, voices, cantusVoice);
  if (bar === bars - 2) {
    // the cadence needs a major sixth or a minor third with the bass
    const bass = chord[voices - 1] as Pitch;
    const cadential = chord.slice(0, -1).some((p) => [6, 3].includes(intervalBetween(p, bass).number % 7));
    if (cadential) weight *= 40;
  }
  return weight;
}

/** The exercise of these chords over the cantus firmus, starting at bar `from`. */
function chordsExercise(cantus: Exercise, voices: number, cantusVoice: number, line: readonly Chord[], from = 0): Exercise {
  const cantusNotes = cantusNotesOf(cantus);
  const built = Array.from({ length: voices }, (_v, voice) =>
    voice === cantusVoice
      ? cantusFirmus(cantusNotes.slice(from, from + line.length))
      : counterpoint(1, line.map((chord) => note(chord[voice] as Pitch, (cantusNotes[0] as Note).duration))),
  );
  return exercise({ tonality: cantus.tonality, voices: built, source: cantus.source, ...(cantus.sections ? { sections: cantus.sections } : {}) });
}

/** The chords each bar may have in the tonal setting (an empty list: the cantus firmus cannot be completed), over the placed cantus firmus. */
export function tonalChordLists(given: Exercise, voices: 3 | 4, cantusVoice: number): { cantus: Exercise; lists: readonly (readonly Chord[])[] } {
  const cantus = placeCantus(given, voices, cantusVoice);
  const cantusNotes = cantusNotesOf(cantus);
  const raw = cantusNotes.map((_n, bar) => chordsFor(cantus, cantusNotes, bar, voices, cantusVoice, bar === cantusNotes.length - 1, 'tonal'));
  return { cantus, lists: tonalChords((line, from) => chordsExercise(cantus, voices, cantusVoice, line, from), raw) };
}

/** Counterpoint for the other voices without errors (and without suggestions if the budgeted search finds it), or undefined. */
export function solveMulti({ cantus: given, voices, cantusVoice, seed = 0, relaxed = false, errorsOnly = false, deadline, accept, style = DEFAULT_STYLE }: MultiSolveOptions): Solution | undefined {
  const tonal = style === 'tonal';
  // the cantus firmus lies in the register of its voice (what the app does too: a no-op for one already placed)
  const cantus = placeCantus(given, voices, cantusVoice);
  const cantusNotes = cantusNotesOf(cantus);
  if (cantusNotes.length < 3) throw new RangeError('The cantus firmus needs at least three notes');
  if (cantusVoice < 0 || cantusVoice >= voices) throw new RangeError('The cantus firmus voice is out of range');
  const bars = cantusNotes.length;
  const random = seededRandom(seed);
  const rawChords = cantusNotes.map((_n, bar) => chordsFor(cantus, cantusNotes, bar, voices, cantusVoice, bar === bars - 1, style));

  const build = (line: readonly Chord[], from = 0): Exercise => chordsExercise(cantus, voices, cantusVoice, line, from);

  // tonal: the lists are cut down by the rules of the first chord, the last two and the vertical ones; an empty list has no solution
  const chordsByBar = tonal ? tonalChords(build, rawChords) : rawChords;
  if (tonal ? chordsByBar.some((list) => list.length === 0) : !cadenceReachable(build, bars, chordsByBar[bars - 2] ?? [], chordsByBar[bars - 1] ?? [])) return undefined;

  // errors and suggestions that can already be seen in the beginning of the exercise
  const prefix: readonly Rule[] = tonal ? tonalMultiPrefix(voices as 3 | 4) : multiVoiceRules.filter((rule) => rule !== multiClosing && rule !== multiCadence);

  // a modal crossing is only a remark, but a solution without it is preferred
  const count = (violations: readonly { severity: string; ruleId: string }[]) =>
    violations.filter((v) => v.severity === 'suggestion' || (!tonal && v.ruleId === 'voiceCrossing')).length;
  const clean = (violations: readonly { severity: string; ruleId: string }[], allowed: number) =>
    !violations.some((v) => v.severity === 'error') && count(violations) <= allowed;

  let expired = false; // set once `deadline` has passed: every search then stops
  for (const allowed of errorsOnly ? TIERS.slice(-1) : relaxed ? TIERS.slice(2) : TIERS) {
    const exhaustive = allowed === Number.POSITIVE_INFINITY;
    for (let attempt = 0; attempt < (exhaustive ? 1 : ATTEMPTS); attempt++) {
      if (expired) return undefined;
      const line: Chord[] = [];
      const deadEnds = new Set<string>();
      let steps = 0;
      let nodes = 0;
      let checked = 0;
      const key = () => `${line.length}:${line.slice(-2).map((c) => c.map(formatPitch).join('/')).join('|')}`;

      const extend = (): boolean => {
        const bar = line.length;
        if (deadline !== undefined && !expired && ++checked % 64 === 0 && Date.now() > deadline) expired = true;
        if (expired) return false;
        if (exhaustive && deadEnds.has(key())) return false;
        if (exhaustive && ++nodes > EXHAUSTIVE_NODE_LIMIT) return false;
        const last = bar === bars - 1;
        const previous = line.at(-1);
        const ordered = random
          .weightedOrder(chordsByBar[bar] ?? [], (chord) => chordWeight(previous, chord, bar, bars, cantusVoice, tonal))
          .filter((chord) => accept === undefined || accept(bar, chord, previous))
          .slice(0, exhaustive ? undefined : MAX_CHORDS_PER_BAR);
        for (const chord of ordered) {
          if (!exhaustive && ++steps > STEPS) return false;
          line.push(chord);
          const candidate = build(line);
          const ok = last
            ? clean(checkExercise(candidate, style), allowed)
            : clean(prefix.flatMap((rule) => rule(candidate)), allowed) && extend();
          if (ok) return true;
          line.pop();
        }
        if (exhaustive) deadEnds.add(key());
        return false;
      };

      if (extend()) return { exercise: build(line), strict: allowed === 0 };
      if (expired) return undefined;
    }
  }
  return undefined;
}

/** True when the cantus firmus can be completed to the given number of voices. */
export function hasMultiSolution(options: MultiSolveOptions): boolean {
  return solveMulti({ ...options, errorsOnly: true }) !== undefined;
}

