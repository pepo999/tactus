/**
 * The setup choices of the canon screen, kept apart from the screen so they can be tested. The first choice is the type of
 * exercise (docs/dubois-canon-design.md); every setup with a layout can be chosen. Picking one value may need others to move
 * with it (a diminution needs a late entry, the entries of three voices must follow each other), which `applyChoice` does.
 */
import { barLength, CANTUS_PARTS, canonLayoutN, followerCount, isCounterTime, type CanonSpec, type FollowerSpec, type InversionAxis } from '../../core';

/**
 * The kinds of two-voice canon. The number of voices is not a choice of the setup: it is picked on the counterpoint menu,
 * and three and four voices have one kind, where each answer may be inverted on its own.
 */
export type CanonType = 'similar' | 'contrary' | 'retrograde' | 'augmentation' | 'diminution' | 'countertime';

/** In Dubois' order of difficulty. */
export const CANON_TYPES: readonly CanonType[] = ['similar', 'contrary', 'retrograde', 'augmentation', 'diminution', 'countertime'];

const severalVoices = (spec: CanonSpec): boolean => (spec.more?.length ?? 0) > 0;

/** The selects of the setup. `place` is the interval or, with an inversion, above / below. */
export type ChoiceField = 'type' | 'metre' | 'infinite' | 'withCantus' | 'free' | 'cantus' | 'unit' | 'place' | 'axis' | 'transposition' | 'delay' | 'place2' | 'axis2' | 'delay2' | 'place3' | 'axis3' | 'delay3' | 'bars' | 'coda' | 'modulate';

export type ChoiceValue = string | number;

const INTERVALS = Array.from({ length: 15 }, (_, i) => i - 7);
const DELAYS = Array.from({ length: 27 }, (_, i) => (i + 1) * 4);
/** Counter-time: an odd number of crotchets. */
const COUNTER_DELAYS = Array.from({ length: 27 }, (_, i) => i * 4 + 2);
/** In three: whole bars, and for counter-time the other two beats. */
const CROTCHETS = Array.from({ length: 41 }, (_, i) => (i + 1) * 2);
const TRIPLE_DELAYS = CROTCHETS.filter((d) => d % 6 === 0);
const TRIPLE_COUNTER_DELAYS = CROTCHETS.filter((d) => d % 6 !== 0);
const UNITS = [1, 2] as const;
const BARS = [8, 9, 10, 11, 12, 13, 14];
const CODAS = [1, 2, 3, 4];

/** The canon the screen starts with: similar motion, an octave below after a bar, ten bars, one free bar. */
export const DEFAULT_CANON_SPEC: CanonSpec = { interval: -7, transposition: 'tonal', scale: 1, delay: 8, bars: 10, coda: 1 };

/** Two voices over a given cantus firmus, in the bass: the answer a fifth above after a bar. */
export const DEFAULT_CANON_CF_SPEC: CanonSpec = { interval: 4, transposition: 'tonal', scale: 1, delay: 8, bars: 10, coda: 1, cantus: 'bass' };

/** Three voices imitating over a given cantus firmus, in the bass: a fifth above after a bar, an octave above after two. */
export const DEFAULT_CANON_CF3_SPEC: CanonSpec = { interval: 4, transposition: 'tonal', scale: 1, delay: 8, bars: 10, coda: 1, cantus: 'bass', more: [{ interval: 7, delay: 16 }] };

/** Three voices: a fourth below after a bar, an octave below after three. */
export const DEFAULT_CANON3_SPEC: CanonSpec = { interval: -3, transposition: 'tonal', scale: 1, delay: 8, bars: 10, coda: 1, more: [{ interval: -7, delay: 24 }] };

/** Four voices: a round at the unison, entries a bar apart. */
export const DEFAULT_CANON4_SPEC: CanonSpec = { interval: 0, transposition: 'tonal', scale: 1, delay: 8, bars: 10, coda: 1, more: [{ interval: 0, delay: 16 }, { interval: 0, delay: 24 }] };

export function typeOf(spec: CanonSpec): CanonType {
  if (spec.retrograde) return 'retrograde';
  if (isCounterTime(spec)) return 'countertime';
  if (spec.inversion) return 'contrary';
  if (spec.scale === 2) return 'augmentation';
  return spec.scale === 0.5 ? 'diminution' : 'similar';
}

/** What one follower is: its entry and either an interval or an inversion. */
interface Entry {
  interval: number;
  inversion?: NonNullable<FollowerSpec['inversion']>;
  delay: number;
  /** A free voice instead of a follower: it only has a side (`interval` 8 above, -8 below). */
  free?: true;
}

