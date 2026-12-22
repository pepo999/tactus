/**
 * Harmony with decorations ("Fioriture"; design in docs/harmony-ornaments-design.md). The chord is still the skeleton: one chord
 * per beat (a slot, see `core/timeSignature.ts`). Inside a beat a written voice may hold a crotchet, split it into two quavers
 * (the second is the "afterbeat") or tie its last note into the next beat. The chord of a beat is read from the notes sounding
 * on it, after replacing the voices whose note is an accented non-chord tone (suspension, retardation, appoggiatura, accented
 * passing tone) by the note it resolves to; every other note that is not a tone of the chord has to be an accepted unaccented
 * non-chord tone, or it is `unexplainedNote`. The existing chord and move rules (`harmony.ts`) run unchanged on the skeleton
 * (one note per voice per beat); the melodic and parallel rules also run on the surface, every point where a note starts.
 *
 * Pure and used by the checker; the solver and the ornamenting pass will use the very same functions. The rules on the notes foreign to
 * the chord follow Dubois' harmony treatise (paragraphs 112, 117 and 127-144; see docs/rule-check.md). Rules marked [varies] are
 * textbook-standard readings where Dubois and the design are silent.
 */
import { barsOfSlots, midi, slotDuration, slotPosition, HARMONY_RANGES, type Duration, type Exercise, type Metre, type SlotPosition, type Voice, type VoiceEvent } from '../core';
import {
  readChord,
  cadenceFindings,
  openingFindings,
  chordMoveFindings,
  contextOf,
  givenVoiceOf,
  harmonyScale,
  leapFindings,
  lineFindings,
  pitchClassOf,
  resolutionFindings,
  slotFindings,
  type Bar,
  type ChordAnalysis,
  type Finding,
  type HarmonyContext,
  type SlotSurroundings,
} from './harmony';
import { assignKeys, costIn, keyFindings, labelIn, localKeys, moveKey, type LocalKey } from './harmonyKeys';
import { markPedals, withPedal } from './harmonyPedals';
import { violation } from './helpers';
import type { NoteRef, RuleId, Severity, Violation } from './types';

// ---------------------------------------------------------------- slot frames

/** One voice in one slot, as the rules see it. */
export interface VoiceInSlot {
  /** Midi note sounding at the start of the slot. */
  readonly onset: number;
  /** Index of the event that sounds at the start of the slot (the second of two tied events when the note comes from before). */
  readonly onsetEvent: number;
  /** False when the onset note is tied in from the previous slot (or the previous quaver). */
  readonly struck: boolean;
  /** Start time, in eighths from the beginning, of the tie chain the onset note belongs to. */
  readonly since: number;
  /** A new note at the second quaver of the slot. */
  readonly afterbeat?: { readonly midi: number; readonly event: number };
  /** Midi note sounding at the end of the slot (the afterbeat if any, else the onset). */
  readonly last: number;
}

export interface SlotFrame {
  readonly index: number;
  /** With real measures only. */
  readonly position?: SlotPosition;
  /** 0 = soprano ... 3 = bass. */
  readonly voices: readonly VoiceInSlot[];
}

const eighthsOf = (d: Duration): number => (d.numerator * 8) / d.denominator;

/** The note of an event; a rest has none, or with `gaps` (an exercise still being written) it is a missing note, `NaN`, which belongs to no chord. */
const noteOf = (event: VoiceEvent | undefined, gaps: boolean): number | undefined => (event?.kind === 'note' ? midi(event.pitch) : event && gaps ? NaN : undefined);

/** Walks a voice with a time cursor in eighths; undefined when an event is a rest (unless `gaps`), is off the grid or crosses a slot. */
function measuredSlots(voice: Voice, count: number, metre: Metre, gaps: boolean): VoiceInSlot[] | undefined {
  const finalStart = 2 * (count - 1);
  const slots: VoiceInSlot[] = [];
  let time = 0;
  let since = 0;
  let previousTied = false;
  for (let index = 0; index < voice.events.length; index++) {
    const event = voice.events[index] as VoiceEvent;
    const note = noteOf(event, gaps);
    if (note === undefined) return undefined;
    const length = eighthsOf(event.duration);
    if (!Number.isInteger(length) || length < 1) return undefined;
    const slot = time >= finalStart ? count - 1 : Math.floor(time / 2);
    const limit = slot === count - 1 ? finalStart + 2 * metre.beats : 2 * slot + 2;
    if (time + length > limit) return undefined;
    const tiedIn = index > 0 && previousTied;
    if (!tiedIn) since = time;
    if (time === (slot === count - 1 ? finalStart : 2 * slot)) {
      if (slot === count - 1 && length !== 2 * metre.beats) return undefined;
      slots[slot] = { onset: note, onsetEvent: index, struck: !tiedIn, since, last: note };
    } else {
      const entry = slots[slot];
      if (!entry || slot === count - 1) return undefined;
      slots[slot] = { ...entry, afterbeat: { midi: note, event: index }, last: note };
    }
    time += length;
    previousTied = event.kind === 'note' && event.tiedToNext;
  }
  return slots.length === count && slots.every((slot) => slot !== undefined) ? slots : undefined;
}

/**
 * The slots of an exercise of four voices, or undefined when it has another shape (a rest, an event that crosses a slot, a note
 * that does not fit the grid of eighths). With a metre a slot is a beat, the last the whole final bar; without one (the old
 * exercises with one chord per bar) every event is a slot and nothing is decorated.
 * With `gaps` a rest stands for a note not written yet (`NaN`).
 */
