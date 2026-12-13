/**
 * The setup choices of the canon screen, kept apart from the screen so they can be tested. Only the setups of
 * `isCanonOffered` can be chosen; picking one value of one select may need other selects to change too (an inversion
 * is offered with one bar of delay only, a diminution with ten bars...), so `applyChoice` takes the offered setup that is
 * nearest to the current one and has the chosen value.
 */
import { isCanonOffered, MAX_CODA, MULTI_PLANS, type CanonSpec, type InversionAxis, type Register } from '../../core';

/** The selects of the setup. `place` is the interval (straight canon) or, with an inversion, above / below. */
export type ChoiceField = 'voices' | 'level' | 'place' | 'axis' | 'transposition' | 'retrograde' | 'scale' | 'delay' | 'place2' | 'axis2' | 'delay2' | 'place3' | 'axis3' | 'delay3' | 'bars' | 'coda';

export type ChoiceValue = string | number;

const DELAYS = Array.from({ length: 13 }, (_, i) => i * 4);
const BARS = [8, 9, 10, 11, 12, 13, 14];



/** Every offered setup (coda 0 and the ones the generator cannot do are not in it). Built once. */
let offered: readonly CanonSpec[] | undefined;
function allOffered(): readonly CanonSpec[] {
  if (offered) return offered;
  const list: CanonSpec[] = [];
  const places: ({ interval: number } | { inversion: { axis: InversionAxis; register: Register } })[] = [];
  for (let interval = -7; interval <= 7; interval++) places.push({ interval });
  for (const axis of [1, 3, 5] as const) for (const register of ['above', 'below'] as const) places.push({ inversion: { axis, register } });
  for (const level of ['whole', 'florid'] as const)
    for (const place of places)
      for (const transposition of ['tonal', 'real'] as const)
        for (const retrograde of [false, true])
          for (const scale of [1, 2, 0.5] as const)
            for (const delay of DELAYS)
              for (const bars of BARS)
                for (const coda of [1, 2] as const) {
                  const spec: CanonSpec = { level, interval: 'interval' in place ? place.interval : 0, ...('inversion' in place ? { inversion: place.inversion } : {}), transposition, retrograde, scale, delay, bars, coda };
                  if (isCanonOffered(spec)) list.push(spec);
                }
  // three and four voices: the measured plans, in semibreves with tonal answers, entries on whole bars
  for (const plan of MULTI_PLANS)
    for (const bars of BARS)
      for (let coda = 1; coda <= MAX_CODA; coda++) {
        const [first, ...more] = plan;
        const spec: CanonSpec = { level: 'whole', interval: first!.interval, ...(first!.inversion ? { inversion: first!.inversion } : {}), transposition: 'tonal', retrograde: false, scale: 1, delay: first!.delay, bars, coda, more };
        if (isCanonOffered(spec)) list.push(spec);
      }
  offered = list;
  return list;
}

/** The value of a field in a setup. */
export function valueOf(spec: CanonSpec, field: ChoiceField): ChoiceValue {
  switch (field) {
    case 'voices': return 1 + (spec.more?.length ?? 0) + 1;
    case 'level': return spec.level;
    case 'place2': return spec.more?.[0]?.inversion ? spec.more[0].inversion.register : spec.more?.[0]?.interval ?? 0;
    case 'axis2': return spec.more?.[0]?.inversion?.axis ?? 0;
    case 'delay2': return spec.more?.[0]?.delay ?? 0;
    case 'place3': return spec.more?.[1]?.inversion ? spec.more[1].inversion.register : spec.more?.[1]?.interval ?? 0;
    case 'axis3': return spec.more?.[1]?.inversion?.axis ?? 0;
    case 'delay3': return spec.more?.[1]?.delay ?? 0;
    case 'place': return spec.inversion ? spec.inversion.register : spec.interval;
    case 'axis': return spec.inversion?.axis ?? 0;
    case 'transposition': return spec.transposition;
    case 'retrograde': return spec.retrograde ? 1 : 0;
    case 'scale': return spec.scale;
    case 'delay': return spec.delay;
    case 'bars': return spec.bars;
    case 'coda': return spec.coda;
  }
}

/** How much a change of each field costs when a choice has to move other fields: the level and the kind of canon are kept most. */
const WEIGHTS: Readonly<Record<ChoiceField, number>> = { voices: 40, level: 16, retrograde: 8, scale: 8, axis: 8, axis2: 8, axis3: 8, place: 4, place2: 4, place3: 4, transposition: 4, delay: 2, delay2: 2, delay3: 2, bars: 1, coda: 1 };
const FIELDS = Object.keys(WEIGHTS) as ChoiceField[];

/** The inversion of the follower a "place" field is about (the interval select lists registers when it has one). */
const placeInversion = (spec: CanonSpec, field: ChoiceField) =>
  field === 'place' ? spec.inversion : field === 'place2' ? spec.more?.[0]?.inversion : field === 'place3' ? spec.more?.[1]?.inversion : undefined;