const entriesOf = (spec: CanonSpec): Entry[] => [
  { interval: spec.interval, delay: spec.delay, ...(spec.inversion ? { inversion: spec.inversion } : {}) },
  ...(spec.more ?? []),
];

/** The voice position of a free voice: above or below the voices in imitation. */
const FREE_ABOVE = 8;

function withEntries(spec: CanonSpec, entries: readonly Entry[]): CanonSpec {
  const [first, ...more] = entries.map(({ interval, inversion, delay, free }): Entry => ({ interval, delay, ...(inversion ? { inversion } : {}), ...(free ? { free } : {}) }));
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
  if (field === 'modulate') return spec.modulate ? 'yes' : 'no';
  if (field === 'infinite') return spec.infinite ? 'yes' : 'no';
  if (field === 'metre') return spec.metre ?? '4/4';
  if (field === 'bars') return spec.bars;
  if (field === 'coda') return spec.coda;
  if (field === 'unit') return spec.retrograde ?? 0;
  if (field === 'withCantus') return spec.cantus ? 'yes' : 'no';
  if (field === 'free') return spec.more?.some((f) => f.free) ? 'yes' : 'no';
  if (field === 'cantus') return spec.cantus ?? '';
  const [k, part] = FOLLOWER_FIELD[field] as readonly [number, 'place' | 'axis' | 'delay'];
  const entry = entriesOf(spec)[k];
  if (part === 'delay') return entry?.delay ?? 0;
  if (part === 'axis') return entry?.inversion?.axis ?? 0;
  return entry?.inversion ? entry.inversion.register : (entry?.interval ?? 0);
}

/** The setup without the return to the beginning: it ends again, with a free bar at least. */
function ending(spec: CanonSpec): CanonSpec {
  const { infinite, ...rest } = spec;
  return infinite ? { ...rest, coda: Math.max(1, rest.coda) } : spec;
}

/** Whether this setup may go round for ever: similar or contrary motion, with no given cantus firmus. */
const canBeInfinite = (spec: CanonSpec): boolean => !spec.cantus && (typeOf(spec) === 'similar' || typeOf(spec) === 'contrary');

/** The setup in the other metre: every entry after as many bars as before (counter-time: on the last beat of its bar). */
function inMetre(spec: CanonSpec, metre: '3/4' | '4/4'): CanonSpec {
  if (metre === (spec.metre ?? '4/4')) return spec;
  const { metre: _was, ...rest } = spec;
  const next: CanonSpec = metre === '3/4' ? { ...rest, metre } : rest;
  const [from, to] = [barLength(spec), barLength(next)];
  const moved = (delay: number): number => (isCounterTime(spec) ? Math.floor(delay / from) * to + to - 2 : Math.max(1, Math.round(delay / from)) * to);
  return withEntries(next, entriesOf(spec).map((entry) => (entry.free ? entry : { ...entry, delay: moved(entry.delay) })));
}

/** The voices of the exercise, the given cantus firmus included. */
const totalVoices = (spec: CanonSpec): number => 1 + followerCount(spec) + (spec.cantus ? 1 : 0);

/**
 * Switches the given cantus firmus on or off with the number of voices unchanged: with it one follower is dropped (the last), without it
 * a follower is added, entering a bar after the last. Several followers are straight or inverted canons at scale 1 on whole bars, so
 * those are set too.
 */
function withCantus(spec: CanonSpec, on: boolean): CanonSpec | undefined {
  if (on === (spec.cantus !== undefined)) return spec;
  // a free voice only exists over a given cantus firmus: it becomes a follower again first
  if (!on && spec.more?.some((f) => f.free)) {
    const plain = withFree(spec, false);
    return plain ? withCantus(plain, false) : undefined;
  }
  const entries = entriesOf(spec);
  if (on) {
    if (entries.length < 2) return undefined;
    // the given melody is in semibreves
    const inFour = inMetre(ending(spec), '4/4');
    return repair({ ...withEntries(inFour, entriesOf(inFour).slice(0, -1)), cantus: 'bass' }, 'withCantus');
  }
  const last = entries[entries.length - 1] as Entry;
  const { cantus: _cantus, retrograde: _retrograde, ...rest } = spec;
  const BAR = barLength(spec);
  const wholeBars = (delay: number): number => Math.max(BAR, delay - (delay % BAR));
  const first = entries.map((entry) => ({ ...entry, delay: wholeBars(entry.delay) }));
  return repair({ ...withEntries({ ...rest, scale: 1 }, [...first, { interval: 0, delay: wholeBars(last.delay) + BAR }]) }, 'withCantus');
}

