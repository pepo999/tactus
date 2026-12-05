/**
 * Harmony: four voices (soprano, alto, tenor, bass, from the highest voice to the lowest), one chord per bar, every voice one
 * semibreve per bar. One voice is the given melody (the `cantusFirmus` role), the others are written by the user. The harmony
 * of a bar is found from the notes (see `analyseChord`), against the chords of the key (major or minor).
 *
 * The rules are the usual four-part writing ones. Those every textbook shares are errors; where textbooks differ the rule
 * is a suggestion or a remark, so a correct exercise is never called wrong ("avoid false errors"); they are listed as
 * doubts for the owner in CLAUDE.md. Each local rule works on one chord or one move between two chords (`slotFindings`,
 * `moveFindings`), so the solver can test a candidate chord with the very same functions (rules are never copied).
 */
import { midi, STEP_SEMITONES, tonicOf, VOICE_RANGES, type Exercise, type Tonality } from '../core';
import { violation } from './helpers';
import { scoreExercise, SCORING, type Score } from './score';
import type { NoteRef, Violation } from './types';

// ---------------------------------------------------------------- chords

export interface HarmonyChord {
  /** Roman numeral: I, ii, V7, vii°... (capital = major triad, small = minor, ° = diminished). */
  readonly roman: string;
  /** Pitch classes (0-11) of the root, third, fifth and, for a seventh chord, the seventh. */
  readonly tones: readonly number[];
  readonly seventh: boolean;
  readonly dominant: boolean;
  readonly tonic: boolean;
  readonly diminished: boolean;
  /** The triad has a major third (so doubling its third is a suggestion). */
  readonly majorThird: boolean;
}

/** [roman, tones relative to the tonic] for each scale. The minor scale uses the raised 7th (V, vii°, V7) and the raised 6th (IV, ii). */
const TABLES: Readonly<Record<'major' | 'minor', readonly (readonly [string, readonly number[]])[]>> = {
  major: [
    ['I', [0, 4, 7]],
    ['ii', [2, 5, 9]],
    ['iii', [4, 7, 11]],
    ['IV', [5, 9, 0]],
    ['V', [7, 11, 2]],
    ['vi', [9, 0, 4]],
    ['vii°', [11, 2, 5]],
    ['V7', [7, 11, 2, 5]],
  ],
  minor: [
    ['i', [0, 3, 7]],
    ['ii°', [2, 5, 8]],
    ['III', [3, 7, 10]],
    ['iv', [5, 8, 0]],
    ['V', [7, 11, 2]],
    ['VI', [8, 0, 3]],
    ['VII', [10, 2, 5]],
    ['vii°', [11, 2, 5]],
    ['V7', [7, 11, 2, 5]],
    ['IV', [5, 9, 0]],
    ['ii', [2, 5, 9]],
  ],
};

/** Major or minor key a tonality stands for (Ionian is major and Aeolian minor, as in the rest of the app); other modes have no harmony yet. */
export function harmonyScale(tonality: Tonality): 'major' | 'minor' | undefined {
  if (tonality.kind === 'key') return tonality.scale;
  return tonality.mode === 'ionian' ? 'major' : tonality.mode === 'aeolian' ? 'minor' : undefined;
}

export function pitchClassOf(value: number): number {
  return ((value % 12) + 12) % 12;
}

function tonicPitchClass(tonality: Tonality): number {
  const tonic = tonicOf(tonality);
  return pitchClassOf(STEP_SEMITONES[tonic.step] + tonic.alter);
}

/** The chords of the key, with absolute pitch classes. */
export function chordTable(tonality: Tonality): HarmonyChord[] {
  const scale = harmonyScale(tonality);
  if (!scale) return [];
  const tonic = tonicPitchClass(tonality);
  return TABLES[scale].map(([roman, relative]) => {
    const tones = relative.map((tone) => pitchClassOf(tone + tonic));
    const third = pitchClassOf((tones[1] as number) - (tones[0] as number));
    return {
      roman,
      tones,
      seventh: tones.length === 4,
      dominant: roman === 'V' || roman === 'V7',
      tonic: roman === 'I' || roman === 'i',
      diminished: roman.endsWith('°'),
      majorThird: third === 4,
    };
  });
}

export interface ChordAnalysis {
  readonly chord: HarmonyChord;
  /** 0 = root position, 1 = first inversion (third in the bass), 2 = second, 3 = third (the seventh in the bass). */
  readonly inversion: number;
  /** Whether each tone of the chord is sounded. */
  readonly present: readonly boolean[];
}

