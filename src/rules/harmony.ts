/**
 * Harmony: four voices (soprano, alto, tenor, bass, from the highest voice to the lowest), one chord per bar, every voice one
 * semibreve per bar. One voice is the given melody (the `cantusFirmus` role), the others are written by the user. The harmony
 * of a bar is found from the notes (see `analyseChord`), against the chords of the key (major or minor).
 *
 * The rules follow Dubois, *Traité d'harmonie théorique et pratique* (owner's decision, 2026-12-22; the paragraph numbers below are
 * that book's, the comparison is in docs/rule-check.md): what Dubois forbids is an error, what is only advised is a suggestion, what is
 * tolerated is a remark. Each local rule works on one chord or one move between two chords (`slotFindings`, `moveFindings`), so the
 * solver can test a candidate chord with the very same functions (rules are never copied); `lineFindings` looks at a whole line.
 */
import { barsOfSlots, midi, slotPosition, STEP_SEMITONES, tonicOf, HARMONY_RANGES, type Exercise, type SlotPosition, type Tonality } from '../core';
import { violation } from './helpers';
import { checkHarmonyOrnaments, ornamentAnalysisLine, skeletonExercise } from './harmonyOrnaments';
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

/** What a chord is judged against besides its own notes: its neighbours and, with real measures, where it falls in the bar. */
export interface SlotSurroundings {
  readonly previous?: Bar;
  readonly next?: Bar;
  readonly position?: SlotPosition;
}

const rootOf = (chord: HarmonyChord): number => chord.tones[0] as number;
/** Dubois' "good degrees" (paragraph 60): the tonic, the subdominant and the dominant. */
const isGoodDegree = (context: HarmonyContext, tone: number): boolean => [0, 5, 7].includes(pitchClassOf(tone - context.tonic));
/** The seventh-degree triad of the raised leading tone. */
const isLeadingTriad = (context: HarmonyContext, chord: HarmonyChord): boolean => chord.diminished && rootOf(chord) === pitchClassOf(context.tonic + 11);
const hasLeadingRole = (context: HarmonyContext, chord: HarmonyChord): boolean => chord.dominant || isLeadingTriad(context, chord);
/** A triad with its fifth in the bass whose fourth over the bass is perfect: the one that asks for care (an augmented fourth does not, paragraph 56). */
const isSixFour = (analysis: ChordAnalysis | undefined): boolean => analysis !== undefined && !analysis.chord.seventh && analysis.inversion === 2 && !analysis.chord.diminished;
/** The beats a cadential six-four may fall on: the strong ones, and the second of three (paragraph 54, note). Without real measures every place counts as strong. */
const isStressed = (position: SlotPosition | undefined): boolean => !position || position.strong || (position.beats === 3 && position.beat === 2);

/**
 * What is wrong with one chord, on its own (`around` has the chords before and after it and, with real measures, its place in
 * the bar). What a six-four asks of the chords around it is in `moveFindings`.
 */