/**
 * Dubois' two voices in imitation and one free voice over a given cantus firmus: the free voice takes the place of the second follower
 * (so the voices stay four), and the other way round.
 */
function withFree(spec: CanonSpec, on: boolean): CanonSpec | undefined {
  const entries = entriesOf(spec);
  if (on === entries.some((e) => e.free)) return spec;
  if (on) {
    if (!spec.cantus || entries.length !== 2) return undefined;
    return repair(withEntries(spec, [entries[0] as Entry, { interval: FREE_ABOVE, delay: 0, free: true }]), 'free');
  }
  const first = entries[0] as Entry;
  const BAR = barLength(spec);
  const wholeBar = Math.max(BAR, first.delay - (first.delay % BAR)) + BAR;
  return repair(withEntries({ ...spec, scale: 1 }, [first, { interval: 0, delay: wholeBar }]), 'free');
}

/** The values of `list`, the current one first, then the others from the nearest. */
const near = (current: number, list: readonly number[]): number[] => [current, ...list.filter((v) => v !== current).sort((a, b) => Math.abs(a - current) - Math.abs(b - current) || a - b)];

/** The delays to try, keeping the one of follower `fixed` (if any): the others as close to what they are as the order allows. */
function delayChoices(delays: readonly number[], fixed: number | undefined, list: readonly number[], BAR: number): number[][] {
  if (delays.length === 1) return (fixed === 0 ? [delays[0] as number] : near(delays[0] as number, list)).map((delay) => [delay]);
  const anchor = fixed ?? 0;
  // one bar between entries that are out of order; then all one bar apart around the fixed one
  const ordered = [...delays];
  ordered[anchor] = Math.max(ordered[anchor] as number, BAR * (anchor + 1));
  for (let k = anchor + 1; k < ordered.length; k++) ordered[k] = Math.max(ordered[k] as number, (ordered[k - 1] as number) + BAR);
  for (let k = anchor - 1; k >= 0; k--) ordered[k] = Math.min(ordered[k] as number, (ordered[k + 1] as number) - BAR);
  const compact = ordered.map((_, k) => (ordered[anchor] as number) + (k - anchor) * BAR);
  return [ordered, compact];
}

/** The entries a two-voice setup of this kind can have. */
function delaysFor(spec: CanonSpec): readonly number[] {
  if (spec.metre) return typeOf(spec) === 'countertime' ? TRIPLE_COUNTER_DELAYS : TRIPLE_DELAYS;
  if (spec.infinite) return DELAYS.filter((d) => d % barLength(spec) === 0);
  return typeOf(spec) === 'countertime' ? COUNTER_DELAYS : DELAYS;
}

/** The nearest setup with a layout: the field that was just chosen stays, the entries, the length and the free bars may move. */
function repair(spec: CanonSpec, changed: ChoiceField): CanonSpec | undefined {
  const target = FOLLOWER_FIELD[changed];
  const fixed = target?.[1] === 'delay' ? target[0] : undefined;
  const entries = entriesOf(spec);
  const delays = delayChoices(
    entries.map((entry) => entry.delay),
    fixed,
    delaysFor(spec),
    barLength(spec),
  );
  for (const bars of changed === 'bars' ? [spec.bars] : near(spec.bars, BARS))
    for (const coda of changed === 'coda' ? [spec.coda] : spec.infinite ? [0] : near(spec.coda, CODAS))
      for (const choice of delays) {
        const candidate = { ...withEntries(spec, entries.map((entry, k) => ({ ...entry, delay: entry.free ? 0 : (choice[k] as number) }))), bars, coda };
        if (canonLayoutN(candidate)) return candidate;
      }
  return undefined;
}

