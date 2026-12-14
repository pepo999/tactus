/**
 * The setup choices of the canon screen, kept apart from the screen so they can be tested. The first choice is the type of
 * exercise (docs/dubois-canon-design.md); every setup with a layout can be chosen. Picking one value may need others to move
 * with it (a diminution needs a late entry, the entries of three voices must follow each other), which `applyChoice` does.
 */
import { canonLayoutN, type CanonSpec, type FollowerSpec, type InversionAxis } from '../../core';

/** Two voices by the kind of imitation; three and four voices are types of their own. */
export type CanonType = 'similar' | 'contrary' | 'augmentation' | 'diminution' | 'three' | 'four';

export const CANON_TYPES: readonly CanonType[] = ['similar', 'contrary', 'augmentation', 'diminution', 'three', 'four'];

/** The selects of the setup. `place` is the interval or, with an inversion, above / below. */
export type ChoiceField = 'type' | 'place' | 'axis' | 'transposition' | 'delay' | 'place2' | 'axis2' | 'delay2' | 'place3' | 'axis3' | 'delay3' | 'bars' | 'coda';

export type ChoiceValue = string | number;

const BAR = 8;
const INTERVALS = Array.from({ length: 15 }, (_, i) => i - 7);
const DELAYS = Array.from({ length: 27 }, (_, i) => (i + 1) * 4);
const BARS = [8, 9, 10, 11, 12, 13, 14];
const CODAS = [1, 2, 3, 4];

/** The canon the screen starts with: similar motion, an octave below after a bar, ten bars, one free bar. */
export const DEFAULT_CANON_SPEC: CanonSpec = { interval: -7, transposition: 'tonal', scale: 1, delay: 8, bars: 10, coda: 1 };

/** Three voices: a fourth below after a bar, an octave below after three. */
export const DEFAULT_CANON3_SPEC: CanonSpec = { interval: -3, transposition: 'tonal', scale: 1, delay: 8, bars: 10, coda: 1, more: [{ interval: -7, delay: 24 }] };

/** Four voices: a round at the unison, entries a bar apart. */
export const DEFAULT_CANON4_SPEC: CanonSpec = { interval: 0, transposition: 'tonal', scale: 1, delay: 8, bars: 10, coda: 1, more: [{ interval: 0, delay: 16 }, { interval: 0, delay: 24 }] };

export function typeOf(spec: CanonSpec): CanonType {
  const count = spec.more?.length ?? 0;
  if (count > 0) return count === 1 ? 'three' : 'four';
  if (spec.inversion) return 'contrary';
  if (spec.scale === 2) return 'augmentation';
  return spec.scale === 0.5 ? 'diminution' : 'similar';
}

/** What one follower is: its entry and either an interval or an inversion. */
interface Entry {
  interval: number;
  inversion?: NonNullable<FollowerSpec['inversion']>;
  delay: number;
}

const entriesOf = (spec: CanonSpec): Entry[] => [
  { interval: spec.interval, delay: spec.delay, ...(spec.inversion ? { inversion: spec.inversion } : {}) },
  ...(spec.more ?? []),
];

function withEntries(spec: CanonSpec, entries: readonly Entry[]): CanonSpec {
  const [first, ...more] = entries.map(({ interval, inversion, delay }): Entry => ({ interval, delay, ...(inversion ? { inversion } : {}) }));
  const { inversion: _inversion, more: _more, ...own } = spec;
  return { ...own, ...(first as Entry), ...(more.length > 0 ? { more } : {}) };
}

/** Which follower a field is about, and what of it. */
const FOLLOWER_FIELD: Partial<Record<ChoiceField, readonly [number, 'place' | 'axis' | 'delay']>> = {
  place: [0, 'place'],
  axis: [0, 'axis'],
  delay: [0, 'delay'],
  place2: [1, 'place'],
  axis2: [1, 'axis'],
  delay2: [1, 'delay'],
  place3: [2, 'place'],
  axis3: [2, 'axis'],
  delay3: [2, 'delay'],
};

/** The value of a field in a setup. */
export function valueOf(spec: CanonSpec, field: ChoiceField): ChoiceValue {
  if (field === 'type') return typeOf(spec);
  if (field === 'transposition') return spec.transposition;
  if (field === 'bars') return spec.bars;
  if (field === 'coda') return spec.coda;
  const [k, part] = FOLLOWER_FIELD[field] as readonly [number, 'place' | 'axis' | 'delay'];
  const entry = entriesOf(spec)[k];
  if (part === 'delay') return entry?.delay ?? 0;
  if (part === 'axis') return entry?.inversion?.axis ?? 0;
  return entry?.inversion ? entry.inversion.register : (entry?.interval ?? 0);
}

/** The values of `list`, the current one first, then the others from the nearest. */
const near = (current: number, list: readonly number[]): number[] => [current, ...list.filter((v) => v !== current).sort((a, b) => Math.abs(a - current) - Math.abs(b - current) || a - b)];