export function slotFindings(context: HarmonyContext, bar: Bar, around: SlotSurroundings | Bar = {}): Finding[] {
  const { previous, next, position }: SlotSurroundings = Array.isArray(around) ? { next: around as unknown as Bar } : (around as SlotSurroundings);
  const found: Finding[] = [];
  const analysis = analyseBar(context, bar);
  const all = [0, 1, 2, 3];
  if (!analysis) return [finding('unknownChord', 'error', all)];
  const { chord } = analysis;
  const classes = bar.map(pitchClassOf);
  const holders = (tone: number): number[] => all.filter((voice) => classes[voice] === tone);
  if (!analysis.present[1]) found.push(finding('missingThird', 'error', all));
  const leading = pitchClassOf(context.tonic + 11);
  if (hasLeadingRole(context, chord) && holders(leading).length > 1) found.push(finding('leadingToneDoubled', 'error', holders(leading)));
  if (chord.seventh && holders(chord.tones[3] as number).length > 1) found.push(finding('seventhDoubled', 'error', holders(chord.tones[3] as number)));
  // the third of a major chord (paragraphs 21-22): good when it is a good degree, or between the soprano and the alto or tenor
  const third = holders(chord.tones[1] as number);
  if (chord.majorThird && !chord.seventh && third.length > 1 && !isGoodDegree(context, chord.tones[1] as number)) {
    const withSoprano = third.length === 2 && third[0] === 0 && third[1] !== 3;
    // in a sixth chord the bass may be doubled by the soprano in the middle of three chords whose outer voices move by step in contrary motion (paragraph 51)
    const betweenSteps = third.length === 2 && third[0] === 0 && third[1] === 3 && previous !== undefined && next !== undefined && outerContraryStep(previous, bar) && outerContraryStep(bar, next);
    if (!withSoprano && !betweenSteps) found.push(finding('doubledThird', 'suggestion', third));
  }
  // the fifth of the second degree in minor (paragraph 22)
  if (chord.roman === 'ii°' && holders(chord.tones[2] as number).length > 1) found.push(finding('doubledDiminishedFifth', 'suggestion', holders(chord.tones[2] as number)));
  // the seventh degree is always a sixth chord (paragraph 60 and the summary of the consonant chords)
  if (isLeadingTriad(context, chord) && analysis.inversion === 0) found.push(finding('diminishedRoot', 'error', [3]));
  if (isSixFour(analysis) && !isGoodDegree(context, rootOf(chord))) {
    // only the first, fourth and fifth degrees; another one "exceptionally", in passing on a weak beat (paragraphs 53 and 59)
    found.push(finding('sixFour', position && !isStressed(position) ? 'remark' : 'error', [3], { reason: 'degree' }));
  }
  for (let voice = 0; voice < 4; voice++) {
    const [low, high] = HARMONY_RANGES[voice] as readonly [number, number];
    const note = bar[voice] as number;
    if (voice !== context.given && (note < low || note > high)) found.push(finding('outOfRange', 'suggestion', [voice]));
  }
  for (let upper = 0; upper < 3; upper++) {
    const gap = (bar[upper] as number) - (bar[upper + 1] as number);
    if (gap < 0) found.push(finding('harmonyCrossing', 'error', [upper, upper + 1]));
    else if (upper < 2 && gap > 12) found.push(finding('harmonySpacing', 'error', [upper, upper + 1]));
  }
  return found;
}

/** The outer voices both move by step, in opposite directions. */
function outerContraryStep(from: Bar, to: Bar): boolean {
  const soprano = to[0] - from[0];
  const bass = to[3] - from[3];
  return soprano * bass < 0 && Math.abs(soprano) <= 2 && Math.abs(bass) <= 2;
}

/**
 * The leap of a written voice against the intervals Dubois allows (paragraphs 15-16 and 61): seconds, minor and major thirds, perfect fourth
 * and fifth, minor sixth, octave. Tolerated (a remark): the major sixth from the first to the sixth degree in major, not in the alto; the
 * diminished fifth and fourth down to the leading tone in the outer voices; the augmented second up to it in an inner voice; the
 * diminished fifth from the sixth to the second degree of the minor in the bass.
 */
function judgeLeap(context: HarmonyContext, voice: number, from: number, to: number): { readonly reason: string; readonly tolerated?: true } | undefined {
  const move = to - from;
  const size = Math.abs(move);
  const a = pitchClassOf(from - context.tonic);
  const b = pitchClassOf(to - context.tonic);
  const minor = context.scale === 'minor';
  const outer = voice === 0 || voice === 3;
  if (size > 12) return { reason: 'wide' };
  if (size === 10 || size === 11) return { reason: 'seventh' };
  if (size === 9) {
    if (minor && b === 11 && a === 8) return { reason: 'seventh' };
    return !minor && a === 0 && b === 9 && voice !== 1 ? { reason: 'majorSixth', tolerated: true } : { reason: 'majorSixth' };
  }
  if (size === 6) {
    const toLeading = outer && move < 0 && b === 11 && a === 5;
    const toSecond = minor && voice === 3 && move < 0 && a === 8 && b === 2;
    return toLeading || toSecond ? { reason: 'diminishedFifth', tolerated: true } : { reason: 'tritone' };
  }
  if (minor && size === 4 && a === 3 && b === 11) return outer ? { reason: 'diminishedFourth', tolerated: true } : { reason: 'diminishedFourth' };
  if (minor && size === 4 && a === 11 && b === 3) return { reason: 'diminishedFourth' };
  if (minor && size === 8 && ((a === 3 && b === 11) || (a === 11 && b === 3))) return { reason: 'augmentedFifth' };
  if (minor && size === 3 && a === 8 && b === 11) return outer ? { reason: 'augmentedSecond' } : { reason: 'augmentedSecond', tolerated: true };
  if (minor && size === 3 && a === 11 && b === 8) return { reason: 'augmentedSecond' };
  return undefined;
}

