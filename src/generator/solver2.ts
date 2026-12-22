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
  hiddenPerfectsOnDownbeats,
  cadence,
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
import { DEFAULT_STYLE, type CounterpointStyle } from '../rules/style';
import { tonalCadence } from '../rules/tonal/species1';
import { finalSuspensionNeeded } from '../rules/tonal/dubois';
import { tonalSpecies2Prefix } from '../rules/tonal/species2';
import { tonalSpecies3Prefix } from '../rules/tonal/species3';
import { tonalSpecies4Prefix } from '../rules/tonal/species4';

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
function prefixRules(parts: 2 | 4, syncopated: boolean, style: CounterpointStyle): readonly Rule[] {
  if (style === 'tonal') {
    if (parts === 2) return syncopated ? tonalSpecies4Prefix : tonalSpecies2Prefix;
    return tonalSpecies3Prefix;
  }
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
    ...(parts === 2 ? [perfectsOnDownbeats, hiddenPerfectsOnDownbeats] : []),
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
const RESTART_ATTEMPTS = 4;
const RESTART_NODE_LIMIT = 3_000;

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
export function hasSpecies2Solution(cantus: Exercise, position: CounterpointPosition, style: CounterpointStyle = DEFAULT_STYLE): boolean {
  return exists(2, false, cantus, position, style);
}

/** True if a third-species counterpoint without errors was found (the search has a node limit). */
export function hasSpecies3Solution(cantus: Exercise, position: CounterpointPosition, style: CounterpointStyle = DEFAULT_STYLE): boolean {
  return exists(4, false, cantus, position, style);
}

/** True if a fourth-species counterpoint without errors was found (the search has a node limit). */
export function hasSpecies4Solution(cantus: Exercise, position: CounterpointPosition, style: CounterpointStyle = DEFAULT_STYLE): boolean {
  return exists(2, true, cantus, position, style);
}

function exists(parts: 2 | 4, syncopated: boolean, cantus: Exercise, position: CounterpointPosition, style: CounterpointStyle = DEFAULT_STYLE): boolean {
  const cantusNotes = cantusNotesOf(cantus);
  // tonal third species: a solution without suggestions is also one without errors, and the randomized restarts of that
  // search find one far sooner than the exhaustive search does when its first choices lead into a dead end
  if (style === 'tonal' && parts === 4) {
    for (const seed of [0, 1, 2]) {
      const random = seededRandom(seed);
      if (restChoices(style).some((withRest) => search(parts, syncopated, cantus, cantusNotes, position, true, withRest, random, style) !== undefined)) return true;
    }
  }
  const random = seededRandom(0);
  return restChoices(style).some((withRest) => search(parts, syncopated, cantus, cantusNotes, position, false, withRest, random, style) !== undefined);
}

/** Whether the counterpoint opens with a rest, in the order to try: a tonal counterpoint always does. */
function restChoices(style: CounterpointStyle, first = true): boolean[] {
  return style === 'tonal' ? [true] : [first, !first];
}

function solveSubdivided(parts: 2 | 4, syncopated: boolean, { cantus, position, seed = 0, style = DEFAULT_STYLE }: SolveOptions): Solution | undefined {
  const cantusNotes = cantusNotesOf(cantus);
  if (cantusNotes.length < 2) throw new RangeError('The cantus firmus needs at least two notes');
  const random = seededRandom(seed);
  const restFirst = random.next() < 0.5;
  for (const strict of [true, false]) {
    for (const withRest of restChoices(style, restFirst)) {
      const found = search(parts, syncopated, cantus, cantusNotes, position, strict, withRest, random, style);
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
  style: CounterpointStyle = DEFAULT_STYLE,
): Exercise | undefined {
  const bars = cantusNotes.length;
  const total = (bars - 1) * parts + 1;
  const above = position === 'above';
  const rules = prefixRules(parts, syncopated, style);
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
    return exercise({ tonality: cantus.tonality, voices: above ? [cp, cf] : [cf, cp], source: cantus.source, ...(cantus.sections ? { sections: cantus.sections } : {}) });
  };

  /** Remarks never count; the last note is not judged until the next one exists. */
  const acceptable = (candidate: Exercise, ruleSet: readonly Rule[], partial: boolean, lastPlaced: number): boolean => {
    const lastEvent = lastPlaced;
    return ruleSet.every((rule) =>
      rule(candidate).every(
        (v) =>
          (v.severity === 'remark' && !(strict && style === 'modal' && v.ruleId === 'voiceCrossing')) || // a needless crossing is avoided
          (!strict && v.severity === 'suggestion') ||
          (partial && (v.ruleId === 'weakBeatDissonance' || v.ruleId === 'syncopation') && v.notes.some((ref) => ref.eventIndex >= lastEvent)),
      ),
    );
  };

  const options = cantusNotes.map((cf, bar) => {
    const all = diatonicCandidates(cantus, cf.pitch, position, bar === bars - 2, style, undefined, bar);
    return { downbeat: all.filter((p) => isConsonance(intervalBetween(p, cf.pitch))), weak: all };
  });

  const line: (Pitch | undefined)[] = [];
  let nodes = 0;
  let steps = 0;
  let deadEnds = new Set<string>();
  // The tonal high-point rule depends on the whole line: the key also holds the highest pitch so far and
  // whether it has been reached twice (a remembered dead end would otherwise be wrong).
  const stateKey = () => {
    const recent = `${line.length}:${line.slice(-2 * parts).map((p) => (p ? formatPitch(p) : '-')).join(',')}`;
    if (style === 'modal') return recent;
    const heights = line.flatMap((p) => (p ? [p.octave * 7 + p.step] : []));
    const top = Math.max(...heights, -99);
    return `${recent}:${top}:${heights.filter((h) => h === top).length > 1 ? 1 : 0}`;
  };

  /** The last note of the penultimate bar `p` can be followed by a final note that makes the cadence. */
  const cadenceMemo = new Map<string, boolean>();
  function cadenceReachable(p: Pitch): boolean {
    const key = formatPitch(p);
    const known = cadenceMemo.get(key);
    if (known !== undefined) return known;
    const last = cantusNotes[bars - 1] as Note;
    const ending = (options[bars - 1]?.downbeat ?? []).filter((f) => [1, 8].includes(intervalBetween(f, last.pitch).number));
    const crotchet = part(bars - 2);
    const tiny = (final: Pitch) => {
      const cp = counterpoint(parts === 4 ? 3 : 4, [...Array.from({ length: parts - 1 }, () => rest(crotchet)), note(p, crotchet), note(final, last.duration)]);
      const cf = cantusFirmus(cantusNotes.slice(-2));
      return exercise({ tonality: cantus.tonality, voices: above ? [cp, cf] : [cf, cp], source: cantus.source, ...(cantus.sections ? { sections: cantus.sections } : {}) });
    };
    const ok = ending.some((f) => (style === 'tonal' ? tonalCadence : cadence)(tiny(f)).every((v) => v.severity === 'remark'));
    cadenceMemo.set(key, ok);
    return ok;
  }

  const penultimateCf = (cantusNotes[bars - 2] as Note | undefined)?.pitch;
  const finalSuspension = syncopated && bars >= 3 && penultimateCf !== undefined && finalSuspensionNeeded(cantus, penultimateCf, bars - 2, (cantusNotes[bars - 3] as Note | undefined)?.pitch, above);
  /** The weak half before the penultimate bar, held over it, is a dissonance that a step down turns into a note of the cadence. */
  const suspendsIntoCadence = (p: Pitch): boolean =>
    penultimateCf !== undefined &&
    !isConsonance(intervalBetween(p, penultimateCf)) &&
    (options[bars - 2]?.downbeat ?? []).some((q) => comparePitch(q, p) < 0 && intervalBetween(q, p).number === 2 && cadenceReachable(q));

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
      let pool = isDownbeat ? (options[bar]?.downbeat ?? []) : (options[bar]?.weak ?? []);
      // the tonal ending is a unison or octave (an error otherwise): not worth a full check of each of the other notes
      if (style === 'tonal' && slot === total - 1) pool = pool.filter((p) => [1, 8].includes(intervalBetween(p, cfPitch).number));
      // ... and the note before it must make the cadence with one of those endings
      if (style === 'tonal' && parts === 4 && slot === total - 2) pool = pool.filter((p) => cadenceReachable(p));
      return random.weightedOrder(pool, (p) =>
        melodicPreference(p, cfPitch, previous, previousCf, above),
      );
    }
    let consonant = options[bar]?.downbeat ?? [];
    // tonal: the ending is a unison or octave, and the weak half of the penultimate bar must make the cadence with one of those endings
    if (style === 'tonal' && slot === total - 1) consonant = consonant.filter((p) => [1, 8].includes(intervalBetween(p, cfPitch).number));
    if (style === 'tonal' && slot === total - 2) consonant = consonant.filter((p) => cadenceReachable(p));
    // over a second degree the penultimate bar must hold a dissonant suspension into the cadence (noFinalSuspension)
    if (finalSuspension) {
      if (slot === total - 3) return previous !== undefined && !isConsonance(intervalBetween(previous, cfPitch)) ? [previous] : [];
      if (slot === total - 4) consonant = consonant.filter((p) => suspendsIntoCadence(p));
    }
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
    if (!strict && ++nodes > nodeLimit) return false;
    const cfPitch = (cantusNotes[bar] as Note).pitch;
    const previous = line.at(-1);
    const previousCf = slot > 0 ? (cantusNotes[barOf(slot - 1)] as Note).pitch : undefined;

    const candidates = candidatesFor(slot, bar, isDownbeat, cfPitch, previous, previousCf);
    for (const pitch of candidates) {
      if (strict && ++steps > STRICT_STEPS_PER_ATTEMPT) return false;
      line.push(pitch);
      const candidate = build(line);
      const ok = last
        ? checkExercise(candidate, style).every((v) => v.severity === 'remark' || (!strict && v.severity === 'suggestion'))
        : acceptable(candidate, rules, true, line.length - 1) && extend();
      if (ok) return true;
      line.pop();
    }
    if (!strict) deadEnds.add(stateKey());
    return false;
  }

  // tonal third and fourth species: an exhaustive search that starts badly can take minutes, so it restarts with a small budget
  const restarting = !strict && style === 'tonal' && (parts === 4 || syncopated);
  const attempts = strict ? STRICT_ATTEMPTS : restarting ? RESTART_ATTEMPTS : 1;
  const nodeLimit = restarting ? RESTART_NODE_LIMIT : EXHAUSTIVE_NODE_LIMIT;
  for (let attempt = 0; attempt < attempts; attempt++) {
    deadEnds = new Set<string>();
    line.length = 0;
    steps = 0;
    nodes = 0;
    if (extend()) return build(line);
  }
  return undefined;
}
