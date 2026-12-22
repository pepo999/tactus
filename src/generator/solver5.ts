/**
 * Solver for fifth (florid) species: first draws a rhythm for every bar from
 * Fux's figures (semibreve, minims, crotchets, quavers, ligatures), then looks
 * for pitches over it with the rules of the species. The rhythm is chosen
 * to avoid the rhythmic suggestions (no limping crotchets, no figure more than
 * three bars in a row); if the pitches cannot be found, another rhythm is drawn.
 */
import {
  cantusFirmus,
  counterpoint,
  duration,
  exercise,
  comparePitch,
  formatPitch,
  intervalBetween,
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
  perfectKind,
  consecutiveLeaps,
  forbiddenLeap,
  isConsonance,
  leapNotRecoveredSpecies2,
  openingInterval,
  perfectBySimilarMotion,
  perfectsAcrossLigatures,
  perfectsOnDownbeatsSpecies5,
  repeatedNoteSpecies5,
  syncopation,
  unisonInMiddleSpecies2,
  voiceCrossing,
  voiceSpacing,
  weakPositionDissonance,
  type Rule,
} from '../rules';
import { cantusNotesOf, diatonicCandidates, type CounterpointPosition, type Solution, type SolveOptions } from './solver';
import { melodicPreference } from './solver2';
import { DEFAULT_STYLE, type CounterpointStyle } from '../rules/style';
import { tonalCadence } from '../rules/tonal/species1';
import { finalSuspensionNeeded } from '../rules/tonal/dubois';
import { tonalSpecies5Prefix } from '../rules/tonal/species5';

const STRICT_STEPS_PER_ATTEMPT = 1500;
const STRICT_ATTEMPTS = 24;
const EXHAUSTIVE_SKELETONS = 3;
const EXHAUSTIVE_NODE_LIMIT = 150_000;
/** Tonal: the rules are many, so the budgeted search is short and the exhaustive one restarts with a new rhythm. */
const TONAL_STRICT_STEPS = 700;
const TONAL_STRICT_ATTEMPTS = 6;
const TONAL_RESTART_ATTEMPTS = 14;
const TONAL_RESTART_NODE_LIMIT = 2_500;

/** One counterpoint note (or the opening rest) in the planned rhythm. */
export interface Slot {
  readonly bar: number;
  readonly offset: number;
  readonly units: number;
  readonly rest: boolean;
  /** Continuation of the previous note over the barline. */
  readonly tiedIn: boolean;
  /** Tied to the first note of the next bar. */
  readonly tiedOut: boolean;
}

const MODAL_PREFIX_RULES: readonly Rule[] = [
  syncopation,
  weakPositionDissonance,
  openingInterval,
  perfectBySimilarMotion,
  perfectsOnDownbeatsSpecies5,
  perfectsAcrossLigatures,
  unisonInMiddleSpecies2,
  forbiddenLeap,
  repeatedNoteSpecies5,
  leapNotRecoveredSpecies2,
  consecutiveLeaps,
  voiceSpacing,
  voiceCrossing,
];

const prefixRules = (style: CounterpointStyle): readonly Rule[] => (style === 'tonal' ? tonalSpecies5Prefix : MODAL_PREFIX_RULES);

/** Bar figures and how often they are drawn; the quaver variants are the second and fourth crotchet split in two. */
const FIGURES: readonly { readonly units: readonly number[]; readonly weight: number }[] = [
  { units: [4, 4], weight: 3 },
  { units: [4, 2, 2], weight: 2.5 },
  { units: [2, 2, 2, 2], weight: 2 },
  { units: [2, 2, 4], weight: 2 }, // only with a ligature after it
  { units: [8], weight: 0.4 },
  { units: [4, 2, 1, 1], weight: 0.8 },
  { units: [2, 1, 1, 2, 2], weight: 0.6 },
  { units: [2, 2, 2, 1, 1], weight: 0.6 },
  { units: [2, 1, 1, 4], weight: 0.6 },
];

/** The tonal figures: no semibreve before the last bar, one pair of quavers at most; the ones ending in a minim after crotchets need the tie. */
const TONAL_FIGURES = [...FIGURES.filter((figure) => figure.units.join(',') !== '8'), { units: [2, 1, 1, 4], weight: 0.6 }].filter(
  (figure, index, all) => all.findIndex((other) => other.units.join(',') === figure.units.join(',')) === index,
);

/** Quarters-and-quavers bars count as one prevailing value, minims as another (more than two in a row is a suggestion). */
function valueClass(units: readonly number[]): string {
  const sizes = units.filter((size) => size !== 1);
  return sizes.every((size) => size === 4) ? 'minim' : sizes.every((size) => size === 2) ? 'crotchet' : 'mixed';
}