export function slotFrames(exercise: Exercise, gaps = false): SlotFrame[] | undefined {
  if (exercise.voices.length !== 4) return undefined;
  const { metre } = exercise;
  if (!metre) {
    const length = exercise.voices[0]?.events.length ?? 0;
    const frames: SlotFrame[] = [];
    for (let index = 0; index < length; index++) {
      const voices: VoiceInSlot[] = [];
      for (const voice of exercise.voices) {
        const note = noteOf(voice.events[index], gaps);
        if (voice.events.length !== length || note === undefined) return undefined;
        voices.push({ onset: note, onsetEvent: index, struck: true, since: 2 * index, last: note });
      }
      frames.push({ index, voices });
    }
    return frames;
  }
  const first = exercise.voices[0] as Voice;
  const total = first.events.reduce((sum, event) => sum + eighthsOf(event.duration), 0);
  const count = total / 2 - metre.beats + 1;
  if (!Number.isInteger(count) || count < 1 || barsOfSlots(metre, count) === undefined) return undefined;
  const perVoice: VoiceInSlot[][] = [];
  for (const voice of exercise.voices) {
    const slots = measuredSlots(voice, count, metre, gaps);
    if (!slots) return undefined;
    perVoice.push(slots);
  }
  return Array.from({ length: count }, (_, index) => ({ index, position: slotPosition(metre, index, count), voices: perVoice.map((slots) => slots[index] as VoiceInSlot) }));
}

// ---------------------------------------------------------------- the key's notes

/** Pitch classes relative to the tonic: the scale, plus the raised 6th and 7th in minor (the notes the chords of the key use). */
const KEY_NOTES: Readonly<Record<'major' | 'minor', ReadonlySet<number>>> = {
  major: new Set([0, 2, 4, 5, 7, 9, 11]),
  minor: new Set([0, 2, 3, 5, 7, 8, 9, 10, 11]),
};

const relative = (context: HarmonyContext, note: number): number => pitchClassOf(note - context.tonic);
const diatonic = (context: HarmonyContext, note: number): boolean => KEY_NOTES[context.scale].has(relative(context, note));

/**
 * A step between two notes of the key: a second between neighbouring degrees. An augmented second is not a step and neither is
 * the chromatic semitone of the same degree (the natural and raised 6th or 7th of the minor key).
 */
function isStep(context: HarmonyContext, a: number, b: number): boolean {
  const size = Math.abs(a - b);
  if (size !== 1 && size !== 2) return false;
  if (context.scale === 'minor') {
    const low = relative(context, Math.min(a, b));
    const high = relative(context, Math.max(a, b));
    if ((low === 8 && high === 9) || (low === 10 && high === 11)) return false;
  }
  return diatonic(context, a) && diatonic(context, b);
}

const isTone = (analysis: ChordAnalysis, note: number): boolean => analysis.chord.tones.includes(pitchClassOf(note));

// ---------------------------------------------------------------- reading the chord of a beat

/** A note of a voice on the beat that is not a chord tone, read as the note it resolves to. */
export interface Replacement {
  readonly voice: number;
  /** `accented` is an appoggiatura or an accented passing tone (told apart by how it is approached, `accentedKind`). */
  readonly kind: 'suspension' | 'retardation' | 'accented';
  /** The note (midi) the voice resolves to, which is its note in the skeleton. */
  readonly resolution: number;
  /** The resolution is the second quaver of the beat, or the next beat. */
  readonly at: 'afterbeat' | 'next';
  /** The event holding the resolution. */
  readonly resolutionEvent: number;
  /** What is wrong with it as a suspension or retardation: not resolved as it should. (It may resolve over another chord, Dubois 112.) */
  readonly faults: readonly 'resolution'[];
}

export interface SlotReading {
  /** The chord of the beat (undefined: no reading is a chord of the key). */
  readonly analysis?: ChordAnalysis;
  readonly replacements: readonly Replacement[];
  /** One note per voice: the notes on the beat, the replaced ones by their resolution. */
  readonly skeleton: Bar;
}

interface Candidate {
  readonly voice: number;
  readonly kind: Replacement['kind'];
  readonly resolution: number;
  readonly at: Replacement['at'];
  readonly resolutionEvent: number;
  readonly tiedIn: boolean;
  readonly resolutionFault: boolean;
}

/** The voices whose note on the beat may be an accented non-chord tone (section 3 of the design). The given melody never is. */
function candidatesOf(context: HarmonyContext, frames: readonly SlotFrame[], slot: number): Candidate[] {
  const frame = frames[slot] as SlotFrame;
  const following = frames[slot + 1];
  if (!following) return [];
  const found: Candidate[] = [];
  for (let voice = 0; voice < 4; voice++) {
    if (voice === context.given) continue;
    const here = frame.voices[voice] as VoiceInSlot;
    const note = here.onset;
    if (!diatonic(context, note)) continue; // no chromatic non-chord tones in this level
    if (!here.struck) {
      // tied in: a suspension (resolving down by step) or a retardation (the leading tone rising to the tonic); anything else resolves badly
      let resolution: number | undefined;
      let at: Replacement['at'] = 'afterbeat';
      let resolutionEvent = 0;
      if (here.afterbeat && here.afterbeat.midi !== note) {
        resolution = here.afterbeat.midi;
        resolutionEvent = here.afterbeat.event;
      } else {
        const next = (following.voices[voice] as VoiceInSlot).onset;
        if (next !== note) {
          resolution = next;
          at = 'next';
          resolutionEvent = (following.voices[voice] as VoiceInSlot).onsetEvent;
        }
      }
      if (resolution === undefined) continue; // held on: it has to be a tone of its chord
      const down = resolution < note && isStep(context, note, resolution);
      const leading = relative(context, note) === 11 && resolution - note === 1 && relative(context, resolution) === 0;
      found.push({ voice, kind: !down && leading ? 'retardation' : 'suspension', resolution, at, resolutionEvent, tiedIn: true, resolutionFault: !down && !leading });
    } else if (here.afterbeat && here.afterbeat.midi !== note && isStep(context, note, here.afterbeat.midi)) {
      found.push({ voice, kind: 'accented', resolution: here.afterbeat.midi, at: 'afterbeat', resolutionEvent: here.afterbeat.event, tiedIn: false, resolutionFault: false });
    }
  }
  return found;
}

