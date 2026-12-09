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
import { tonalMultiSpeciesPrefix, tonalMultiSpeciesSupported } from '../rules/tonal/multiSpecies';
import { cantusNotesOf, diatonicCandidates, type Solution } from './solver';
import { solveMulti } from './solverMulti';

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
const REACH = 5;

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
      for (const candidate of diatonicCandidates(cantus, pitch, position, bar === bars - 2)) {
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
  return exercise({ tonality: skeleton.tonality, voices: voicesBuilt, source: skeleton.source });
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
/** Fillings of the free downbeats tried over one skeleton (tonal, interrupted syncopations). */
const VARIANTS = 12;

/**
 * Fourth species: the active voice is written from the chords themselves. Its weak half is the note of the chord
 * of the bar, and it is tied over the barline, so the next downbeat repeats it. The chord search is told that
 * the held note must be consonant with the other voices of the next bar, or else be resolved by a step down onto
 * the note of that bar (a dissonant syncope). The first bar opens with a minim rest; the last bar is a semibreve.
 */
function solveSyncopated({ cantus, voices, cantusVoice, active, seed = 0, style }: MultiSpeciesSolveOptions, deadline?: number, fast = false): Solution | undefined {
  const tonal = style === 'tonal';
  const bars = cantusNotesOf(cantus).length;
  const lowest = voices - 1;
  const others = Array.from({ length: voices }, (_v, voice) => voice).filter((voice) => voice !== active);
  const held = (bar: number, chord: readonly Pitch[], previous: readonly Pitch[] | undefined): boolean => {
    if (bar === 0 || bar === bars - 1 || !previous) return true;
    if (tonal && tritoneWithActive(chord, active)) return false;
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
      // tonal: a seventh is a suspension only when the held voice is the upper one of the pair (7-6), under it only 2-3 and 4-5
      return isConsonance(interval) || (tonal && other < active ? [2, 4] : [2, 4, 7]).includes(((interval.number - 1) % 7) + 1);
    });
    if (!typed) return false;
    const resolution = chord[active] as Pitch;
    return comparePitch(resolution, tied) < 0 && intervalBetween(resolution, tied).number === 2;
  };
  let best: Exercise | undefined;
  let clean = 0;
  // tonal: the chords that let every bar be tied are few; when none is found the bars where the held note cannot be used are written without the tie
  // (the syncopation is interrupted, which the tonal rules accept as a remark: the downbeat is a new consonant note)
  const passes = tonal ? [true, false] : [true];
  const perPass = tonal ? (fast ? 2 : 3) : SYNCOPATED_SKELETONS;
  for (const strictTies of passes) {
    for (let attempt = 0; attempt < (strictTies ? perPass : fast ? 4 : SYNCOPATED_SKELETONS); attempt++) {
      if (deadline !== undefined && Date.now() > deadline) break;
      // fast: the first skeleton without errors that the held notes allow (the seed is changed at each attempt); otherwise the good ones
      const skeleton = solveMulti({
        cantus,
        voices,
        cantusVoice,
        seed: seed * 31 + attempt,
        ...(strictTies ? { accept: held } : { accept: (_bar: number, chord: readonly Pitch[]) => !tritoneWithActive(chord, active) }),
        ...(tonal ? { style: 'tonal' as const } : {}),
        ...(fast ? { errorsOnly: true } : { relaxed: true }),
        ...(deadline !== undefined ? { deadline } : {}),
      });
      if (!skeleton) continue;
      const chords = Array.from({ length: bars }, (_b, bar) => skeleton.exercise.voices.map((voice) => pitchesAt(voice, bar) as Pitch));
      // the free downbeats of an interrupted syncopation are chosen at random among the best, so a few fillings of the same skeleton are tried
      // a bar is tied into when the held note is allowed there (always, in the modal setting, where the skeleton was searched with that condition)
      const tied = chords.map((chord, bar) => bar >= 1 && bar <= bars - 2 && held(bar, chord as Pitch[], chords[bar - 1] as Pitch[]));
      const tiedInto = (bar: number): boolean => tied[bar] === true;
      const tiedAll = tied.slice(1, bars - 1).every(Boolean);
      const chooser = tonal ? seededRandom(seed * 17 + attempt * 3 + (strictTies ? 0 : 1)) : undefined;
      for (let variant = 0; variant < (tiedAll ? 1 : VARIANTS); variant++) {
        const minim = duration(1, 2);
        const events: VoiceEvent[] = [rest(minim)];
        for (let bar = 0; bar < bars - 1; bar++) {
          if (bar > 0) {
            const before = chords[bar - 1] as Pitch[];
            events.push(note(tiedInto(bar) ? (before[active] as Pitch) : newDownbeat(skeleton.exercise, cantus, active, chords, bar, variant === 0 ? undefined : chooser), minim));
          }
          events.push(note((chords[bar] as Pitch[])[active] as Pitch, minim, tiedInto(bar + 1)));
        }
        events.push(note((chords[bars - 1] as Pitch[])[active] as Pitch, (cantusNotesOf(cantus)[bars - 1] as Note).duration));
        const built = exercise({
          tonality: skeleton.exercise.tonality,
          voices: skeleton.exercise.voices.map((voice, index) => (index === active ? counterpoint(4, events) : voice.role === 'cantusFirmus' ? cantusFirmus(voice.events) : voice)),
          source: skeleton.exercise.source,
        });
        const found = checkExercise(built, tonal ? 'tonal' : 'modal');
        if (found.some((v) => v.severity === 'error')) continue;
        if (!found.some((v) => v.severity === 'suggestion')) return { exercise: built, strict: true };
        best ??= built;
        if (fast || ++clean >= 3) return { exercise: best, strict: false }; // a few skeletons without errors are enough to look for one without suggestions
      }
    }
  }
  return best ? { exercise: best, strict: false } : undefined;
}

