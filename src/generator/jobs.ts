/**
 * The slow things the exercise screen asks of the generator and the solvers, as plain data in and out, so the app can
 * run them in a Web Worker (the page stays alive and can show a loader) and the tests can run them directly.
 * Nothing here knows about the page.
 */
import { asKey, placeCantus, seededRandom, type Exercise, type Metre, type Species, type Tonality } from '../core';
import { DEFAULT_STYLE, type CounterpointStyle } from '../rules/style';
import { GenerationError, generateCantusFirmus } from './cantusFirmus';
import type { Solution } from './solver';
import { cantusNotesOf, hasSpecies1Solution, solveSpecies1 } from './solver';
import { hasSpecies5Solution } from './solver5';
import { hasSpecies2Solution, hasSpecies3Solution, hasSpecies4Solution, solveSpecies2, solveSpecies3, solveSpecies4 } from './solver2';
import { solveSpecies5 } from './solver5';
import { hasMultiSolution, solveMulti } from './solverMulti';
import { famousHarmonyMelodies, famousMeasuredMelodies, generateHarmonyMelody, generateMeasuredMelody, harmonizable, solveHarmony, type HarmonyMelody, type HarmonySolution } from './harmony';
import { fastSolution, hasMultiSpeciesSolution, solveMultiSpecies } from './solverMultiSpecies';
import { raisedLeadingTone } from '../rules/cantusFirmus';
import { tonalMultiSpeciesSupported } from '../rules/tonal/multiSpecies';
import { hasMixedSolution, solveMixed, type MovingVoice } from './solverMixed';
import { storedCantus, storedSolution } from './mixedBank';

/** Where the cantus firmus is and how many voices there are (the part of an editor arrangement that decides what can be solved). */
export interface VoiceLayout {
  readonly voices: 2 | 3 | 4;
  /** 0 = highest voice. With two voices: 1 when the counterpoint is above, 0 when it is below. */
  readonly cantusVoice: number;
}

/** What the exercise will be (with more than two voices, which cantus firmi can be completed depends on it). */
export interface ExerciseKind {
  readonly species: Species;
  /** With more than two voices and a species after the first: the voice that moves in the species. */
  readonly active: number;
  /** The rules to follow; absent = modal (Fux). */
  readonly style?: CounterpointStyle;
  /** Tonal: the cantus firmus makes an excursion to a related key (needs 10 notes or more); absent = one key. */
  readonly modulate?: boolean;
  /** Tonal mixed species: the species of every voice (1 for the cantus firmus and the voices in semibreves). */
  readonly mixed?: readonly Species[];
}

export interface CantusJob extends VoiceLayout, ExerciseKind {
  readonly kind: 'cantus';
  readonly tonality: Tonality;
  readonly length: number;
  readonly seed: number;
}

export interface CompletableJob extends VoiceLayout, ExerciseKind {
  readonly kind: 'completable';
  readonly cantus: Exercise;
}

export interface SolutionJob extends VoiceLayout, ExerciseKind {
  readonly kind: 'solution';
  readonly cantus: Exercise;
  readonly seed: number;
}

/** A melody for the harmony exercise that can be harmonized: a generated one in the tonality, or a famous one (in its own key). */
export interface HarmonyMelodyJob {
  readonly kind: 'harmonyMelody';
  readonly tonality: Tonality;
  /** 0 = soprano ... 3 = bass. */
  readonly voice: number;
  readonly seed: number;
  /** Try a famous melody first (never the one named in `avoid`, the `work` of its source). */
  readonly famous: boolean;
  readonly avoid?: string;
  /** With a metre the melody has real measures (one chord per beat, 4/4 or 3/4, maybe an upbeat); without, one note per bar as in the first version. */
  readonly metre?: Metre;
}

export interface HarmonySolutionJob {
  readonly kind: 'harmonySolution';
  readonly melody: HarmonyMelody;
  readonly seed: number;
}

