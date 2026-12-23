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
import { analyse, keyFindings, keysOfBars, labelIn, localKeys, moveKey, type LocalKey, type MoveKey } from './harmonyKeys';
import { markPedals } from './harmonyPedals';
import { checkHarmonyOrnaments, ornamentAnalysisLine, skeletonExercise } from './harmonyOrnaments';
import { scoreExercise, SCORING, type Score } from './score';
import type { NoteRef, Violation } from './types';

// ---------------------------------------------------------------- chords

/**
 * `natural` = the dominant seventh and `ninth` = the dominant ninth, whose dissonances need no preparation (paragraphs 78-95); `rootless` =
 * the dominant ninth without its root, on the leading tone (91-95); `artificial` = the sevenths on the other degrees, to be prepared (96-98).
 */
export type ChordKind = 'triad' | 'natural' | 'ninth' | 'rootless' | 'artificial';

export interface HarmonyChord {
  /** Roman numeral: I, ii, V7, vii°... (capital = major triad, small = minor, ° = diminished). */
  readonly roman: string;
  /**
   * Pitch classes (0-11) of the root, third, fifth, then the seventh and the ninth when the chord has them. A ninth chord without its root
   * (paragraph 91) is counted from the leading tone: leading tone, second, fourth and sixth degree.
   */
  readonly tones: readonly number[];
  readonly kind: ChordKind;
  /** It has a dissonance: a seventh or a ninth. */
  readonly seventh: boolean;
  /** The notes that have to fall (the seventh, the ninth). */
  readonly dissonances: readonly number[];
  /** The altered fifth (paragraphs 99-111): its pitch class, and where it tends: raised it goes up, lowered it goes down. */
  readonly altered?: { readonly tone: number; readonly direction: 1 | -1 };
  /** The real root: that of the dominant for the ninth chords without it. */
  readonly fundamental: number;
  /** One of the chords of Dubois' second part (ninths, sevenths on other degrees): judged when the user writes it, never written by the solver. */
  readonly extended: boolean;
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

/** The dissonant chords besides the dominant seventh. The major borrows those with the lowered sixth degree from its minor, never the other way round (paragraphs 95 and 98). */
const DISSONANT: Readonly<Record<'major' | 'minor', readonly (readonly [string, readonly number[], ChordKind])[]>> = {
  major: [
    ['V9', [7, 11, 2, 5, 9], 'ninth'],
    ['viiø7', [11, 2, 5, 9], 'rootless'],
    ['ii7', [2, 5, 9, 0], 'artificial'],
    ['iii7', [4, 7, 11, 2], 'artificial'],
    ['vi7', [9, 0, 4, 7], 'artificial'],
    ['I7', [0, 4, 7, 11], 'artificial'],
    ['IV7', [5, 9, 0, 4], 'artificial'],
    ['V♭9', [7, 11, 2, 5, 8], 'ninth'],
    ['vii°7', [11, 2, 5, 8], 'rootless'],
    ['iiø7', [2, 5, 8, 0], 'artificial'],
  ],
  minor: [
    ['V9', [7, 11, 2, 5, 8], 'ninth'],
    ['vii°7', [11, 2, 5, 8], 'rootless'],
    ['iiø7', [2, 5, 8, 0], 'artificial'],
    ['iv7', [5, 8, 0, 3], 'artificial'],
    ['VI7', [8, 0, 3, 7], 'artificial'],
  ],
};

/**
 * The altered chords (paragraphs 99-111): a chord with a major third whose fifth is raised or lowered, [roman, tones, kind, altered tone,
 * direction]. The raised fifth belongs to the major (104; the dominant so altered resolves in major), and in minor to the third degree. The lowered
 * one belongs to the dominant, with or without root (105); mostly it is the dominant of the dominant (101-102), that is this same
 * chord in the key of the dominant (`harmonyKeys.ts`), and with the altered note in the bass it is the chord of the augmented sixth.
 */
const LOWERED: readonly (readonly [string, readonly number[], ChordKind, number, 1 | -1])[] = [
  ['V♭5', [7, 11, 1], 'triad', 1, -1],
  ['V♭57', [7, 11, 1, 5], 'natural', 1, -1],
  ['V♭59', [7, 11, 1, 5, 8], 'ninth', 1, -1],
  ['vii♭3', [11, 1, 5], 'rootless', 1, -1],
  ['vii♭37', [11, 1, 5, 8], 'rootless', 1, -1],
];
const ALTERED: Readonly<Record<'major' | 'minor', typeof LOWERED>> = {
  major: [
    ['V+', [7, 11, 3], 'triad', 3, 1],
    ['V+7', [7, 11, 3, 5], 'natural', 3, 1],
    ['V+9', [7, 11, 3, 5, 9], 'ninth', 3, 1],
    ['V+♭9', [7, 11, 3, 5, 8], 'ninth', 3, 1],
    ['vii+', [11, 3, 5], 'rootless', 3, 1],
    ['vii+7', [11, 3, 5, 9], 'rootless', 3, 1],
    ['vii+♭7', [11, 3, 5, 8], 'rootless', 3, 1],
    ['I+', [0, 4, 8], 'triad', 8, 1],
    ['IV+', [5, 9, 1], 'triad', 1, 1],
    ['I+7', [0, 4, 8, 11], 'artificial', 8, 1],
    ['IV+7', [5, 9, 1, 4], 'artificial', 1, 1],
    ...LOWERED,
  ],
  minor: [['III+', [3, 7, 11], 'triad', 11, 1], ...LOWERED],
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

function makeChord(tonic: number, roman: string, relative: readonly number[], kind: ChordKind, altered?: HarmonyChord['altered']): HarmonyChord {
  const tones = relative.map((tone) => pitchClassOf(tone + tonic));
  const third = pitchClassOf((tones[1] as number) - (tones[0] as number));
  return {
    roman,
    tones,
    kind,
    seventh: kind !== 'triad',
    dissonances: kind === 'triad' ? [] : kind === 'rootless' ? tones.slice(2) : tones.slice(3),
    fundamental: kind === 'rootless' ? pitchClassOf(tonic + 7) : (tones[0] as number),
    ...(altered ? { altered: { ...altered, tone: pitchClassOf(altered.tone + tonic) } } : {}),
    extended: altered !== undefined || (kind !== 'triad' && kind !== 'natural'),
    dominant: ['V', 'V+', 'V♭5'].includes(roman) || kind === 'natural' || kind === 'ninth',
    tonic: roman === 'I' || roman === 'i',
    diminished: roman.endsWith('°'),
    majorThird: third === 4,
  };
}

/** The triads of the key and its dominant seventh, with absolute pitch classes: what the solver writes with and the melodies are chosen for. */
export function chordTable(tonality: Tonality): HarmonyChord[] {
  const scale = harmonyScale(tonality);
  if (!scale) return [];
  const tonic = tonicPitchClass(tonality);
  return TABLES[scale].map(([roman, relative]) => makeChord(tonic, roman, relative, relative.length === 4 ? 'natural' : 'triad'));
}

/** All the chords an answer may use: `chordTable` and the other dissonant chords. */
export function fullChordTable(tonality: Tonality): HarmonyChord[] {
  const scale = harmonyScale(tonality);
  if (!scale) return [];
  const tonic = tonicPitchClass(tonality);
  return [
    ...chordTable(tonality),
    ...DISSONANT[scale].map(([roman, relative, kind]) => makeChord(tonic, roman, relative, kind)),
    ...ALTERED[scale].map(([roman, relative, kind, tone, direction]) => makeChord(tonic, roman, relative, kind, { tone, direction })),
  ];
}

export interface ChordAnalysis {
  readonly chord: HarmonyChord;
  /** 0 = root position, 1 = first inversion (third in the bass), 2 = second, 3 = third (the seventh in the bass). */
  readonly inversion: number;
  /** Whether each tone of the chord is sounded. */
  readonly present: readonly boolean[];
  /** The voice that holds a pedal foreign to the chord, which is read from the other three (paragraph 122 bis). */
  readonly over?: number;
}

/**
 * Whether the notes are enough for one of the `extended` chords: only the fifth may be left out (paragraphs 86, 90 and 98), or the seventh
 * of a ninth chord whose fifth is in the bass (92). An altered chord is there only with its altered note and the rest of it.
 */
function sufficient(chord: HarmonyChord, present: readonly boolean[], inversion: number): boolean {
  if (chord.altered) return present.every((there, index) => there || (chord.kind === 'ninth' && index === 3));
  if (chord.kind === 'artificial') return !!present[0] && !!present[1] && !!present[3];
  if (chord.kind === 'rootless') return !!present[0] && !!present[2] && !!present[3];
  if (chord.kind === 'ninth') return !!present[0] && !!present[1] && !!present[4] && (!!present[3] || inversion === 2);
  return true;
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
    if (!sufficient(chord, present, chord.tones.indexOf(bassClass))) continue;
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
  // the augmented sixth chords: alone, with the fourth, with the fifth, with both
  if (chord.altered?.direction === -1 && chord.seventh && chord.altered.tone === chord.tones[inversion]) return chord.kind === 'natural' ? '6+(4)' : chord.kind === 'ninth' ? '6+(4,5)' : chord.tones.length === 4 ? '6+(5)' : '6+';
  const base = chord.roman.replace(/[79]$/, '');
  const figure = chord.kind === 'ninth' ? ['9', '7/6/5', '6/5/4', '4/3/2', '9'][inversion] : chord.seventh ? ['7', '6/5', '4/3', '4/2'][inversion] : ['', '6', '6/4'][inversion];
  return `${base}${figure ?? ''}`;
}

// ---------------------------------------------------------------- one chord, one move

/** One bar of the exercise: the four notes (midi), from the highest voice to the lowest. */
export type Bar = readonly [number, number, number, number] & {
  /** The voices holding a tonic or a dominant long enough to be a pedal (`markPedals` in `harmonyPedals.ts`). */
  readonly pedal?: readonly number[];
  /** On a pedal: the four notes make no chord of any key in reach, so the chord may leave the pedal out. */
  readonly foreign?: boolean;
};

export interface HarmonyContext {
  readonly table: readonly HarmonyChord[];
  readonly tonic: number;
  /** The letter of the tonic (0 = C ... 6 = B). */
  readonly tonicStep: number;
  readonly scale: 'major' | 'minor';
  /** The voice that holds the given melody: it is not judged for its own line (the user cannot change it). */
  readonly given: number;
}

export function contextOf(tonality: Tonality, given: number): HarmonyContext {
  return { table: fullChordTable(tonality), tonic: tonicPitchClass(tonality), tonicStep: tonicOf(tonality).step, scale: harmonyScale(tonality) ?? 'major', given };
}

/** A finding before it is placed in the exercise: the voices it is about, no bar yet. */
export type Finding = Omit<Violation, 'notes'> & { readonly voices: readonly number[] };

export const finding = (ruleId: Violation['ruleId'], severity: Violation['severity'], voices: readonly number[], params: Record<string, string | number> = {}): Finding => ({
  ruleId,
  severity,
  voices,
  params,
});

/** The chord of a beat; on a pedal, when the four notes make no chord, the one of the three voices that do not hold it, the lowest of them as its bass. */
export function readChord(context: HarmonyContext, bar: Bar): ChordAnalysis | undefined {
  const whole = analyseChord(context.table, bar, bar[3]);
  if (whole || !bar.pedal || !bar.foreign) return whole;
  for (const over of bar.pedal) {
    const others = bar.filter((_, voice) => voice !== over);
    const analysis = analyseChord(context.table, others, Math.min(...others));
    if (analysis && (analysis.present[1] || analysis.chord.kind === 'rootless')) return { ...analysis, over };
  }
  return undefined;
}
const analyseBar = readChord;

/** What a chord is judged against besides its own notes: its neighbours and, with real measures, where it falls in the bar. */
export interface SlotSurroundings {
  readonly previous?: Bar;
  readonly next?: Bar;
  readonly position?: SlotPosition;
}

export const rootOf = (chord: HarmonyChord): number => chord.tones[0] as number;
/** Degree of the scale (0-6) for a distance in semitones from the tonic: what the root of a chord is written on. */
const DEGREE_OF = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6] as const;
/** The letter (0 = C ... 6 = B) of a tone of a chord, which is written in thirds; undefined when the chord has not that tone. */
export function toneLetter(context: HarmonyContext, chord: HarmonyChord, tone: number): number | undefined {
  const index = chord.tones.indexOf(tone);
  return index < 0 ? undefined : (context.tonicStep + (DEGREE_OF[pitchClassOf(rootOf(chord) - context.tonic)] as number) + 2 * index) % 7;
}
/** Dubois' "good degrees" (paragraph 60): the tonic, the subdominant and the dominant. */
const isGoodDegree = (context: HarmonyContext, tone: number): boolean => [0, 5, 7].includes(pitchClassOf(tone - context.tonic));
/** The seventh-degree triad of the raised leading tone. */
const isLeadingTriad = (context: HarmonyContext, chord: HarmonyChord): boolean => chord.diminished && rootOf(chord) === pitchClassOf(context.tonic + 11);
export const hasLeadingRole = (context: HarmonyContext, chord: HarmonyChord): boolean => chord.dominant || chord.kind === 'rootless' || isLeadingTriad(context, chord);
/** A triad with its fifth in the bass whose fourth over the bass is perfect: the one that asks for care (an augmented fourth does not, paragraph 56). */
const isSixFour = (analysis: ChordAnalysis | undefined): boolean => analysis !== undefined && !analysis.chord.seventh && analysis.inversion === 2 && !analysis.chord.diminished && !analysis.chord.altered && analysis.over === undefined;
/** The augmented sixth chord without root and ninth has only three notes, one of them doubled. */
const isBareSixth = (chord: HarmonyChord): boolean => chord.altered !== undefined && chord.kind === 'rootless' && chord.tones.length === 3;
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
  if (!analysis.present[1] && chord.kind !== 'rootless') found.push(finding('missingThird', 'error', all));
  const leading = pitchClassOf(context.tonic + 11);
  if (hasLeadingRole(context, chord) && holders(leading).length > 1) found.push(finding('leadingToneDoubled', 'error', holders(leading)));
  // a doubled dissonance (paragraphs 81 and 98): only when it belongs to the next chord and one of the two stays there
  for (const tone of chord.dissonances) {
    const doubled = holders(tone);
    if (doubled.length > 1 && !isBareSixth(chord) && !(next && doubled.some((voice) => next[voice] === bar[voice]))) found.push(finding('seventhDoubled', 'error', doubled));
  }
  if (chord.kind === 'ninth' || chord.kind === 'rootless') found.push(...ninthFindings(context, bar, analysis, previous, next));
  if (chord.altered) found.push(...alteredFindings(bar, analysis, previous, position));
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
  if (isLeadingTriad(context, chord) && analysis.inversion === 0 && analysis.over === undefined) found.push(finding('diminishedRoot', 'error', [3]));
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

/**
 * How an altered chord is laid out (paragraphs 103 ter and 104): the altered note not doubled; no diminished third with the leading tone (lowered
 * fifth) or the seventh (raised fifth), tolerated with the lowered one when the same voice comes from the unaltered note; as a tenth
 * the raised one wants that too, the lowered one does not; the raised fifth hardly ever in the bass, but for a moment.
 */
function alteredFindings(bar: Bar, analysis: ChordAnalysis, previous: Bar | undefined, position: SlotPosition | undefined): Finding[] {
  const { altered } = analysis.chord;
  if (!altered) return [];
  const found: Finding[] = [];
  const at = (tone: number): number[] => [0, 1, 2, 3].filter((voice) => voice !== analysis.over && pitchClassOf(bar[voice] as number) === tone);
  const holders = at(altered.tone);
  if (holders.length > 1) found.push(finding('alteredDoubling', 'suggestion', holders));
  const partners = at(pitchClassOf(altered.tone + 2 * altered.direction)).filter(() => analysis.chord.tones.includes(pitchClassOf(altered.tone + 2 * altered.direction)));
  for (const voice of holders) {
    const prepared = previous !== undefined && (bar[voice] as number) - (previous[voice] as number) === altered.direction;
    for (const other of partners) {
      const gap = ((bar[other] as number) - (bar[voice] as number)) * altered.direction;
      const pair = [Math.min(voice, other), Math.max(voice, other)];
      if (gap === 2) found.push(finding('alteredPosition', altered.direction === -1 && prepared ? 'remark' : 'error', pair, { reason: 'third' }));
      else if (gap > 2 && altered.direction === 1 && !prepared) found.push(finding('alteredPosition', 'suggestion', pair, { reason: 'tenth' }));
    }
  }
  if (altered.direction === 1 && analysis.over === undefined && holders.includes(3) && isStressed(position)) found.push(finding('alteredPosition', 'suggestion', [3], { reason: 'bass' }));
  return found;
}

/** The altered note is reached by an interval that can be sung: not by an augmented or diminished one (paragraph 15), but for its own chromatic semitone. */
function alteredApproach(context: HarmonyContext, from: Bar, to: Bar, before: ChordAnalysis, after: ChordAnalysis, first: HarmonyContext): Finding[] {
  const { altered } = after.chord;
  if (!altered) return [];
  const goal = toneLetter(context, after.chord, altered.tone) as number;
  // the note that is going to be altered is better not doubled (paragraph 103 ter, 2)
  const plain = pitchClassOf(altered.tone - altered.direction);
  const twice = [0, 1, 2, 3].filter((voice) => pitchClassOf(from[voice] as number) === plain);
  const doubled = twice.length > 1 && twice.some((voice) => (to[voice] as number) - (from[voice] as number) === altered.direction) ? [finding('alteredDoubling', 'suggestion', twice, { reason: 'before' })] : [];
  return [...doubled, ...[0, 1, 2, 3].flatMap((voice) => {
    const move = (to[voice] as number) - (from[voice] as number);
    const start = toneLetter(first, before.chord, pitchClassOf(from[voice] as number));
    if (voice === context.given || move === 0 || start === undefined || pitchClassOf(to[voice] as number) !== altered.tone) return [];
    const size = pitchClassOf(Math.abs(move));
    const degrees = (((goal - start) * Math.sign(move)) % 7 + 7) % 7;
    const natural = [[0, 1], [1, 2], [3, 4], [5], [7], [8, 9], [10, 11]][degrees] as number[];
    return natural.includes(size) || judgeLeap(context, voice, from[voice] as number, to[voice] as number, false) ? [] : [finding('harmonyLeap', 'error', [voice], { reason: 'altered' })];
  })];
}

/**
 * How a ninth chord is laid out (paragraphs 90-92 and 94): the ninth at least a ninth above the root and, in the major ninth, at least a seventh
 * above the leading tone; the major ninth without root in the bass only if prepared; the inversions with the root hardly ever, but
 * with the root held from the chord before into the next one.
 */
function ninthFindings(context: HarmonyContext, bar: Bar, analysis: ChordAnalysis, previous: Bar | undefined, next: Bar | undefined): Finding[] {
  const found: Finding[] = [];
  const { chord } = analysis;
  const at = (tone: number): number[] => [0, 1, 2, 3].filter((voice) => pitchClassOf(bar[voice] as number) === tone);
  const ninth = chord.dissonances[chord.dissonances.length - 1] as number;
  const major = pitchClassOf(ninth - context.tonic) === 9;
  const ninths = at(ninth);
  const above = (lower: number, distance: number): number | undefined => ninths.find((voice) => at(lower).some((other) => (bar[voice] as number) - (bar[other] as number) < distance));
  if (chord.kind === 'ninth') {
    const low = above(chord.fundamental, 13);
    if (low !== undefined) found.push(finding('ninthPosition', 'error', [low], { reason: 'root' }));
    const roots = at(chord.fundamental);
    const held = roots.some((voice) => previous?.[voice] === bar[voice] && (!next || next[voice] === bar[voice]));
    if (analysis.inversion > 0 && analysis.inversion < 4 && !held) found.push(finding('ninthInversion', 'suggestion', [3]));
  }
  if (major) {
    const bass = chord.kind === 'rootless' && pitchClassOf(bar[3]) === ninth;
    if (bass) {
      if (previous?.[3] !== bar[3]) found.push(finding('ninthPosition', 'error', [3], { reason: 'bass' }));
    } else {
      const low = above(pitchClassOf(context.tonic + 11), 10);
      if (low !== undefined) found.push(finding('ninthPosition', 'error', [low], { reason: 'leading' }));
    }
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
function judgeLeap(context: HarmonyContext, voice: number, from: number, to: number, entering: boolean): { readonly reason: string; readonly tolerated?: true } | undefined {
  const move = to - from;
  const size = Math.abs(move);
  const a = pitchClassOf(from - context.tonic);
  const b = pitchClassOf(to - context.tonic);
  const minor = context.scale === 'minor';
  const outer = voice === 0 || voice === 3;
  // the bass may attack the leading tone of a new key by a falling diminished fourth or fifth, or a rising augmented second (paragraph 66 bis)
  if (entering && voice === 3 && b === 11 && ((move === -4 && a === 3) || (move === -6 && a === 5) || (move === 3 && a === 8))) return undefined;
  if (size > 12) return { reason: 'wide' };
  if (size === 10 || size === 11) return { reason: 'seventh' };
  if (size === 9) {
    if (b === 11 && a === 8) return { reason: 'seventh' };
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
  // (the major key has the lowered sixth degree only in its borrowed chords)
  if (size === 3 && a === 8 && b === 11) return outer ? { reason: 'augmentedSecond' } : { reason: 'augmentedSecond', tolerated: true };
  if (size === 3 && a === 11 && b === 8) return { reason: 'augmentedSecond' };
  return undefined;
}

/** What the move from one chord to the next is judged for: `chords` = repeated chord, parallels, hidden perfects, overlap; `leaps` = the singability of each written voice's leap; `resolution` = leading tone and seventh. */
interface MoveParts {
  readonly chords: boolean;
  readonly leaps: boolean;
  readonly resolution: boolean;
  /** The chord before `from`, when it is known. */
  readonly earlier?: Bar | undefined;
  /** The two chords when their keys are known to differ. */
  readonly key?: MoveKey | undefined;
}

function moves(context: HarmonyContext, from: Bar, to: Bar, positions: { readonly from: SlotPosition; readonly to: SlotPosition } | undefined, parts: MoveParts): Finding[] {
  const found: Finding[] = [];
  const before = parts.key ? parts.key.before : parts.chords || parts.resolution ? analyseBar(context, from) : undefined;
  const after = parts.key ? parts.key.after : parts.chords || parts.resolution ? analyseBar(context, to) : undefined;
  const onPedal = before?.over !== undefined || after?.over !== undefined;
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
      if (!onPedal) found.push(...successionFindings(context, from, to, before, after, positions?.to));
    }
    found.push(...unisonFindings(context, from, to, positions?.to));
    if (!onPedal) found.push(...sixFourFindings(context, from, to, before, after, positions));
    found.push(...seventhApproach(from, to, before, after));
    if (before && after) found.push(...dissonanceFindings(from, to, before, after, positions));
    if (before && after) found.push(...alteredApproach(context, from, to, before, after, parts.key?.apart ? parts.key.first : context));
    if (before && after) found.push(...chromaticFindings(context, from, to, before, after, parts.key?.apart ? parts.key.first : undefined));
  }
  if (parts.leaps) found.push(...leapFindings(context, from, to, parts.key?.change));
  if (parts.chords) {
    // a voice that goes past the previous note of its neighbour (overlap): Dubois does not speak of it, so it is only pointed out
    for (let upper = 0; upper < 3; upper++) {
      if ((to[upper + 1] as number) > (from[upper] as number) || (to[upper] as number) < (from[upper + 1] as number)) found.push(finding('harmonyOverlap', 'remark', [upper, upper + 1]));
    }
  }
  if (parts.resolution) found.push(...resolutionFindings(context, from, to, { before, after }, parts.key));
  return found;
}

/**
 * Two forms of the same letter in neighbouring chords (F and F sharp): one voice sings both, or it is a false relation, milder when the bass
 * attacks the new note (paragraph 66); and the note that moves so is better not doubled, but by contrary motion (67). `first` is the
 * key of the chord before when no key has both chords.
 */
function chromaticFindings(context: HarmonyContext, from: Bar, to: Bar, before: ChordAnalysis, after: ChordAnalysis, first: HarmonyContext | undefined): Finding[] {
  const found: Finding[] = [];
  const voices = [0, 1, 2, 3];
  // (a pedal goes on sounding against the chords, whatever they do)
  const holding = (bar: Bar, tone: number): number[] => voices.filter((voice) => !bar.pedal?.includes(voice) && pitchClassOf(bar[voice] as number) === tone);
  for (const x of before.chord.tones) {
    for (const y of after.chord.tones) {
      if (![1, 11].includes(pitchClassOf(y - x)) || toneLetter(first ?? context, before.chord, x) !== toneLetter(context, after.chord, y)) continue;
      const [sources, targets] = [holding(from, x), holding(to, y)];
      if (sources.length === 0 || targets.length === 0) continue;
      const mover = sources.find((voice) => targets.includes(voice) && Math.abs((to[voice] as number) - (from[voice] as number)) === 1);
      if (mover === undefined) {
        found.push(finding('falseRelation', targets.includes(3) ? 'remark' : 'error', [sources[0] as number, targets[0] as number]));
        continue;
      }
      const direction = (to[mover] as number) - (from[mover] as number);
      const doubled = [...new Set([...sources, ...targets])].find((voice) => voice !== mover && ((to[voice] as number) - (from[voice] as number)) * direction >= 0);
      if (doubled !== undefined && after.chord.altered?.tone !== y) found.push(finding('chromaticDoubling', 'suggestion', [mover, doubled]));
    }
  }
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
  // the fifths of an augmented sixth chord with the fifth, going down to the dominant: tolerated, but not with the soprano (paragraphs 105-107)
  const lowered = before?.chord.altered?.direction === -1 && before.chord.dissonances.length > 1 ? before.chord : undefined;
  if (lowered && first === 7 && second === 7 && similar && pitchClassOf(from[lower] as number) === lowered.altered?.tone) return finding('harmonyParallel', upper === 0 ? 'error' : 'remark', pair, { kind: 'fifth', reason: 'augmentedSixth' });
  if (first === second && (first === 0 || first === 7)) return finding(similar ? 'harmonyParallel' : 'contraryPerfect', 'error', pair, { kind: first === 7 ? 'fifth' : 'octave' });
  // a perfect fifth and then a diminished one: only between the two middle voices; with a seventh chord between any but the outer ones, and not rising between the two upper ones
  if (first === 7 && second === 6 && similar && before && after) {
    const dissonant = before.chord.seventh || after.chord.seventh;
    const allowed = dissonant ? !outer && !(upper === 0 && lower === 1 && upperMove > 0) : upper === 1 && lower === 2;
    return allowed ? undefined : finding('harmonyParallel', 'error', pair, { kind: 'diminishedFifth' });
  }
  // the diminished fifth of a diminished seventh chord (second and sixth degree) followed by a perfect one (paragraph 95): only between the two middle voices
  if (first === 6 && second === 7 && similar && before?.chord.kind === 'rootless' && pitchClassOf((from[lower] as number) - context.tonic) === 2) {
    return finding('harmonyParallel', upper === 1 && lower === 2 ? 'remark' : 'error', pair, { kind: 'afterDiminished' });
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
  // from the seventh chord of the second degree in first inversion, its root does not fall on the fourth of the six-four (paragraph 98)
  if (isSixFour(after) && after.chord.tonic && before.chord.kind === 'artificial' && before.inversion === 1 && pitchClassOf(rootOf(before.chord) - rootOf(after.chord)) === 2) {
    const flat = [0, 1, 2].find((voice) => pitchClassOf(from[voice] as number) === rootOf(before.chord) && (from[voice] as number) - (to[voice] as number) === 2);
    if (flat !== undefined) found.push(finding('sixFour', 'error', [flat], { reason: 'sixth' }));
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

/**
 * What the dissonant chords ask of the chord before them, besides the preparation of the seventh (`resolutionFindings`): the perfect fourth of a
 * 4/3 prepared (83), the outer voices not both held over a strong beat (97), the ninth not coming from an octave with the root nor by
 * similar motion with it (92); and inside one chord the seventh does not rise to the root (88).
 */
function dissonanceFindings(from: Bar, to: Bar, before: ChordAnalysis, after: ChordAnalysis, positions: { readonly from: SlotPosition; readonly to: SlotPosition } | undefined): Finding[] {
  const found: Finding[] = [];
  const { chord } = after;
  if (!chord.seventh) return found;
  const at = (bar: Bar, tone: number): number[] => [0, 1, 2, 3].filter((voice) => pitchClassOf(bar[voice] as number) === tone);
  const root = rootOf(chord);
  if (before.chord.roman === chord.roman) {
    if (chord.kind !== 'rootless') {
      const rising = at(from, chord.tones[3] as number).find((voice) => pitchClassOf(to[voice] as number) === root && [1, 2].includes((to[voice] as number) - (from[voice] as number)));
      if (rising !== undefined) found.push(finding('seventhToRoot', 'suggestion', [rising]));
    }
    return found;
  }
  const sameRoot = before.chord.fundamental === chord.fundamental;
  if (!sameRoot && after.over === undefined && (chord.kind === 'natural' || chord.kind === 'artificial') && after.inversion === 2 && pitchClassOf(root - (chord.tones[2] as number)) === 5) {
    const prepared = from[3] === to[3] || at(to, root).some((voice) => from[voice] === to[voice]);
    const common = before.chord.tones.some((tone) => chord.tones.includes(tone));
    if (!prepared) found.push(finding('fourThree', common ? 'suggestion' : 'error', [3]));
  }
  if (chord.kind === 'artificial' && !to.pedal && after.inversion !== 2 && from[0] === to[0] && from[3] === to[3] && (!positions || (positions.to.strong && !positions.from.strong))) found.push(finding('outerSyncope', 'error', [0, 3]));
  if (chord.kind === 'ninth') {
    const ninth = chord.tones[4] as number;
    for (const upper of at(to, ninth)) {
      for (const lower of at(to, root)) {
        const held = from[lower] === to[lower];
        const a = (to[upper] as number) - (from[upper] as number);
        const b = (to[lower] as number) - (from[lower] as number);
        if (!held && pitchClassOf((from[upper] as number) - (from[lower] as number)) === 0) found.push(finding('ninthApproach', 'error', [upper, lower], { reason: 'octave' }));
        else if (a * b > 0 && !(after.inversion === 0 && Math.abs(a) <= 2)) found.push(finding('ninthApproach', 'error', [upper, lower], { reason: 'direct' }));
      }
    }
  }
  return found;
}

/** The seventh of a dominant chord against the root (or the root against it) is not reached by similar motion (paragraph 81), unless the upper voice steps and the bass leaps, or one of the two was already there. The other sevenths are held, so it cannot happen. */
function seventhApproach(from: Bar, to: Bar, before: ChordAnalysis | undefined, after: ChordAnalysis | undefined): Finding[] {
  if (!before || !after || (after.chord.kind !== 'natural' && after.chord.kind !== 'ninth') || before.chord.fundamental === after.chord.fundamental) return [];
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
export function leapFindings(context: HarmonyContext, from: Bar, to: Bar, entering = false): Finding[] {
  const found: Finding[] = [];
  for (let voice = 0; voice < 4; voice++) {
    if (voice === context.given) continue;
    const leap = judgeLeap(context, voice, from[voice] as number, to[voice] as number, entering);
    if (leap) found.push(finding('harmonyLeap', leap.tolerated ? 'remark' : 'error', [voice], { reason: leap.reason }));
    else if ((voice === 1 || voice === 2) && Math.abs((to[voice] as number) - (from[voice] as number)) > 7) found.push(finding('innerLeap', 'suggestion', [voice]));
  }
  return found;
}

/** The seventh on any degree but the dominant is prepared (paragraphs 96-97): already sung by the same voice in the chord before (`from`; none at the beginning of the exercise). */
export function preparationFindings(chord: HarmonyChord, bar: Bar, from?: Bar): Finding[] {
  if (chord.kind !== 'artificial') return [];
  const seventh = chord.tones[3] as number;
  return [0, 1, 2, 3].filter((voice) => pitchClassOf(bar[voice] as number) === seventh && from?.[voice] !== bar[voice]).map((voice) => finding('seventhPreparation', 'error', [voice]));
}

/** The dissonance of the first chord of an exercise, which nothing can prepare. */
export function openingFindings(context: HarmonyContext, first: Bar): Finding[] {
  const analysis = analyseBar(context, first);
  return analysis ? preparationFindings(analysis.chord, first) : [];
}

/** Another voice has the same note as `voice` and stays or falls by step with it: `voice` is then free. */
const resolvedElsewhere = (from: Bar, to: Bar, voice: number): boolean =>
  from.some((note, other) => other !== voice && pitchClassOf(note) === pitchClassOf(from[voice] as number) && [0, 1, 2].includes(note - (to[other] as number)));

/**
 * The leading tone and the seventh resolve. `chords` are the chords of the two bars when they are already known (with
 * decorations the notes `from` are the last chord tones of the voices, not the notes the chord was read from).
 */
export function resolutionFindings(context: HarmonyContext, from: Bar, to: Bar, chords?: { readonly before?: ChordAnalysis | undefined; readonly after?: ChordAnalysis | undefined }, key?: MoveKey): Finding[] {
  const found: Finding[] = [];
  const before = chords ? chords.before : analyseBar(context, from);
  const after = chords ? chords.after : analyseBar(context, to);
  // the altered note goes where it tends, stays (also under another name) or moves by its chromatic semitone (paragraphs 103 and 103 bis); in the bass of an augmented sixth chord it may leap to a note of the next chord (109)
  if (before?.chord.altered && after && after.chord.roman !== before.chord.roman) {
    const { altered } = before.chord;
    for (let voice = 0; voice < 4; voice++) {
      if (voice === before.over || pitchClassOf(from[voice] as number) !== altered.tone || Math.abs((to[voice] as number) - (from[voice] as number)) <= 1) continue;
      found.push(finding('alteredResolution', voice === 3 && altered.direction === -1 && before.chord.seventh ? 'remark' : 'error', [voice], { reason: altered.direction === 1 ? 'raised' : 'lowered' }));
    }
  }
  if (before && after && key?.apart) {
    // chords of two keys: the notes that have to move resolve as usual, stay, or move by a chromatic semitone; the leading tone may also rise by a tone (paragraph 86)
    const old = key.first;
    const leading = pitchClassOf(old.tonic + 11);
    for (let voice = 0; voice < 4; voice++) {
      const tone = pitchClassOf(from[voice] as number);
      const step = (to[voice] as number) - (from[voice] as number);
      if (before.chord.dissonances.includes(tone) && Math.abs(step) > 1 && step !== -2 && !(isBareSixth(before.chord) && resolvedElsewhere(from, to, voice))) found.push(finding('seventhResolution', 'error', [voice], { reason: 'keys' }));
      else if (tone === leading && hasLeadingRole(old, before.chord) && Math.abs(step) > 1 && step !== 2) found.push(finding('leadingToneResolution', 'error', [voice], { reason: 'keys' }));
    }
    found.push(...preparationFindings(after.chord, to, from));
    return found;
  }
  if (before && after) {
    const leading = pitchClassOf(context.tonic + 11);
    // the leading tone always rises to the tonic (paragraphs 19 and 30), also into the sixth or fourth degree
    if (hasLeadingRole(context, before.chord) && !hasLeadingRole(context, after.chord) && after.chord.tones.includes(context.tonic)) {
      for (let voice = 0; voice < 4; voice++) {
        if (pitchClassOf(from[voice] as number) !== leading) continue;
        const target = to[voice] as number;
        // it may also stay, as the seventh of the next chord (paragraph 81)
        if (target - (from[voice] as number) === 1 || target === from[voice]) continue;
        // allowed: V - VI in major, in an inner voice, when the voice above has the tonic in the next chord
        const above = voice > 0 ? pitchClassOf(to[voice - 1] as number) : -1;
        if (context.scale === 'major' && after.chord.roman === 'vi' && (voice === 1 || voice === 2) && above === context.tonic) found.push(finding('leadingToneFrustrated', 'remark', [voice]));
        else found.push(finding('leadingToneResolution', 'error', [voice]));
      }
    }
    if (after.chord.kind === 'artificial' && after.chord.roman !== before.chord.roman) found.push(...preparationFindings(after.chord, to, from));
    // the dissonance goes down by step, or stays when it belongs to the next chord (paragraph 81); inside the same chord it may still move
    if (before.chord.seventh && after.chord.roman !== before.chord.roman) {
      const sameRoot = after.chord.fundamental === before.chord.fundamental;
      before.chord.dissonances.forEach((tone, index) => {
        const isNinth = before.chord.kind !== 'natural' && before.chord.kind !== 'artificial' && index === 1;
        const params = isNinth ? { ninth: 1 } : {};
        for (let voice = 0; voice < 4; voice++) {
          if (pitchClassOf(from[voice] as number) !== tone) continue;
          const step = (from[voice] as number) - (to[voice] as number);
          if (step === 0 || (sameRoot && (step === 1 || step === 2))) continue;
          // over an altered chord it may also move by its chromatic semitone (paragraphs 81 and 102 bis); of the two in the bare augmented sixth one is enough
          if (before.chord.altered && step === -1) continue;
          if (isBareSixth(before.chord) && resolvedElsewhere(from, to, voice)) continue;
          if (step === 1 || step === 2) {
            // its note of resolution is not doubled by similar motion; without the root the ninth's may be, in difficult passages (paragraph 93)
            for (let other = 0; other < 4; other++) {
              if (other === voice || pitchClassOf(to[other] as number) !== pitchClassOf(to[voice] as number) || (to[other] as number) >= (from[other] as number)) continue;
              found.push(finding('seventhResolution', isNinth && before.chord.kind === 'rootless' ? 'remark' : 'error', [voice, other], { ...params, reason: 'doubled' }));
            }
          }
          // a dominant chord that melts into the plain chord of the same degree: a licence (paragraph 85)
          else if (sameRoot && before.chord.fundamental === pitchClassOf(context.tonic + 7)) found.push(finding('seventhResolution', 'remark', [voice], { ...params, reason: 'melts' }));
          // with the second degree in the bass, before the tonic sixth chord, the seventh may rise by step (paragraphs 85 and 93), not into another voice's note
          else if (!isNinth && step === -2 && pitchClassOf(from[3] - context.tonic) === 2 && hasLeadingRole(context, before.chord) && after.chord.tonic && after.inversion === 1 && to.filter((note) => note === to[voice]).length === 1) found.push(finding('seventhResolution', 'remark', [voice], { reason: 'rises' }));
          else found.push(finding('seventhResolution', 'error', [voice], params));
        }
      });
    }
  }
  return found;
}

/** What is wrong with the move from one chord to the next (every rule that needs two chords). */
export function moveFindings(context: HarmonyContext, from: Bar, to: Bar, positions?: { readonly from: SlotPosition; readonly to: SlotPosition }, earlier?: Bar, key?: MoveKey): Finding[] {
  return moves(context, from, to, positions, { chords: true, leaps: true, resolution: true, earlier, key });
}

/** `moveFindings` without the leaps and the resolution of the leading tone and seventh: what decorated exercises judge on the chords alone (the others are judged on the notes). */
export function chordMoveFindings(context: HarmonyContext, from: Bar, to: Bar, positions?: { readonly from: SlotPosition; readonly to: SlotPosition }, earlier?: Bar, key?: MoveKey): Finding[] {
  return moves(context, from, to, positions, { chords: true, leaps: false, resolution: false, earlier, key });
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
  else if (!before.chord.dominant && !(before.over !== undefined && hasLeadingRole(context, before.chord)) && !isPlagal(context, before, earlier)) found.push(finding('harmonyCadence', 'error', [3], { reason: 'dominant' }));
  // the ninth of the dominant resolves before the final chord (paragraph 92, remark)
  if (closing.chord.tonic && before.chord.kind === 'ninth') found.push(finding('ninthCadence', 'suggestion', [3]));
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
  const notes = barsOf(exercise);
  if (!notes || !harmonyScale(exercise.tonality)) return [];
  const context = contextOf(exercise.tonality, givenVoiceOf(exercise));
  const locals = localKeys(exercise.tonality, context.given);
  const bars = markPedals(notes, locals.map((local) => local.context));
  const keys = keysOfBars(locals, bars);
  const metre = exercise.metre && barsOfSlots(exercise.metre, bars.length) !== undefined ? exercise.metre : undefined;
  const at = (index: number): SlotPosition | undefined => (metre ? slotPosition(metre, index, bars.length) : undefined);
  const result: Violation[] = [];
  if (bars[0]) for (const found of openingFindings((keys[0] as LocalKey).context, bars[0])) result.push(place(found, 0, at(0)));
  bars.forEach((bar, index) => {
    const position = at(index);
    const around: SlotSurroundings = { ...(bars[index - 1] ? { previous: bars[index - 1] as Bar } : {}), ...(bars[index + 1] ? { next: bars[index + 1] as Bar } : {}), ...(position ? { position } : {}) };
    for (const found of slotFindings((keys[index] as LocalKey).context, bar, around)) result.push(place(found, index, position));
    const next = bars[index + 1];
    if (next) {
      const nextPosition = at(index + 1);
      const positions = position && nextPosition ? { from: position, to: nextPosition } : undefined;
      const key = moveKey(keys[index] as LocalKey, keys[index + 1] as LocalKey, bar, next);
      for (const found of moveFindings(key.context, bar, next, positions, bars[index - 1], key)) result.push(place(found, index + 1, nextPosition));
    }
  });
  for (const { slot, found } of keyFindings(keys, bars)) result.push(place(found, slot, at(slot)));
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
  const notes = barsOf(exercise);
  return notes ? plainLabels(exercise, notes).join(' – ') : '';
}

/** The numeral of every beat of an exercise without decorations, from its notes (a beat with a missing note, `NaN`, is no chord: "?"). */
export function plainLabels(exercise: Exercise, notes: readonly Bar[]): string[] {
  const { bars, keys } = plainReading(exercise, notes);
  return bars.map((bar, index) => labelIn(keys[index] as LocalKey, analyse((keys[index] as LocalKey).context, bar)));
}

/** The notes of every beat, with the pedals marked, and the key each beat is heard in. */
export function plainReading(exercise: Exercise, notes: readonly Bar[]): { bars: readonly Bar[]; keys: readonly LocalKey[] } {
  const locals = localKeys(exercise.tonality, givenVoiceOf(exercise));
  const bars = markPedals(notes, locals.map((local) => local.context));
  return { bars, keys: keysOfBars(locals, bars) };
}