const isSmaller = (a: readonly number[], b: readonly number[]): boolean => {
  const at = a.findIndex((value, index) => value !== b[index]);
  return at >= 0 && (a[at] as number) < (b[at] as number);
};

/**
 * A seventh or ninth chord whose dissonance behaves like a decoration: it moves by step inside the beat while the chord stays, it is the leading
 * tone held over the tonic that then rises (a retardation), or it is a seventh that needs preparation and has none. A suspension or an appoggiatura over a simpler chord is then the likelier reading.
 */
function soundsLikeOrnament(context: HarmonyContext, frames: readonly SlotFrame[], slot: number, analysis: ChordAnalysis, notes: readonly number[]): boolean {
  const { chord } = analysis;
  if (!chord.extended) return false;
  const top = chord.tones[chord.tones.length - 1] as number;
  return (frames[slot] as SlotFrame).voices.some((voice, index) => {
    if (notes[index] !== voice.onset || pitchClassOf(voice.onset) !== top) return false;
    const moves = voice.afterbeat !== undefined && [1, 2].includes(Math.abs(voice.onset - voice.afterbeat.midi));
    const next = frames[slot + 1]?.voices[index]?.onset;
    const rises = chord.tonic && relative(context, voice.onset) === 11 && next === voice.onset + 1;
    return moves || rises || (chord.kind === 'artificial' && frames[slot - 1]?.voices[index]?.last !== voice.onset);
  });
}

/**
 * The chord of beat `slot`: the interpretation with the fewest faults, then one that is not a decoration in disguise (`soundsLikeOrnament`), then the fewest replaced voices, then tied candidates
 * (a suspension is a likelier reading than an appoggiatura), then the one with more chord tones present, then the lowest voice.
 */
function interpret(context: HarmonyContext, frames: readonly SlotFrame[], slot: number, held?: Bar): SlotReading {
  const onsets = (frames[slot] as SlotFrame).voices.map((voice) => voice.onset);
  const candidates = candidatesOf(context, frames, slot);
  let best: { reading: SlotReading; key: number[] } | undefined;
  for (let mask = 0; mask < 1 << candidates.length; mask++) {
    const chosen = candidates.filter((_, index) => (mask & (1 << index)) !== 0);
    const replaced = [...onsets];
    for (const candidate of chosen) replaced[candidate.voice] = candidate.resolution;
    const pedal = (held?.pedal ?? []).filter((voice) => !chosen.some((candidate) => candidate.voice === voice));
    const notes = pedal.length > 0 ? withPedal(replaced as unknown as Bar, pedal, held?.foreign === true) : (replaced as unknown as Bar);
    const analysis = readChord(context, notes);
    if (!analysis) continue;
    // a replaced note must really be a non-chord tone of the chord it was replaced for
    if (chosen.some((candidate) => isTone(analysis, onsets[candidate.voice] as number))) continue;
    const replacements: Replacement[] = chosen.map((candidate) => {
      const faults: Replacement['faults'][number][] = [];
      if (candidate.resolutionFault || (candidate.kind === 'retardation' && !analysis.chord.tonic)) faults.push('resolution');
      return { voice: candidate.voice, kind: candidate.kind, resolution: candidate.resolution, at: candidate.at, resolutionEvent: candidate.resolutionEvent, faults };
    });
    const key = [
      replacements.reduce((sum, replacement) => sum + replacement.faults.length, 0),
      soundsLikeOrnament(context, frames, slot, analysis, notes) || analysis.over !== undefined ? 1 : 0,
      chosen.length,
      -chosen.filter((candidate) => candidate.tiedIn).length,
      -analysis.present.filter(Boolean).length,
      chosen.reduce((sum, candidate) => sum * 4 + candidate.voice + 1, 0),
    ];
    if (!best || isSmaller(key, best.key)) {
      best = { reading: { analysis, replacements, skeleton: notes }, key };
    }
  }
  return best?.reading ?? { replacements: [], skeleton: onsets as unknown as Bar };
}

export interface OrnamentReading {
  /** The home key. */
  readonly context: HarmonyContext;
  /** The key of every beat. */
  readonly keys: readonly LocalKey[];
  readonly frames: readonly SlotFrame[];
  readonly readings: readonly SlotReading[];
}