export type HarmonyJob = HarmonyMelodyJob | HarmonySolutionJob;
export type Job = CantusJob | CompletableJob | SolutionJob | HarmonyJob;

export interface JobResults {
  readonly cantus: Exercise;
  readonly completable: boolean;
  readonly solution: Solution | undefined;
  readonly harmonyMelody: HarmonyMelody | undefined;
  readonly harmonySolution: HarmonySolution | undefined;
}

export type ResultOf<J extends Job> = JobResults[J['kind']];

/** A cantus firmus for this tonality and length; the next seed if the first one cannot be generated. */
export function generateCantus(tonality: Tonality, length: number, seed: number, style: CounterpointStyle = DEFAULT_STYLE, modulate = false): Exercise {
  try {
    return generateCantusFirmus({ tonality, length, seed, style, ...(modulate ? { modulate } : {}) });
  } catch (error) {
    if (error instanceof GenerationError) return generateCantusFirmus({ tonality, length, seed: seed + 1, style, ...(modulate ? { modulate } : {}) });
    throw error;
  }
}

/**
 * Seeds tried to find a cantus firmus that can be completed to three or four voices. With four voices and the cantus firmus in
 * the bass only one in five or six can be (it depends on the mode), so there are many tries; each check is quick, and one that
 * is not (`CHECK_SECONDS`) counts as a failure.
 */
const MULTI_ATTEMPTS = 80;
const CHECK_SECONDS = 20;
/**
 * If none of the first attempts passed (a slow device: every check ran into its limit, which counts as a failure), a few more are
 * made with a much longer limit, so that a cantus firmus that cannot be completed is never offered while one that can exists.
 */
const SLOW_ATTEMPTS = 20;
const SLOW_CHECK_SECONDS = 120;

/**
 * Tonal minor, species 2 and 3 with the counterpoint above a cantus firmus that ends 2-1: the cadence needs the leading tone on the
 * weak half of the penultimate bar, which only a perfect downbeat (the octave or the fifth over the second degree) can reach, and the
 * rules on perfect intervals leave no way in. Measured on 12 cantus firmi in A and D minor: none could be completed (the search ran
 * 10-40 s to find out), against all of those ending 7-1; species 1, 4 and 5 and the counterpoint below are not affected.
 */
function endsOnSecondDegree(cantus: Exercise): boolean {
  if (asKey(cantus.tonality)?.scale !== 'minor') return false;
  const notes = cantusNotesOf(cantus);
  const penultimate = notes.at(-2)?.pitch;
  const raised = raisedLeadingTone(cantus.tonality);
  return penultimate !== undefined && raised !== undefined && (penultimate.step !== raised.step || penultimate.alter !== raised.alter);
}

/** The voices that move in a mixed exercise. */
function movingOf(mixed: readonly Species[]): MovingVoice[] {
  return mixed.flatMap((species, voice) => (species === 1 ? [] : [{ voice, species: species as MovingVoice['species'] }]));
}

/**
 * Mixed species: each check is short (a cantus firmus that is not solved quickly is dropped for another) and so is the whole search;
 * after it a stored cantus firmus with a known solution is given (`mixedBank.ts`), never one that was not solved.
 */
const MIXED_CHECK_SECONDS = 5;
const MIXED_TOTAL_SECONDS = 25;