/** What the move from one chord to the next is judged for: `chords` = repeated chord, parallels, hidden perfects, overlap; `leaps` = the singability of each written voice's leap; `resolution` = leading tone and seventh. */
interface MoveParts {
  readonly chords: boolean;
  readonly leaps: boolean;
  readonly resolution: boolean;
  /** The chord before `from`, when it is known. */
  readonly earlier?: Bar | undefined;
}

function moves(context: HarmonyContext, from: Bar, to: Bar, positions: { readonly from: SlotPosition; readonly to: SlotPosition } | undefined, parts: MoveParts): Finding[] {
  const found: Finding[] = [];
  const before = parts.chords || parts.resolution ? analyseBar(context, from) : undefined;
  const after = parts.chords || parts.resolution ? analyseBar(context, to) : undefined;
  if (parts.chords) {
    const sameChord = before !== undefined && after !== undefined && rootOf(before.chord) === rootOf(after.chord) && before.chord.diminished === after.chord.diminished;
    // a chord struck on a weak beat and repeated on the next strong one is flat (paragraph 63); not after an upbeat, not into the last chord, not in another position of the bass
    if (positions && before && after && !positions.from.strong && positions.to.strong && positions.to.bar >= 1 && !positions.to.final && !positions.from.upbeat && before.chord.roman === after.chord.roman && before.inversion === after.inversion) {
      const earlier = parts.earlier ? analyseBar(context, parts.earlier) : undefined;
      if (earlier?.chord.roman !== before.chord.roman) found.push(finding('harmonyRepeatedOverBar', 'suggestion', [3]));
    }
    for (let upper = 0; upper < 4; upper++) {
      for (let lower = upper + 1; lower < 4; lower++) {
        const result = perfectMotion(context, from, to, upper, lower, before, after);
        if (result) found.push(result);
      }
    }
    // V - IV with the leading tone on top: the tritone between the outer voices (paragraph 32)
    if (before?.chord.dominant && before.inversion === 0 && after && rootOf(after.chord) === pitchClassOf(context.tonic + 5) && after.inversion === 0 && pitchClassOf(from[0] - context.tonic) === 11) {
      found.push(finding('falseTritone', 'error', [0, 3]));
    }
    // the four voices all in the same direction (paragraph 36); a sixth chord softens it when two of them move by step (paragraph 48)
    if (before && after && !sameChord) {
      const steps = to.map((note, voice) => note - (from[voice] as number));
      const together = steps.every((step) => step > 0) || steps.every((step) => step < 0);
      if (together && !(after.inversion === 1 && steps.filter((step) => Math.abs(step) <= 2).length >= 2)) found.push(finding('allSimilar', 'suggestion', [0, 1, 2, 3]));
      found.push(...successionFindings(context, from, to, before, after, positions?.to));
    }
    found.push(...unisonFindings(context, from, to, positions?.to));
    found.push(...sixFourFindings(context, from, to, before, after, positions));
    found.push(...seventhApproach(from, to, before, after));
  }
  if (parts.leaps) found.push(...leapFindings(context, from, to));
  if (parts.chords) {
    // a voice that goes past the previous note of its neighbour (overlap): Dubois does not speak of it, so it is only pointed out
    for (let upper = 0; upper < 3; upper++) {
      if ((to[upper + 1] as number) > (from[upper] as number) || (to[upper] as number) < (from[upper + 1] as number)) found.push(finding('harmonyOverlap', 'remark', [upper, upper + 1]));
    }
  }
  if (parts.resolution) found.push(...resolutionFindings(context, from, to, { before, after }));
  return found;
}

