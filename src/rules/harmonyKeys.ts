/**
 * Changes of key in Armonia (Dubois, paragraphs 65-73 and 86): an answer may go to one of the five related keys, for a while or only for a
 * borrowed chord. The key of every beat is found from the chords: a beat is in the home key whenever its chord belongs there, and in a
 * related key only when it does not. So that a wrong note is not excused as "a chord of another key", a foreign dominant has to
 * resolve in its key (`keyFindings`). The rules of `harmony.ts` are then used beat by beat with the context of its key.
 */
import { relatedKeys, type Relation, type Tonality } from '../core';
import { pedalFindings } from './harmonyPedals';
import { chordLabel, contextOf, finding, hasLeadingRole, pitchClassOf, readChord, rootOf, toneLetter, type Bar, type ChordAnalysis, type Finding, type HarmonyContext } from './harmony';

const DEGREES: Readonly<Record<'major' | 'minor', Readonly<Record<Relation, string>>>> = {
  major: { dominant: 'V', subdominant: 'IV', relative: 'vi', dominantRelative: 'iii', subdominantRelative: 'ii' },
  minor: { dominant: 'v', subdominant: 'iv', relative: 'III', dominantRelative: 'VII', subdominantRelative: 'VI' },
};

export interface LocalKey {
  readonly context: HarmonyContext;
  /** The degree of the home key this key is built on ("V", "vi"); absent for the home key. */
  readonly degree?: string;
}

/** The home key, then the related ones. */
export function localKeys(tonality: Tonality, given: number): LocalKey[] {
  const context = contextOf(tonality, given);
  return [{ context }, ...relatedKeys(tonality).map((related) => ({ context: contextOf(related.tonality, given), degree: DEGREES[context.scale][related.relation] }))];
}

/** Entering a related key costs more than coming home; from one related key to another is both. */
const ENTER = 2;
const RETURN = 1;
const change = (from: number, to: number): number => (from === to ? 0 : (from === 0 ? 0 : RETURN) + (to === 0 ? 0 : ENTER));
const UNKNOWN = 100;

/**
 * The key of every beat: the cheapest path. `cost(key, slot)` is how badly the beat reads in that key (undefined: not at all). A beat away from
 * home costs a little, a change of key a little more, so a home chord between two foreign ones of the same key stays with them. The
 * last beat is always at home.
 */
export function assignKeys(keys: readonly LocalKey[], count: number, cost: (key: number, slot: number) => number | undefined): number[] {
  let best = keys.map((_, key) => ({ total: change(0, key), path: [] as number[] }));
  for (let slot = 0; slot < count; slot++) {
    const costs = keys.map((_, key) => (cost(key, slot) ?? UNKNOWN) + (key === 0 ? 0 : slot === count - 1 ? UNKNOWN : 1));
    const previous = best;
    best = keys.map((_, key) => {
      const reach = (from: number): number => (previous[from] as (typeof previous)[number]).total + (slot === 0 ? 0 : change(from, key));
      let from = key;
      if (slot > 0) for (let other = 0; other < keys.length; other++) if (reach(other) < reach(from)) from = other;
      return { total: reach(from) + (costs[key] as number), path: [...(previous[from] as (typeof previous)[number]).path, key] };
    });
  }
  return best.reduce((a, b) => (b.total < a.total ? b : a)).path;
}

/** The keys of plain chords (one note per voice and beat). */
export function keysOfBars(keys: readonly LocalKey[], bars: readonly Bar[]): LocalKey[] {
  const table = keys.map(({ context }) => bars.map((bar) => analyse(context, bar)));
  return assignKeys(keys, bars.length, (key, slot) => costIn(keys[key] as LocalKey, table[key]?.[slot], bars[slot + 1])).map((key) => keys[key] as LocalKey);
}

/** What a chord costs in a key: a dominant that goes to its tonic belongs there a little more, one that leaves out a pedal a little less. */
export function costIn({ context }: LocalKey, here: ChordAnalysis | undefined, next: Bar | undefined): number | undefined {
  if (!here) return undefined;
  return (hasLeadingRole(context, here.chord) && next?.some((note) => pitchClassOf(note) === context.tonic) ? -0.5 : 0) + (here.over === undefined ? 0 : 0.5);
}

