/**
 * Transcription, step 3: from the pitch line to notes. All the notes are decided together (dynamic programming over the whole
 * recording): a note costs something, so a slide, a wobble or a scoop is not one; staying away from a note's pitch costs too,
 * so a real change of pitch is; and a clear new attack (the level drops and comes back) makes a new note of the same pitch.
 * Then it is done once more knowing two things the first round found: the key (a pitch between two notes goes to the one of the
 * scale; a clear accidental stays) and how sharp or flat the singer is at each moment (voices drift). Pure.
 */
import { FRAMES_PER_SECOND, type Frame } from './analyser';
import { guessKey, KEY_DEGREES, type GuessedKey } from './key';
import { decibels, pitchLine } from './track';

export interface HeardNote {
  /** Seconds. */
  readonly start: number;
  readonly end: number;
  /** The MIDI number of the written note. */
  readonly midi: number;
  /** The pitch heard, as a fractional MIDI number (median of the steady part). */
  readonly heard: number;
  /** The pitch heard lies about half way between two notes. */
  readonly uncertain: boolean;
  /** Highest level in the note. */
  readonly level: number;
}

export interface Hearing {
  readonly notes: readonly HeardNote[];
  /** The key found, or the one that was given. */
  readonly key?: GuessedKey;
}

/** The price of a note, in units of "one frame a third of a semitone and a half off". */
const NOTE_COST = 14;
/** A note that starts without an attack costs a loose performer more: it is often a slide or a falling end. */
const SLURRED_COST = 12;
/** How far a held pitch may wander before it counts (semitones). */
const SPREAD = 0.45;
const FAR_COST = 2;
/** A frame of an attack (the slide into a note) costs this at least: attacks are short. */
const ATTACK_COST = 0.9;
const ATTACK_SPREAD = 2;
/** A silent frame inside a note, and a sounding frame outside any. */
const HOLE_COST = 0.3;
const UNWRITTEN_COST = 1.6;
/** What a note foreign to the key costs, for each frame and once, when the performer's pitch is loose (a voice); see `looseness`. */
const FOREIGN_COST = 0.9;
const FOREIGN_NOTE_COST = 35;
const LEADING_SHARE = 0.2;
/** The rise of the level that is certainly an attack, and the one that is only a voice's wobble (dB). */
const WOBBLE_DB = 5;
const ATTACK_DB = 11;
/** What a certain attack is worth: more than the price of the note it starts. */
const ATTACK_WORTH = 19;
/** A piece this short before or after a note of the same pitch belongs to it (seconds; a loose performer is given a little more). */
const FRAGMENT_SECONDS = 0.12;
const LOOSE_FRAGMENT_SECONDS = 0.04;
const FRAGMENT_GAP_SECONDS = 0.08;
/** Notes shorter than this are not written. */
const MIN_SECONDS = 0.07;
const UNCERTAIN = 0.35;
/**
 * A stray sound (a knock, a squeak, the hiss of a consonant) heard as a note: short, and so far from the melody around it that nobody
 * sings or plays it there. All three must hold, so a real leap stays: a short note, STRAY_SEMITONES from the pitch the melody has in
 * the seconds around it, and at least an octave from the notes just before and after.
 */
const STRAY_SECONDS = 0.25;
const STRAY_SEMITONES = 19;
const STRAY_LEAP = 12;
const STRAY_AROUND_SECONDS = 4;
/** The drift of the singer is followed over about this many seconds. */
const DRIFT_SECONDS = 3;

const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? (sorted[mid] as number) : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2;
};