/** The delays to try, keeping the one of follower `fixed` (if any): the others as close to what they are as the order allows. */
function delayChoices(delays: readonly number[], fixed: number | undefined): number[][] {
  if (delays.length === 1) return (fixed === 0 ? [delays[0] as number] : near(delays[0] as number, DELAYS)).map((delay) => [delay]);
  const anchor = fixed ?? 0;
  // one bar between entries that are out of order; then all one bar apart around the fixed one
  const ordered = [...delays];
  ordered[anchor] = Math.max(ordered[anchor] as number, BAR * (anchor + 1));
  for (let k = anchor + 1; k < ordered.length; k++) ordered[k] = Math.max(ordered[k] as number, (ordered[k - 1] as number) + BAR);
  for (let k = anchor - 1; k >= 0; k--) ordered[k] = Math.min(ordered[k] as number, (ordered[k + 1] as number) - BAR);
  const compact = ordered.map((_, k) => (ordered[anchor] as number) + (k - anchor) * BAR);
  return [ordered, compact];
}

/** The nearest setup with a layout: the field that was just chosen stays, the entries, the length and the free bars may move. */
function repair(spec: CanonSpec, changed: ChoiceField): CanonSpec | undefined {
  const target = FOLLOWER_FIELD[changed];
  const fixed = target?.[1] === 'delay' ? target[0] : undefined;
  const entries = entriesOf(spec);
  const delays = delayChoices(
    entries.map((entry) => entry.delay),
    fixed,
  );
  for (const bars of changed === 'bars' ? [spec.bars] : near(spec.bars, BARS))
    for (const coda of changed === 'coda' ? [spec.coda] : near(spec.coda, CODAS))
      for (const choice of delays) {
        const candidate = { ...withEntries(spec, entries.map((entry, k) => ({ ...entry, delay: choice[k] as number }))), bars, coda };
        if (canonLayoutN(candidate)) return candidate;
      }
  return undefined;
}

/** A change of type starts from that type's usual setup, keeping what still means the same (length, free bars, answers, interval). */
function ofType(spec: CanonSpec, type: CanonType): CanonSpec {
  const keep = { transposition: spec.transposition, bars: spec.bars, coda: spec.coda };
  if (type === 'three') return { ...DEFAULT_CANON3_SPEC, ...keep };
  if (type === 'four') return { ...DEFAULT_CANON4_SPEC, ...keep };
  const two = typeOf(spec) !== 'three' && typeOf(spec) !== 'four';
  const interval = two && !spec.inversion ? spec.interval : -7;
  const delay = two && typeOf(spec) !== 'diminution' ? spec.delay : 8;
  if (type === 'contrary') return { ...keep, interval: 0, inversion: { axis: 1, register: 'below' }, scale: 1, delay };
  if (type === 'augmentation') return { ...keep, interval, scale: 2, delay };
  if (type === 'diminution') return { ...keep, interval, scale: 0.5, delay: 40 };
  return { ...keep, interval, scale: 1, delay };
}

/** The setup that results from choosing `value` in `field`, or `undefined` when no setup can have that value. */
export function applyChoice(spec: CanonSpec, field: ChoiceField, value: ChoiceValue): CanonSpec | undefined {
  if (value === valueOf(spec, field)) return spec;
  if (field === 'type') return repair(ofType(spec, value as CanonType), field);
  if (field === 'transposition') return repair({ ...spec, transposition: value as CanonSpec['transposition'] }, field);
  if (field === 'bars') return repair({ ...spec, bars: value as number }, field);
  if (field === 'coda') return repair({ ...spec, coda: value as number }, field);
  const [k, part] = FOLLOWER_FIELD[field] as readonly [number, 'place' | 'axis' | 'delay'];
  const entries = entriesOf(spec);
  const entry = entries[k];
  if (!entry) return undefined;
  const changed: Entry = { ...entry };
  if (part === 'delay') changed.delay = value as number;
  else if (part === 'axis') {
    // axis 0 is similar motion; a new inversion answers below unless it already had a side
    if (value === 0) {
      delete changed.inversion;
      changed.interval = entry.inversion?.register === 'above' ? 4 : -3;
    } else changed.inversion = { axis: value as InversionAxis, register: entry.inversion?.register ?? 'below' };
  } else if (changed.inversion) changed.inversion = { ...changed.inversion, register: value as 'above' | 'below' };
  else changed.interval = value as number;
  return repair(withEntries(spec, entries.map((e, i) => (i === k ? changed : e))), field);
}

/** The values a select offers for this setup: those some setup can have. */
export function offeredValues(spec: CanonSpec, field: ChoiceField): ChoiceValue[] {
  if (field === 'type') return [...CANON_TYPES];
  if (field === 'transposition') return ['tonal', 'real'];
  const several = (spec.more?.length ?? 0) > 0;
  const part = FOLLOWER_FIELD[field]?.[1];
  const all: ChoiceValue[] =
    field === 'bars'
      ? BARS
      : field === 'coda'
        ? CODAS
        : part === 'axis'
          ? several
            ? [0, 1, 3, 5]
            : [1, 3, 5]
          : part === 'delay'
            ? DELAYS.filter((delay) => !several || delay % BAR === 0)
            : typeof valueOf(spec, field) === 'string'
              ? ['above', 'below']
              : INTERVALS;
  return all.filter((value) => applyChoice(spec, field, value) !== undefined);
}
