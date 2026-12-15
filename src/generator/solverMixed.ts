/**
 * Solver for mixed species in the tonal setting (three or four voices, two or more counterpoint voices moving, each in a species of its
 * own, the other voices in semibreves over the cantus firmus). It is `searchTonal` of `solverMultiSpecies.ts` for several moving voices:
 * bar by bar it chooses the chord (one note per voice, the notes the moving voices strike in that bar) and then writes the notes of each
 * moving voice in turn, every note judged by the rules of the mixed exercise written so far (`tonalMixedPrefix`); the last note by the whole
 * rule book. Nothing of the rules is repeated here. The search is budgeted and restarts with new rhythms and another order of the voices.
 */
import {
  cantusFirmus,
  comparePitch,
  counterpoint,
  duration,
  exercise,
  formatPitch,
  intervalBetween,
  note,
  rest,
  seededRandom,
  type Exercise,
  type Note,
  type Pitch,
  type Random,
  type Species,
  type VoiceEvent,
} from '../core';
import { checkExercise, isConsonance } from '../rules';
import type { Violation } from '../rules';
import { tonalMixedChordPrefix, tonalMixedPrefix, type MixedShape } from '../rules/tonal/multiSpecies';
import { cantusNotesOf, diatonicCandidates, type Solution } from './solver';
import { chordWeight, tonalChordLists, type Chord } from './solverMulti';
import { floridLayout, REACH, SLOTS } from './solverMultiSpecies';

export interface MovingVoice {
  /** Index of the voice, 0 = highest. */
  readonly voice: number;
  readonly species: Exclude<Species, 1>;
}

export interface MixedSolveOptions {
  readonly cantus: Exercise;
  readonly voices: 3 | 4;
  readonly cantusVoice: number;
  /** Two or more voices that move (never the cantus firmus); the other voices are written in semibreves. */
  readonly moving: readonly MovingVoice[];
  readonly seed?: number;
  /** A time (`Date.now()` value) after which the search gives up. */
  readonly deadline?: number;
}

/** The quality search (no suggestions if possible) gives up after this long and the fast one takes over. */
const QUALITY_SECONDS = 10;
/** The fast search keeps trying, with a growing budget, until its deadline. */
const FAST_ATTEMPTS = 60;
const FAST_SECONDS = 45;
const FAST_NODES = 3500;
const STRICT_ATTEMPTS = 3;
const STRICT_NODES = 4500;
const QUALITY_ATTEMPTS = 14;
const QUALITY_NODES = 12000;
/** Solutions without errors compared for the one with the fewest suggestions. */
const FILLINGS = 3;
/** Chords tried at a node. */
const CHORDS_PER_NODE = 30;

interface Slot {
  readonly pitch: Pitch | undefined;
  readonly tied?: boolean;
}

const hasErrors = (violations: readonly Violation[]): boolean => violations.some((v) => v.severity === 'error');
const hasSuggestions = (violations: readonly Violation[]): boolean => violations.some((v) => v.severity === 'suggestion');

function check(options: MixedSolveOptions): void {
  const { voices, cantusVoice, moving } = options;
  if (moving.length < 2) throw new RangeError('Mixed species need at least two moving voices');
  const seen = new Set<number>();
  for (const { voice } of moving) {
    if (voice === cantusVoice || voice < 0 || voice >= voices || seen.has(voice)) throw new RangeError('The moving voices must be different voices other than the cantus firmus');
    seen.add(voice);
  }
}

/** One solution without errors (and, when `strict`, without suggestions) within `limit` nodes, or undefined. */
interface Stage {
  /** The moving voices written so far (in this stage the last one is searched, the others are fixed). */
  readonly moving: readonly MovingVoice[];
  readonly layouts: readonly (readonly (readonly number[])[])[];
  readonly withRest: readonly boolean[];
  /** Per moving voice: its finished line when it is fixed, else undefined. */
  readonly fixed: readonly (readonly Slot[] | undefined)[];
  /** The chords the search may use, per bar (the chords of the earlier stages when some voices are fixed). */
  readonly lists: readonly (readonly Chord[])[];
}