/** Fifths, octaves and unisons between two voices: consecutive ones (paragraphs 24 and 51) and those reached by similar motion (25-30, 48-50, 59). */
function perfectMotion(context: HarmonyContext, from: Bar, to: Bar, upper: number, lower: number, before: ChordAnalysis | undefined, after: ChordAnalysis | undefined): Finding | undefined {
  const upperMove = (to[upper] as number) - (from[upper] as number);
  const lowerMove = (to[lower] as number) - (from[lower] as number);
  if (upperMove === 0 || lowerMove === 0) return undefined;
  const first = pitchClassOf((from[upper] as number) - (from[lower] as number));
  const second = pitchClassOf((to[upper] as number) - (to[lower] as number));
  const similar = Math.sign(upperMove) === Math.sign(lowerMove);
  const pair = [upper, lower];
  const outer = upper === 0 && lower === 3;
  if (first === second && (first === 0 || first === 7)) return finding(similar ? 'harmonyParallel' : 'contraryPerfect', 'error', pair, { kind: first === 7 ? 'fifth' : 'octave' });
  // a perfect fifth and then a diminished one: only between the two middle voices; with a seventh chord between any but the outer ones, and not rising between the two upper ones
  if (first === 7 && second === 6 && similar && before && after) {
    const dissonant = before.chord.seventh || after.chord.seventh;
    const allowed = dissonant ? !outer && !(upper === 0 && lower === 1 && upperMove > 0) : upper === 1 && lower === 2;
    return allowed ? undefined : finding('harmonyParallel', 'error', pair, { kind: 'diminishedFifth' });
  }
  if (!similar || (second !== 0 && second !== 7)) return undefined;
  if (!before || !after || rootOf(before.chord) === rootOf(after.chord)) return undefined; // another position of the same chord (paragraph 39)
  const kind = second === 7 ? 'fifth' : 'octave';
  const judged = (severity: Violation['severity'] | undefined): Finding | undefined => (severity ? finding('hiddenPerfect', severity, pair, { kind }) : undefined);
  const upperStep = Math.abs(upperMove) <= 2;
  const lowerStep = Math.abs(lowerMove) <= 2;
  const common = (voice: number): boolean => before.chord.tones.includes(pitchClassOf(to[voice] as number));
  const goodChord = isGoodDegree(context, rootOf(after.chord));
  if (kind === 'fifth') {
    if (after.inversion === 1) return undefined; // a sixth chord softens it
    if (outer) {
      const firstOrFifth = [0, 7].includes(pitchClassOf(rootOf(after.chord) - context.tonic));
      return judged(Math.abs(upperMove) === 1 || (upperStep && firstOrFifth) ? undefined : 'error');
    }
    return judged(upperStep || (lowerStep && goodChord) || common(upper) || common(lower) ? undefined : 'error');
  }
  if (to[upper] === to[lower]) return judged(upper === 2 && pitchClassOf(to[lower] as number) === context.tonic ? 'remark' : 'error');
  // an octave on the fourth of a six-four is tolerated
  if (after.inversion === 2 && pitchClassOf(to[upper] as number) === rootOf(after.chord)) return judged('remark');
  const good = goodChord || isGoodDegree(context, to[lower] as number);
  if (outer) return judged(!good ? 'error' : Math.abs(upperMove) === 1 ? undefined : upperMove === -2 ? 'remark' : 'error');
  if (upperStep) return undefined;
  if (lowerStep) return judged(upperMove > 0 ? 'remark' : 'error');
  return judged(good && upperMove > 0 && (common(upper) || common(lower)) ? undefined : 'error');
}

/** The choice of chords (paragraphs 60-62): the third degree in root position reached by step in the bass, and the second degree of the minor. */
function successionFindings(context: HarmonyContext, from: Bar, to: Bar, before: ChordAnalysis, after: ChordAnalysis, position: SlotPosition | undefined): Finding[] {
  const bass = Math.abs(to[3] - from[3]);
  if (after.chord.roman === 'iii' && after.inversion === 0 && bass > 0 && bass <= 2) return [finding('weakSuccession', 'suggestion', [3], { reason: 'third' })];
  if (after.chord.roman === 'iii' && after.inversion === 0 && before.chord.tonic && isStressed(position)) return [finding('weakSuccession', 'suggestion', [3], { reason: 'third' })];
  if (before.chord.roman === 'ii°' && before.inversion === 0 && ![5, 7].includes(pitchClassOf(rootOf(after.chord) - context.tonic))) return [finding('weakSuccession', 'suggestion', [3], { reason: 'second' })];
  return [];
}

/** A unison makes the harmony poorer (paragraph 20): good only between the two lower voices, on a weak beat between the others, or between soprano and alto at the end. */
function unisonFindings(context: HarmonyContext, from: Bar, to: Bar, position: SlotPosition | undefined): Finding[] {
  const found: Finding[] = [];
  for (let upper = 0; upper < 3; upper++) {
    const lower = upper + 1;
    if (to[upper] !== to[lower] || (from[upper] === to[upper] && from[lower] === to[lower])) continue;
    const a = (to[upper] as number) - (from[upper] as number);
    const b = (to[lower] as number) - (from[lower] as number);
    if (a * b > 0) continue; // reached by similar motion: `perfectMotion` has its say
    const step = Math.abs(a) <= 2 || Math.abs(b) <= 2;
    const ending = upper === 0 && position?.final === true && pitchClassOf(to[0] - context.tonic) === 0 && pitchClassOf(from[0] - context.tonic) === 2;
    if (upper === 2 || ending || (position !== undefined && !position.strong && step)) continue;
    found.push(finding('harmonyUnison', 'suggestion', [upper, lower]));
  }
  return found;
}