/** The slots of an exercise and the chord of each (undefined when the exercise has not the shape of an Armonia exercise or its key has no harmony). */
export function readOrnaments(exercise: Exercise, gaps = false): OrnamentReading | undefined {
  if (!harmonyScale(exercise.tonality)) return undefined;
  const frames = slotFrames(exercise, gaps);
  if (!frames) return undefined;
  const context = contextOf(exercise.tonality, givenVoiceOf(exercise));
  const locals = localKeys(exercise.tonality, context.given);
  const onsets = frames.map((frame) => frame.voices.map((voice) => voice.onset) as unknown as Bar);
  const held = markPedals(onsets, locals.map((local) => local.context), (slot, voice) => frames[slot]?.voices[voice]?.afterbeat !== undefined);
  const all = locals.map((local) => frames.map((_, slot) => interpret(local.context, frames, slot, held[slot])));
  const chosen = assignKeys(locals, frames.length, (key, slot) => {
    const reading = all[key]?.[slot] as SlotReading;
    const cost = costIn(locals[key] as LocalKey, reading.analysis, all[key]?.[slot + 1]?.skeleton);
    return cost === undefined ? undefined : cost + reading.replacements.reduce((sum, replacement) => sum + 3 * replacement.faults.length + (key === 0 ? 0 : 1), 0);
  });
  return { context, keys: chosen.map((key) => locals[key] as LocalKey), frames, readings: chosen.map((key, slot) => all[key]?.[slot] as SlotReading) };
}

// ---------------------------------------------------------------- non-chord tones

export type AfterbeatType = 'chordTone' | 'passing' | 'neighbour' | 'anticipation' | 'escape' | 'unaccentedAppoggiatura' | 'unexplained';

export interface AfterbeatClass {
  readonly type: AfterbeatType;
  /** The finding the note earns, if any. */
  readonly rule?: { readonly ruleId: RuleId; readonly severity: Severity };
  /** For `unexplained`: why. */
  readonly reason?: 'chromatic' | 'none';
}

/**
 * What the second quaver of beat `slot` in voice `voice` is (section 4.2 of the design), or undefined when there is nothing to
 * say: the voice has no afterbeat, it is the resolution of an accented tone, or the chord of this beat or of the next is unknown
 * (that is already an error, and a second one on the notes would only repeat it).
 */
export function classifyAfterbeat(context: HarmonyContext, frames: readonly SlotFrame[], readings: readonly SlotReading[], slot: number, voice: number): AfterbeatClass | undefined {
  const here = readings[slot]?.analysis;
  const there = readings[slot + 1]?.analysis;
  const frame = frames[slot];
  const following = frames[slot + 1];
  const afterbeat = frame?.voices[voice]?.afterbeat;
  if (!afterbeat || !here || !there || !following || !readings[slot]) return undefined;
  if (readings[slot].replacements.some((replacement) => replacement.voice === voice)) return undefined;
  const x = afterbeat.midi;
  const [before, after] = [(frame.voices[voice] as VoiceInSlot).onset, (following.voices[voice] as VoiceInSlot).onset];
  if (isTone(here, x)) return { type: 'chordTone' };
  // a chromatic passing tone between two chord notes (paragraph 99, 2)
  if (!diatonic(context, x) && Math.abs(x - before) === 1 && after - x === x - before && isTone(there, after)) return { type: 'passing' };
  if (!diatonic(context, x)) return { type: 'unexplained', reason: 'chromatic', rule: { ruleId: 'unexplainedNote', severity: 'error' } };
  const previous = (frame.voices[voice] as VoiceInSlot).onset;
  const next = (following.voices[voice] as VoiceInSlot).onset;
  const nextReplacement = readings[slot + 1]?.replacements.find((replacement) => replacement.voice === voice);
  const nextIsTone = isTone(there, next) && !nextReplacement;
  const arriving = Math.sign(x - previous);
  const leaving = Math.sign(next - x);
  // [varies] a passing tone may run on into an accented passing tone of the next beat that goes the same way
  const continues = nextReplacement?.kind === 'accented' && Math.sign(nextReplacement.resolution - next) === arriving;
  const unexplained: AfterbeatClass = { type: 'unexplained', reason: 'none', rule: { ruleId: 'unexplainedNote', severity: 'error' } };
  if (isStep(context, previous, x) && isStep(context, x, next) && leaving === arriving && (nextIsTone || continues)) {
    // in minor the 6th and 7th rise raised and fall natural [varies]
    const rising = arriving > 0;
    const wrong = context.scale === 'minor' && (rising ? (relative(context, x) === 8 && relative(context, next) === 10) || (relative(context, x) === 10 && relative(context, next) === 0) : relative(context, x) === 9 || relative(context, x) === 11);
    return wrong ? { type: 'passing', rule: { ruleId: 'minorPassingSpelling', severity: 'suggestion' } } : { type: 'passing' };
  }
  if (!nextIsTone) return unexplained;
  if (isStep(context, previous, x) && next === previous) return { type: 'neighbour' };
  if (x === next) return isStep(context, previous, x) ? { type: 'anticipation' } : { type: 'anticipation', rule: { ruleId: 'anticipationByLeap', severity: 'suggestion' } };
  if (isStep(context, previous, x) && leaving === -arriving && [3, 4, 5].includes(Math.abs(next - x))) return { type: 'escape', rule: { ruleId: 'escapeTone', severity: 'suggestion' } };
  if (!isStep(context, previous, x) && Math.abs(x - previous) > 2 && isStep(context, x, next) && leaving === -arriving) {
    return { type: 'unaccentedAppoggiatura', rule: { ruleId: 'unaccentedAppoggiatura', severity: 'suggestion' } };
  }
  return unexplained;
}

