/**
 * Solver for three or four voices with one voice in a species of its own (second to fifth) and
 * the others in semibreves, Fux's model: given a cantus firmus, the voice it sings in and the active
 * voice, it finds the other voices. It builds the voices in semibreves with `solveMulti`, then writes
 * the active voice over that skeleton: its downbeats keep the skeleton's notes (the penultimate bar,
 * whose weak half is the cadence, keeps the skeleton's note there) and the weak halves are chosen at
 * random among the notes consonant with every voice, step motion first. The result is only accepted
 * if the rules of `multiSpecies.ts` find no errors (and, in the strict tier, no suggestions): it never
 * re-implements a rule.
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
  seededRandom,
  type Exercise,
  type Note,
  type Pitch,
  type Random,
  type Species,
  rest,
  type Voice,
  type VoiceEvent,
} from '../core';
import { checkExercise, forbiddenLeapLine, isConsonance, perfectKind } from '../rules';
import type { Violation } from '../rules';
import type { CounterpointStyle } from '../rules/style';
import { tonalMultiSpeciesChordPrefix, tonalMultiSpeciesPrefix, tonalMultiSpeciesSupported } from '../rules/tonal/multiSpecies';
import { cantusNotesOf, diatonicCandidates, type Solution } from './solver';
import { chordWeight, solveMulti, tonalChordLists, type Chord } from './solverMulti';

export interface MultiSpeciesSolveOptions {
  readonly cantus: Exercise;
  /** Number of voices, the cantus firmus included. */
  readonly voices: 3 | 4;
  /** Where the cantus firmus is: 0 = highest voice. */
  readonly cantusVoice: number;
  /** The voice that moves in the species (never the cantus firmus). */
  readonly active: number;
  readonly species: Exclude<Species, 1>;
  readonly seed?: number;
  /** A time (`Date.now()` value) after which `fastSolution` gives up (used to test many cantus firmi without waiting on a bad one). */
  readonly deadline?: number;
  /** The rules to follow; absent = modal (Fux). The tonal setting has species 2, 3 and 4 for now. */
  readonly style?: CounterpointStyle;
}

/** Different skeletons tried (each is a search of its own, the slow part), and fillings of the active voice over each (cheap). */
const SKELETONS = 3;
const FILLINGS = 300;
/** Once a filling without errors is found, this many more are tried for one without suggestions. */
const MORE_AFTER_FIRST = 25;
/** How far the weak half may be from the downbeat note, in diatonic steps. */
export const REACH = 5;

function pitchesAt(voice: Voice, bar: number): Pitch | undefined {
  const event = voice.events[bar];
  return event?.kind === 'note' ? event.pitch : undefined;
}

/** The quality search (skeletons with few suggestions, many fillings) gives up after this long and the fast search takes over. */
const QUALITY_SECONDS = 15;

function checkVoices(options: MultiSpeciesSolveOptions): void {
  const { voices, cantusVoice, active } = options;
  if (active === cantusVoice || active < 0 || active >= voices) throw new RangeError('The active voice must be a voice other than the cantus firmus');
}

/**
 * A solution of the exercise (undefined only if the cantus firmus cannot be completed in this arrangement, see
 * `hasMultiSpeciesSolution`). It looks for a good one first (no suggestions if possible, for up to `QUALITY_SECONDS`), then
 * falls back to `fastSolution`, so what `hasMultiSpeciesSolution` accepts always gets an answer.
 */