/**
 * The fourth of a six-four chord (paragraphs 53-59): prepared (one of its two notes heard before in the same place) unless the chord is the
 * tonic six-four on a stressed beat; resolved (one of the two stays, or moves by a semitone; over the dominant the fourth falls);
 * no two in a row; the bass comes and goes by step or stays, but for the attack of the cadence.
 */
function sixFourFindings(context: HarmonyContext, from: Bar, to: Bar, before: ChordAnalysis | undefined, after: ChordAnalysis | undefined, positions: { readonly to: SlotPosition } | undefined): Finding[] {
  if (!before || !after) return [];
  const found: Finding[] = [];
  const bassMove = Math.abs(to[3] - from[3]);
  const bassSmooth = bassMove <= 2 || bassMove === 12;
  const sameChord = before.chord.roman === after.chord.roman;
  if (isSixFour(after)) {
    const root = rootOf(after.chord);
    const attacked = after.chord.tonic && isStressed(positions?.to);
    const prepared = bassMove % 12 === 0 || [0, 1, 2].some((voice) => pitchClassOf(to[voice] as number) === root && to[voice] === from[voice]);
    if (isSixFour(before) && !sameChord) found.push(finding('sixFour', 'error', [3], { reason: 'series' }));
    else if (!attacked && !prepared) found.push(finding('sixFour', 'error', [3], { reason: 'preparation' }));
    else if (!attacked && !bassSmooth && !sameChord) found.push(finding('sixFour', 'error', [3], { reason: 'bass' }));
    else if (!prepared && pitchClassOf(to[0]) === root && (to[0] - from[0]) * (to[3] - from[3]) > 0) found.push(finding('sixFour', 'error', [0, 3], { reason: 'direct' }));
  }
  if (isSixFour(before) && !isSixFour(after)) {
    const root = rootOf(before.chord);
    const fourths = [0, 1, 2].filter((voice) => pitchClassOf(from[voice] as number) === root);
    const move = (voice: number): number => (to[voice] as number) - (from[voice] as number);
    const overDominant = before.chord.tonic && after.chord.dominant && after.inversion === 0;
    if (overDominant) {
      if (fourths.length > 0 && !fourths.some((voice) => move(voice) === -1)) found.push(finding('sixFour', 'error', [fourths[0] as number], { reason: 'fall' }));
    } else {
      const resolved = bassMove % 12 === 0 || bassMove === 1 || (before.chord.tonic && to[3] - from[3] === -2) || fourths.some((voice) => Math.abs(move(voice)) <= 1);
      if (!resolved) found.push(finding('sixFour', 'error', [3], { reason: 'resolution' }));
      else if (!bassSmooth && !sameChord) found.push(finding('sixFour', 'error', [3], { reason: 'bass' }));
    }
  }
  return found;
}

/** The seventh of V7 against the root (or the root against it) is not reached by similar motion (paragraph 81), unless the upper voice steps and the bass leaps, or one of the two was already there. */
function seventhApproach(from: Bar, to: Bar, before: ChordAnalysis | undefined, after: ChordAnalysis | undefined): Finding[] {
  if (!before || !after?.chord.seventh || rootOf(before.chord) === rootOf(after.chord)) return [];
  const root = rootOf(after.chord);
  const seventh = after.chord.tones[3] as number;
  for (let upper = 0; upper < 4; upper++) {
    for (let lower = upper + 1; lower < 4; lower++) {
      const pair = [pitchClassOf(to[upper] as number), pitchClassOf(to[lower] as number)];
      if (!(pair.includes(root) && pair.includes(seventh))) continue;
      const a = (to[upper] as number) - (from[upper] as number);
      const b = (to[lower] as number) - (from[lower] as number);
      if (a * b <= 0) continue;
      if (Math.abs(a) <= 2 && lower === 3 && Math.abs(b) > 2) continue;
      if (before.chord.tones.includes(root) || before.chord.tones.includes(seventh)) continue;
      return [finding('seventhApproach', 'error', [upper, lower])];
    }
  }
  return [];
}

