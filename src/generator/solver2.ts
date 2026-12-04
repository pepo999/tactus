/**
 * Solver for the subdivided species: finds a counterpoint of two minims (second
 * species), four crotchets (third species) or two tied minims (fourth species,
 * syncopation) per cantus firmus note, a semibreve in the last bar, above or
 * below a cantus firmus. It only uses the rules of the
 * species; it never re-implements one.
 */
import {
  cantusFirmus,
  counterpoint,
  duration,
  exercise,
  formatPitch,
  comparePitch,
  intervalBetween,
  motionBetween,
  note,
  rest,
  seededRandom,
  type Exercise,
  type Note,
  type Pitch,
  type Random,
  type VoiceEvent,
} from '../core';
import {
  checkExercise,
  consecutiveImperfectDownbeats,
  consecutiveLeaps,
  downbeatDissonance,
  forbiddenLeap,
  isConsonance,
  isImperfectConsonance,
  leapNotRecoveredSpecies2,
  missedLigature,
  openingInterval,
  perfectBySimilarMotion,
  perfectsOnDownbeats,
  perfectsOnWeakHalves,
  repeatedNote,
  syncopation,
  unisonInMiddleSpecies2,
  voiceCrossing,
  voiceSpacing,
  weakBeatDissonance,
  weakBeatDissonanceSpecies3,
  weakHalfDissonance,
  type Rule,
} from '../rules';
import {
  cantusNotesOf,
  diatonicCandidates,
  type CounterpointPosition,
  type Solution,
  type SolveOptions,
} from './solver';

/** Budget of the strict search (no suggestions); the search without suggestions is exhaustive. */
const STRICT_STEPS_PER_ATTEMPT = 600;
const STRICT_ATTEMPTS = 12;

/** Second-species taste: steps first, thirds next, then leaps; repeated notes and voice crossing last. */
export function melodicPreference(pitch: Pitch, cf: Pitch, previous: Pitch | undefined, previousCf: Pitch | undefined, above: boolean): number {
  let weight = isImperfectConsonance(intervalBetween(pitch, cf)) ? 2 : 1;
  const crossed = above ? comparePitch(pitch, cf) < 0 : comparePitch(pitch, cf) > 0;
  if (crossed) weight *= 0.05;
  if (previous) {
    const melodic = intervalBetween(previous, pitch).number;
    weight *= melodic === 1 ? 0.15 : melodic === 2 ? 8 : melodic === 3 ? 3 : melodic >= 4 ? 0.5 : 1;
    if (previousCf && motionBetween(previous, pitch, previousCf, cf) === 'contraryMotion') weight *= 1.5;
  }
  return weight;
}

/**
 * Rules whose violations on the beginning of a counterpoint can never
 * disappear by adding notes. The weak-beat rule is included, but the last note
 * is ignored until the next one exists (see `search`).
 */
function prefixRules(parts: 2 | 4, syncopated: boolean): readonly Rule[] {
  if (syncopated) {
    return [
      syncopation,
      weakHalfDissonance,
      openingInterval,
      perfectBySimilarMotion,
      perfectsOnWeakHalves,
      unisonInMiddleSpecies2,
      forbiddenLeap,
      repeatedNote,
      leapNotRecoveredSpecies2,
      consecutiveLeaps,
      voiceSpacing,
      voiceCrossing,
      missedLigature,
    ];
  }
  return [
    downbeatDissonance,
    parts === 2 ? weakBeatDissonance : weakBeatDissonanceSpecies3,
    openingInterval,
    perfectBySimilarMotion,
    ...(parts === 2 ? [perfectsOnDownbeats] : []),
    unisonInMiddleSpecies2,
    forbiddenLeap,
    repeatedNote,
    consecutiveImperfectDownbeats,
    leapNotRecoveredSpecies2,
    consecutiveLeaps,
    voiceSpacing,
    voiceCrossing,
  ];
}

/** Nodes the exhaustive search may visit before giving up (third species has far more candidates). */
const EXHAUSTIVE_NODE_LIMIT = 400_000;

/**
 * Returns a solution with no errors and no suggestions if one is found
 * (budgeted search), otherwise one with no errors, otherwise undefined. The
 * solution begins with a rest or not, as the seed decides; the other form is
 * tried when that one has no solution.
 */