/**
 * The chord the notes of a bar make (midi numbers, any order; `bass` is the lowest voice's note), or undefined when they are
 * not all tones of some chord of the key that has the bass note among its tones. The chord with most tones present wins, a
 * triad before a seventh chord when the seventh is absent.
 */
export function analyseChord(table: readonly HarmonyChord[], notes: readonly number[], bass: number): ChordAnalysis | undefined {
  const classes = new Set(notes.map(pitchClassOf));
  const bassClass = pitchClassOf(bass);
  let best: ChordAnalysis | undefined;
  let bestScore = -1;
  for (const chord of table) {
    if (!chord.tones.includes(bassClass) || ![...classes].every((pc) => chord.tones.includes(pc))) continue;
    const present = chord.tones.map((tone) => classes.has(tone));
    const covered = present.filter(Boolean).length;
    const score = covered * 10 - chord.tones.length;
    if (score > bestScore) {
      bestScore = score;
      best = { chord, inversion: chord.tones.indexOf(bassClass), present };
    }
  }
  return best;
}

/** "I", "V6", "V6/5"... the roman numeral with the figure of its inversion. */
export function chordLabel(analysis: ChordAnalysis | undefined): string {
  if (!analysis) return '?';
  const { chord, inversion } = analysis;
  const base = chord.roman.replace('7', '');
  const figure = chord.seventh ? ['7', '6/5', '4/3', '4/2'][inversion] : ['', '6', '6/4'][inversion];
  return `${base}${figure ?? ''}`;
}

// ---------------------------------------------------------------- one chord, one move

/** One bar of the exercise: the four notes (midi), from the highest voice to the lowest. */
export type Bar = readonly [number, number, number, number];

export interface HarmonyContext {
  readonly table: readonly HarmonyChord[];
  readonly tonic: number;
  readonly scale: 'major' | 'minor';
  /** The voice that holds the given melody: it is not judged for its own line (the user cannot change it). */
  readonly given: number;
}

export function contextOf(tonality: Tonality, given: number): HarmonyContext {
  return { table: chordTable(tonality), tonic: tonicPitchClass(tonality), scale: harmonyScale(tonality) ?? 'major', given };
}

/** A finding before it is placed in the exercise: the voices it is about, no bar yet. */
export type Finding = Omit<Violation, 'notes'> & { readonly voices: readonly number[] };

const finding = (ruleId: Violation['ruleId'], severity: Violation['severity'], voices: readonly number[], params: Record<string, string | number> = {}): Finding => ({
  ruleId,
  severity,
  voices,
  params,
});

const analyseBar = (context: HarmonyContext, bar: Bar): ChordAnalysis | undefined => analyseChord(context.table, bar, bar[3]);

/** What is wrong with one chord, on its own (`next` is the chord after it, when there is one: a 6/4 before the dominant is cadential). */
export function slotFindings(context: HarmonyContext, bar: Bar, next?: Bar): Finding[] {
  const found: Finding[] = [];
  const analysis = analyseBar(context, bar);
  const all = [0, 1, 2, 3];
  if (!analysis) return [finding('unknownChord', 'error', all)];
  const { chord } = analysis;
  const classes = bar.map(pitchClassOf);
  const holders = (tone: number): number[] => all.filter((voice) => classes[voice] === tone);
  if (!analysis.present[1]) found.push(finding('missingThird', 'error', all));
  const leading = pitchClassOf(context.tonic + 11);
  if ((chord.dominant || chord.roman === 'vii°') && holders(leading).length > 1) found.push(finding('leadingToneDoubled', 'error', holders(leading)));
  if (chord.seventh && holders(chord.tones[3] as number).length > 1) found.push(finding('seventhDoubled', 'error', holders(chord.tones[3] as number)));
  const third = holders(chord.tones[1] as number);
  if (chord.majorThird && !chord.seventh && third.length > 1) found.push(finding('doubledThird', 'suggestion', third));
  if (chord.diminished && analysis.inversion === 0) found.push(finding('diminishedRoot', 'suggestion', [3]));
  if (!chord.seventh && analysis.inversion === 2) {
    const nextAnalysis = next ? analyseBar(context, next) : undefined;
    if (!(chord.tonic && nextAnalysis?.chord.dominant)) found.push(finding('sixFour', 'suggestion', [3]));
  }
  for (let voice = 0; voice < 4; voice++) {
    const [low, high] = VOICE_RANGES[voice] as readonly [number, number];
    const note = bar[voice] as number;
    if (voice !== context.given && (note < low || note > high)) found.push(finding('outOfRange', 'suggestion', [voice]));
  }
  for (let upper = 0; upper < 3; upper++) {
    const gap = (bar[upper] as number) - (bar[upper + 1] as number);
    if (gap < 0) found.push(finding('harmonyCrossing', 'suggestion', [upper, upper + 1]));
    else if (upper < 2 && gap > 12) found.push(finding('harmonySpacing', 'suggestion', [upper, upper + 1]));
  }
  return found;
}

