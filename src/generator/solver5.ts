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
  consecutiveLeaps,
  forbiddenLeap,
  isConsonance,
  leapNotRecoveredSpecies2,
  openingInterval,
  perfectBySimilarMotion,
  perfectsAcrossLigatures,
  perfectsOnDownbeatsSpecies5,
  repeatedNote,
  syncopation,
  unisonInMiddleSpecies2,
  voiceCrossing,
  voiceSpacing,
  weakPositionDissonance,
  type Rule,
} from '../rules';
import { cantusNotesOf, diatonicCandidates, type CounterpointPosition, type Solution, type SolveOptions } from './solver';
import { melodicPreference } from './solver2';

const STRICT_STEPS_PER_ATTEMPT = 1500;
const STRICT_ATTEMPTS = 24;
const EXHAUSTIVE_SKELETONS = 3;
const EXHAUSTIVE_NODE_LIMIT = 150_000;

/** One counterpoint note (or the opening rest) in the planned rhythm. */
interface Slot {
  readonly bar: number;
  readonly offset: number;
  readonly units: number;
  readonly rest: boolean;
  /** Continuation of the previous note over the barline. */
  readonly tiedIn: boolean;
  /** Tied to the first note of the next bar. */
  readonly tiedOut: boolean;
}

const PREFIX_RULES: readonly Rule[] = [
  syncopation,
  weakPositionDissonance,
  openingInterval,
  perfectBySimilarMotion,
  perfectsOnDownbeatsSpecies5,
  perfectsAcrossLigatures,
  unisonInMiddleSpecies2,
  forbiddenLeap,
  repeatedNote,
  leapNotRecoveredSpecies2,
  consecutiveLeaps,
  voiceSpacing,
  voiceCrossing,
];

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

function makeSkeleton(bars: number, withRest: boolean, random: Random): Slot[] {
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
    const options = FIGURES.filter((figure) => {
      const first = figure.units[0];
      if (tiedIn && first !== 4) return false;
      if (restUnits && first !== restUnits) return false;
      if (figure.units.join(',') === '2,2,4' && !mayTie) return false;
      const key = figure.units.join(',');
      return !(patterns.length >= 3 && patterns.slice(-3).every((p) => p === key));
    });
    const chosen = random.weightedOrder(options, (figure) => figure.weight * (patterns.at(-1) === figure.units.join(',') ? 0.3 : 1))[0];
    const units = (chosen ?? FIGURES[0]!).units;
    const endsWithMinim = units.at(-1) === 4 && units.length > 1 && units.slice(0, -1).reduce((a, b) => a + b, 0) === 4;
    const tiedOut = mayTie && endsWithMinim && (units.join(',') === '2,2,4' || random.next() < 0.55);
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

/** A counterpoint without errors (and, if the search allows it, without suggestions) in florid species, or undefined. */
export function solveSpecies5(options: SolveOptions): Solution | undefined {
  const { cantus, position, seed = 0 } = options;
  const cantusNotes = cantusNotesOf(cantus);
  if (cantusNotes.length < 3) throw new RangeError('Florid counterpoint needs a cantus firmus of at least three notes');
  const random = seededRandom(seed);
  const restFirst = random.next() < 0.5;
  for (const strict of [true, false]) {
    for (const withRest of [restFirst, !restFirst]) {
      const attempts = strict ? STRICT_ATTEMPTS : EXHAUSTIVE_SKELETONS;
      for (let attempt = 0; attempt < attempts; attempt++) {
        const skeleton = makeSkeleton(cantusNotes.length, withRest, random);
        const found = search(cantus, cantusNotes, position, skeleton, strict, random);
        if (found) return { exercise: found, strict };
      }
    }
  }
  return undefined;
}

/** True if a florid counterpoint without errors was found (the search has limits). */
export function hasSpecies5Solution(cantus: Exercise, position: CounterpointPosition): boolean {
  const cantusNotes = cantusNotesOf(cantus);
  const random = seededRandom(0);
  return [true, false].some((withRest) =>
    Array.from({ length: EXHAUSTIVE_SKELETONS }).some(
      () => search(cantus, cantusNotes, position, makeSkeleton(cantusNotes.length, withRest, random), false, random) !== undefined,
    ),
  );
}

function search(
  cantus: Exercise,
  cantusNotes: readonly Note[],
  position: CounterpointPosition,
  skeleton: readonly Slot[],
  strict: boolean,
  random: Random,
): Exercise | undefined {
  const bars = cantusNotes.length;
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
    return exercise({ tonality: cantus.tonality, voices: above ? [cp, cf] : [cf, cp], source: cantus.source });
  };

  const acceptable = (candidate: Exercise, lastPlaced: number): boolean =>
    PREFIX_RULES.every((rule) =>
      rule(candidate).every(
        (v) =>
          v.severity === 'remark' ||
          (!strict && v.severity === 'suggestion') ||
          ((v.ruleId === 'weakBeatDissonance' || v.ruleId === 'syncopation') && v.notes.some((ref) => ref.eventIndex >= lastPlaced)),
      ),
    );

  const choices = cantusNotes.map((cf, bar) => {
    const all = diatonicCandidates(cantus, cf.pitch, position, bar === bars - 2);
    return { consonant: all.filter((p) => isConsonance(intervalBetween(p, cf.pitch))), all };
  });

  const line: (Pitch | undefined)[] = [];
  let nodes = 0;
  let steps = 0;
  const deadEnds = new Set<string>();
  const stateKey = () => `${line.length}:${line.slice(-6).map((p) => (p ? formatPitch(p) : '-')).join(',')}`;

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
    const pool = mustBeConsonant
      ? (choices[slot.bar]?.consonant ?? [])
      : (choices[slot.bar]?.all ?? []).filter(
          (p) => isConsonance(intervalBetween(p, cf)) || (previous !== undefined && intervalBetween(previous, p).number === 2),
        );
    return random.weightedOrder(pool, (p) => {
      const base = melodicPreference(p, cf, previous, previousCf, above);
      // a dissonance is passed through, so it needs the next note to be close
      return isConsonance(intervalBetween(p, cf)) ? base : base * 0.5;
    });
  }

  function extend(): boolean {
    const index = line.length;
    if (!strict && deadEnds.has(stateKey())) return false;
    if (!strict && ++nodes > EXHAUSTIVE_NODE_LIMIT) return false;
    const last = index === skeleton.length - 1;
    for (const pitch of candidatesFor(index)) {
      if (strict && ++steps > STRICT_STEPS_PER_ATTEMPT) return false;
      line.push(pitch);
      const candidate = build(line);
      const ok = last
        ? checkExercise(candidate).every((v) => v.severity === 'remark' || (!strict && v.severity === 'suggestion'))
        : acceptable(candidate, index) && extend();
      if (ok) return true;
      line.pop();
    }
    if (!strict) deadEnds.add(stateKey());
    return false;
  }

  return extend() ? build(line) : undefined;
}