/** A change of type starts from that type's usual setup, keeping what still means the same (length, free bars, answers, interval). */
function ofType(spec: CanonSpec, type: CanonType): CanonSpec {
  const infinite = spec.infinite && (type === 'similar' || type === 'contrary');
  const bar = barLength(spec);
  const keep = { ...(spec.metre ? { metre: spec.metre } : {}), transposition: spec.transposition, bars: spec.bars, coda: infinite ? 0 : ending(spec).coda, ...(infinite ? { infinite } : {}), ...(spec.cantus ? { cantus: spec.cantus } : {}) };
  const interval = spec.inversion ? -7 : spec.interval;
  const from = typeOf(spec);
  const delay = from !== 'diminution' && from !== 'countertime' ? spec.delay : bar;
  if (type === 'retrograde') return { ...keep, interval, scale: 1, delay: Math.max(bar, delay - (delay % bar)), retrograde: 1 };
  if (type === 'countertime') return { ...keep, interval, scale: 1, delay: bar - 2 };
  if (type === 'contrary') return { ...keep, interval: 0, inversion: { axis: 1, register: 'below' }, scale: 1, delay };
  if (type === 'augmentation') return { ...keep, interval, scale: 2, delay };
  if (type === 'diminution') return { ...keep, interval, scale: 0.5, delay: 5 * bar };
  return { ...keep, interval, scale: 1, delay };
}

/** The setup that results from choosing `value` in `field`, or `undefined` when no setup can have that value. */
export function applyChoice(spec: CanonSpec, field: ChoiceField, value: ChoiceValue): CanonSpec | undefined {
  if (value === valueOf(spec, field)) return spec;
  if (field === 'modulate') {
    const { modulate: _was, ...rest } = spec;
    return value === 'yes' ? { ...rest, modulate: true } : rest;
  }
  const next = applyBase(spec, field, value);
  // the modulation setting belongs to the whole exercise: no other choice changes it
  return next && spec.modulate ? { ...next, modulate: true } : next;
}

function applyBase(spec: CanonSpec, field: ChoiceField, value: ChoiceValue): CanonSpec | undefined {
  if (field === 'type') return severalVoices(spec) ? undefined : repair(ofType(spec, value as CanonType), field);
  if (field === 'infinite') return value === 'yes' ? (canBeInfinite(spec) ? repair({ ...spec, infinite: true, coda: 0 }, field) : undefined) : repair(ending(spec), field);
  if (field === 'metre') return value === '3/4' && spec.cantus ? undefined : repair(inMetre(spec, value as '3/4' | '4/4'), field);
  if (field === 'transposition') return repair({ ...spec, transposition: value as CanonSpec['transposition'] }, field);
  if (field === 'bars') return repair({ ...spec, bars: value as number }, field);
  if (field === 'coda') return repair({ ...spec, coda: value as number }, field);
  if (field === 'withCantus') return withCantus(spec, value === 'yes');
  if (field === 'free') return withFree(spec, value === 'yes');
  if (field === 'cantus') return spec.cantus ? repair({ ...spec, cantus: value as CanonSpec['cantus'] & string }, field) : undefined;
  if (field === 'unit') return spec.retrograde ? repair({ ...spec, retrograde: value as 1 | 2 }, field) : undefined;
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
  if (field === 'type') return severalVoices(spec) ? [] : [...CANON_TYPES];
  if (field === 'transposition') return ['tonal', 'real'];
  if (field === 'modulate') return ['no', 'yes'];
  if (field === 'metre') return spec.cantus ? [] : ['4/4', '3/4'];
  if (field === 'infinite') return canBeInfinite(spec) ? ['no', 'yes'] : [];
  if (field === 'coda' && spec.infinite) return [];
  if (field === 'withCantus') return totalVoices(spec) >= 3 ? ['no', 'yes'] : [];
  if (field === 'free') return spec.cantus && totalVoices(spec) === 4 ? ['no', 'yes'] : [];
  if (field === 'cantus') return spec.cantus ? [...CANTUS_PARTS] : [];
  if (field === 'unit') return spec.retrograde ? UNITS.filter((unit) => applyChoice(spec, field, unit) !== undefined) : [];
  const several = severalVoices(spec);
  const part = FOLLOWER_FIELD[field]?.[1];
  const all: ChoiceValue[] =
    field === 'bars'
      ? BARS
      : field === 'coda'
        ? CODAS
        : part === 'axis'
          ? // a retrograde or counter-time answer may move either way; in the other two-voice types the axis is the type itself
            several || typeOf(spec) === 'retrograde' || typeOf(spec) === 'countertime'
            ? [0, 1, 3, 5]
            : [1, 3, 5]
          : part === 'delay'
            ? delaysFor(spec).filter((delay) => !(several || spec.infinite) || delay % barLength(spec) === 0)
            : typeof valueOf(spec, field) === 'string'
              ? ['above', 'below']
              : entriesOf(spec)[FOLLOWER_FIELD[field]?.[0] ?? 0]?.free
                ? [FREE_ABOVE, -FREE_ABOVE]
                : INTERVALS;
  return all.filter((value) => applyChoice(spec, field, value) !== undefined);
}