/** One note of a line with how long it is held or repeated, in beats. */
export interface LineNote {
  readonly note: number;
  readonly length: number;
}

/**
 * Two leaps in the same direction that add up to a seventh or a ninth (paragraph 17): one of the two has to be a second, unless the note in
 * the middle is a longer one. True when the three notes make that mistake.
 */
export function seventhInTwoLeaps(a: LineNote, b: LineNote, c: LineNote): boolean {
  const first = b.note - a.note;
  const second = c.note - b.note;
  if (first * second <= 0 || Math.abs(first) <= 2 || Math.abs(second) <= 2) return false;
  return [10, 11, 13, 14].includes(Math.abs(first + second)) && b.length < 2 && b.length <= a.length;
}

/** The findings of a whole written line: `index` is the place of the last note of the figure in `line`. */
export function lineFindings(context: HarmonyContext, line: readonly LineNote[]): { readonly index: number; readonly reason: 'twoLeaps' | 'tritoneInTwo' }[] {
  const found: { index: number; reason: 'twoLeaps' | 'tritoneInTwo' }[] = [];
  for (let index = 2; index < line.length; index++) {
    const [a, b, c] = [line[index - 2], line[index - 1], line[index]] as [LineNote, LineNote, LineNote];
    if (seventhInTwoLeaps(a, b, c)) found.push({ index, reason: 'twoLeaps' });
    // an augmented fourth in two moves goes on by step the same way (paragraph 18)
    const whole = c.note - a.note;
    const degrees = [a.note, c.note].map((note) => pitchClassOf(note - context.tonic));
    const augmented = (whole === 6 && degrees[0] === 5 && degrees[1] === 11) || (whole === -6 && degrees[0] === 11 && degrees[1] === 5);
    const next = line[index + 1];
    if (augmented && (b.note - a.note) * (c.note - b.note) > 0 && next && !(Math.sign(next.note - c.note) === Math.sign(whole) && Math.abs(next.note - c.note) <= 2)) found.push({ index, reason: 'tritoneInTwo' });
  }
  return found;
}

/** The melodic lines of the voices that are written: the leap of each between two notes (`from`, `to`), singable or not. */
export function leapFindings(context: HarmonyContext, from: Bar, to: Bar): Finding[] {
  const found: Finding[] = [];
  for (let voice = 0; voice < 4; voice++) {
    if (voice === context.given) continue;
    const leap = judgeLeap(context, voice, from[voice] as number, to[voice] as number);
    if (leap) found.push(finding('harmonyLeap', leap.tolerated ? 'remark' : 'error', [voice], { reason: leap.reason }));
    else if ((voice === 1 || voice === 2) && Math.abs((to[voice] as number) - (from[voice] as number)) > 7) found.push(finding('innerLeap', 'suggestion', [voice]));
  }
  return found;
}

/**
 * The leading tone and the seventh resolve. `chords` are the chords of the two bars when they are already known (with
 * decorations the notes `from` are the last chord tones of the voices, not the notes the chord was read from).
 */