/** True when the cantus firmus can be completed in this layout, species and active voice (always so with two voices). */
export function completable(cantus: Exercise, layout: VoiceLayout & ExerciseKind, seconds = CHECK_SECONDS): boolean {
  const { voices, cantusVoice, species, active, style = DEFAULT_STYLE } = layout;
  if (voices === 2) {
    // modal: every generated cantus firmus can be completed; tonal: a first-species solution is checked by the generator, species 2 to 5 here
    const position = cantusVoice === 1 ? 'above' : 'below';
    // a cantus firmus that modulates is not checked by the generator for a counterpoint, so even the first species is searched here
    if (species === 1 && cantus.sections) return hasSpecies1Solution(cantus, position, style);
    if (style === 'tonal' && (species === 2 || species === 3) && position === 'above' && endsOnSecondDegree(cantus)) return false;
    if (style === 'modal' || species === 1) return true;
    return species === 5 ? hasSpecies5Solution(cantus, position, style) : species === 4 ? hasSpecies4Solution(cantus, position, style) : species === 3 ? hasSpecies3Solution(cantus, position, style) : hasSpecies2Solution(cantus, position, style);
  }
  const deadline = Date.now() + seconds * 1000;
  if (layout.mixed) return storedSolution(placeCantus(cantus, voices, cantusVoice), cantusVoice, layout.mixed) !== undefined || hasMixedSolution({ cantus: placeCantus(cantus, voices, cantusVoice), voices, cantusVoice, moving: movingOf(layout.mixed), deadline });
  cantus = placeCantus(cantus, voices, cantusVoice); // the solver keeps every voice in its range, so where the cantus firmus lies matters
  // the skeleton in semibreves decides for the first species; after it the species has to be writable over the chords as well,
  // which is what the solver's fast search does (it is the same search a solution falls back to, so a solution always exists)
  if (species === 1) return hasMultiSolution({ cantus, voices, cantusVoice, deadline, style });
  if (style === 'tonal' && !tonalMultiSpeciesSupported(species)) return false;
  return hasMultiSpeciesSolution({ cantus, voices, cantusVoice, active, species, deadline, ...(style === 'tonal' ? { style } : {}) });
}

/** Every generated cantus firmus can be completed in two voices; with more voices some cannot, so those are skipped. */
export function newCantus(job: CantusJob, check: (cantus: Exercise, layout: VoiceLayout & ExerciseKind, seconds: number) => boolean = completable): Exercise {
  const { tonality, length, seed, style, modulate } = job;
  let cantus = generateCantus(tonality, length, seed, style, modulate);
  if (job.voices === 2 && (style ?? DEFAULT_STYLE) === 'modal') return cantus; // always completable, see `completable`
  if (job.mixed) {
    // short checks on several cantus firmi, up to a total time; then a stored one, which may have another length and never modulates
    const stop = Date.now() + MIXED_TOTAL_SECONDS * 1000;
    let stored: Exercise | undefined;
    for (let attempt = 0; stored === undefined; attempt++) {
      if (attempt > 0) cantus = generateCantus(tonality, length, seed + 17 * attempt, style, modulate);
      if (check(cantus, job, MIXED_CHECK_SECONDS)) return cantus;
      if (Date.now() >= stop) stored = storedCantus(tonality, job.cantusVoice, job.mixed, seed);
    }
    return stored;
  }
  for (let attempt = 0; attempt < MULTI_ATTEMPTS + SLOW_ATTEMPTS; attempt++) {
    const slow = attempt >= MULTI_ATTEMPTS;
    if (attempt > 0) cantus = generateCantus(tonality, length, seed + 17 * attempt, style, modulate);
    if (check(cantus, job, slow ? SLOW_CHECK_SECONDS : CHECK_SECONDS)) return cantus;
  }
  return cantus;
}