/** For every frame, 0..1: how surely a new attack happens there. Only the steepest frame of a rise counts. */
export function attacks(frames: readonly Frame[]): Float64Array {
  const db = frames.map((f) => decibels(f.level));
  const rise = frames.map((_, i) => {
    const before = Math.min(...db.slice(Math.max(0, i - 6), i + 1));
    const after = Math.max(...db.slice(i, i + 6));
    // the sound was there before the drop: otherwise it is the noise of the room, and the silence tells the note by itself
    return after - before;
  });
  const result = new Float64Array(frames.length);
  for (let i = 1; i + 1 < frames.length; i++) {
    const here = rise[i] as number;
    if (here < WOBBLE_DB) continue;
    const near = rise.slice(Math.max(0, i - 6), i + 7);
    if (here < Math.max(...near)) continue;
    // the middle of the rise: several frames share the same value, the one where the level moves most is taken
    let best = i;
    for (let k = Math.max(1, i - 3); k <= Math.min(frames.length - 2, i + 6); k++) {
      if ((db[k + 1] as number) - (db[k - 1] as number) > (db[best + 1] as number) - (db[best - 1] as number)) best = k;
    }
    result[best] = Math.max(result[best] as number, Math.min(1, (here - WOBBLE_DB) / (ATTACK_DB - WOBBLE_DB)));
    i += 5;
  }
  return result;
}

/** How far the recording lies from the 12-note grid, -0.5..0.5: a circular mean over the steady frames. */
export function tuningOffset(line: readonly (number | undefined)[]): number {
  let x = 0;
  let y = 0;
  for (let i = 2; i + 2 < line.length; i++) {
    const [before, here, after] = [line[i - 2], line[i], line[i + 2]];
    if (before === undefined || here === undefined || after === undefined || Math.abs(after - before) > 0.25) continue;
    x += Math.cos(2 * Math.PI * here);
    y += Math.sin(2 * Math.PI * here);
  }
  return x === 0 && y === 0 ? 0 : Math.atan2(y, x) / (2 * Math.PI);
}

interface Span {
  /** Frames: first of the attack, first of the steady part, one past the last. */
  readonly from: number;
  readonly steady: number;
  readonly to: number;
  readonly midi: number;
}

/** The cheapest reading of the line as notes. `offset` = how sharp the singer is at each frame. */
function readNotes(line: readonly (number | undefined)[], attack: Float64Array, offset: Float64Array, key: GuessedKey | undefined, loose: number): Span[] {
  const sounding = line.filter((p): p is number => p !== undefined);
  if (sounding.length === 0) return [];
  const low = Math.floor(sounding.reduce((a, b) => Math.min(a, b))) - 1;
  const high = Math.ceil(sounding.reduce((a, b) => Math.max(a, b))) + 1;
  const count = high - low + 1;
  const foreign = Array.from({ length: count }, (_, p) => {
    if (!key) return 0;
    const degree = (((low + p - key.tonic) % 12) + 12) % 12;
    // the leading note is the rarest of the scale, and a low tonic is easily taken for it
    return !KEY_DEGREES[key.scale].includes(degree) ? loose : degree === 11 ? loose * LEADING_SHARE : 0;
  });
  // states: 0 = no note, 1..count = the attack of a pitch, count+1..2 count = its steady part
  const size = 1 + 2 * count;
  let cost = new Float64Array(size).fill(Infinity);
  cost[0] = 0;
  const back: Int32Array[] = [];
  for (let i = 0; i < line.length; i++) {
    const heard = line[i];
    const pitch = heard === undefined ? undefined : heard - (offset[i] as number);
    const strike = attack[i] as number;
    // a new note may follow silence or any steady note; the best of each is found once
    let last = 1 + count;
    for (let s = 1 + count; s < size; s++) if ((cost[s] as number) < (cost[last] as number)) last = s;
    const silent = cost[0] as number;
    const enterAny = Math.min(silent, cost[last] as number) + NOTE_COST + SLURRED_COST * loose * (1 - strike) - ATTACK_WORTH * strike;
    const entry = silent <= (cost[last] as number) ? 0 : last;
    const next = new Float64Array(size);
    const from = new Int32Array(size);
    // no note
    next[0] = Math.min(silent, cost[last] as number) + (pitch === undefined ? 0 : UNWRITTEN_COST);
    from[0] = entry;
    for (let p = 0; p < count; p++) {
      const away = pitch === undefined ? 0 : pitch - (low + p);
      const a = 1 + p;
      const s = 1 + count + p;
      const enter = enterAny + FOREIGN_NOTE_COST * (foreign[p] as number);
      const inAttack = pitch === undefined ? HOLE_COST : ATTACK_COST + Math.min(FAR_COST, (away / ATTACK_SPREAD) ** 2 / 2);
      const inNote = pitch === undefined ? HOLE_COST : Math.min(FAR_COST, (away / SPREAD) ** 2 / 2) + FOREIGN_COST * (foreign[p] as number);
      const stay = cost[a] as number;
      next[a] = Math.min(stay, enter) + inAttack;
      from[a] = stay <= enter ? a : entry;
      const held = cost[s] as number;
      next[s] = Math.min(held, stay) + inNote;
      from[s] = held <= stay ? s : a;
    }
    back.push(from);
    cost = next;
  }
  let state = 0;
  for (let s = 0; s < size; s++) if ((s === 0 || s > count) && (cost[s] as number) < (cost[state] as number)) state = s;
  const path = new Int32Array(line.length);
  for (let i = line.length - 1; i >= 0; i--) {
    path[i] = state;
    state = (back[i] as Int32Array)[state] as number;
  }
  const spans: Span[] = [];
  for (let i = 0; i < path.length; ) {
    if (path[i] === 0) {
      i++;
      continue;
    }
    const from = i;
    while (i < path.length && (path[i] as number) >= 1 && (path[i] as number) <= count) i++;
    const steady = i;
    const held = path[steady];
    if (held === undefined || held === 0) continue;
    while (i < path.length && path[i] === held) i++;
    let to = i;
    while (to > steady && line[to - 1] === undefined) to--;
    if (to > steady) spans.push({ from, steady, to, midi: low + held - 1 - count });
  }
  return spans;
}