export function resolutionFindings(context: HarmonyContext, from: Bar, to: Bar, chords?: { readonly before?: ChordAnalysis | undefined; readonly after?: ChordAnalysis | undefined }): Finding[] {
  const found: Finding[] = [];
  const before = chords ? chords.before : analyseBar(context, from);
  const after = chords ? chords.after : analyseBar(context, to);
  if (before && after) {
    const leading = pitchClassOf(context.tonic + 11);
    // the leading tone always rises to the tonic (paragraphs 19 and 30), also into the sixth or fourth degree
    if (hasLeadingRole(context, before.chord) && !hasLeadingRole(context, after.chord) && after.chord.tones.includes(context.tonic)) {
      for (let voice = 0; voice < 4; voice++) {
        if (pitchClassOf(from[voice] as number) !== leading) continue;
        const target = to[voice] as number;
        if (target - (from[voice] as number) === 1) continue;
        // allowed: V - VI in major, in an inner voice, when the voice above has the tonic in the next chord
        const above = voice > 0 ? pitchClassOf(to[voice - 1] as number) : -1;
        if (context.scale === 'major' && after.chord.roman === 'vi' && (voice === 1 || voice === 2) && above === context.tonic) found.push(finding('leadingToneFrustrated', 'remark', [voice]));
        else found.push(finding('leadingToneResolution', 'error', [voice]));
      }
    }
    // the seventh goes down by step, or stays when it belongs to the next chord (paragraph 81); inside the same chord it may still move
    if (before.chord.seventh && after.chord.roman !== before.chord.roman) {
      const seventh = before.chord.tones[3] as number;
      for (let voice = 0; voice < 4; voice++) {
        if (pitchClassOf(from[voice] as number) !== seventh) continue;
        const step = (from[voice] as number) - (to[voice] as number);
        if (step === 0) continue;
        // V7 that melts into the plain chord of the same degree: a licence (paragraph 82)
        if (rootOf(after.chord) === rootOf(before.chord)) found.push(finding('seventhResolution', 'remark', [voice], { reason: 'melts' }));
        else if (step !== 1 && step !== 2) found.push(finding('seventhResolution', 'error', [voice]));
        else {
          // its note of resolution is not doubled by similar motion
          for (let other = 0; other < 4; other++) {
            if (other !== voice && pitchClassOf(to[other] as number) === pitchClassOf(to[voice] as number) && (to[other] as number) < (from[other] as number)) found.push(finding('seventhResolution', 'error', [voice, other], { reason: 'doubled' }));
          }
        }
      }
    }
  }
  return found;
}

/** What is wrong with the move from one chord to the next (every rule that needs two chords). */
export function moveFindings(context: HarmonyContext, from: Bar, to: Bar, positions?: { readonly from: SlotPosition; readonly to: SlotPosition }, earlier?: Bar): Finding[] {
  return moves(context, from, to, positions, { chords: true, leaps: true, resolution: true, earlier });
}