interface Found {
  readonly exercise: Exercise;
  readonly chords: readonly Chord[];
  readonly lines: readonly (readonly Slot[])[];
}

function searchMixed(
  options: MixedSolveOptions,
  cantus: Exercise,
  stage: Stage,
  strict: boolean,
  limit: number,
  random: Random,
  deadline: number | undefined,
): Found | undefined {
  const { voices, cantusVoice } = options;
  const { moving, layouts, withRest, lists } = stage;
  const cantusNotes = cantusNotesOf(cantus);
  const bars = cantusNotes.length;
  const unit = (cantusNotes[0] as Note).duration;
  const lowest = voices - 1;
  const mixed: MixedShape = { moving: moving.map((m) => ({ species: m.species, active: m.voice })) };
  const movingVoices = moving.map((m) => m.voice);
  const indexOfVoice = (voice: number): number => movingVoices.indexOf(voice);
  const piece = (units: number) => duration(unit.numerator * units, unit.denominator * 8);
  const lines: Slot[][] = moving.map((_m, mi) => [...(stage.fixed[mi] ?? [])]);
  const isFixed = (mi: number): boolean => stage.fixed[mi] !== undefined;
  const chords: Chord[] = [];
  const chordRules = tonalMixedChordPrefix(movingVoices);

  /** The slot of a bar that holds the note of the chord, for moving voice `mi`. */
  const chordSlot = (mi: number, bar: number): number => {
    if (bar === bars - 1) return 0;
    const layout = layouts[mi] as readonly (readonly number[])[];
    const last = (layout[bar] as readonly number[]).length - 1;
    if ((moving[mi] as MovingVoice).species === 4 || bar === bars - 2) return last;
    return bar === 0 && withRest[mi] ? 1 : 0;
  };
  const eventsOf = (mi: number, count: number): VoiceEvent[] => {
    const layout = layouts[mi] as readonly (readonly number[])[];
    const events: VoiceEvent[] = [];
    let index = 0;
    for (let bar = 0; bar < count; bar++) {
      const inBar = layout[bar] as readonly number[];
      for (const [s, units] of inBar.entries()) {
        const raw = (lines[mi] as Slot[])[index++];
        // a finished line may hold a note over the barline into a bar that is not shown yet: cut there
        const slot = raw?.tied && bar === count - 1 && s === inBar.length - 1 ? { ...raw, tied: false } : raw;
        if (bar === bars - 1) events.push(slot?.pitch ? note(slot.pitch, unit) : rest(unit));
        else events.push(slot === undefined || slot.pitch === undefined ? rest(piece(units)) : note(slot.pitch, piece(units), slot.tied === true));
      }
    }
    return events;
  };
  const build = (): Exercise => {
    const count = chords.length;
    return exercise({
      tonality: cantus.tonality,
      voices: Array.from({ length: voices }, (_v, voice) => {
        if (voice === cantusVoice) return cantusFirmus(cantusNotes.slice(0, count));
        const mi = indexOfVoice(voice);
        if (mi >= 0) return counterpoint((moving[mi] as MovingVoice).species, eventsOf(mi, count));
        return counterpoint(1, chords.map((chord) => note(chord[voice] as Pitch, unit)));
      }),
      source: cantus.source,
      ...(cantus.sections ? { sections: cantus.sections } : {}),
    });
  };
  const chordsSoFar = (): Exercise =>
    exercise({
      tonality: cantus.tonality,
      voices: Array.from({ length: voices }, (_v, voice) =>
        voice === cantusVoice ? cantusFirmus(cantusNotes.slice(0, chords.length)) : counterpoint(1, chords.map((chord) => note(chord[voice] as Pitch, unit))),
      ),
      source: cantus.source,
      ...(cantus.sections ? { sections: cantus.sections } : {}),
    });

  const around = new Map<string, Pitch[]>();
  const poolFor = (chordNote: Pitch, bar: number): Pitch[] => {
    const name = `${formatPitch(chordNote)}${cantus.sections ? `@${bar}` : ''}`;
    let found = around.get(name);
    if (!found) {
      const made = new Map<string, Pitch>();
      for (const position of ['above', 'below'] as const) {
        for (const candidate of diatonicCandidates(cantus, chordNote, position, false, 'tonal', undefined, bar)) {
          if (Math.abs(candidate.octave * 7 + candidate.step - (chordNote.octave * 7 + chordNote.step)) <= REACH) made.set(formatPitch(candidate), candidate);
        }
      }
      found = [...made.values()];
      around.set(name, found);
    }
    return found;
  };
  /** Consonant with the voices that do not move (hard) or with every other voice (a preference). */
  const consonantWith = (pitch: Pitch, chord: Chord, self: number, onlyFixed: boolean): boolean =>
    chord.every((against, voice) => {
      if (voice === self || (onlyFixed && movingVoices.includes(voice))) return true;
      const interval = intervalBetween(pitch, against);
      const fourth = interval.quality === 'perfect' && ((interval.number - 1) % 7) + 1 === 4;
      return isConsonance(interval) || (fourth && self !== lowest && voice !== lowest);
    });

  const freeNotes = (mi: number, bar: number, slotInBar: number): Slot[] => {
    const m = moving[mi] as MovingVoice;
    const layout = layouts[mi] as readonly (readonly number[])[];
    const units = layout[bar] as readonly number[];
    const chord = chords[bar] as Chord;
    const own = chord[m.voice] as Pitch;
    const before = (lines[mi] as Slot[]).at(-1)?.pitch;
    let pool = poolFor(own, bar);
    if (m.species === 5) {
      if (slotInBar === 0 || (units[slotInBar] as number) >= 4) pool = pool.filter((p) => consonantWith(p, chord, m.voice, true));
      const secondQuaver = units[slotInBar] === 1 && slotInBar > 0 && units[slotInBar - 1] === 1 && units.slice(0, slotInBar).reduce((a, b) => a + b, 0) % 2 === 1;
      const afterPair = slotInBar > 1 && units[slotInBar - 1] === 1 && units[slotInBar - 2] === 1;
      if ((secondQuaver || afterPair) && before) pool = pool.filter((p) => intervalBetween(before, p).number === 2);
    }
    return random
      .weightedOrder(pool, (candidate) => {
        let weight = consonantWith(candidate, chord, m.voice, false) ? 4 : 1;
        if (before) {
          const melodic = intervalBetween(before, candidate).number;
          weight *= melodic === 1 ? 0.15 : melodic === 2 ? 8 : melodic === 3 ? 3 : melodic >= 4 ? 0.4 : 1;
        }
        if (comparePitch(candidate, own) === 0) weight *= 0.3;
        return weight;
      })
      .map((pitch) => ({ pitch }));
  };

  /** Fourth species: how much a chord is preferred for taking the note before over the barline, a suspension above all. */
  const tieWeight = (held: Pitch, chord: Chord, voice: number): number => {
    if (consonantWith(held, chord, voice, false)) return 10;
    const own = chord[voice] as Pitch;
    return held.octave * 7 + held.step - (own.octave * 7 + own.step) === 1 ? 40 : 1;
  };

  let nodes = 0;
  const deadEnds = new Set<string>();
  const key = (bar: number): string =>
    `${bar}|${chords.slice(-2).map((chord) => chord.map(formatPitch).join('/')).join(' ')}|${lines.map((line) => line.slice(-4).map((s) => (s.pitch ? formatPitch(s.pitch) + (s.tied ? '~' : '') : 'r')).join(' ')).join(' ; ')}`;
  const spend = (): boolean => {
    if (++nodes > limit) return false;
    if (deadline !== undefined && nodes % 32 === 0 && Date.now() > deadline) {
      nodes = limit + 1;
      return false;
    }
    return true;
  };

  const stepsOf = (bar: number): { mi: number; s: number }[] =>
    moving.flatMap((_m, mi) => (isFixed(mi) ? [] : (layouts[mi]![bar] as readonly number[]).map((_u, s) => ({ mi, s }))));

  const acceptable = (final: boolean): boolean => {
    if (!spend()) return false;
    const ok = (v: Violation) => v.severity === 'remark' || (!strict && v.severity === 'suggestion');
    if (final) {
      const found = checkExercise(build(), 'tonal');
      return !hasErrors(found) && (!strict || !hasSuggestions(found));
    }
    const lastPlaced = new Map<number, number>();
    moving.forEach((m, mi) => {
      // a voice written in an earlier stage shows only the bars up to this one: its last note has no successor yet either
      const shown = isFixed(mi) ? eventsOf(mi, chords.length).length : (lines[mi] as Slot[]).length;
      if (shown > 0) lastPlaced.set(m.voice, shown - 1);
    });
    return tonalMixedPrefix(mixed, lastPlaced)(build()).every(ok);
  };

  function place(bar: number, k: number, steps: readonly { mi: number; s: number }[], mi: number, entry: Slot, tieBefore: boolean): boolean {
    const line = lines[mi] as Slot[];
    const held = tieBefore ? line.at(-1) : undefined;
    if (held) line[line.length - 1] = { ...held, tied: true };
    line.push(entry);
    const final = bar === bars - 1 && k === steps.length - 1;
    // the last bar is forced (every moving voice sounds the note of its chord): only the whole exercise is judged, once all of them are in
    if ((bar === bars - 1 && !final ? true : acceptable(final)) && step(bar, k + 1)) return true;
    line.pop();
    if (held) line[line.length - 1] = held;
    return false;
  }

  function fillStep(bar: number, k: number): boolean {
    const steps = stepsOf(bar);
    const { mi, s } = steps[k] as { mi: number; s: number };
    const m = moving[mi] as MovingVoice;
    const line = lines[mi] as Slot[];
    if (bar === 0 && s === 0 && withRest[mi]) return place(bar, k, steps, mi, { pitch: undefined }, false);
    const own = (chords[bar] as Chord)[m.voice] as Pitch;
    if (s === chordSlot(mi, bar)) return place(bar, k, steps, mi, { pitch: own }, false);
    const before = line.at(-1)?.pitch;
    if (m.species === 4 && before && bar < bars - 1 && place(bar, k, steps, mi, { pitch: before }, true)) return true;
    return freeNotes(mi, bar, s).some((entry) => !(m.species === 4 && before && comparePitch(entry.pitch as Pitch, before) === 0) && place(bar, k, steps, mi, entry, false));
  }

  /** Continues with step `k` of `bar`; step 0 is the choice of the chord. */
  function step(bar: number, k: number): boolean {
    if (bar === bars) return true;
    if (nodes > limit) return false;
    const steps = stepsOf(bar);
    if (k === steps.length) return step(bar + 1, 0);
    if (k > 0) return fillStep(bar, k);
    const state = key(bar);
    if (deadEnds.has(state)) return false;
    const previous = chords.at(-1);
    const ordered = random.weightedOrder(lists[bar] ?? [], (chord) => {
      let weight = chordWeight(previous, chord, bar, bars, cantusVoice, true);
      if (bar < bars - 1) {
        moving.forEach((m, mi) => {
          const before = (lines[mi] as Slot[]).at(-1)?.pitch;
          if (m.species === 4 && before && !isFixed(mi)) weight *= tieWeight(before, chord, m.voice);
        });
      }
      return weight;
    });
    let tried = 0;
    for (const chord of ordered) {
      if (!spend()) break;
      chords.push(chord);
      if (chordRules(chordsSoFar()).every((v) => v.severity !== 'error')) {
        if (fillStep(bar, 0)) return true;
        tried++;
      }
      chords.pop();
      if (tried >= CHORDS_PER_NODE || nodes > limit) break;
    }
    if (nodes <= limit) deadEnds.add(state);
    return false;
  }

  return step(0, 0) ? { exercise: build(), chords: [...chords], lines: lines.map((line) => [...line]) } : undefined;
}