/** The leap of a written voice is not singable: wider than an octave, a seventh, a tritone, or (in minor) the augmented second 6-7. */
function badLeap(context: HarmonyContext, from: number, to: number): string | undefined {
  const size = Math.abs(to - from);
  if (size > 12) return 'wide';
  if (size === 10 || size === 11) return 'seventh';
  if (size === 6) return 'tritone';
  if (size === 3 && context.scale === 'minor') {
    const a = pitchClassOf(from - context.tonic);
    const b = pitchClassOf(to - context.tonic);
    if ((a === 8 && b === 11) || (a === 11 && b === 8)) return 'augmentedSecond';
  }
  return undefined;
}

/** What is wrong with the move from one chord to the next (every rule that needs two chords). */
export function moveFindings(context: HarmonyContext, from: Bar, to: Bar): Finding[] {
  const found: Finding[] = [];
  const before = analyseBar(context, from);
  const after = analyseBar(context, to);
  for (let upper = 0; upper < 4; upper++) {
    for (let lower = upper + 1; lower < 4; lower++) {
      const first = pitchClassOf((from[upper] as number) - (from[lower] as number));
      const second = pitchClassOf((to[upper] as number) - (to[lower] as number));
      if (first !== second || (first !== 0 && first !== 7)) continue;
      if (to[upper] === from[upper] || to[lower] === from[lower]) continue;
      const same = Math.sign((to[upper] as number) - (from[upper] as number)) === Math.sign((to[lower] as number) - (from[lower] as number));
      const kind = first === 7 ? 'fifth' : 'octave';
      found.push(same ? finding('harmonyParallel', 'error', [upper, lower], { kind }) : finding('contraryPerfect', 'suggestion', [upper, lower], { kind }));
    }
  }
  // a fifth or octave between the outer voices reached by similar motion, with the soprano leaping
  const outerAfter = pitchClassOf((to[0] as number) - (to[3] as number));
  const outerBefore = pitchClassOf((from[0] as number) - (from[3] as number));
  const sopranoMove = (to[0] as number) - (from[0] as number);
  const bassMove = (to[3] as number) - (from[3] as number);
  if ((outerAfter === 0 || outerAfter === 7) && outerAfter !== outerBefore && sopranoMove !== 0 && Math.sign(sopranoMove) === Math.sign(bassMove) && Math.abs(sopranoMove) > 2) {
    found.push(finding('hiddenPerfect', 'suggestion', [0, 3], { kind: outerAfter === 7 ? 'fifth' : 'octave' }));
  }
  // melodic lines of the voices that are written
  for (let voice = 0; voice < 4; voice++) {
    if (voice === context.given) continue;
    const reason = badLeap(context, from[voice] as number, to[voice] as number);
    if (reason) found.push(finding('harmonyLeap', 'error', [voice], { reason }));
    else if ((voice === 1 || voice === 2) && Math.abs((to[voice] as number) - (from[voice] as number)) > 7) found.push(finding('innerLeap', 'suggestion', [voice]));
  }
  // a voice that goes past the previous note of its neighbour (overlap)
  for (let upper = 0; upper < 3; upper++) {
    if ((to[upper + 1] as number) > (from[upper] as number) || (to[upper] as number) < (from[upper + 1] as number)) found.push(finding('harmonyOverlap', 'suggestion', [upper, upper + 1]));
  }
  // the leading tone and the seventh resolve
  if (before && after) {
    const leading = pitchClassOf(context.tonic + 11);
    if ((before.chord.dominant || before.chord.roman === 'vii°') && after.chord.tonic) {
      for (let voice = 0; voice < 4; voice++) {
        if (pitchClassOf(from[voice] as number) !== leading) continue;
        const target = to[voice] as number;
        if (pitchClassOf(target) === context.tonic && target - (from[voice] as number) === 1) continue;
        if ((voice === 1 || voice === 2) && pitchClassOf(target) === pitchClassOf(context.tonic + 7)) found.push(finding('leadingToneFrustrated', 'remark', [voice]));
        else found.push(finding('leadingToneResolution', 'error', [voice]));
      }
    }
    if (before.chord.seventh) {
      const seventh = before.chord.tones[3] as number;
      for (let voice = 0; voice < 4; voice++) {
        if (pitchClassOf(from[voice] as number) !== seventh) continue;
        const step = (from[voice] as number) - (to[voice] as number);
        if (step !== 1 && step !== 2) found.push(finding('seventhResolution', 'error', [voice]));
      }
    }
  }
  return found;
}