const isPlace = (field: ChoiceField): boolean => field === 'place' || field === 'place2' || field === 'place3';
const AXIS_OF: Readonly<Record<string, ChoiceField>> = { axis: 'place', axis2: 'place2', axis3: 'place3' };

function distance(a: CanonSpec, b: CanonSpec): number {
  let total = 0;
  for (const field of FIELDS) {
    // the interval does not count when either has an inversion, the register only when both have one
    if (isPlace(field) && (placeInversion(a, field) === undefined) !== (placeInversion(b, field) === undefined)) continue;
    if (valueOf(a, field) !== valueOf(b, field)) total += WEIGHTS[field];
  }
  return total;
}

/** The values of a select that some offered setup has: the others are shown disabled. */
export function offeredValues(spec: CanonSpec, field: ChoiceField): ChoiceValue[] {
  const values = new Set<ChoiceValue>();
  for (const candidate of allOffered()) {
    if (field !== 'voices' && valueOf(candidate, 'voices') !== valueOf(spec, 'voices')) continue;
    // with an inversion the "place" select lists above / below, otherwise the intervals
    if (isPlace(field) && (placeInversion(candidate, field) === undefined) !== (placeInversion(spec, field) === undefined)) continue;
    // an entry together with the leader (delay 0) belongs to the crab canon only
    if (field === 'delay' && candidate.retrograde !== spec.retrograde) continue;
    values.add(valueOf(candidate, field));
  }
  return [...values];
}

/** The setup that results from choosing `value` in `field`: the nearest offered one, or `undefined` when none has that value. */
export function applyChoice(spec: CanonSpec, field: ChoiceField, value: ChoiceValue): CanonSpec | undefined {
  if (field in AXIS_OF) return pickAxis(spec, field, value as number);
  let best: CanonSpec | undefined;
  let bestDistance = Infinity;
  for (const candidate of allOffered()) {
    if (field !== 'voices' && valueOf(candidate, 'voices') !== valueOf(spec, 'voices')) continue;
    if (isPlace(field) && (placeInversion(candidate, field) === undefined) !== (placeInversion(spec, field) === undefined)) continue;
    if (valueOf(candidate, field) !== value) continue;
    const away = distance(spec, candidate);
    if (away < bestDistance) {
      best = candidate;
      bestDistance = away;
    }
  }
  return best;
}

/** Axis 0 is no inversion; the register of an inversion is kept when there was one. `field` is `axis`, `axis2` or `axis3`. */
function pickAxis(spec: CanonSpec, field: ChoiceField, axis: number): CanonSpec | undefined {
  const place = AXIS_OF[field] as ChoiceField;
  const axisOf = (x: CanonSpec): number => placeInversion(x, place)?.axis ?? 0;
  let best: CanonSpec | undefined;
  let bestDistance = Infinity;
  for (const candidate of allOffered()) {
    if (valueOf(candidate, 'voices') !== valueOf(spec, 'voices')) continue;
    if (axisOf(candidate) !== axis) continue;
    const mine = placeInversion(spec, place);
    const theirs = placeInversion(candidate, place);
    const away = distance(spec, candidate) + (mine && theirs && mine.register !== theirs.register ? 4 : 0);
    if (away < bestDistance) {
      best = candidate;
      bestDistance = away;
    }
  }
  return best;
}

/** A first setup for a new canon: a random offered one with a bar count near the middle, chosen by `pick` (0..1). */
export function randomOffered(pick: number): CanonSpec {
  const list = allOffered();
  return list[Math.min(list.length - 1, Math.floor(pick * list.length))] as CanonSpec;
}

/** The three-voice canon the screen starts with: a fourth below after a bar, an octave below after three, ten bars, one free bar. */
export const DEFAULT_CANON3_SPEC: CanonSpec = { level: 'whole', interval: -3, transposition: 'tonal', retrograde: false, scale: 1, delay: 8, bars: 10, coda: 1, more: [{ interval: -7, delay: 24 }] };

/** The four-voice canon the screen starts with: a round at the unison, entries a bar apart, ten bars, one free bar. */
export const DEFAULT_CANON4_SPEC: CanonSpec = { level: 'whole', interval: 0, transposition: 'tonal', retrograde: false, scale: 1, delay: 8, bars: 10, coda: 1, more: [{ interval: 0, delay: 16 }, { interval: 0, delay: 24 }] };

/** The setup the screen starts with: straight, tonal, an octave below after a bar, ten bars, one free bar, semibreves. */
export const DEFAULT_CANON_SPEC: CanonSpec = { level: 'whole', interval: -7, transposition: 'tonal', retrograde: false, scale: 1, delay: 8, bars: 10, coda: 1 };