function makeSkeleton(bars: number, withRest: boolean, random: Random, style: CounterpointStyle = DEFAULT_STYLE, suspendLast = false): Slot[] {
  const slots: Slot[] = [];
  const patterns: string[] = [];
  let tiedIn = false;
  for (let bar = 0; bar < bars; bar++) {
    if (bar === bars - 1) {
      slots.push({ bar, offset: 0, units: 8, rest: false, tiedIn: false, tiedOut: false });
      break;
    }
    const mayTie = bar <= bars - 3 && bar > 0 - 1;
    const restUnits = bar === 0 && withRest ? (random.next() < 0.7 ? 4 : 2) : 0;
    const options = (style === 'tonal' ? TONAL_FIGURES : FIGURES).filter((figure) => {
      const first = figure.units[0];
      if (tiedIn && first !== 4) return false;
      if (restUnits && first !== restUnits) return false;
      const key = figure.units.join(',');
      const limping = key === '2,2,4' || key === '2,1,1,4';
      if (limping && !mayTie) return false;
      // the final suspension: the bar before the penultimate ends on a minim tied over the barline
      if (suspendLast && bar === bars - 3 && !(figure.units.at(-1) === 4 && figure.units.length > 1)) return false;
      if (style === 'tonal') {
        const value = valueClass(figure.units);
        const recent = patterns.slice(-2).map((p) => valueClass(p.split(',').map(Number)));
        if (value !== 'mixed' && recent.length === 2 && recent.every((v) => v === value)) return false;
      }
      return !(patterns.length >= 3 && patterns.slice(-3).every((p) => p === key));
    });
    const chosen = random.weightedOrder(options, (figure) => figure.weight * (patterns.at(-1) === figure.units.join(',') ? 0.3 : 1))[0];
    const units = (chosen ?? FIGURES[0]!).units;
    const endsWithMinim = units.at(-1) === 4 && units.length > 1 && units.slice(0, -1).reduce((a, b) => a + b, 0) === 4;
    const limpingFigure = units.join(',') === '2,2,4' || units.join(',') === '2,1,1,4';
    const tiedOut = mayTie && endsWithMinim && ((suspendLast && bar === bars - 3) || limpingFigure || random.next() < 0.55);
    let offset = 0;
    units.forEach((size, index) => {
      slots.push({
        bar,
        offset,
        units: size,
        rest: bar === 0 && index === 0 && restUnits > 0,
        tiedIn: index === 0 && tiedIn,
        tiedOut: tiedOut && index === units.length - 1,
      });
      offset += size;
    });
    patterns.push(units.join(','));
    tiedIn = tiedOut;
  }
  return slots;
}

/** Over a second degree in the penultimate bar the line must hold a dissonant suspension into the cadence (noFinalSuspension). */
function needsFinalSuspension(cantus: Exercise, cantusNotes: readonly Note[], position: CounterpointPosition): boolean {
  const penultimate = cantusNotes[cantusNotes.length - 2];
  return cantusNotes.length >= 3 && penultimate !== undefined && finalSuspensionNeeded(cantus, penultimate.pitch, cantusNotes.length - 2, cantusNotes[cantusNotes.length - 3]?.pitch, position === 'above');
}

/** A counterpoint without errors (and, if the search allows it, without suggestions) in florid species, or undefined. */
export function solveSpecies5(options: SolveOptions): Solution | undefined {
  const { cantus, position, seed = 0, style = DEFAULT_STYLE } = options;
  const cantusNotes = cantusNotesOf(cantus);
  if (cantusNotes.length < 3) throw new RangeError('Florid counterpoint needs a cantus firmus of at least three notes');
  const random = seededRandom(seed);
  const tonal = style === 'tonal';
  // a tonal florid line should open with a rest; modal ones may or may not
  const restFirst = random.next() < 0.5 || tonal;
  const suspendLast = needsFinalSuspension(cantus, cantusNotes, position);
  for (const strict of [true, false]) {
    for (const withRest of [restFirst, !restFirst]) {
      const attempts = strict ? (tonal ? TONAL_STRICT_ATTEMPTS : STRICT_ATTEMPTS) : tonal ? TONAL_RESTART_ATTEMPTS : EXHAUSTIVE_SKELETONS;
      for (let attempt = 0; attempt < attempts; attempt++) {
        const skeleton = makeSkeleton(cantusNotes.length, withRest, random, style, suspendLast);
        const found = search(cantus, cantusNotes, position, skeleton, strict, random, style);
        if (found) return { exercise: found, strict };
      }
    }
  }
  return undefined;
}