export const analyse = readChord;

/** "V7/V": a chord of a related key, with the degree of the home key it leans on; "(ped.)": over a pedal foreign to it. */
export const labelIn = (key: LocalKey, analysis: ChordAnalysis | undefined): string => `${chordLabel(analysis)}${key.degree && analysis ? `/${analysis.chord.altered && key.degree === 'v' ? 'V' : key.degree}` : ''}${analysis?.over === undefined ? '' : ' (ped.)'}`;

/** How the move between two beats is judged. */
export interface MoveKey {
  readonly context: HarmonyContext;
  /** The key of the first beat. */
  readonly first: HarmonyContext;
  readonly before: ChordAnalysis | undefined;
  readonly after: ChordAnalysis | undefined;
  /** The two beats are in different keys. */
  readonly change: boolean;
  /** No key has both chords: the constrained notes may then move chromatically (paragraph 86). */
  readonly apart: boolean;
}

/** The key two neighbouring beats are heard in: the one that is left when the second chord still belongs to it (its resolution), else the one that is entered. */
export function moveKey(a: LocalKey, b: LocalKey, from: Bar, to: Bar): MoveKey {
  const here = analyse(a.context, from);
  const there = analyse(b.context, to);
  const first = a.context;
  if (a === b) return { context: first, first, before: here, after: there, change: false, apart: false };
  const inFirst = analyse(a.context, to);
  if (inFirst && here) return { context: first, first, before: here, after: inFirst, change: true, apart: false };
  const inSecond = analyse(b.context, from);
  if (inSecond && there) return { context: b.context, first, before: inSecond, after: there, change: true, apart: false };
  return { context: b.context, first, before: here, after: there, change: true, apart: here !== undefined && there !== undefined };
}

/** What the changes of key ask for, over the whole exercise; `slot` is where the finding stands. */
export function keyFindings(keys: readonly LocalKey[], bars: readonly Bar[]): { readonly slot: number; readonly found: Finding }[] {
  const result: { slot: number; found: Finding }[] = [];
  const put = (slot: number, found: Finding): void => void result.push({ slot, found });
  const chords = bars.map((bar, slot) => analyse((keys[slot] as LocalKey).context, bar));
  const leads = (slot: number): boolean => {
    const chord = chords[slot]?.chord;
    return chord !== undefined && hasLeadingRole((keys[slot] as LocalKey).context, chord);
  };
  const all = [0, 1, 2, 3];
  if (keys[0]?.degree && chords[0]) put(0, finding('modulationConfirm', 'suggestion', all, { reason: 'opening' }));
  for (let slot = 0; slot < bars.length - 1; slot++) {
    const key = keys[slot] as LocalKey;
    const next = keys[slot + 1] as LocalKey;
    const here = chords[slot];
    const there = chords[slot + 1];
    // a foreign dominant goes to a chord with the tonic of its key, or to another dominant (paragraphs 67 bis, 70 and 86)
    if (key.degree && here && leads(slot)) {
      const answer = analyse(key.context, bars[slot + 1] as Bar);
      if (there && !leads(slot + 1) && !answer?.chord.tones.includes(key.context.tonic)) put(slot, finding('modulationUnresolved', 'error', all));
    }
    if (!here || !there || key === next) continue;
    const root = pitchClassOf(rootOf(here.chord) - key.context.tonic);
    const move = pitchClassOf(rootOf(there.chord) - rootOf(here.chord));
    const shared = analyse(key.context, bars[slot + 1] as Bar) !== undefined;
    // chords that do not follow each other well across two keys (paragraph 69), softer when the second is a sixth chord
    if (next.degree && !shared && !here.chord.seventh && !there.chord.seventh) {
      const toThird = there.chord.roman === 'iii' && (root === 2 || root === 5);
      const minors = !here.chord.majorThird && !here.chord.diminished && !there.chord.majorThird && !there.chord.diminished && move === 2;
      const falling = here.chord.majorThird && !here.chord.altered && !there.chord.majorThird && !there.chord.diminished && move === 11;
      if (toThird || minors || falling) put(slot + 1, finding('keySuccession', there.inversion === 1 ? 'suggestion' : 'error', [3]));
    }
    // a minor key is not left from its second degree (paragraph 71, 3)
    if (!shared && key.context.scale === 'minor' && root === 2) put(slot + 1, finding('modulationExit', 'suggestion', [3]));
  }
  // a stay in another key without its dominant (paragraph 71, 2); a foreign chord that nothing of its key follows is only a wrong chord
  for (let start = 0; start < bars.length; start++) {
    const key = keys[start] as LocalKey;
    if (!key.degree || keys[start - 1] === key) continue;
    let end = start;
    while (keys[end + 1] === key) end++;
    const slots = Array.from({ length: end - start + 1 }, (_, index) => start + index);
    if (slots.some((slot) => !chords[slot]) || slots.some(leads)) continue;
    const follower = bars[end + 1];
    if (follower && !analyse(key.context, follower)) put(end, finding('modulationUnresolved', 'error', all));
    else put(end, finding('modulationConfirm', 'suggestion', all, { reason: 'dominant' }));
  }
  // the last chord but one has to be the dominant of the home key
  const penultimate = bars.length - 2;
  if (keys[penultimate]?.degree && chords[penultimate]) put(penultimate + 1, finding('harmonyCadence', 'error', [3], { reason: 'dominant' }));
  result.push(...chromaticLines(keys, bars, chords), ...pedalFindings(bars, chords));
  return result;
}