/**
 * The downbeat of a bar whose syncopation is interrupted (tonal): a note consonant with every other voice of the bar, as near as possible
 * to the weak half before it (by step if it can), and not the note of the bar's own chord unless nothing else fits.
 */
function newDownbeat(skeleton: Exercise, cantus: Exercise, active: number, chords: readonly (readonly Pitch[])[], bar: number, random?: Random): Pitch {
  const before = (chords[bar - 1] as Pitch[])[active] as Pitch;
  const own = (chords[bar] as Pitch[])[active] as Pitch;
  const lowest = skeleton.voices.length - 1;
  const others = skeleton.voices.map((_v, index) => index).filter((index) => index !== active);
  const fits = (pitch: Pitch): boolean =>
    others.every((other) => {
      const interval = intervalBetween(pitch, (chords[bar] as Pitch[])[other] as Pitch);
      const fourth = interval.quality === 'perfect' && ((interval.number - 1) % 7) + 1 === 4;
      return isConsonance(interval) || (fourth && active !== lowest && other !== lowest);
    });
  const index = (pitch: Pitch) => pitch.octave * 7 + pitch.step;
  const found = new Map<string, Pitch>();
  for (const position of ['above', 'below'] as const) {
    for (const candidate of diatonicCandidates(cantus, before, position, false, 'tonal')) found.set(formatPitch(candidate), candidate);
  }
  // minor: never the raised sixth or seventh (they have to be led to the tonic, which a free note of the line cannot promise)
  const raised = (pitch: Pitch) => [...found.values()].some((other) => other.step === pitch.step && other.octave === pitch.octave && other.alter < pitch.alter);
  for (const [name, pitch] of [...found]) if (raised(pitch)) found.delete(name);
  // a perfect interval on the new downbeat must not make parallels, antiparallels or hidden perfects with the weak half before it
  const sign = (a: Pitch, b: Pitch) => Math.sign(index(b) - index(a));
  const clean = (pitch: Pitch) =>
    others.every((other) => {
      const kind = perfectKind(intervalBetween(pitch, (chords[bar] as Pitch[])[other] as Pitch));
      if (kind === undefined) return true;
      const was = (chords[bar - 1] as Pitch[])[other] as Pitch;
      const now = (chords[bar] as Pitch[])[other] as Pitch;
      const mine = sign(before, pitch);
      const theirs = sign(was, now);
      const oblique = mine === 0 || theirs === 0;
      if (oblique) return true;
      return mine !== theirs && perfectKind(intervalBetween(before, was)) === undefined;
    });
  const reachable = [...found.values()].filter((pitch) => fits(pitch) && Math.abs(index(pitch) - index(before)) <= REACH && others.every((other) => comparePitch(pitch, (chords[bar] as Pitch[])[other] as Pitch) !== 0));
  // no wide leap from the new note to the note of the bar's chord
  const near = reachable.filter((pitch) => Math.abs(index(pitch) - index(own)) <= 4);
  const pool = near.length > 0 ? near : reachable;
  const options = pool.filter(clean).length > 0 ? pool.filter(clean) : pool;
  // not the highest or lowest note of the line again (a repeated high point is an error in the top voice)
  const line = chords.map((chord) => index(chord[active] as Pitch));
  const [low, high] = [Math.min(...line), Math.max(...line)];
  const cost = (pitch: Pitch) => Math.abs(index(pitch) - index(before)) + (comparePitch(pitch, own) === 0 ? 3 : 0) + (index(pitch) >= high || index(pitch) <= low ? 6 : 0);
  const ranked = options.sort((a, b) => cost(a) - cost(b));
  return ranked[random ? random.int(Math.min(3, ranked.length)) : 0] ?? own;
}