/** An accented non-chord tone is an accented passing tone when it is reached by step and left by step the same way, an appoggiatura otherwise. */
export function accentedKind(context: HarmonyContext, frames: readonly SlotFrame[], slot: number, replacement: Replacement): 'appoggiatura' | 'accentedPassing' {
  const note = (frames[slot] as SlotFrame).voices[replacement.voice]?.onset as number;
  const before = frames[slot - 1]?.voices[replacement.voice]?.last;
  if (before !== undefined && isStep(context, before, note) && Math.sign(note - before) === Math.sign(replacement.resolution - note)) return 'accentedPassing';
  return 'appoggiatura';
}

/**
 * The voices (other than `voice`) that already sound the resolution of an accented note where Dubois does not allow it (paragraph 127): nearer
 * than an octave, or at any distance when the note is a semitone above or below the major third of the chord.
 */
function soundingResolution(frames: readonly SlotFrame[], analysis: ChordAnalysis | undefined, slot: number, replacement: Replacement): number[] {
  const wanted = pitchClassOf(replacement.resolution);
  const voices = (frames[slot] as SlotFrame).voices;
  const note = voices[replacement.voice]?.onset as number;
  const againstThird = analysis?.chord.majorThird === true && wanted === analysis.chord.tones[1] && Math.abs(note - replacement.resolution) === 1;
  return voices.flatMap((voice, index) => (index !== replacement.voice && pitchClassOf(voice.onset) === wanted && (againstThird || Math.abs(replacement.resolution - voice.onset) < 12) ? [index] : []));
}

/** An unaccented decoration a semitone (or its octaves) away from the major third another voice is sounding, or a semitone from the unison it goes to (paragraphs 127 and 134). Leaving from that same note is fine. */
function rubsAgainst(frames: readonly SlotFrame[], analysis: ChordAnalysis, slot: number, voice: number, type: AfterbeatType): number | undefined {
  const { voices } = frames[slot] as SlotFrame;
  const here = voices[voice] as VoiceInSlot;
  const note = here.afterbeat?.midi as number;
  const next = frames[slot + 1]?.voices[voice]?.onset;
  for (let other = 0; other < 4; other++) {
    const held = voices[other] as VoiceInSlot;
    if (other === voice || held.afterbeat) continue;
    if (type === 'passing' && pitchClassOf(here.onset) === pitchClassOf(held.onset)) continue;
    const third = analysis.chord.majorThird && pitchClassOf(held.onset) === analysis.chord.tones[1] && [1, 11].includes(pitchClassOf(note - held.onset));
    if (third || (next === held.onset && Math.abs(note - held.onset) === 1)) return other;
  }
  return undefined;
}

// ---------------------------------------------------------------- the skeleton as an exercise

/** The same exercise with one note per voice per beat (the skeleton), for the scoring. Undefined when the exercise has no frames. */
export function skeletonExercise(exercise: Exercise): Exercise | undefined {
  const read = readOrnaments(exercise);
  if (!read) return undefined;
  const { frames, readings } = read;
  const plain = frames.every((frame, slot) => frame.voices.every((voice) => !voice.afterbeat) && (readings[slot] as SlotReading).replacements.length === 0);
  if (plain) return exercise;
  const voices = exercise.voices.map((voice, index): Voice => {
    const events = frames.map((frame, slot): VoiceEvent => {
      const replacement = (readings[slot] as SlotReading).replacements.find((candidate) => candidate.voice === index);
      const source = voice.events[replacement ? replacement.resolutionEvent : (frame.voices[index] as VoiceInSlot).onsetEvent] as VoiceEvent;
      const length = exercise.metre ? slotDuration(exercise.metre, slot, frames.length) : source.duration;
      return source.kind === 'note' ? { kind: 'note', pitch: source.pitch, duration: length, tiedToNext: false } : source;
    });
    return { ...voice, events };
  });
  return { ...exercise, voices };
}

// ---------------------------------------------------------------- the checker

const CLASHES: ReadonlySet<number> = new Set([1, 2, 6, 10, 11]);

interface Point {
  readonly slot: number;
  readonly half: 1 | 2;
  readonly notes: Bar;
  readonly events: readonly number[];
}