export function solveSpecies2(options: SolveOptions): Solution | undefined {
  return solveSubdivided(2, false, options);
}

/** Third species: four crotchets per cantus firmus note. */
export function solveSpecies3(options: SolveOptions): Solution | undefined {
  return solveSubdivided(4, false, options);
}

/** Fourth species: two minims per cantus firmus note, the second tied to the next downbeat where possible. */
export function solveSpecies4(options: SolveOptions): Solution | undefined {
  return solveSubdivided(2, true, options);
}

/** True if a second-species counterpoint without errors exists. */
export function hasSpecies2Solution(cantus: Exercise, position: CounterpointPosition): boolean {
  return exists(2, false, cantus, position);
}

/** True if a third-species counterpoint without errors was found (the search has a node limit). */
export function hasSpecies3Solution(cantus: Exercise, position: CounterpointPosition): boolean {
  return exists(4, false, cantus, position);
}

/** True if a fourth-species counterpoint without errors was found (the search has a node limit). */
export function hasSpecies4Solution(cantus: Exercise, position: CounterpointPosition): boolean {
  return exists(2, true, cantus, position);
}

function exists(parts: 2 | 4, syncopated: boolean, cantus: Exercise, position: CounterpointPosition): boolean {
  const cantusNotes = cantusNotesOf(cantus);
  const random = seededRandom(0);
  return [true, false].some((withRest) => search(parts, syncopated, cantus, cantusNotes, position, false, withRest, random) !== undefined);
}

function solveSubdivided(parts: 2 | 4, syncopated: boolean, { cantus, position, seed = 0 }: SolveOptions): Solution | undefined {
  const cantusNotes = cantusNotesOf(cantus);
  if (cantusNotes.length < 2) throw new RangeError('The cantus firmus needs at least two notes');
  const random = seededRandom(seed);
  const restFirst = random.next() < 0.5;
  for (const strict of [true, false]) {
    for (const withRest of [restFirst, !restFirst]) {
      const found = search(parts, syncopated, cantus, cantusNotes, position, strict, withRest, random);
      if (found) return { exercise: found, strict };
    }
  }
  return undefined;
}