/** `moveFindings` without the leaps and the resolution of the leading tone and seventh: what decorated exercises judge on the chords alone (the others are judged on the notes). */
export function chordMoveFindings(context: HarmonyContext, from: Bar, to: Bar, positions?: { readonly from: SlotPosition; readonly to: SlotPosition }, earlier?: Bar): Finding[] {
  return moves(context, from, to, positions, { chords: true, leaps: false, resolution: false, earlier });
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

/** The finding as a violation on slot `index`; with a position (real measures) `bar` is the bar number and `beat` the beat (0 when the slot is a whole bar). */
function place(found: Finding, index: number, position?: SlotPosition): Violation {
  const notes: NoteRef[] = found.voices.map((voiceIndex) => ({ voiceIndex, eventIndex: index }));
  const where = position ? { bar: position.bar, beat: position.final ? 0 : position.beat } : { bar: index + 1 };
  return violation(found.ruleId, found.severity, notes, { ...found.params, ...where, voice: found.voices[0] ?? 0, voice2: found.voices[1] ?? -1 });
}

/** IV - I added after a perfect cadence (paragraph 63): the chord before the subdominant is a tonic reached from the dominant. */
function isPlagal(context: HarmonyContext, penultimate: ChordAnalysis, earlier: readonly Bar[] | undefined): boolean {
  if (rootOf(penultimate.chord) !== pitchClassOf(context.tonic + 5) || !earlier) return false;
  const chords = earlier.map((bar) => analyseBar(context, bar)?.chord);
  let index = chords.length - 1;
  while (index >= 0 && chords[index] && rootOf(chords[index] as HarmonyChord) === pitchClassOf(context.tonic + 5)) index--;
  if (!chords[index]?.tonic) return false;
  while (index >= 0 && chords[index]?.tonic) index--;
  return chords[index]?.dominant === true;
}

/** Findings about the cadence: the last chord is the tonic, after the dominant; the tonic in root position. */
export function cadenceFindings(context: HarmonyContext, penultimate: Bar, last: Bar, earlier?: readonly Bar[]): Finding[] {
  const closing = analyseBar(context, last);
  const before = analyseBar(context, penultimate);
  if (!closing || !before) return [];
  const found: Finding[] = [];
  if (!closing.chord.tonic) found.push(finding('harmonyCadence', 'error', [3], { reason: 'final' }));
  else if (!before.chord.dominant && !isPlagal(context, before, earlier)) found.push(finding('harmonyCadence', 'error', [3], { reason: 'dominant' }));
  if (closing.chord.tonic && closing.inversion !== 0) found.push(finding('finalInversion', 'suggestion', [3]));
  return found;
}

/** Which level of Armonia an exercise is judged at. */
export interface HarmonyOptions {
  /** Fioriture: a beat may hold quavers and ties, read with `harmonyOrnaments.ts`. Off (the default) = one note per beat, as always. */
  readonly ornaments?: boolean;
}

/** The findings of the whole exercise: chords, moves and the cadence. With a metre every slot is a beat (the last the whole final bar). */
export function checkHarmony(exercise: Exercise, options: HarmonyOptions = {}): Violation[] {
  if (options.ornaments) return checkHarmonyOrnaments(exercise);
  const bars = barsOf(exercise);
  if (!bars || !harmonyScale(exercise.tonality)) return [];
  const context = contextOf(exercise.tonality, givenVoiceOf(exercise));
  const metre = exercise.metre && barsOfSlots(exercise.metre, bars.length) !== undefined ? exercise.metre : undefined;
  const at = (index: number): SlotPosition | undefined => (metre ? slotPosition(metre, index, bars.length) : undefined);
  const result: Violation[] = [];
  bars.forEach((bar, index) => {
    const position = at(index);
    const around: SlotSurroundings = { ...(bars[index - 1] ? { previous: bars[index - 1] as Bar } : {}), ...(bars[index + 1] ? { next: bars[index + 1] as Bar } : {}), ...(position ? { position } : {}) };
    for (const found of slotFindings(context, bar, around)) result.push(place(found, index, position));
    const next = bars[index + 1];
    if (next) {
      const nextPosition = at(index + 1);
      const positions = position && nextPosition ? { from: position, to: nextPosition } : undefined;
      for (const found of moveFindings(context, bar, next, positions, bars[index - 1])) result.push(place(found, index + 1, nextPosition));
    }
  });
  const last = bars.length - 1;
  if (last >= 1) for (const found of cadenceFindings(context, bars[last - 1] as Bar, bars[last] as Bar, bars.slice(0, last - 1))) result.push(place(found, last, at(last)));
  for (let voice = 0; voice < 4; voice++) {
    if (voice === context.given) continue;
    // the notes of the line, a repeated or held one counted once with its length
    const line: { note: number; length: number; slot: number }[] = [];
    bars.forEach((bar, slot) => {
      const previous = line[line.length - 1];
      if (previous && previous.note === bar[voice]) previous.length++;
      else line.push({ note: bar[voice] as number, length: 1, slot });
    });
    for (const { index, reason } of lineFindings(context, line)) {
      const slot = line[index]?.slot as number;
      result.push(place(finding('harmonyLeap', reason === 'twoLeaps' ? 'error' : 'suggestion', [voice], { reason }), slot, at(slot)));
    }
  }
  return result;
}

/**
 * Score out of 100: the same weights as the counterpoint (an error -38, a suggestion -4, contrary motion between the outer voices
 * below 40% costs up to 15), without the share of imperfect consonances, which means nothing in chords (decided on the owner's
 * delegation, to be reviewed). As in counterpoint, a suggestion of one kind costs once in a bar; here the bar is the written one
 * (the findings carry it, so metres, upbeats and decorated beats need no counting of notes).
 */
export function scoreHarmony(exercise: Exercise, violations: readonly Violation[], options: HarmonyOptions = {}): Score {
  // with decorations the contrary motion is that of the skeleton (one note per beat), so they neither help nor hurt it
  const basis = options.ornaments ? skeletonExercise(exercise) ?? exercise : exercise;
  const { breakdown } = scoreExercise(basis, violations, { obliqueCounts: false });
  const charged = new Set(violations.filter((found) => found.severity === 'suggestion').map((found) => `${found.ruleId}@${found.params.bar}`));
  const suggestionPenalty = charged.size * SCORING.suggestionPenalty;
  const total = breakdown.errorPenalty + suggestionPenalty + breakdown.contraryPenalty;
  const score = Math.max(0, Math.round(100 - total));
  return { score, passed: score >= SCORING.passMark, breakdown: { ...breakdown, suggestionPenalty, imperfectPenalty: 0 } };
}

/** The chords of an exercise as roman numerals: "I – IV – V6 – I". */
export function analysisLine(exercise: Exercise, options: HarmonyOptions = {}): string {
  if (options.ornaments) return ornamentAnalysisLine(exercise);
  const bars = barsOf(exercise);
  if (!bars) return '';
  const context = contextOf(exercise.tonality, givenVoiceOf(exercise));
  return bars.map((bar) => chordLabel(analyseBar(context, bar))).join(' – ');
}
