/**
 * The slow things the exercise screen asks of the generator and the solvers, as plain data in and out, so the app can
 * run them in a Web Worker (the page stays alive and can show a loader) and the tests can run them directly.
 * Nothing here knows about the page.
 */
import { placeCantus, seededRandom, type Exercise, type Metre, type Species, type Tonality } from '../core';
import { GenerationError, generateCantusFirmus } from './cantusFirmus';
import type { Solution } from './solver';
import { solveSpecies1 } from './solver';
import { solveSpecies2, solveSpecies3, solveSpecies4 } from './solver2';
import { solveSpecies5 } from './solver5';
import { hasMultiSolution, solveMulti } from './solverMulti';
import { famousHarmonyMelodies, famousMeasuredMelodies, generateHarmonyMelody, generateMeasuredMelody, harmonizable, solveHarmony, type HarmonyMelody, type HarmonySolution } from './harmony';
import { hasMultiSpeciesSolution, solveMultiSpecies } from './solverMultiSpecies';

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
export function generateCantus(tonality: Tonality, length: number, seed: number): Exercise {
  try {
    return generateCantusFirmus({ tonality, length, seed });
  } catch (error) {
    if (error instanceof GenerationError) return generateCantusFirmus({ tonality, length, seed: seed + 1 });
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

/** True when the cantus firmus can be completed in this layout, species and active voice (always so with two voices). */
export function completable(cantus: Exercise, layout: VoiceLayout & ExerciseKind): boolean {
  const { voices, cantusVoice, species, active } = layout;
  if (voices === 2) return true;
  const deadline = Date.now() + CHECK_SECONDS * 1000;
  cantus = placeCantus(cantus, voices, cantusVoice); // the solver keeps every voice in its range, so where the cantus firmus lies matters
  // the skeleton in semibreves decides for the first species; after it the species has to be writable over the chords as well,
  // which is what the solver's fast search does (it is the same search a solution falls back to, so a solution always exists)
  if (species === 1) return hasMultiSolution({ cantus, voices, cantusVoice, deadline });
  return hasMultiSpeciesSolution({ cantus, voices, cantusVoice, active, species, deadline });
}

/** Every generated cantus firmus can be completed in two voices; with more voices some cannot, so those are skipped. */
export function newCantus(job: CantusJob): Exercise {
  const { tonality, length, seed } = job;
  let cantus = generateCantus(tonality, length, seed);
  for (let attempt = 1; attempt < MULTI_ATTEMPTS && !completable(cantus, job); attempt++) {
    cantus = generateCantus(tonality, length, seed + 17 * attempt);
  }
  return cantus;
}

/** A solution of the exercise, or undefined when the solver finds none. */
export function solutionFor({ cantus, voices, cantusVoice, species, active, seed }: SolutionJob): Solution | undefined {
  if (voices !== 2) {
    if (species !== 1) return solveMultiSpecies({ cantus, voices, cantusVoice, active, species, seed });
    return solveMulti({ cantus, voices, cantusVoice, seed });
  }
  const options = { cantus, position: cantusVoice === 1 ? ('above' as const) : ('below' as const), seed };
  return { 1: solveSpecies1, 2: solveSpecies2, 3: solveSpecies3, 4: solveSpecies4, 5: solveSpecies5 }[species](options);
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
      return solveHarmony({ melody: job.melody, seed: job.seed, deadline: Date.now() + 20_000 });
  }
}

/** Work that is quick enough to do on the page itself, without a worker. */
export function isQuick(job: Job): boolean {
  return 'voices' in job && job.voices === 2 && job.kind !== 'solution';
}