function search(
  parts: 2 | 4,
  syncopated: boolean,
  cantus: Exercise,
  cantusNotes: readonly Note[],
  position: CounterpointPosition,
  strict: boolean,
  withRest: boolean,
  random: Random,
): Exercise | undefined {
  const bars = cantusNotes.length;
  const total = (bars - 1) * parts + 1;
  const above = position === 'above';
  const rules = prefixRules(parts, syncopated);
  const barOf = (slot: number) => Math.min(Math.floor(slot / parts), bars - 1);
  const part = (bar: number) => {
    const { numerator, denominator } = (cantusNotes[bar] as Note).duration;
    return duration(numerator, denominator * parts);
  };

  /** `line[i]` is the pitch of slot i; slot 0 is a rest when `withRest`. */
  const build = (line: readonly (Pitch | undefined)[]): Exercise => {
    const events: VoiceEvent[] = line.map((pitch, slot) => {
      const bar = barOf(slot);
      if (bar === bars - 1) return note(pitch as Pitch, (cantusNotes[bar] as Note).duration);
      if (pitch === undefined) return rest(part(bar));
      // fourth species: a weak half is tied to the same pitch on the next downbeat
      const following = line[slot + 1];
      const tied = syncopated && slot % 2 === 1 && barOf(slot + 1) < bars - 1 && following !== undefined && formatPitch(following) === formatPitch(pitch);
      return note(pitch, part(bar), tied);
    });
    // A bar that is not complete yet is padded with rests, so both voices have the same length.
    const lastBar = barOf(line.length - 1);
    for (let slot = line.length; slot < (lastBar + 1) * parts && lastBar < bars - 1; slot++) events.push(rest(part(lastBar)));
    const cp = counterpoint(syncopated ? 4 : parts === 2 ? 2 : 3, events);
    const cf = cantusFirmus(cantusNotes.slice(0, lastBar + 1));
    return exercise({ tonality: cantus.tonality, voices: above ? [cp, cf] : [cf, cp], source: cantus.source });
  };

  /** Remarks never count; the last note is not judged until the next one exists. */
  const acceptable = (candidate: Exercise, ruleSet: readonly Rule[], partial: boolean, lastPlaced: number): boolean => {
    const lastEvent = lastPlaced;
    return ruleSet.every((rule) =>
      rule(candidate).every(
        (v) =>
          v.severity === 'remark' ||
          (!strict && v.severity === 'suggestion') ||
          (partial && (v.ruleId === 'weakBeatDissonance' || v.ruleId === 'syncopation') && v.notes.some((ref) => ref.eventIndex >= lastEvent)),
      ),
    );
  };

  const options = cantusNotes.map((cf, bar) => {
    const all = diatonicCandidates(cantus, cf.pitch, position, bar === bars - 2);
    return { downbeat: all.filter((p) => isConsonance(intervalBetween(p, cf.pitch))), weak: all };
  });

  const line: (Pitch | undefined)[] = [];
  let nodes = 0;
  let steps = 0;
  const deadEnds = new Set<string>();
  const stateKey = () =>
    `${line.length}:${line.slice(-2 * parts).map((p) => (p ? formatPitch(p) : '-')).join(',')}`;

  /** Pitches to try at `slot`, best first. Fourth species: a downbeat may hold the previous note (a tie, even dissonant), weak halves are consonant. */
  function candidatesFor(
    slot: number,
    bar: number,
    isDownbeat: boolean,
    cfPitch: Pitch,
    previous: Pitch | undefined,
    previousCf: Pitch | undefined,
  ): (Pitch | undefined)[] {
    if (slot === 0 && withRest) return [undefined];
    if (!syncopated) {
      return random.weightedOrder(isDownbeat ? (options[bar]?.downbeat ?? []) : (options[bar]?.weak ?? []), (p) =>
        melodicPreference(p, cfPitch, previous, previousCf, above),
      );
    }
    const consonant = options[bar]?.downbeat ?? [];
    const pool: Pitch[] = [...consonant];
    const canTie = isDownbeat && previous !== undefined && bar < bars - 1;
    if (canTie && !pool.some((p) => formatPitch(p) === formatPitch(previous))) pool.push(previous);
    const heldDissonant = !isDownbeat && previous !== undefined && !isConsonance(intervalBetween(previous, cfPitch));
    return random.weightedOrder(pool, (p) => {
      if (canTie && formatPitch(p) === formatPitch(previous)) return 40; // Fux: a ligature wherever it can be made
      const base = melodicPreference(p, cfPitch, previous, previousCf, above);
      const stepDown = previous !== undefined && comparePitch(p, previous) < 0 && intervalBetween(previous, p).number === 2;
      return heldDissonant ? (stepDown ? base * 200 : 0.001) : base;
    });
  }

  function extend(): boolean {
    const slot = line.length;
    const bar = barOf(slot);
    const isDownbeat = slot % parts === 0;
    const last = slot === total - 1;
    if (!strict && deadEnds.has(stateKey())) return false;
    if (!strict && ++nodes > EXHAUSTIVE_NODE_LIMIT) return false;
    const cfPitch = (cantusNotes[bar] as Note).pitch;
    const previous = line.at(-1);
    const previousCf = slot > 0 ? (cantusNotes[barOf(slot - 1)] as Note).pitch : undefined;

    const candidates = candidatesFor(slot, bar, isDownbeat, cfPitch, previous, previousCf);
    for (const pitch of candidates) {
      if (strict && ++steps > STRICT_STEPS_PER_ATTEMPT) return false;
      line.push(pitch);
      const candidate = build(line);
      const ok = last
        ? checkExercise(candidate).every((v) => v.severity === 'remark' || (!strict && v.severity === 'suggestion'))
        : acceptable(candidate, rules, true, line.length - 1) && extend();
      if (ok) return true;
      line.pop();
    }
    if (!strict) deadEnds.add(stateKey());
    return false;
  }

  const attempts = strict ? STRICT_ATTEMPTS : 1;
  for (let attempt = 0; attempt < attempts; attempt++) {
    line.length = 0;
    steps = 0;
    nodes = 0;
    if (extend()) return build(line);
  }
  return undefined;
}