// ---------------------------------------------------------------- tonal setting

/** Skeletons tried (each one is a search of its own); the fast search stops at the first filling without errors. */
const TONAL_SKELETONS = 4;
const TONAL_FAST_SKELETONS = 12;
/** Fillings without errors compared for the one with the fewest suggestions. */
const TONAL_FILLINGS = 6;
/** Nodes of one search of the active voice (the strict one is short: it has few solutions and gives up quickly). */
const TONAL_STRICT_NODES = 1500;
const TONAL_NODES = 6000;
const FLORID_STRICT_NODES = 600;
const FLORID_NODES = 1500;
const FLORID_FAST_NODES = 400;
/** Complete lines checked in full per search (the full check is the slow one; a skeleton that fails it fails it for every filling). */
const TONAL_FULL_CHECKS = 25;
/** Slots per bar of the active voice, by species (the bar before the last: the last of them is the cadence note). */
const SLOTS: Readonly<Record<number, number>> = { 2: 2, 3: 4 };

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
function floridLayout(bars: number, random: Random, plain: boolean, withRest: boolean): number[][] {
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

/** The active voice's chord note makes a tritone with another voice (the diminished 6 chord): in species 3 the crotchets around it could not be written correctly, so the skeleton avoids it. */
function tritoneWithActive(chord: readonly Pitch[], active: number): boolean {
  const own = chord[active] as Pitch;
  return chord.some((pitch, voice) => {
    if (voice === active) return false;
    const interval = intervalBetween(own, pitch);
    const simple = ((interval.number - 1) % 7) + 1;
    return (simple === 4 && interval.quality === 'augmented') || (simple === 5 && interval.quality === 'diminished');
  });
}

/**
 * The tonal solution: the skeleton in semibreves is written by `solveMulti` with the tonal rules (the chord of each bar, which
 * the active voice keeps on its downbeat, in the penultimate bar on its last note and, after an opening rest, on its second note),
 * then the free notes of the active voice are searched bar by bar with the prefix rules of the tonal species. The result is accepted
 * only if the whole tonal rule book finds no errors (and, in the strict search, no suggestions). The fast search stops at the first
 * result without errors.
 */
function solveTonal(options: MultiSpeciesSolveOptions, fast: boolean): Solution | undefined {
  const { cantus, voices, cantusVoice, active, species, seed = 0, deadline } = options;
  if (!tonalMultiSpeciesSupported(species)) throw new RangeError(`The tonal setting has no species ${species} in more than two voices yet`);
  if (species === 4) return solveSyncopated(options, deadline, fast);
  const random = seededRandom(seed);
  const restFirst = random.next() < 0.5;
  let best: Exercise | undefined;
  let bestCount = Number.POSITIVE_INFINITY;
  let misses = 0;
  const attempts = fast ? TONAL_FAST_SKELETONS : TONAL_SKELETONS;
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (deadline !== undefined && Date.now() > deadline) break;
    const skeleton = solveMulti({
      cantus,
      voices,
      cantusVoice,
      seed: seed * 31 + attempt,
      style: 'tonal',
      ...(species === 3 || species === 5 ? { accept: (_bar: number, chord: readonly Pitch[]) => !tritoneWithActive(chord, active) } : {}),
      ...(fast ? { errorsOnly: true } : { relaxed: true }),
      ...(deadline !== undefined ? { deadline } : {}),
    });
    if (!skeleton) {
      // the skeleton search is exhaustive: when it finds none twice, the cantus firmus cannot be completed in this arrangement (the fast search is the question the app asks, so it must not spend its whole budget on a no)
      if (fast && ++misses >= 2) break;
      continue;
    }
    // a filling without suggestions if the search finds one, otherwise the best of a few without errors
    const plan = fast ? (species === 5 ? [false, false, false] : [false]) : [true, true, ...Array.from({ length: TONAL_FILLINGS }, () => false)];
    for (const [round, strict] of plan.entries()) {
      // species 5: a rest at the start only in the quality search; the fast search and the later skeletons use the plain figures
      const withRest = (round % 2 === 0) === restFirst && !(species === 5 && fast);
      const bars = (skeleton.exercise.voices.find((voice) => voice.role === 'cantusFirmus') as Voice).events.length;
      const layout = species === 5 ? floridLayout(bars, random, fast || round >= 4, withRest) : Array.from({ length: bars }, (_b, bar) => (bar === bars - 1 ? [8] : Array.from({ length: SLOTS[species] as number }, () => 8 / (SLOTS[species] as number))));
      const built = fillTonal(skeleton.exercise, active, species, withRest, strict, random, layout, deadline, fast);
      if (!built) continue;
      const found = checkExercise(built, 'tonal');
      if (hasErrors(found)) continue;
      const count = found.filter((v) => v.severity === 'suggestion').length;
      if (count === 0) return { exercise: built, strict: true };
      if (fast) return { exercise: built, strict: false };
      if (count < bestCount) {
        best = built;
        bestCount = count;
      }
    }
    if (best) break; // a skeleton gave a filling without errors: the extra skeletons are not worth the time
  }
  return best ? { exercise: best, strict: false } : undefined;
}