export function solveMultiSpecies(options: MultiSpeciesSolveOptions): Solution | undefined {
  checkVoices(options);
  if (options.style === 'tonal') {
    // the quality search is limited in time; what `hasMultiSpeciesSolution` accepted (the fast search with seed 0) is the last resort
    return solveTonal({ ...options, deadline: Date.now() + QUALITY_SECONDS * 1000 }, false) ?? solveTonal({ ...options, seed: 0 }, true);
  }
  const { cantus, voices, cantusVoice, active, species, seed = 0 } = options;
  const deadline = Date.now() + QUALITY_SECONDS * 1000;
  const random = seededRandom(seed);
  if (species === 4) return solveSyncopated(options, deadline) ?? fastSolution(options);
  for (let attempt = 0; attempt < SKELETONS && Date.now() < deadline; attempt++) {
    const skeleton = solveMulti({ cantus, voices, cantusVoice, seed: seed * 31 + attempt, relaxed: true, deadline });
    if (!skeleton) continue;
    // many cheap fillings over this skeleton: the first with no suggestions wins, otherwise the first with no errors
    let best: Exercise | undefined;
    let bestAt = 0;
    for (let n = 0; n < FILLINGS; n++) {
      if (best && n - bestAt >= MORE_AFTER_FIRST) break; // a good-enough result is not worth much more checking
      const built = fill(skeleton.exercise, active, cantus, species, random);
      if (!built) continue;
      const found = checkExercise(built);
      if (found.some((v) => v.severity === 'error')) continue;
      if (!found.some((v) => v.severity === 'suggestion')) return { exercise: built, strict: true };
      if (!best) {
        best = built;
        bestAt = n;
      }
    }
    if (best) return { exercise: best, strict: false };
  }
  return fastSolution(options);
}

/**
 * The quickest valid solution, usually plain (it has suggestions): the skeleton is the first one without errors, and the active
 * voice repeats the note of each chord (second, third and fifth species), which is always consonant and never leaps; the fourth
 * species is written from the chords as always. Undefined if no skeleton fits (the cantus firmus cannot be completed here).
 */
export function fastSolution(options: MultiSpeciesSolveOptions): Solution | undefined {
  checkVoices(options);
  if (options.style === 'tonal') return solveTonal(options, true);
  const { cantus, voices, cantusVoice, active, species, seed = 0 } = options;
  if (species === 4) return solveSyncopated(options, options.deadline, true);
  const skeleton = solveMulti({ cantus, voices, cantusVoice, errorsOnly: true, ...(options.deadline !== undefined ? { deadline: options.deadline } : {}) });
  if (!skeleton) return undefined;
  const built = fill(skeleton.exercise, active, cantus, species as 2 | 3 | 5, seededRandom(seed), true);
  if (!built) return undefined;
  return checkExercise(built).some((v) => v.severity === 'error') ? undefined : { exercise: built, strict: false };
}

/**
 * True when the cantus firmus can be completed with this species in this arrangement: the question the app asks before it
 * offers a cantus firmus, so that "show a solution" always has an answer.
 */
export function hasMultiSpeciesSolution(options: MultiSpeciesSolveOptions): boolean {
  return fastSolution(options) !== undefined;
}

/**
 * One filling of the active voice over the skeleton, or undefined if some bar has no candidate. With `repeat` every note of a bar
 * is the note of the chord (the same pitch again): always consonant with the other voices and never a leap, so it cannot run out
 * of candidates; the result is plain (it has suggestions for the repeated notes) but valid. It is the last resort.
 */