/** True if a florid counterpoint without errors was found (the search has limits). */
export function hasSpecies5Solution(cantus: Exercise, position: CounterpointPosition, style: CounterpointStyle = DEFAULT_STYLE): boolean {
  const cantusNotes = cantusNotesOf(cantus);
  const random = seededRandom(0);
  const attempts = style === 'tonal' ? TONAL_RESTART_ATTEMPTS : EXHAUSTIVE_SKELETONS;
  const suspendLast = needsFinalSuspension(cantus, cantusNotes, position);
  const tries = (strict: boolean, count: number) =>
    [true, false].some((withRest) =>
      Array.from({ length: count }).some(
        () => search(cantus, cantusNotes, position, makeSkeleton(cantusNotes.length, withRest, random, style, suspendLast), strict, random, style) !== undefined,
      ),
    );
  // tonal: a solution without suggestions is also one without errors, and the budgeted search finds one sooner than the restarts
  return (style === 'tonal' && tries(true, TONAL_STRICT_ATTEMPTS)) || tries(false, attempts);
}

function search(
  cantus: Exercise,
  cantusNotes: readonly Note[],
  position: CounterpointPosition,
  skeleton: readonly Slot[],
  strict: boolean,
  random: Random,
  style: CounterpointStyle = DEFAULT_STYLE,
): Exercise | undefined {
  const bars = cantusNotes.length;
  const tonal = style === 'tonal';
  const rules = prefixRules(style);
  const stepsLimit = tonal ? TONAL_STRICT_STEPS : STRICT_STEPS_PER_ATTEMPT;
  const nodeLimit = tonal ? TONAL_RESTART_NODE_LIMIT : EXHAUSTIVE_NODE_LIMIT;
  const above = position === 'above';
  const unitDuration = (units: number, bar: number) => {
    const { numerator, denominator } = (cantusNotes[bar] as Note).duration;
    return duration(numerator * units, denominator * 8);
  };

  const build = (line: readonly (Pitch | undefined)[]): Exercise => {
    const events: VoiceEvent[] = line.map((pitch, index) => {
      const slot = skeleton[index] as Slot;
      if (pitch === undefined) return rest(unitDuration(slot.units, slot.bar));
      const following = line[index + 1];
      return note(pitch, unitDuration(slot.units, slot.bar), slot.tiedOut && following !== undefined);
    });
    const lastBar = (skeleton[line.length - 1] as Slot).bar;
    for (let index = line.length; (skeleton[index] as Slot | undefined)?.bar === lastBar; index++) {
      const slot = skeleton[index] as Slot;
      events.push(rest(unitDuration(slot.units, slot.bar)));
    }
    const cp = counterpoint(5, events);
    const cf = cantusFirmus(cantusNotes.slice(0, lastBar + 1));
    return exercise({ tonality: cantus.tonality, voices: above ? [cp, cf] : [cf, cp], source: cantus.source, ...(cantus.sections ? { sections: cantus.sections } : {}) });
  };

  const acceptable = (candidate: Exercise, lastPlaced: number): boolean =>
    rules.every((rule) =>
      rule(candidate).every(
        (v) =>
          (v.severity === 'remark' && !(strict && style === 'modal' && v.ruleId === 'voiceCrossing')) || // a needless crossing is avoided
          (!strict && v.severity === 'suggestion') ||
          ((v.ruleId === 'weakBeatDissonance' || v.ruleId === 'syncopation') && v.notes.some((ref) => ref.eventIndex >= lastPlaced)),
      ),
    );

  const choices = cantusNotes.map((cf, bar) => {
    const all = diatonicCandidates(cantus, cf.pitch, position, bar === bars - 2, style, undefined, bar);
    return { consonant: all.filter((p) => isConsonance(intervalBetween(p, cf.pitch))), all };
  });

  const line: (Pitch | undefined)[] = [];
  let nodes = 0;
  let steps = 0;
  const deadEnds = new Set<string>();
  // The tonal high-point rule depends on the whole line: the key also holds the highest pitch so far and how often it was reached.
  const stateKey = () => {
    const recent = `${line.length}:${line.slice(-6).map((p) => (p ? formatPitch(p) : '-')).join(',')}`;
    if (!tonal) return recent;
    const heights = line.flatMap((p) => (p ? [p.octave * 7 + p.step] : []));
    const top = Math.max(...heights, -99);
    return `${recent}:${top}:${Math.min(heights.filter((h) => h === top).length, 3)}`;
  };

  /** Tonal: the last note of the penultimate bar `p` (a note of `units`) can be followed by a final note that makes the cadence. */
  const cadenceMemo = new Map<string, boolean>();
  function cadenceReachable(p: Pitch, units: number): boolean {
    const key = `${formatPitch(p)}:${units}`;
    const known = cadenceMemo.get(key);
    if (known !== undefined) return known;
    const lastCantus = cantusNotes[bars - 1] as Note;
    const ending = (choices[bars - 1]?.consonant ?? []).filter((f) => [1, 8].includes(intervalBetween(f, lastCantus.pitch).number));
    const before = units < 8 ? [rest(duration((cantusNotes[bars - 2] as Note).duration.numerator * (8 - units), (cantusNotes[bars - 2] as Note).duration.denominator * 8))] : [];
    const tiny = (final: Pitch) => {
      const cp = counterpoint(5, [...before, note(p, unitDuration(units, bars - 2)), note(final, lastCantus.duration)]);
      const cf = cantusFirmus(cantusNotes.slice(-2));
      return exercise({ tonality: cantus.tonality, voices: above ? [cp, cf] : [cf, cp], source: cantus.source, ...(cantus.sections ? { sections: cantus.sections } : {}) });
    };
    const ok = ending.some((f) => tonalCadence(tiny(f)).every((v) => v.severity === 'remark'));
    cadenceMemo.set(key, ok);
    return ok;
  }

  function candidatesFor(index: number): (Pitch | undefined)[] {
    const slot = skeleton[index] as Slot;
    if (slot.rest) return [undefined];
    const previous = line.at(-1);
    if (slot.tiedIn) return previous ? [previous] : [];
    const cf = (cantusNotes[slot.bar] as Note).pitch;
    const previousSlot = skeleton[index - 1];
    const previousCf = previousSlot ? (cantusNotes[previousSlot.bar] as Note).pitch : undefined;
    const struckDownbeat = slot.offset === 0;
    const mustBeConsonant = struckDownbeat || slot.tiedOut || slot.bar === bars - 1;
    let pool = mustBeConsonant
      ? (choices[slot.bar]?.consonant ?? [])
      : (choices[slot.bar]?.all ?? []).filter(
          (p) => isConsonance(intervalBetween(p, cf)) || (previous !== undefined && intervalBetween(previous, p).number === 2),
        );
    const startsLine = (previousSlot === undefined || previousSlot.rest) && !slot.rest;
    const next = skeleton[index + 1];
    if (tonal) {
      if (index === skeleton.length - 1) pool = pool.filter((p) => [1, 8].includes(intervalBetween(p, cf).number));
      if (startsLine) pool = pool.filter((p) => perfectKind(intervalBetween(p, cf)) !== undefined);
      // quavers move by step (a pair, and the note after it)
      const afterQuaver = previousSlot?.units === 1 && previousSlot.offset % 2 === 1;
      const secondQuaver = slot.units === 1 && slot.offset % 2 === 1;
      if ((afterQuaver || secondQuaver) && previous) pool = pool.filter((p) => intervalBetween(previous, p).number === 2);
      if (next && next.bar === bars - 1) pool = pool.filter((p) => cadenceReachable(p, slot.units));
    }
    // the note tied into the penultimate bar: a dissonance over its cantus firmus note when the final suspension is needed
    if (slot.tiedOut && next?.bar === bars - 2 && needsFinalSuspension(cantus, cantusNotes, position)) {
      const penultimateCf = (cantusNotes[bars - 2] as Note).pitch;
      pool = pool.filter((p) => !isConsonance(intervalBetween(p, penultimateCf)));
    }
    const heldDissonant = tonal && previousSlot?.tiedIn === true && previous !== undefined && !isConsonance(intervalBetween(previous, cf));
    return random.weightedOrder(pool, (p) => {
      const base = melodicPreference(p, cf, previous, previousCf, above);
      if (heldDissonant && previous && intervalBetween(previous, p).number === 2 && comparePitch(p, previous) < 0) return base * 200;
      // a dissonance is passed through, so it needs the next note to be close
      return isConsonance(intervalBetween(p, cf)) ? base : base * 0.5;
    });
  }

  function extend(): boolean {
    const index = line.length;
    if (!strict && deadEnds.has(stateKey())) return false;
    if (!strict && ++nodes > nodeLimit) return false;
    const last = index === skeleton.length - 1;
    for (const pitch of candidatesFor(index)) {
      if (strict && ++steps > stepsLimit) return false;
      line.push(pitch);
      const candidate = build(line);
      const ok = last
        ? checkExercise(candidate, style).every((v) => v.severity === 'remark' || (!strict && v.severity === 'suggestion'))
        : acceptable(candidate, index) && extend();
      if (ok) return true;
      line.pop();
    }
    if (!strict) deadEnds.add(stateKey());
    return false;
  }

  return extend() ? build(line) : undefined;
}