/** The layout of each moving voice for one attempt: the rhythm of its species (a florid voice draws its bars). */
function layoutsFor(moving: readonly MovingVoice[], bars: number, random: Random, attempt: number, plain: boolean): { layouts: number[][][]; withRest: boolean[] } {
  let florid = 0;
  const withRest = moving.map((m) => {
    if (m.species !== 5) return true;
    return (attempt + florid++) % 4 !== 3;
  });
  const layouts = moving.map((m, mi) =>
    m.species === 5
      ? floridLayout(bars, random, plain, withRest[mi] as boolean)
      : Array.from({ length: bars }, (_b, bar) => (bar === bars - 1 ? [8] : Array.from({ length: SLOTS[m.species] as number }, () => 8 / (SLOTS[m.species] as number)))),
  );
  return { layouts, withRest };
}

function solve(options: MixedSolveOptions, fast: boolean): Solution | undefined {
  check(options);
  const { cantus, voices, cantusVoice, moving, seed = 0, deadline } = options;
  const given = tonalChordLists(cantus, voices, cantusVoice);
  if (given.lists.some((list) => list.length === 0)) return undefined;
  const bars = cantusNotesOf(cantus).length;
  const random = seededRandom(seed);
  let best: Exercise | undefined;
  let bestCount = Number.POSITIVE_INFINITY;
  let found = 0;
  const attempts = fast ? FAST_ATTEMPTS : STRICT_ATTEMPTS + QUALITY_ATTEMPTS;
  const stop = deadline ?? (fast ? Date.now() + FAST_SECONDS * 1000 : undefined);
  for (let attempt = 0; attempt < attempts && found < FILLINGS; attempt++) {
    if (stop !== undefined && Date.now() > stop) break;
    const strict = !fast && attempt < STRICT_ATTEMPTS;
    const limit = fast ? Math.round(FAST_NODES * (1 + attempt / 3)) : strict ? STRICT_NODES : QUALITY_NODES;
    // the voices are written one after the other: the first over the chords, the next over the chords and the lines already written
    const ordered = attempt % 2 === 0 ? moving : [...moving].reverse();
    const { layouts, withRest } = layoutsFor(ordered, bars, random, attempt, fast ? attempt % 3 !== 2 : attempt >= attempts - 4);
    let result: Found | undefined;
    // three ways to write the voices: one after the other over fixed chords, one after the other letting the new voice change its chord note, all together
    const way = attempt % 3;
    for (let count = way === 2 ? ordered.length : 1; count <= ordered.length; count++) {
      const previous: Found | undefined = result;
      const stage: Stage = {
        moving: ordered.slice(0, count),
        layouts: layouts.slice(0, count),
        withRest: withRest.slice(0, count),
        fixed: ordered.slice(0, count).map((_m, index) => (index < count - 1 ? previous?.lines[index] : undefined)),
        lists: previous
          ? previous.chords.map((chord, bar) => {
              // the earlier voices and the cantus firmus stay; the voice now written may take any chord note that keeps the rest
              const voice = (ordered[count - 1] as MovingVoice).voice;
              const same = (given.lists[bar] ?? []).filter((c) => c.every((p, v) => v === voice || comparePitch(p as Pitch, chord[v] as Pitch) === 0));
              return way === 1 && same.length > 0 ? same : [chord];
            })
          : given.lists,
      };
      result = searchMixed(options, given.cantus, stage, strict, limit, random, stop);
      if (!result) break;
    }
    if (!result) continue;
    const count = checkExercise(result.exercise, 'tonal').filter((v) => v.severity === 'suggestion').length;
    if (count === 0) return { exercise: result.exercise, strict: true };
    if (fast) return { exercise: result.exercise, strict: false };
    found++;
    if (count < bestCount) {
      best = result.exercise;
      bestCount = count;
    }
  }
  return best ? { exercise: best, strict: false } : undefined;
}

/**
 * A solution of the mixed exercise (undefined only if the cantus firmus cannot be completed in this arrangement, see `hasMixedSolution`):
 * a quality search first (no suggestions if possible, for up to `QUALITY_SECONDS`), then the fast one.
 */
export function solveMixed(options: MixedSolveOptions): Solution | undefined {
  check(options);
  return solve({ ...options, deadline: Date.now() + QUALITY_SECONDS * 1000 }, false) ?? solve({ ...options, seed: 0 }, true);
}

/** The quickest valid solution (usually with suggestions). */
export function fastMixed(options: MixedSolveOptions): Solution | undefined {
  return solve(options, true);
}

/** True when the cantus firmus can be completed in this arrangement: the question asked before a cantus firmus is offered. */
export function hasMixedSolution(options: MixedSolveOptions): boolean {
  return fastMixed(options) !== undefined;
}