/** Chromatic semitones inside one voice (paragraphs 67 ter and quater): after going down it goes on down by step or stays, and it is better reached from the side it leaves. */
export function chromaticLines(keys: readonly LocalKey[], bars: readonly Bar[], chords: readonly (ChordAnalysis | undefined)[]): { slot: number; found: Finding }[] {
  const result: { slot: number; found: Finding }[] = [];
  const letter = (slot: number, note: number): number | undefined => {
    const chord = chords[slot];
    return chord ? toneLetter((keys[slot] as LocalKey).context, chord.chord, pitchClassOf(note)) : undefined;
  };
  for (let voice = 0; voice < 4; voice++) {
    if (voice === keys[0]?.context.given) continue;
    for (let slot = 1; slot < bars.length; slot++) {
      const from = bars[slot - 1]?.[voice] as number;
      const to = bars[slot]?.[voice] as number;
      const step = to - from;
      if (Math.abs(step) !== 1 || letter(slot, to) === undefined || letter(slot, to) !== letter(slot - 1, from)) continue;
      const before = bars[slot - 2]?.[voice];
      if (before !== undefined && Math.abs(from - before) <= 2 && (from - before) * step < 0) result.push({ slot, found: finding('chromaticApproach', 'suggestion', [voice]) });
      const after = bars[slot + 1]?.[voice];
      if (step < 0 && after !== undefined && ![0, -1, -2].includes(after - to)) result.push({ slot: slot + 1, found: finding('chromaticResolution', 'error', [voice]) });
    }
  }
  return result;
}

/**
 * The second reading of the chords that join two keys (the pivots): the last chord before a stay in another key and the first one after it,
 * named in the key of the stay when it belongs there ("vi" is also "ii/V"). Only where the new key is really heard, that is
 * when the stay has more than its dominant: a borrowed dominant alone changes no key. The last chord of the exercise has one reading.
 */
export function pivotLabels(keys: readonly LocalKey[], bars: readonly Bar[]): (string | undefined)[] {
  const result: (string | undefined)[] = bars.map(() => undefined);
  for (let start = 0; start < bars.length; start++) {
    const key = keys[start] as LocalKey;
    if (!key.degree || keys[start - 1] === key) continue;
    let end = start;
    while (keys[end + 1] === key) end++;
    const heard = bars.slice(start, end + 1).some((bar) => {
      const chord = analyse(key.context, bar)?.chord;
      return chord !== undefined && !hasLeadingRole(key.context, chord);
    });
    if (!heard) continue;
    for (const slot of [start - 1, end + 1]) {
      const bar = bars[slot];
      const reading = bar && slot < bars.length - 1 ? analyse(key.context, bar) : undefined;
      if (reading && reading.over === undefined) result[slot] = labelIn(key, reading);
    }
  }
  return result;
}