/** The findings of an exercise with decorations (what `checkHarmony(exercise, { ornaments: true })` returns). */
export function checkHarmonyOrnaments(exercise: Exercise): Violation[] {
  const read = readOrnaments(exercise);
  if (!read) return [];
  const { context, keys, frames, readings } = read;
  const contextAt = (slot: number): HarmonyContext => (keys[slot] as LocalKey).context;
  const count = frames.length;
  const skeleton = readings.map((reading) => reading.skeleton);
  const result: Violation[] = [];
  const seen = new Set<string>();
  const keyOf = (ruleId: string, slot: number, voices: readonly number[], kind: string | number = ''): string => `${ruleId}|${slot}|${voices.join(',')}|${kind}`;
  const whereOf = (slot: number): Record<string, number> => {
    const position = frames[slot]?.position;
    return position ? { bar: position.bar, beat: position.final ? 0 : position.beat } : { bar: slot + 1 };
  };
  const make = (ruleId: RuleId, severity: Severity, slot: number, voices: readonly number[], notes: readonly NoteRef[], params: Record<string, string | number> = {}, half: 1 | 2 = 1): Violation =>
    violation(ruleId, severity, notes, { ...params, ...whereOf(slot), voice: voices[0] ?? 0, voice2: voices[1] ?? -1, ...(half === 2 ? { half: 2 } : {}) });
  /** The notes a skeleton finding is about: the note sounding on the beat and, for a replaced voice, where it goes. */
  const skeletonRefs = (slot: number, voices: readonly number[]): NoteRef[] =>
    voices.flatMap((voice) => {
      const refs: NoteRef[] = [{ voiceIndex: voice, eventIndex: (frames[slot] as SlotFrame).voices[voice]?.onsetEvent as number }];
      const replacement = (readings[slot] as SlotReading).replacements.find((candidate) => candidate.voice === voice);
      if (replacement) refs.push({ voiceIndex: voice, eventIndex: replacement.resolutionEvent });
      return refs;
    });
  const putSkeleton = (found: Finding, slot: number): void => {
    seen.add(keyOf(found.ruleId, slot, found.voices, found.params.kind));
    result.push(make(found.ruleId, found.severity, slot, found.voices, skeletonRefs(slot, found.voices), found.params));
  };

  /** What decorations make of a finding between beat `slot` and the next: fifths hidden by a suspension are admitted (paragraph 112), fifths or octaves by contrary motion with a note between them in both voices are tolerated (45). */
  const softened = (found: Finding, slot: number): Finding => {
    const suspended = found.voices.some((voice) => (readings[slot + 1] as SlotReading).replacements.some((replacement) => replacement.voice === voice && replacement.kind === 'suspension'));
    if (suspended && found.params.kind === 'fifth' && (found.ruleId === 'harmonyParallel' || found.ruleId === 'hiddenPerfect')) return { ...found, severity: 'remark', params: { ...found.params, suspended: 1 } };
    if (found.ruleId === 'contraryPerfect' && found.voices.every((voice) => frames[slot]?.voices[voice]?.afterbeat)) return { ...found, severity: 'remark' };
    return found;
  };

  // 1. the skeleton: the chords, the moves between them and the cadence, with the very same functions as the plain level
  if (skeleton[0]) for (const found of openingFindings(contextAt(0), skeleton[0])) putSkeleton(found, 0);
  for (let slot = 0; slot < count; slot++) {
    const position = frames[slot]?.position;
    const around: SlotSurroundings = { ...(skeleton[slot - 1] ? { previous: skeleton[slot - 1] as Bar } : {}), ...(skeleton[slot + 1] ? { next: skeleton[slot + 1] as Bar } : {}), ...(position ? { position } : {}) };
    for (const found of slotFindings(contextAt(slot), skeleton[slot] as Bar, around)) putSkeleton(found, slot);
    const next = skeleton[slot + 1];
    if (!next) continue;
    const nextPosition = frames[slot + 1]?.position;
    const positions = position && nextPosition ? { from: position, to: nextPosition } : undefined;
    const key = moveKey(keys[slot] as LocalKey, keys[slot + 1] as LocalKey, skeleton[slot] as Bar, next);
    for (const found of chordMoveFindings(key.context, skeleton[slot] as Bar, next, positions, skeleton[slot - 1], key)) putSkeleton(softened(found, slot), slot + 1);
    // the leading tone and the seventh are followed from the last chord tone each voice sounds on the beat [5.2]
    const reading = readings[slot] as SlotReading;
    const lastTones = frames[slot]?.voices.map((voice, index) => (voice.afterbeat && reading.analysis && isTone(reading.analysis, voice.afterbeat.midi) ? voice.afterbeat.midi : (skeleton[slot] as Bar)[index])) as unknown as Bar;
    for (const found of resolutionFindings(key.context, lastTones, next, key, key)) putSkeleton(found, slot + 1);
    // [varies] a leading tone that leaves its chord for another tone of the chord is resolved by another voice: a remark, so the user learns
    const after = (readings[slot + 1] as SlotReading).analysis;
    if (reading.analysis && after?.chord.tonic && (reading.analysis.chord.dominant || reading.analysis.chord.roman === 'vii°')) {
      const leading = pitchClassOf(contextAt(slot).tonic + 11);
      (frames[slot] as SlotFrame).voices.forEach((voice, index) => {
        const afterbeat = voice.afterbeat;
        if (afterbeat && pitchClassOf((skeleton[slot] as Bar)[index] as number) === leading && afterbeat.midi !== (skeleton[slot] as Bar)[index] && isTone(reading.analysis as ChordAnalysis, afterbeat.midi)) {
          result.push(make('leadingToneTransferred', 'remark', slot, [index], [{ voiceIndex: index, eventIndex: voice.onsetEvent }, { voiceIndex: index, eventIndex: afterbeat.event }], {}, 2));
        }
      });
    }
  }
  for (const { slot, found } of keyFindings(keys, skeleton)) putSkeleton(found, slot);
  if (count >= 2) for (const found of cadenceFindings(context, skeleton[count - 2] as Bar, skeleton[count - 1] as Bar, skeleton.slice(0, count - 2))) putSkeleton(found, count - 1);

  // 2. the surface: every point where a note starts
  const points: Point[] = [];
  frames.forEach((frame, slot) => {
    points.push({ slot, half: 1, notes: frame.voices.map((voice) => voice.onset) as unknown as Bar, events: frame.voices.map((voice) => voice.onsetEvent) });
    if (frame.voices.some((voice) => voice.afterbeat)) {
      points.push({ slot, half: 2, notes: frame.voices.map((voice) => voice.afterbeat?.midi ?? voice.last) as unknown as Bar, events: frame.voices.map((voice) => voice.afterbeat?.event ?? voice.onsetEvent) });
    }
  });
  const pointRefs = (point: Point, voices: readonly number[]): NoteRef[] => voices.map((voice) => ({ voiceIndex: voice, eventIndex: point.events[voice] as number }));
  points.forEach((point, index) => {
    const before = points[index - 1];
    if (before) {
      const crossing = point.half === 1 && before.slot === point.slot - 1;
      // parallel fifths and octaves between consecutive points are errors, decorations neither cause nor cure them (owner's Q10); the beat-to-beat ones are already reported on the skeleton
      for (const found of chordMoveFindings(contextAt(point.slot), before.notes, point.notes).filter((candidate) => (candidate.ruleId === 'harmonyParallel' || candidate.ruleId === 'contraryPerfect') && candidate.params.kind !== 'diminishedFifth')) {
        if (crossing && seen.has(keyOf(found.ruleId, point.slot, found.voices, found.params.kind))) continue;
        result.push(make(found.ruleId, found.severity, point.slot, found.voices, pointRefs(point, found.voices), { ...found.params, surface: 1 }, point.half));
      }
      for (const found of leapFindings(contextAt(point.slot), before.notes, point.notes, keys[before.slot] !== keys[point.slot])) result.push(make(found.ruleId, found.severity, point.slot, found.voices, pointRefs(point, found.voices), found.params, point.half));
    }
    // crossing and range of every note, once per beat and voices (a beat with no chord is only reported as that, as in the plain level)
    if (!(readings[point.slot] as SlotReading).analysis) return;
    for (let voice = 0; voice < 4; voice++) {
      if (voice === context.given) continue;
      const key = keyOf('outOfRange', point.slot, [voice]);
      const range = HARMONY_RANGES[voice] as readonly [number, number];
      const note = point.notes[voice] as number;
      if ((note < range[0] || note > range[1]) && !seen.has(key)) {
        seen.add(key);
        result.push(make('outOfRange', 'suggestion', point.slot, [voice], pointRefs(point, [voice]), {}, point.half));
      }
    }
    for (let upper = 0; upper < 3; upper++) {
      const key = keyOf('harmonyCrossing', point.slot, [upper, upper + 1]);
      if ((point.notes[upper] as number) < (point.notes[upper + 1] as number) && !seen.has(key)) {
        seen.add(key);
        result.push(make('harmonyCrossing', 'error', point.slot, [upper, upper + 1], pointRefs(point, [upper, upper + 1]), {}, point.half));
      }
    }
  });

  // 3. the non-chord tones
  for (let slot = 0; slot < count - 1; slot++) {
    const reading = readings[slot] as SlotReading;
    const frame = frames[slot] as SlotFrame;
    const onsetNotes: { voice: number; note: number }[] = [];
    const afterNotes: { voice: number; note: number }[] = [];
    for (const replacement of reading.replacements) {
      const { voice } = replacement;
      const notes: NoteRef[] = [
        { voiceIndex: voice, eventIndex: (frame.voices[voice] as VoiceInSlot).onsetEvent },
        { voiceIndex: voice, eventIndex: replacement.resolutionEvent },
      ];
      const note = (frame.voices[voice] as VoiceInSlot).onset;
      onsetNotes.push({ voice, note });
      for (const fault of replacement.faults) {
        if (fault === 'resolution') result.push(make('suspensionResolution', 'error', slot, [voice], notes));
      }
      const doubling = soundingResolution(frames, reading.analysis, slot, replacement);
      if (replacement.kind === 'suspension') {
        // preparation: the note must have been a tone of the chord where it began [universal]
        const start = Math.min(Math.floor((frame.voices[voice] as VoiceInSlot).since / 2), count - 1);
        const prepared = readings[start]?.analysis;
        if (prepared && !isTone(prepared, note)) result.push(make('suspensionPreparation', 'error', slot, [voice], notes));
        else if (prepared && 2 * slot - (frame.voices[voice] as VoiceInSlot).since < (replacement.at === 'afterbeat' ? 1 : 2)) result.push(make('suspensionShortPreparation', 'error', slot, [voice], notes));
        // it falls on a strong beat, in three also on the second (112, third rule); resolved on the weak half of its own beat (eighth rule) it is only less good
        const { position } = frame;
        if (position && !position.strong && !(position.beats === 3 && position.beat === 2)) result.push(make('suspensionWeakBeat', replacement.at === 'afterbeat' ? 'suggestion' : 'error', slot, [voice], notes));
        // it makes a second, seventh or ninth with a note of the chord, or it sounds vague (112, second rule)
        const biting = frame.voices.some((other, index) => index !== voice && reading.analysis && isTone(reading.analysis, other.onset) && [1, 2, 10, 11].includes(pitchClassOf(note - other.onset)));
        if (!biting) result.push(make('suspensionVague', 'suggestion', slot, [voice], notes));
        // no direct fifth or octave comes from its resolution (112, tenth rule)
        const after = frames[slot + 1] as SlotFrame;
        if (replacement.at === 'next') {
          for (let other = 0; other < 4; other++) {
            const from = (frame.voices[other] as VoiceInSlot).last;
            const to = (after.voices[other] as VoiceInSlot).onset;
            if (other === voice || Math.sign(to - from) !== Math.sign(replacement.resolution - note) || ![0, 7].includes(pitchClassOf(Math.max(to, replacement.resolution) - Math.min(to, replacement.resolution)))) continue;
            const pair = [Math.min(voice, other), Math.max(voice, other)];
            result.push(make('hiddenPerfect', 'error', slot + 1, pair, pair.map((index) => ({ voiceIndex: index, eventIndex: (after.voices[index] as VoiceInSlot).onsetEvent })), { kind: pitchClassOf(to - replacement.resolution) === 0 ? 'octave' : 'fifth', suspension: 1 }));
          }
        }
        if (doubling.length > 0) result.push(make('suspensionDoubledResolution', 'error', slot, [voice], notes));
      } else if (replacement.kind === 'retardation') {
        result.push(make('retardation', 'remark', slot, [voice], notes));
      } else {
        // appoggiatura: a remark; accented passing tone: no finding (owner's Q6); the resolution doubled too near, or against the major third: an error
        if (accentedKind(contextAt(slot), frames, slot, replacement) === 'appoggiatura') result.push(make('appoggiatura', 'remark', slot, [voice], notes));
        if (doubling.length > 0) result.push(make('accentedDoubledResolution', 'error', slot, [voice], notes));
      }
    }
    for (let voice = 0; voice < 4; voice++) {
      const afterbeat = (frame.voices[voice] as VoiceInSlot).afterbeat;
      const found = classifyAfterbeat(contextAt(slot), frames, readings, slot, voice);
      if (!afterbeat || !found) continue;
      if (found.type !== 'chordTone' && found.type !== 'unexplained') {
        afterNotes.push({ voice, note: afterbeat.midi });
        const other = rubsAgainst(frames, reading.analysis as ChordAnalysis, slot, voice, found.type);
        if (other !== undefined) result.push(make('ornamentAgainstThird', 'suggestion', slot, [voice, other], [{ voiceIndex: voice, eventIndex: afterbeat.event }], {}, 2));
      }
      if (found.rule) {
        result.push(make(found.rule.ruleId, found.rule.severity, slot, [voice], [{ voiceIndex: voice, eventIndex: afterbeat.event }], found.reason ? { reason: found.reason } : {}, 2));
      }
    }
    // two non-chord tones at once: thirds, sixths and tenths are fine, a second, seventh, ninth or tritone between them clashes [4.3]
    for (const group of [onsetNotes, afterNotes]) {
      for (let first = 0; first < group.length; first++) {
        for (let second = first + 1; second < group.length; second++) {
          const a = group[first] as { voice: number; note: number };
          const b = group[second] as { voice: number; note: number };
          if (!CLASHES.has(pitchClassOf(a.note - b.note))) continue;
          const half = group === afterNotes ? 2 : 1;
          const refs = [a, b].map(({ voice }) => ({ voiceIndex: voice, eventIndex: half === 2 ? ((frame.voices[voice] as VoiceInSlot).afterbeat?.event as number) : (frame.voices[voice] as VoiceInSlot).onsetEvent }));
          result.push(make('clashingOrnaments', 'suggestion', slot, [a.voice, b.voice], refs, {}, half));
        }
      }
    }
    // [varies] all three written voices with a quaver on the same beat (owner's Q7)
    const written = [0, 1, 2, 3].filter((voice) => voice !== context.given);
    if (written.every((voice) => (frame.voices[voice] as VoiceInSlot).afterbeat)) {
      result.push(make('busyBeat', 'suggestion', slot, written, written.map((voice) => ({ voiceIndex: voice, eventIndex: (frame.voices[voice] as VoiceInSlot).afterbeat?.event as number })), {}, 2));
    }
  }

  // whole lines: two leaps that make a seventh or a ninth, a tritone in two moves
  for (let voice = 0; voice < 4; voice++) {
    if (voice === context.given) continue;
    const line: { note: number; length: number; point: Point }[] = [];
    for (const point of points) {
      const note = point.notes[voice] as number;
      const length = frames[point.slot]?.voices.some((other) => other.afterbeat) ? 0.5 : 1;
      const previous = line[line.length - 1];
      if (previous && previous.note === note) previous.length += length;
      else line.push({ note, length, point });
    }
    for (const { index, reason } of lineFindings(context, line)) {
      const { point } = line[index] as (typeof line)[number];
      result.push(make('harmonyLeap', reason === 'twoLeaps' ? 'error' : 'suggestion', point.slot, [voice], pointRefs(point, [voice]), { reason }, point.half));
    }
  }

  return result;
}