/**
 * The active voice over a skeleton, or undefined: the chord notes of the skeleton are kept, the other notes are searched depth first
 * (steps first, notes that are consonant with every voice first) against the prefix rules of the tonal species.
 */
function fillTonal(skeleton: Exercise, active: number, species: Exclude<Species, 1>, withRest: boolean, strict: boolean, random: Random, layout: readonly (readonly number[])[], deadline?: number, fast = false): Exercise | undefined {
  const shape = { species, active } as const;
  const cantusLine = skeleton.voices.find((voice) => voice.role === 'cantusFirmus') as Voice;
  const bars = cantusLine.events.length;
  const unit = (cantusLine.events[0] as Note).duration;
  // the slots of the line, one per note (or opening rest): the bar each is in, its length in eighths, where its bar starts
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
  const chords = (skeleton.voices[active] as Voice).events.map((event) => (event.kind === 'note' ? event.pitch : undefined));
  const others = skeleton.voices.map((_v, index) => index).filter((index) => index !== active);
  const barOf = (slot: number) => slotBar[Math.min(slot, total - 1)] as number;
  /** The slot of a bar that holds the chord note of the skeleton. */
  const chordSlot = (bar: number) => (bar === bars - 1 ? 0 : bar === 0 && withRest ? 1 : bar === bars - 2 ? (layout[bar] as readonly number[]).length - 1 : 0);
  const fixed = (slot: number): Pitch | undefined | 'free' => {
    const bar = barOf(slot);
    if (slot === 0 && withRest) return undefined;
    return slot - (barStart[bar] as number) === chordSlot(bar) ? (chords[bar] as Pitch) : 'free';
  };
  const lowest = skeleton.voices.length - 1;

  const build = (line: readonly (Pitch | undefined)[]): Exercise => {
    const lastBar = barOf(line.length - 1);
    const events: VoiceEvent[] = line.map((pitch, slot) => {
      if (barOf(slot) === bars - 1) return note(pitch as Pitch, unit);
      return pitch === undefined ? rest(pieceOf(slot)) : note(pitch, pieceOf(slot));
    });
    for (let slot = line.length; lastBar < bars - 1 && barOf(slot) === lastBar; slot++) events.push(rest(pieceOf(slot)));
    return exercise({
      tonality: skeleton.tonality,
      voices: skeleton.voices.map((voice, index) => {
        if (index === active) return counterpoint(species, events);
        const part = voice.events.slice(0, lastBar + 1);
        return voice.role === 'cantusFirmus' ? cantusFirmus(part) : counterpoint(1, part);
      }),
      source: skeleton.source,
    });
  };

  const options = chords.map((chord) => {
    if (!chord) return [] as Pitch[];
    const found = new Map<string, Pitch>();
    for (const position of ['above', 'below'] as const) {
      for (const candidate of diatonicCandidates(skeleton as Exercise, chord, position, false, 'tonal')) {
        if (Math.abs(candidate.octave * 7 + candidate.step - (chord.octave * 7 + chord.step)) <= REACH) found.set(formatPitch(candidate), candidate);
      }
    }
    return [...found.values()];
  });

  const consonantWithAll = (pitch: Pitch, bar: number): boolean =>
    others.every((other) => {
      const against = pitchesAt(skeleton.voices[other] as Voice, bar);
      if (!against) return false;
      const interval = intervalBetween(pitch, against);
      const fourth = interval.quality === 'perfect' && ((interval.number - 1) % 7) + 1 === 4;
      return isConsonance(interval) || (fourth && active !== lowest && other !== lowest);
    });

  const order = (pool: readonly Pitch[], bar: number, previous: Pitch | undefined, chord: Pitch): Pitch[] =>
    random.weightedOrder(pool, (candidate) => {
      let weight = consonantWithAll(candidate, bar) ? 4 : 1;
      if (previous) {
        const melodic = intervalBetween(previous, candidate).number;
        weight *= melodic === 1 ? 0.15 : melodic === 2 ? 8 : melodic === 3 ? 3 : melodic >= 4 ? 0.4 : 1;
      }
      if (comparePitch(candidate, chord) === 0) weight *= 0.3;
      return weight;
    });

  const line: (Pitch | undefined)[] = [];
  let nodes = 0;
  let full = 0;
  // species 5 has many more candidates per node (the prefix rules are the slow part), so its searches are shorter and the next layout is tried sooner
  const limit = species === 5 ? (strict ? FLORID_STRICT_NODES : fast ? FLORID_FAST_NODES : FLORID_NODES) : strict ? TONAL_STRICT_NODES : TONAL_NODES;
  const acceptable = (candidate: Exercise): boolean =>
    tonalMultiSpeciesPrefix(shape, line.length - 1)(candidate).every((v) => v.severity === 'remark' || (!strict && v.severity === 'suggestion'));

  function extend(): boolean {
    const slot = line.length;
    if (++nodes > limit || full > TONAL_FULL_CHECKS) return false;
    if (deadline !== undefined && nodes % 64 === 0 && Date.now() > deadline) return false;
    const bar = barOf(slot);
    const last = slot === total - 1;
    const given = fixed(slot);
    let candidates = options[bar] ?? [];
    if (species === 5 && given === 'free') {
      const previousPitch = [...line].reverse().find((p) => p !== undefined);
      // a struck downbeat and a minim are consonant with every voice; a quaver (the second of a pair, and the note after the pair) moves by step
      if (slot === (barStart[bar] as number) || (slotUnits[slot] as number) >= 4) candidates = candidates.filter((p) => consonantWithAll(p, bar));
      const secondQuaver = slotUnits[slot] === 1 && slot > 0 && slotUnits[slot - 1] === 1 && slotBar[slot - 1] === bar && (slotUnits.slice(barStart[bar], slot).reduce((a, b) => a + b, 0) % 2 === 1);
      const afterPair = slot > 1 && slotUnits[slot - 1] === 1 && slotUnits[slot - 2] === 1 && slotBar[slot - 2] === bar;
      if ((secondQuaver || afterPair) && previousPitch) candidates = candidates.filter((p) => intervalBetween(previousPitch, p).number === 2);
    }
    const pool: readonly (Pitch | undefined)[] = given === 'free' ? order(candidates, bar, [...line].reverse().find((p) => p !== undefined), chords[bar] as Pitch) : [given];
    for (const pitch of pool) {
      line.push(pitch);
      const candidate = build(line);
      let ok: boolean;
      if (last) {
        full++;
        const found = checkExercise(candidate, 'tonal');
        ok = !hasErrors(found) && (!strict || !hasSuggestions(found));
      } else {
        ok = acceptable(candidate) && extend();
      }
      if (ok) return true;
      line.pop();
    }
    return false;
  }

  return extend() ? build(line) : undefined;
}