const heardOf = (line: readonly (number | undefined)[], span: Span): number => {
  const values = line.slice(span.steady, span.to).filter((p): p is number => p !== undefined);
  // the end of a note often falls: the middle of it says what it is
  const cut = values.length >= 12 ? values.slice(0, Math.ceil(values.length * 0.85)) : values;
  return median(cut);
};

/** How sharp the singer is at each frame, from the notes read so far: a mean over the notes nearby, the long ones counting more. */
function drift(line: readonly (number | undefined)[], spans: readonly Span[], fallback: number): Float64Array {
  const points = spans.map((span) => ({ at: (span.steady + span.to) / 2, off: heardOf(line, span) - span.midi, weight: Math.min(60, span.to - span.steady) }));
  const reach = DRIFT_SECONDS * FRAMES_PER_SECOND;
  return Float64Array.from(line, (_, i) => {
    let sum = fallback * 60;
    let weights = 60;
    for (const point of points) {
      const weight = point.weight * Math.exp(-(((point.at - i) / reach) ** 2));
      sum += weight * point.off;
      weights += weight;
    }
    return sum / weights;
  });
}

/**
 * How loosely the performer holds the pitch, 0..1, from how far the notes read lie from the grid: 0 for an instrument (its
 * accidentals are meant), 1 for an untrained voice (a short note outside the key is more likely a miss).
 */
function looseness(line: readonly (number | undefined)[], spans: readonly Span[], offsets: Float64Array): number {
  let sum = 0;
  let weights = 0;
  for (const span of spans) {
    const weight = Math.min(60, span.to - span.steady);
    sum += weight * Math.abs(heardOf(line, span) - (offsets[(span.steady + span.to) >> 1] as number) - span.midi);
    weights += weight;
  }
  return weights === 0 ? 0 : Math.max(0, Math.min(1, (sum / weights - 0.04) / 0.08));
}

/** Joins the pieces of a note that a stumble of the voice, or a key let go late, has cut. */
function joinFragments(spans: readonly Span[], loose: number): Span[] {
  const short = (FRAGMENT_SECONDS + LOOSE_FRAGMENT_SECONDS * loose) * FRAMES_PER_SECOND;
  const result: Span[] = [];
  for (const span of spans) {
    const last = result[result.length - 1];
    if (last && last.midi === span.midi && span.from - last.to <= FRAGMENT_GAP_SECONDS * FRAMES_PER_SECOND && Math.min(last.to - last.from, span.to - span.from) <= short) {
      // a short piece before a new attack is the slide or the overlap that leads to it: the note starts at the attack
      const early = last.to - last.from <= short;
      result[result.length - 1] = { ...last, ...(early ? { from: span.from, steady: span.steady } : {}), to: span.to };
    } else result.push(span);
  }
  return result;
}