/**
 * Whether the answer has decorations, so that it must be read with them: a quaver in a written voice, or a held or tied note that is
 * a suspension (or a retardation) over the chord of a beat. A note struck on the beat outside the chord does not count: in an answer with
 * nothing else it is a wrong note, not an appoggiatura. A chord note merely held over several beats is not a decoration.
 */
export function hasOrnaments(exercise: Exercise): boolean {
  const read = readOrnaments(exercise);
  return read !== undefined && isDecorated(read);
}

/** `hasOrnaments` for an exercise already read. */
export function isDecorated({ context, frames, readings }: OrnamentReading): boolean {
  return (
    frames.some((frame) => frame.voices.some((voice, index) => index !== context.given && voice.afterbeat !== undefined)) ||
    readings.some((reading) => reading.replacements.some((replacement) => replacement.kind !== 'accented'))
  );
}

/** The chords of the exercise as roman numerals as they were recognised ("I – V – I"), with decorations read. */
export function ornamentAnalysisLine(exercise: Exercise): string {
  const read = readOrnaments(exercise);
  return read ? ornamentLabels(read).join(' – ') : '';
}

export const ornamentLabels = (read: OrnamentReading): string[] => read.readings.map((reading, slot) => labelIn(read.keys[slot] as LocalKey, reading.analysis));