/** A solution of the exercise, or undefined when the solver finds none. */
export function solutionFor(job: SolutionJob): Solution | undefined {
  const { cantus, voices, cantusVoice, species, active, seed, style } = job;
  if (voices !== 2) {
    const tonal = style === 'tonal' ? { style } : {};
    if (job.mixed) {
      const stored = storedSolution(placeCantus(cantus, voices, cantusVoice), cantusVoice, job.mixed);
      if (stored) return { exercise: stored, strict: false };
    }
    if (job.mixed) return solveMixed({ cantus: placeCantus(cantus, voices, cantusVoice), voices, cantusVoice, moving: movingOf(job.mixed) });
    if (species !== 1) {
      // the last resort is the very search `completable` ran (seed 0), so a cantus firmus that was offered always gets a solution
      return solveMultiSpecies({ cantus, voices, cantusVoice, active, species, seed, ...tonal }) ?? fastSolution({ cantus, voices, cantusVoice, active, species, ...tonal });
    }
    // the exhaustive round has a step limit, so another seed may fail where the seed `completable` used (0) did not
    return solveMulti({ cantus, voices, cantusVoice, seed, ...(style ? { style } : {}) }) ?? solveMulti({ cantus, voices, cantusVoice, errorsOnly: true, ...(style ? { style } : {}) });
  }
  const solver = { 1: solveSpecies1, 2: solveSpecies2, 3: solveSpecies3, 4: solveSpecies4, 5: solveSpecies5 }[species];
  const options = { cantus, position: cantusVoice === 1 ? ('above' as const) : ('below' as const), ...(style ? { style } : {}) };
  // with a seed that finds nothing, the first seeds are tried: what the generator and `completable` checked was found with those
  return solver({ ...options, seed }) ?? solver({ ...options, seed: 0 }) ?? solver({ ...options, seed: 1 }) ?? solver({ ...options, seed: 2 });
}

const HARMONY_ATTEMPTS = 40;
const HARMONY_CHECK_SECONDS = 8;

/** A melody that can be harmonized, or undefined when none is found (the caller keeps what it has). */
export function newHarmonyMelody({ tonality, voice, seed, famous, avoid, metre }: HarmonyMelodyJob): HarmonyMelody | undefined {
  const check = (melody: HarmonyMelody): boolean => harmonizable(melody, Date.now() + HARMONY_CHECK_SECONDS * 1000);
  if (famous) {
    const random = seededRandom(seed);
    // with real measures a famous melody brings its own metre; without, the first version's one note per bar
    const pool = (metre ? famousMeasuredMelodies(voice) : famousHarmonyMelodies(voice)).filter((melody) => melody.source.kind !== 'published' || melody.source.work !== avoid);
    while (pool.length > 0) {
      const [melody] = pool.splice(random.int(pool.length), 1);
      if (melody && check(melody)) return melody;
    }
  }
  for (let attempt = 0; attempt < HARMONY_ATTEMPTS; attempt++) {
    const made = seed + 31 * attempt;
    const melody = metre ? generateMeasuredMelody(tonality, voice, made, { metre }) : generateHarmonyMelody(tonality, voice, made);
    if (melody && check(melody)) return melody;
  }
  return undefined;
}

export function runJob<J extends Job>(job: J): ResultOf<J>;
export function runJob(job: Job): JobResults[Job['kind']] {
  switch (job.kind) {
    case 'cantus':
      return newCantus(job);
    case 'completable':
      return completable(job.cantus, job);
    case 'solution':
      return solutionFor(job);
    case 'harmonyMelody':
      return newHarmonyMelody(job);
    case 'harmonySolution':
      // the first search (no suggestions if possible) may use up its time; the offer was made with the errors-only search (seed 0), so that is the last resort, with its own time
      return solveHarmony({ melody: job.melody, seed: job.seed, deadline: Date.now() + 20_000 }) ?? solveHarmony({ melody: job.melody, errorsOnly: true, deadline: Date.now() + 20_000 });
  }
}

/** Work that is quick enough to do on the page itself, without a worker. */
export function isQuick(job: Job): boolean {
  // a tonal second to fifth species needs a search to know that the cantus firmus can be completed
  if ('style' in job && job.style === 'tonal' && 'species' in job && job.species !== 1) return false;
  if ('mixed' in job && job.mixed) return false;
  if ('modulate' in job && job.modulate) return false; // a modulating cantus firmus may need several tries and a search
  return 'voices' in job && job.voices === 2 && job.kind !== 'solution';
}