// ---------------------------------------------------------------- the whole exercise

/** The bars of an exercise of four voices, one note per bar each; undefined if the exercise is not that (or has a rest). */
export function barsOf(exercise: Exercise): Bar[] | undefined {
  if (exercise.voices.length !== 4) return undefined;
  const length = exercise.voices[0]?.events.length ?? 0;
  const bars: Bar[] = [];
  for (let index = 0; index < length; index++) {
    const events = exercise.voices.map((voice) => voice.events[index]);
    const notes: number[] = [];
    for (const event of events) {
      if (event?.kind !== 'note') return undefined;
      notes.push(midi(event.pitch));
    }
    bars.push(notes as unknown as Bar);
  }
  return bars;
}

/** The voice of the exercise that holds the given melody. */
export function givenVoiceOf(exercise: Exercise): number {
  return Math.max(0, exercise.voices.findIndex((voice) => voice.role === 'cantusFirmus'));
}

function place(found: Finding, bar: number): Violation {
  const notes: NoteRef[] = found.voices.map((voiceIndex) => ({ voiceIndex, eventIndex: bar }));
  return violation(found.ruleId, found.severity, notes, { ...found.params, bar: bar + 1, voice: found.voices[0] ?? 0, voice2: found.voices[1] ?? -1 });
}

/** Findings about the cadence: the last chord is the tonic, after the dominant; the tonic in root position. */
export function cadenceFindings(context: HarmonyContext, penultimate: Bar, last: Bar): Finding[] {
  const closing = analyseBar(context, last);
  const before = analyseBar(context, penultimate);
  if (!closing || !before) return [];
  const found: Finding[] = [];
  if (!closing.chord.tonic) found.push(finding('harmonyCadence', 'error', [3], { reason: 'final' }));
  else if (!before.chord.dominant) found.push(finding('harmonyCadence', 'error', [3], { reason: 'dominant' }));
  if (closing.chord.tonic && closing.inversion !== 0) found.push(finding('finalInversion', 'suggestion', [3]));
  return found;
}

/** The findings of the whole exercise: chords, moves and the cadence. */
export function checkHarmony(exercise: Exercise): Violation[] {
  const bars = barsOf(exercise);
  if (!bars || !harmonyScale(exercise.tonality)) return [];
  const context = contextOf(exercise.tonality, givenVoiceOf(exercise));
  const result: Violation[] = [];
  bars.forEach((bar, index) => {
    for (const found of slotFindings(context, bar, bars[index + 1])) result.push(place(found, index));
    const next = bars[index + 1];
    if (next) for (const found of moveFindings(context, bar, next)) result.push(place(found, index + 1));
  });
  const last = bars.length - 1;
  if (last >= 1) for (const found of cadenceFindings(context, bars[last - 1] as Bar, bars[last] as Bar)) result.push(place(found, last));
  return result;
}

/**
 * Score out of 100: the same weights as the counterpoint (an error -38, a suggestion -4, contrary motion between the outer voices
 * below 40% costs up to 15), without the share of imperfect consonances, which means nothing in chords (decided on the owner's
 * delegation, to be reviewed).
 */
export function scoreHarmony(exercise: Exercise, violations: readonly Violation[]): Score {
  const { breakdown } = scoreExercise(exercise, violations);
  const total = breakdown.errorPenalty + breakdown.suggestionPenalty + breakdown.contraryPenalty;
  const score = Math.max(0, Math.round(100 - total));
  return { score, passed: score >= SCORING.passMark, breakdown: { ...breakdown, imperfectPenalty: 0 } };
}

/** The chords of an exercise as roman numerals: "I – IV – V6 – I". */
export function analysisLine(exercise: Exercise): string {
  const bars = barsOf(exercise);
  if (!bars) return '';
  const context = contextOf(exercise.tonality, givenVoiceOf(exercise));
  return bars.map((bar) => chordLabel(analyseBar(context, bar))).join(' – ');
}
