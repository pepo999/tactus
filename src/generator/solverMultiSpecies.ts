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
  for (let attempt = 0; attempt < SYNCOPATED_SKELETONS; attempt++) {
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
    const line = skeleton.exercise.voices[active] as Voice;
    const chordNotes = line.events.flatMap((event) => (event.kind === 'note' ? [event.pitch] : []));
    const minim = duration(1, 2);
    const events: VoiceEvent[] = [rest(minim)];
    for (let bar = 0; bar < bars - 1; bar++) {
      if (bar > 0) events.push(note(chordNotes[bar - 1] as Pitch, minim)); // the held note
      events.push(note(chordNotes[bar] as Pitch, minim, bar < bars - 2)); // tied over the barline, except into the last bar
    }
    events.push(note(chordNotes[bars - 1] as Pitch, (cantusNotesOf(cantus)[bars - 1] as Note).duration));
    const built = exercise({
      tonality: skeleton.exercise.tonality,
      voices: skeleton.exercise.voices.map((voice, index) => (index === active ? counterpoint(4, events) : voice.role === 'cantusFirmus' ? cantusFirmus(voice.events) : voice)),
      source: skeleton.exercise.source,
    });
    const found = checkExercise(built);
    if (found.some((v) => v.severity === 'error')) continue;
    if (!found.some((v) => v.severity === 'suggestion')) return { exercise: built, strict: true };
    best ??= built;
    if (fast || ++clean >= 3) break; // a few skeletons without errors are enough to look for one without suggestions
  }
  return best ? { exercise: best, strict: false } : undefined;
}