function fill(skeleton: Exercise, active: number, cantus: Exercise, species: 2 | 3 | 5, random: Random, repeat = false): Exercise | undefined {
  const bars = cantusNotesOf(cantus).length;
  const lowest = skeleton.voices.length - 1;
  const skeletonLine = skeleton.voices[active] as Voice;
  const others = skeleton.voices.map((_v, index) => index).filter((index) => index !== active);

  /** The note is consonant with every other voice at this bar (a perfect fourth is allowed between two upper voices). */
  const fits = (pitch: Pitch, bar: number): boolean =>
    others.every((other) => {
      const against = pitchesAt(skeleton.voices[other] as Voice, bar);
      if (!against) return false;
      const interval = intervalBetween(pitch, against);
      const fourth = interval.quality === 'perfect' && ((interval.number - 1) % 7) + 1 === 4;
      return isConsonance(interval) || (fourth && active !== lowest && other !== lowest);
    });

  const around = (pitch: Pitch, bar: number): Pitch[] => {
    const found = new Map<string, Pitch>();
    for (const position of ['above', 'below'] as const) {
      for (const candidate of diatonicCandidates(cantus, pitch, position, bar === bars - 2, undefined, undefined, bar)) {
        if (Math.abs(candidate.octave * 7 + candidate.step - (pitch.octave * 7 + pitch.step)) <= REACH) found.set(formatPitch(candidate), candidate);
      }
    }
    return [...found.values()];
  };

  /** No forbidden leap from the note before to this one, and from this one to the note after (when they are known). */
  const smooth = (before: Pitch | undefined, candidate: Pitch, after: Pitch | undefined): boolean => {
    const line = [before, candidate, after].flatMap((pitch, index) => (pitch ? [{ note: note(pitch, duration(1, 2)), ref: { voiceIndex: active, eventIndex: index } }] : []));
    return forbiddenLeapLine(line).length === 0;
  };

  /** Perfect intervals on a weak half make parallels and hidden fifths: they are kept only if nothing else fits. */
  const withoutPerfect = (candidates: readonly Pitch[], bar: number): readonly Pitch[] => {
    const imperfect = candidates.filter((pitch) =>
      others.every((other) => {
        const against = pitchesAt(skeleton.voices[other] as Voice, bar);
        return against === undefined || perfectKind(intervalBetween(pitch, against)) === undefined;
      }),
    );
    return imperfect.length > 0 ? imperfect : candidates;
  };

  const pick = (candidates: readonly Pitch[], previous: Pitch | undefined, same?: Pitch, bias: (pitch: Pitch) => number = () => 1): Pitch | undefined => {
    if (candidates.length === 0) return undefined;
    const weights = candidates.map((candidate) => {
      let weight = 1;
      if (previous) {
        const melodic = intervalBetween(previous, candidate).number;
        weight = melodic === 1 ? 0.15 : melodic === 2 ? 8 : melodic === 3 ? 3 : melodic >= 4 ? 0.4 : 1;
      }
      if (same && comparePitch(candidate, same) === 0) weight *= 0.3;
      return weight * bias(candidate);
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let target = random.next() * total;
    for (let i = 0; i < candidates.length; i++) {
      target -= weights[i] as number;
      if (target <= 0) return candidates[i];
    }
    return candidates.at(-1);
  };

  const events: Note[] = [];
  let previous: Pitch | undefined;
  let before: string | undefined;
  for (let bar = 0; bar < bars - 1; bar++) {
    const own = pitchesAt(skeletonLine, bar);
    if (!own) return undefined;
    // the note values of the bar: fixed by the species, or (fifth species) one of the figures, not the one before
    const values = species === 2 ? [4, 4] : species === 3 ? [2, 2, 2, 2] : figure(random, before);
    before = values.join(',');
    const per = values.length;
    const lengths = values.map((units) => duration(units, 8));
    if (bar === bars - 2) {
      // the last note of the bar is the cadence note of the skeleton; the ones before it are free
      for (let slot = 0; slot < per - 1; slot++) {
        const after = slot === per - 2 ? own : undefined;
        const chosen: Pitch | undefined = repeat ? own : pick(withoutPerfect(around(own, bar).filter((p) => fits(p, bar) && smooth(previous, p, after)), bar), previous, own);
        if (!chosen) return undefined;
        events.push(note(chosen, lengths[slot] as ReturnType<typeof duration>));
        previous = chosen;
      }
      events.push(note(own, lengths[per - 1] as ReturnType<typeof duration>));
      previous = own;
    } else {
      // the downbeat is the skeleton's note, the others are free
      events.push(note(own, lengths[0] as ReturnType<typeof duration>));
      previous = own;
      for (let slot = 1; slot < per; slot++) {
        const following = slot === per - 1 && bar + 1 < bars - 2 ? pitchesAt(skeletonLine, bar + 1) : undefined; // the next downbeat, when it is already known
        const chosen: Pitch | undefined = repeat ? own : pick(withoutPerfect(around(own, bar).filter((p) => fits(p, bar) && smooth(previous, p, following)), bar), previous, own);
        if (!chosen) return undefined;
        events.push(note(chosen, lengths[slot] as ReturnType<typeof duration>));
        previous = chosen;
      }
    }
  }
  const last = pitchesAt(skeletonLine, bars - 1);
  if (!last) return undefined;
  events.push(note(last, (cantusNotesOf(cantus)[bars - 1] as Note).duration));
  const voicesBuilt = skeleton.voices.map((voice, index) => (index === active ? counterpoint(species, events) : voice.role === 'cantusFirmus' ? cantusFirmus(voice.events) : voice));
  return exercise({ tonality: skeleton.tonality, voices: voicesBuilt, source: skeleton.source, ...(skeleton.sections ? { sections: skeleton.sections } : {}) });
}

/** Bar figures of the fifth species without ties or rests (none that makes the singing "limp"), in eighths. */
const FIGURES: readonly (readonly number[])[] = [[8], [4, 4], [4, 2, 2], [2, 2, 2, 2], [4, 2, 1, 1], [2, 2, 2, 1, 1], [2, 1, 1, 2, 2]];

/** A figure for a bar, different from the one before it. */
function figure(random: Random, before: string | undefined): readonly number[] {
  const options = FIGURES.filter((candidate) => candidate.join(',') !== before);
  return options[random.int(options.length)] as readonly number[];
}

// ---------------------------------------------------------------- fourth species

/** Different chord skeletons tried for the fourth species. */
const SYNCOPATED_SKELETONS = 8;

/**
 * Fourth species: the active voice is written from the chords themselves. Its weak half is the note of the chord
 * of the bar, and it is tied over the barline, so the next downbeat repeats it. The chord search is told that
 * the held note must be consonant with the other voices of the next bar, or else be resolved by a step down onto
 * the note of that bar (a dissonant syncope). The first bar opens with a minim rest; the last bar is a semibreve.
 */
function solveSyncopated({ cantus, voices, cantusVoice, active, seed = 0 }: MultiSpeciesSolveOptions, deadline?: number, fast = false): Solution | undefined {
  const bars = cantusNotesOf(cantus).length;
  const lowest = voices - 1;
  const others = Array.from({ length: voices }, (_v, voice) => voice).filter((voice) => voice !== active);
  const held = (bar: number, chord: readonly Pitch[], previous: readonly Pitch[] | undefined): boolean => {
    if (bar === 0 || bar === bars - 1 || !previous) return true;
    const tied = previous[active] as Pitch;
    const consonant = others.every((other) => {
      const interval = intervalBetween(tied, chord[other] as Pitch);
      const fourth = interval.quality === 'perfect' && ((interval.number - 1) % 7) + 1 === 4;
      return isConsonance(interval) || (fourth && active !== lowest && other !== lowest);
    });
    if (consonant) return true;
    // a held dissonance is a second, fourth or seventh against every voice it is dissonant with, resolved by a step down
    const typed = others.every((other) => {
      const interval = intervalBetween(tied, chord[other] as Pitch);
      return isConsonance(interval) || [2, 4, 7].includes(((interval.number - 1) % 7) + 1);
    });
    if (!typed) return false;
    const resolution = chord[active] as Pitch;
    return comparePitch(resolution, tied) < 0 && intervalBetween(resolution, tied).number === 2;
  };
  let best: Exercise | undefined;
  let clean = 0;
  for (let attempt = 0; attempt < (fast ? 4 : SYNCOPATED_SKELETONS); attempt++) {
    if (deadline !== undefined && Date.now() > deadline) break;
    // fast: the first skeleton without errors that the held notes allow (the seed is changed at each attempt); otherwise the good ones
    const skeleton = solveMulti({
      cantus,
      voices,
      cantusVoice,
      seed: seed * 31 + attempt,
      accept: held,
      ...(fast ? { errorsOnly: true } : { relaxed: true }),
      ...(deadline !== undefined ? { deadline } : {}),
    });
    if (!skeleton) continue;
    const chords = Array.from({ length: bars }, (_b, bar) => skeleton.exercise.voices.map((voice) => pitchesAt(voice, bar) as Pitch));
    const minim = duration(1, 2);
    const events: VoiceEvent[] = [rest(minim)];
    for (let bar = 0; bar < bars - 1; bar++) {
      if (bar > 0) events.push(note((chords[bar - 1] as Pitch[])[active] as Pitch, minim));
      events.push(note((chords[bar] as Pitch[])[active] as Pitch, minim, bar + 1 <= bars - 2));
    }
    events.push(note((chords[bars - 1] as Pitch[])[active] as Pitch, (cantusNotesOf(cantus)[bars - 1] as Note).duration));
    const built = exercise({
      tonality: skeleton.exercise.tonality,
      voices: skeleton.exercise.voices.map((voice, index) => (index === active ? counterpoint(4, events) : voice.role === 'cantusFirmus' ? cantusFirmus(voice.events) : voice)),
      source: skeleton.exercise.source,
      ...(skeleton.exercise.sections ? { sections: skeleton.exercise.sections } : {}),
    });
    const found = checkExercise(built);
    if (found.some((v) => v.severity === 'error')) continue;
    if (!found.some((v) => v.severity === 'suggestion')) return { exercise: built, strict: true };
    best ??= built;
    if (fast || ++clean >= 3) return { exercise: best, strict: false }; // a few skeletons without errors are enough to look for one without suggestions
  }
  return best ? { exercise: best, strict: false } : undefined;
}

// ---------------------------------------------------------------- tonal setting
/*
 * The tonal rules are too tight for a chord skeleton chosen first and filled afterwards, so the chords and the active voice are searched
 * together, bar by bar: the chord of a bar is chosen when the search reaches it, then the notes of the active voice in that bar, and a
 * failure goes back into the notes and chords before. Every beginning is judged by the prefix rules and the result by the whole rule book.
 */

/** Restarts of the search, and the nodes each may visit: without errors (fast), and looking for one without suggestions. */
const FAST_ATTEMPTS = 4;
const FAST_NODES = 1800;
const STRICT_ATTEMPTS = 3;
const STRICT_NODES = 2500;
const QUALITY_ATTEMPTS = 14;
const QUALITY_NODES = 9000;
/* The node budgets count rule checks (a note or a chord tried): that is where the time of a search goes. */
/** Solutions without errors compared for the one with the fewest suggestions. */
const TONAL_FILLINGS = 4;
/** Chords tried at a node. */
const CHORDS_PER_NODE = 30;
/** Slots per bar of the active voice, by species (the fourth: the tied note and the weak half). */
export const SLOTS: Readonly<Record<number, number>> = { 2: 2, 3: 4, 4: 2 };

/**
 * Species 5: the figures of a bar the solver draws (in eighths of a bar; no ties, no limping crotchets, one pair of quavers at most) and how
 * often. The plain ones are the fall-back when the more varied bars do not fit over a skeleton.
 */
const FLORID_FIGURES: readonly { readonly units: readonly number[]; readonly weight: number; readonly plain: boolean }[] = [
  { units: [4, 4], weight: 3, plain: true },
  { units: [4, 2, 2], weight: 2.5, plain: true },
  { units: [2, 2, 2, 2], weight: 2, plain: true },
  { units: [4, 2, 1, 1], weight: 0.8, plain: false },
  { units: [2, 1, 1, 2, 2], weight: 0.6, plain: false },
  { units: [2, 2, 2, 1, 1], weight: 0.6, plain: false },
];

const valueClassOf = (units: readonly number[]): string => {
  const sizes = units.filter((size) => size !== 1);
  return sizes.every((size) => size === 4) ? 'minim' : sizes.every((size) => size === 2) ? 'crotchet' : 'mixed';
};

/** The bar figures of a florid line: not the same one three times, not more than two bars of one prevailing value, the penultimate bar ends on a note of at least a crotchet (its last note is the cadence); the last bar is one semibreve. */
export function floridLayout(bars: number, random: Random, plain: boolean, withRest: boolean): number[][] {
  const layout: number[][] = [];
  for (let bar = 0; bar < bars - 1; bar++) {
    const recent = layout.slice(-2).map(valueClassOf);
    const options = FLORID_FIGURES.filter((figure) => {
      if (plain && !figure.plain) return false;
      if (bar === 0 && withRest && figure.units[0] !== 4) return false;
      if (bar === bars - 2 && (figure.units.at(-1) as number) < 2) return false;
      const value = valueClassOf(figure.units);
      if (value !== 'mixed' && recent.length === 2 && recent.every((v) => v === value)) return false;
      const key = figure.units.join(',');
      return !(layout.length >= 2 && layout.slice(-2).every((units) => units.join(',') === key));
    });
    const before = layout.at(-1)?.join(',');
    const pool = options.length > 0 ? options : FLORID_FIGURES.filter((figure) => figure.plain);
    layout.push([...(random.weightedOrder(pool, (figure) => figure.weight * (before === figure.units.join(',') ? 0.3 : 1))[0] as { units: readonly number[] }).units]);
  }
  layout.push([8]);
  return layout;
}

const hasErrors = (violations: readonly Violation[]): boolean => violations.some((v) => v.severity === 'error');
const hasSuggestions = (violations: readonly Violation[]): boolean => violations.some((v) => v.severity === 'suggestion');

interface Slot {
  readonly pitch: Pitch | undefined;
  /** Fourth species (and a florid tie): the note is held into the next one. */
  readonly tied?: boolean;
}

/** One tonal solution without errors (and, when `strict`, without suggestions) found within `limit` nodes, or undefined. */
function searchTonal(
  options: MultiSpeciesSolveOptions,
  given: { cantus: Exercise; lists: readonly (readonly Chord[])[] },
  layout: readonly (readonly number[])[],
  withRest: boolean,
  strict: boolean,
  limit: number,
  random: Random,
  deadline: number | undefined,
): Exercise | undefined {
  const { voices, cantusVoice, active, species } = options;
  const { cantus, lists } = given;
  const shape = { species: species as Exclude<Species, 1>, active };
  const cantusNotes = cantusNotesOf(cantus);
  const bars = cantusNotes.length;
  const unit = (cantusNotes[0] as Note).duration;
  const slotBar: number[] = [];
  const slotUnits: number[] = [];
  const barStart: number[] = [];
  layout.forEach((figure, bar) => {
    barStart.push(slotBar.length);
    for (const units of figure) {
      slotBar.push(bar);
      slotUnits.push(units);
    }
  });
  const total = slotBar.length;
  const pieceOf = (slot: number) => duration(unit.numerator * (slotUnits[slot] as number), unit.denominator * 8);
  const lowest = voices - 1;
  /** The slot of a bar that holds the note of its chord. */
  const chordSlot = (bar: number): number => {
    if (bar === bars - 1) return 0;
    const last = (layout[bar] as readonly number[]).length - 1;
    if (species === 4 || bar === bars - 2) return last;
    return bar === 0 && withRest ? 1 : 0;
  };
  const chords: Chord[] = [];
  const line: Slot[] = [];
  const chordRules = tonalMultiSpeciesChordPrefix(active);

  const parts = (count: number, events: readonly VoiceEvent[]): Exercise =>
    exercise({
      tonality: cantus.tonality,
      voices: Array.from({ length: voices }, (_v, voice) => {
        if (voice === active) return counterpoint(species, events);
        if (voice === cantusVoice) return cantusFirmus(cantusNotes.slice(0, count));
        return counterpoint(1, chords.slice(0, count).map((chord) => note(chord[voice] as Pitch, unit)));
      }),
      source: cantus.source,
      ...(cantus.sections ? { sections: cantus.sections } : {}),
    });
  const chordsSoFar = (): Exercise =>
    exercise({
      tonality: cantus.tonality,
      voices: Array.from({ length: voices }, (_v, voice) =>
        voice === cantusVoice ? cantusFirmus(cantusNotes.slice(0, chords.length)) : counterpoint(1, chords.map((chord) => note(chord[voice] as Pitch, unit))),
      ),
      source: cantus.source,
      ...(cantus.sections ? { sections: cantus.sections } : {}),
    });
  const build = (): Exercise => {
    const lastBar = slotBar[line.length - 1] as number;
    const events: VoiceEvent[] = line.map(({ pitch, tied }, slot) => {
      if (slotBar[slot] === bars - 1) return note(pitch as Pitch, unit);
      return pitch === undefined ? rest(pieceOf(slot)) : note(pitch, pieceOf(slot), tied === true);
    });
    for (let slot = line.length; lastBar < bars - 1 && slotBar[slot] === lastBar; slot++) events.push(rest(pieceOf(slot)));
    return parts(lastBar + 1, events);
  };

  const around = new Map<string, Pitch[]>();
  const poolFor = (chordNote: Pitch, bar: number): Pitch[] => {
    // the notes depend on the key of the bar when the cantus firmus modulates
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
  const consonantWithAll = (pitch: Pitch, chord: Chord): boolean =>
    chord.every((against, voice) => {
      if (voice === active) return true;
      const interval = intervalBetween(pitch, against);
      const fourth = interval.quality === 'perfect' && ((interval.number - 1) % 7) + 1 === 4;
      return isConsonance(interval) || (fourth && active !== lowest && voice !== lowest);
    });
  const previousPitch = (): Pitch | undefined => line.at(-1)?.pitch;

  /** The notes to try in a free slot, the likely ones first. */
  const freeNotes = (slot: number): Slot[] => {
    const bar = slotBar[slot] as number;
    const chord = chords[bar] as Chord;
    const own = chord[active] as Pitch;
    const before = previousPitch();
    let pool = poolFor(own, bar);
    if (species === 5) {
      // a struck downbeat and a minim are consonant with every voice; a quaver (the second of a pair, and the note after the pair) moves by step
      if (slot === (barStart[bar] as number) || (slotUnits[slot] as number) >= 4) pool = pool.filter((p) => consonantWithAll(p, chord));
      const secondQuaver = slotUnits[slot] === 1 && slot > 0 && slotUnits[slot - 1] === 1 && slotBar[slot - 1] === bar && slotUnits.slice(barStart[bar], slot).reduce((a, b) => a + b, 0) % 2 === 1;
      const afterPair = slot > 1 && slotUnits[slot - 1] === 1 && slotUnits[slot - 2] === 1 && slotBar[slot - 2] === bar;
      if ((secondQuaver || afterPair) && before) pool = pool.filter((p) => intervalBetween(before, p).number === 2);
    }
    const ordered: Slot[] = random
      .weightedOrder(pool, (candidate) => {
        let weight = consonantWithAll(candidate, chord) ? 4 : 1;
        if (before) {
          const melodic = intervalBetween(before, candidate).number;
          weight *= melodic === 1 ? 0.15 : melodic === 2 ? 8 : melodic === 3 ? 3 : melodic >= 4 ? 0.4 : 1;
        }
        if (comparePitch(candidate, own) === 0) weight *= 0.3;
        return weight;
      })
      .map((pitch) => ({ pitch }));
    return ordered;
  };

  /** Fourth species: how much a chord is preferred for taking the note before over the barline, a suspension above all. */
  const tieWeight = (held: Pitch, chord: Chord): number => {
    if (consonantWithAll(held, chord)) return 10;
    const own = chord[active] as Pitch;
    return held.octave * 7 + held.step - (own.octave * 7 + own.step) === 1 ? 40 : 1;
  };

  let nodes = 0;
  const deadEnds = new Set<string>();
  const key = (): string =>
    `${line.length}|${chords.slice(-2).map((chord) => chord.map(formatPitch).join('/')).join(' ')}|${line.slice(-3).map((s) => (s.pitch ? formatPitch(s.pitch) + (s.tied ? '~' : '') : 'r')).join(' ')}`;

  /** Counts one rule check against the budget; false once the budget or the time is used up. */
  const spend = (): boolean => {
    if (++nodes > limit) return false;
    if (deadline !== undefined && nodes % 32 === 0 && Date.now() > deadline) {
      nodes = limit + 1;
      return false;
    }
    return true;
  };

  const acceptable = (): boolean => {
    if (!spend()) return false;
    const slot = line.length - 1;
    const ok = (v: Violation) => v.severity === 'remark' || (!strict && v.severity === 'suggestion');
    if (slot === total - 1) {
      const found = checkExercise(build(), 'tonal');
      return !hasErrors(found) && (!strict || !hasSuggestions(found));
    }
    return tonalMultiSpeciesPrefix(shape, slot)(build()).every(ok);
  };

  function place(entry: Slot, tieBefore: boolean): boolean {
    const held = tieBefore ? line.at(-1) : undefined;
    if (held) line[line.length - 1] = { ...held, tied: true };
    line.push(entry);
    if (acceptable() && extend()) return true;
    line.pop();
    if (held) line[line.length - 1] = held;
    return false;
  }

  function fillSlot(): boolean {
    const slot = line.length;
    const bar = slotBar[slot] as number;
    if (slot === 0 && withRest) return place({ pitch: undefined }, false);
    const own = (chords[bar] as Chord)[active] as Pitch;
    if (slot - (barStart[bar] as number) === chordSlot(bar)) return place({ pitch: own }, false);
    // fourth species: the note before is held over the barline when it can be; otherwise the syncopation is interrupted by a new note
    const before = previousPitch();
    if (species === 4 && before && bar < bars - 1 && place({ pitch: before }, true)) return true;
    return freeNotes(slot).some((entry) => !(species === 4 && before && comparePitch(entry.pitch as Pitch, before) === 0) && place(entry, false));
  }

  function extend(): boolean {
    const slot = line.length;
    if (slot === total) return true;
    if (nodes > limit) return false;
    const bar = slotBar[slot] as number;
    if (slot !== barStart[bar]) return fillSlot();
    const state = key();
    if (deadEnds.has(state)) return false;
    // a new bar: its chord first, then its notes
    const previous = chords.at(-1);
    const before = species === 4 && bar < bars - 1 ? previousPitch() : undefined;
    const ordered = random.weightedOrder(lists[bar] ?? [], (chord) => chordWeight(previous, chord, bar, bars, cantusVoice, true) * (before ? tieWeight(before, chord) : 1));
    let tried = 0;
    for (const chord of ordered) {
      if (!spend()) break;
      chords.push(chord);
      if (chordRules(chordsSoFar()).every((v) => v.severity !== 'error')) {
        if (fillSlot()) return true;
        tried++;
      }
      chords.pop();
      if (tried >= CHORDS_PER_NODE || nodes > limit) break;
    }
    if (nodes <= limit) deadEnds.add(state);
    return false;
  }

  return extend() ? build() : undefined;
}

/**
 * The tonal solution. The fast search stops at the first result without errors (it is the question the app asks before it offers a
 * cantus firmus); the other one looks for a result without suggestions, then for the one with the fewest.
 */
function solveTonal(options: MultiSpeciesSolveOptions, fast: boolean): Solution | undefined {
  const { cantus, voices, cantusVoice, species, seed = 0, deadline } = options;
  if (!tonalMultiSpeciesSupported(species)) throw new RangeError(`The tonal setting has no species ${species} in more than two voices yet`);
  const given = tonalChordLists(cantus, voices, cantusVoice);
  if (given.lists.some((list) => list.length === 0)) return undefined;
  const bars = cantusNotesOf(cantus).length;
  const random = seededRandom(seed);
  let best: Exercise | undefined;
  let bestCount = Number.POSITIVE_INFINITY;
  let found = 0;
  const attempts = fast ? FAST_ATTEMPTS : STRICT_ATTEMPTS + QUALITY_ATTEMPTS;
  for (let attempt = 0; attempt < attempts && found < TONAL_FILLINGS; attempt++) {
    if (deadline !== undefined && Date.now() > deadline) break;
    const strict = !fast && attempt < STRICT_ATTEMPTS;
    // species 2, 3 and 4 open with a rest; a florid line should, but may not
    const withRest = species !== 5 || attempt % 4 !== 3;
    const layout =
      species === 5
        ? floridLayout(bars, random, fast ? attempt % 3 !== 2 : attempt >= attempts - 4, withRest)
        : Array.from({ length: bars }, (_b, bar) => (bar === bars - 1 ? [8] : Array.from({ length: SLOTS[species] as number }, () => 8 / (SLOTS[species] as number))));
    const built = searchTonal(options, given, layout, withRest, strict, fast ? FAST_NODES : strict ? STRICT_NODES : QUALITY_NODES, random, deadline);
    if (!built) continue;
    const count = checkExercise(built, 'tonal').filter((v) => v.severity === 'suggestion').length;
    if (count === 0) return { exercise: built, strict: true };
    if (fast) return { exercise: built, strict: false };
    found++;
    if (count < bestCount) {
      best = built;
      bestCount = count;
    }
  }
  return best ? { exercise: best, strict: false } : undefined;
}