/** The stray sounds among the notes read (see STRAY_SECONDS). */
function straySpans(spans: readonly Span[]): Span[] {
  const centre = (s: Span): number => (s.from + s.to) / 2;
  const far = spans.map((span) => {
    if (span.to - span.from > STRAY_SECONDS * FRAMES_PER_SECOND) return false;
    // the middle pitch of the melody nearby, every note counting as long as it lasts: a few stray sounds cannot move it
    const near = spans.filter((s) => s !== span && Math.abs(centre(s) - centre(span)) <= STRAY_AROUND_SECONDS * FRAMES_PER_SECOND).sort((a, b) => a.midi - b.midi);
    const total = near.reduce((sum, s) => sum + s.to - s.from, 0);
    let sum = 0;
    const middle = near.find((s) => (sum += s.to - s.from) >= total / 2);
    return middle !== undefined && Math.abs(span.midi - middle.midi) >= STRAY_SEMITONES;
  });
  return spans.filter((span, i) => {
    if (!far[i]) return false;
    const before = spans.slice(0, i).filter((_, k) => !far[k]).at(-1);
    const after = spans.find((_, k) => k > i && !far[k]);
    return [before, after].every((s) => s === undefined || Math.abs(span.midi - s.midi) >= STRAY_LEAP);
  });
}

/** The notes of a recording. A key the user has fixed is taken as it is; otherwise it is guessed from the first reading. */
export function hearNotes(frames: readonly Frame[], fixed?: GuessedKey): Hearing {
  const line = pitchLine(frames);
  const attack = attacks(frames);
  const seconds = (frame: number): number => (frames[Math.min(frame, frames.length - 1)] as Frame).time;
  const offset = tuningOffset(line);
  /** Reads the notes; the frames of a stray sound become silent and the notes are read again, so that a note it had cut is whole. */
  const read = (offsets: Float64Array, key: GuessedKey | undefined, loose: number): Span[] => {
    for (let round = 0; ; round++) {
      const found = readNotes(line, attack, offsets, key, loose);
      const stray = straySpans(found);
      if (stray.length === 0) return found;
      if (round === 3) return found.filter((span) => !stray.includes(span));
      for (const span of stray) {
        line.fill(undefined, span.from, span.to);
        attack.fill(0, span.from, span.to);
      }
    }
  };
  let spans = read(new Float64Array(line.length).fill(offset), fixed, 0);
  const timed = (): { start: number; end: number; midi: number }[] => spans.map((s) => ({ start: seconds(s.from), end: seconds(s.to), midi: s.midi }));
  let key = fixed ?? guessKey(timed());
  let offsets = new Float64Array(line.length).fill(offset);
  let loose = 0;
  for (let round = 0; round < 2 && spans.length > 0; round++) {
    offsets = Float64Array.from(drift(line, spans, offset));
    loose = looseness(line, spans, offsets);
    spans = joinFragments(read(offsets, key, loose), loose);
    key = fixed ?? guessKey(timed());
  }
  const notes = spans
    .filter((s) => s.to - s.from >= MIN_SECONDS * FRAMES_PER_SECOND)
    .map((s): HeardNote => {
      const heard = heardOf(line, s);
      const away = Math.abs(heard - (offsets[(s.steady + s.to) >> 1] as number) - s.midi);
      return {
        start: seconds(s.from),
        end: seconds(s.to),
        midi: s.midi,
        heard,
        uncertain: away > UNCERTAIN,
        level: frames.slice(s.from, s.to).reduce((top, f) => Math.max(top, f.level), 0),
      };
    });
  return { notes, ...(key ? { key } : {}) };
}
