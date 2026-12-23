/**
 * What the notation shows, as plain data: for each voice a clef and a list of
 * measures of notes and rests, with the accidentals that must be written and
 * the ties. No VexFlow and no DOM here, so it can be tested; `render.ts` draws it.
 * It also holds the staff geometry (pitch <-> vertical position) the note editor needs.
 */
import {
  addDurations,
  barDuration,
  BREVE,
  compareDurations,
  diatonicIndex,
  longestNoteFrom,
  midi,
  scalePitchClasses,
  WHOLE,
  ZERO,
  type Alter,
  type Duration,
  type Metre,
  type Pitch,
  type Tonality,
  type VoiceEvent,
} from '../../core';

export type Clef = 'treble' | 'bass';
/** The double ones only come from music we did not write (Bach's chorales). */
export type AccidentalSign = '#' | 'b' | 'n' | '##' | 'bb';

export interface NotationItem {
  /** Index of the event in the voice it comes from. */
  readonly eventIndex: number;
  /** A ghost is an empty place that takes room but draws nothing (an unwritten cell of the editor). */
  readonly kind: 'note' | 'rest' | 'ghost';
  readonly pitch?: Pitch;
  /** VexFlow duration code: 1/2 (a breve), w, h, q, 8, 16, 32. */
  readonly code: string;
  /** Number of augmentation dots (0 or 1). */
  readonly dots?: number;
  /** The accidental to write before the note, if the key signature and the bar do not already give it. */
  readonly accidental?: AccidentalSign;
  readonly tiedToNext: boolean;
  readonly tiedFromPrevious: boolean;
  /** A pause sign above the note. */
  readonly fermata?: true;
  /** The indexes of the events a merged note stands for (see `mergeTies`), the first being `eventIndex`. */
  readonly covers?: readonly number[];
}

export interface NotationVoice {
  readonly voiceIndex: number;
  readonly clef: Clef;
  /** Every voice has the same number of measures; some may be empty. */
  readonly measures: readonly (readonly NotationItem[])[];
}

/** The roman numeral of a chord, written below the lowest staff. */
export interface NotationNumeral {
  readonly label: string;
  /** The key written before the numeral, "G:", where it changes. */
  readonly key?: string;
  /** The reading in the other key, on a line below. */
  readonly pivot?: string;
  /** The key written before that second reading ("=" when there is none). */
  readonly pivotKey?: string;
  /** The notes sounding when the chord starts, the preferred one to stand under first (a held note may not be drawn there). */
  readonly notes: readonly { readonly voiceIndex: number; readonly eventIndex: number }[];
}

export interface NotationModel {
  /** A VexFlow key name: C, G, Bb... */
  readonly keySignature: string;
  /** Drawn after the key signature of the first bar, "4/4" or "3/4" (left out in the counterpoint, which has none). */
  readonly timeSignature?: string;
  readonly voices: readonly NotationVoice[];
  readonly measureCount: number;
  /** The number to write above each bar (`null`: none, as for an upbeat bar); absent when the sheet shows no numbers. */
  readonly measureNumbers?: readonly (number | null)[];
  /** A short text to write above the bars where the key changes (modulation), by bar; `null` or absent: none. */
  readonly keyLabels?: readonly (string | null)[];
  /** The chords of the exercise, one for each beat, in order; an empty label is a beat with nothing to write. */
  readonly numerals?: readonly NotationNumeral[];
  /** Draw no bar lines (a free sheet whose bars are only used to lay out the notes). */
  readonly noBarlines?: boolean;
  readonly repeats?: readonly RepeatedPart[];
  /** Time signatures to draw later than the first bar, by bar. */
  readonly timeChanges?: ReadonlyMap<number, string>;
}

/** A repeated part, in bars (0-based, `to` not included): repeat signs around it. With no `from` it goes back to the beginning. */
export interface RepeatedPart {
  readonly from?: number;
  readonly to: number;
}

/** The numbers of `count` bars: from 1, or from 0 when the first bar is an upbeat (which is not numbered). */
export function measureNumbersFor(count: number, upbeat: boolean): (number | null)[] {
  return Array.from({ length: count }, (_, bar) => (upbeat ? (bar === 0 ? null : bar) : bar + 1));
}

/** An empty place in a voice that is being written. */
export interface GhostEvent {
  readonly kind: 'ghost';
  readonly duration: Duration;
}
export type NotationEvent = VoiceEvent | GhostEvent;

/** The part of a voice the notation needs, so work in progress can be shown too. */
export interface NotationSource {
  readonly events: readonly NotationEvent[];
  /** Force a clef (an empty voice has no pitches to choose from). */
  readonly clef?: Clef;
}

export interface BuildOptions {
  /** Length of a bar (default: one whole note, the cantus firmus note of the species). */
  readonly measureLength?: Duration;
  /** Show at least this many measures (empty ones are drawn as bare staves). */
  readonly measureCount?: number;
  /** Length of the first bar when it is shorter (an upbeat). */
  readonly firstMeasureLength?: Duration;
  /** The length of every bar, for music whose bars are not all alike (it replaces the two above). */
  readonly measureLengths?: readonly Duration[];
  /** The time signature to draw. */
  readonly timeSignature?: string;
  /** Write a run of tied crotchets as the longer note (minim, dotted minim, semibreve) where it starts on a beat that allows it. */
  readonly mergeTies?: boolean;
  /** Write the number of each bar above the staff (an upbeat bar has none, the first full bar is 1), or these numbers. */
  readonly numberMeasures?: boolean | readonly (number | null)[];
  /** The names of the keys of a modulating exercise: from each bar (0-based) the text to show. */
  readonly keyChanges?: readonly { readonly bar: number; readonly label: string }[];
  /** Roman numerals below the lowest staff. */
  readonly numerals?: readonly NotationNumeral[];
  /** Hide the bar lines. */
  readonly noBarlines?: boolean;
  readonly repeats?: readonly RepeatedPart[];
  readonly timeChanges?: ReadonlyMap<number, string>;
  /** The notes with a pause sign, as "voiceIndex:eventIndex". */
  readonly fermatas?: ReadonlySet<string>;
}

/** The bar lengths and time signature of a harmony exercise with real measures (an upbeat makes the first bar shorter). */
export function metreOptions(m: Metre): BuildOptions {
  return {
    measureLength: barDuration(m),
    timeSignature: `${m.beats}/4`,
    mergeTies: true,
    ...(m.upbeat > 0 ? { firstMeasureLength: { numerator: m.upbeat, denominator: 4 } } : {}),
  };
}

// ---------------------------------------------------------------- clef and key

/** Treble for voices that mostly lie above the B below middle C, bass otherwise. */
export function clefFor(events: readonly NotationEvent[]): Clef {
  const pitches = events.flatMap((event) => (event.kind === 'note' ? [midi(event.pitch)] : []));
  if (pitches.length === 0) return 'treble';
  const mean = pitches.reduce((sum, value) => sum + value, 0) / pitches.length;
  return mean >= 58 ? 'treble' : 'bass';
}

/** How far (in semitones) from the cantus firmus a counterpoint usually sits on average: a bit more than a fifth. */
const COUNTERPOINT_OFFSET = 6;
/** Middle C: a line centred above it reads better in treble, one centred on or below it in bass. */
const CLEF_SPLIT = 60;

/**
 * The clef to start a counterpoint in, from where it will probably lie: around the cantus firmus (between its mean and its highest
 * note when the counterpoint is above it, its lowest when below) moved by `COUNTERPOINT_OFFSET`.
 */
export function counterpointClefFor(events: readonly NotationEvent[], side: 'above' | 'below'): Clef {
  const pitches = events.flatMap((event) => (event.kind === 'note' ? [midi(event.pitch)] : []));
  if (pitches.length === 0) return side === 'above' ? 'treble' : 'bass';
  const mean = pitches.reduce((sum, value) => sum + value, 0) / pitches.length;
  const reference = (mean + (side === 'above' ? Math.max(...pitches) : Math.min(...pitches))) / 2;
  return reference + (side === 'above' ? COUNTERPOINT_OFFSET : -COUNTERPOINT_OFFSET) > CLEF_SPLIT ? 'treble' : 'bass';
}

const SHARP_KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'] as const;
const FLAT_KEYS = ['C', 'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb'] as const;

/** The alteration the key signature gives to each letter, by step (C=0 ... B=6). */
export function keyAlterations(tonality: Tonality): Alter[] {
  const alters: Alter[] = [0, 0, 0, 0, 0, 0, 0];
  for (const pc of scalePitchClasses(tonality)) alters[pc.step] = pc.alter;
  return alters;
}

/**
 * The key signature of a mode or key: the accidentals of its scale. A mode on
 * D without accidentals (Dorian) has none; Dorian on G has one flat.
 */
export function keySignatureFor(tonality: Tonality): string {
  const net = keyAlterations(tonality).reduce<number>((sum, alter) => sum + alter, 0);
  const name = net >= 0 ? SHARP_KEYS[net] : FLAT_KEYS[-net];
  if (name === undefined) throw new RangeError(`No key signature for ${net} accidentals`);
  return name;
}

// ---------------------------------------------------------------- durations and pitches

const CODES: readonly (readonly [Duration, string])[] = [
  [BREVE, '1/2'],
  [WHOLE, 'w'],
  [{ numerator: 1, denominator: 2 }, 'h'],
  [{ numerator: 1, denominator: 4 }, 'q'],
  [{ numerator: 1, denominator: 8 }, '8'],
  [{ numerator: 1, denominator: 16 }, '16'],
  [{ numerator: 1, denominator: 32 }, '32'],
];

/** The VexFlow code of a duration, or undefined if it cannot be written as one plain note. */
export function durationCode(duration: Duration): string | undefined {
  return CODES.find(([d]) => compareDurations(d, duration) === 0)?.[1];
}

/** The code and the number of dots (0 or 1) of a duration: a dotted note is the plain one plus half of it. */
export function durationParts(duration: Duration): { code: string; dots: number } | undefined {
  const plain = durationCode(duration);
  if (plain !== undefined) return { code: plain, dots: 0 };
  const base = CODES.find(([d]) => compareDurations(addDurations(d, { numerator: d.numerator, denominator: d.denominator * 2 }), duration) === 0);
  return base ? { code: base[1], dots: 1 } : undefined;
}

const LETTERS = ['c', 'd', 'e', 'f', 'g', 'a', 'b'] as const;

/** VexFlow key of a pitch, without accidental (that is a separate sign): c/4. */
export function vexKey(pitch: Pitch): string {
  return `${LETTERS[pitch.step]}/${pitch.octave}`;
}

// ---------------------------------------------------------------- building

export function buildNotation(
  sources: readonly NotationSource[],
  tonality: Tonality,
  { measureLength = WHOLE, measureCount = 0, firstMeasureLength = measureLength, timeSignature, mergeTies = false, numberMeasures = false, noBarlines = false, keyChanges, repeats, numerals, measureLengths, timeChanges, fermatas }: BuildOptions = {},
): NotationModel {
  const keyAlters = keyAlterations(tonality);
  const voices = sources.map((source, voiceIndex) => ({
    voiceIndex,
    clef: source.clef ?? clefFor(source.events),
    measures: splitIntoMeasures(source.events, keyAlters, (bar) => measureLengths?.[bar] ?? (bar === 0 ? firstMeasureLength : measureLength), (event) => fermatas?.has(`${voiceIndex}:${event}`) === true).map((items, bar) =>
      mergeTies ? mergeTiedCrotchets(items, beatsOf(measureLength), bar === 0 ? beatsOf(measureLength) - beatsOf(firstMeasureLength) : 0) : items,
    ),
  }));
  const count = Math.max(measureCount, ...voices.map((voice) => voice.measures.length));
  return {
    keySignature: keySignatureFor(tonality),
    ...(timeSignature ? { timeSignature } : {}),
    measureCount: count,
    ...(noBarlines ? { noBarlines } : {}),
    ...(repeats ? { repeats } : {}),
    ...(timeChanges ? { timeChanges } : {}),
    ...(numerals ? { numerals } : {}),
    ...(keyChanges && keyChanges.length > 0 ? { keyLabels: Array.from({ length: count }, (_, bar) => keyChanges.find((change) => change.bar === bar)?.label ?? null) } : {}),
    ...(numberMeasures ? { measureNumbers: numberMeasures === true ? measureNumbersFor(count, compareDurations(firstMeasureLength, measureLength) < 0) : numberMeasures } : {}),
    voices: voices.map((voice) => ({
      ...voice,
      measures: [...voice.measures, ...Array.from({ length: count - voice.measures.length }, () => [])],
    })),
  };
}

const beatsOf = (duration: Duration): number => (duration.numerator * 4) / duration.denominator;

/**
 * A held note of the melody of a harmony exercise is several tied crotchets (every beat has a chord of its own); it is written as
 * the real note where `longestNoteFrom` allows one (a minim, a dotted minim, a semibreve). `beats` is the length of a full bar, `lead` the
 * beats missing before this bar's first beat (the upbeat bar is short). Ties across a barline stay as they are.
 */
function mergeTiedCrotchets(items: readonly NotationItem[], beats: number, lead: number): NotationItem[] {
  const plain = (item: NotationItem | undefined): boolean => item?.kind === 'note' && item.code === 'q' && !item.dots;
  const samePitch = (a: NotationItem, b: NotationItem): boolean => a.pitch?.step === b.pitch?.step && a.pitch?.alter === b.pitch?.alter && a.pitch?.octave === b.pitch?.octave;
  const out: NotationItem[] = [];
  let beat = lead;
  for (let i = 0; i < items.length; ) {
    const first = items[i] as NotationItem;
    if (!plain(first)) {
      beat += first.code === 'w' ? 4 : first.code === 'h' ? 2 : first.code === 'q' ? 1 : 0.5;
      out.push(first);
      i++;
      continue;
    }
    let run = 1;
    while (items[i + run - 1]?.tiedToNext && plain(items[i + run]) && samePitch(first, items[i + run] as NotationItem)) run++;
    // the longest note that starts here and fits the run
    const length = longestNoteFrom(beats, beat, run);
    const last = items[i + length - 1] as NotationItem;
    // a crotchet tied to the quaver that begins the next beat is a dotted crotchet
    const quaver = items[i + 1] as NotationItem;
    const dotted = length === 1 && first.tiedToNext && quaver?.kind === 'note' && quaver.code === '8' && !quaver.dots && samePitch(first, quaver);
    const parts = length === 1 ? { code: 'q', dots: 0 } : length === 2 ? { code: 'h', dots: 0 } : length === 3 ? { code: 'h', dots: 1 } : { code: 'w', dots: 0 };
    const { dots: _unused, ...rest } = first;
    out.push(
      dotted
        ? { ...first, dots: 1, tiedToNext: quaver.tiedToNext, covers: [first.eventIndex, quaver.eventIndex] }
        : length === 1
        ? first
        : {
            ...rest,
            code: parts.code,
            ...(parts.dots ? { dots: parts.dots } : {}),
            tiedToNext: last.tiedToNext,
            covers: items.slice(i, i + length).map((item) => item.eventIndex),
          },
    );
    beat += dotted ? 1.5 : length;
    i += dotted ? 2 : length;
  }
  return out;
}

function splitIntoMeasures(
  events: readonly NotationEvent[],
  keyAlters: readonly Alter[],
  lengthOf: (bar: number) => Duration,
  hasFermata: (eventIndex: number) => boolean,
): NotationItem[][] {
  const measures: NotationItem[][] = [];
  let current: NotationItem[] = [];
  let offset: Duration = ZERO;
  const lengthNow = (): Duration => lengthOf(measures.length);
  let shown = new Map<string, Alter>(); // alteration in force, by letter and octave, within the bar

  events.forEach((event, eventIndex) => {
    const end = addDurations(offset, event.duration);
    if (compareDurations(end, lengthNow()) > 0) {
      throw new RangeError(`Event ${eventIndex} crosses a barline: use two tied notes`);
    }
    const parts = durationParts(event.duration);
    const code = parts?.code;
    const dots = parts?.dots ?? 0;
    if (code === undefined) throw new RangeError(`Event ${eventIndex} has a duration that cannot be written`);
    const previous = events[eventIndex - 1];
    const tiedFromPrevious = previous?.kind === 'note' && previous.tiedToNext;

    if (event.kind === 'rest' || event.kind === 'ghost') {
      current.push({ eventIndex, kind: event.kind, code, ...(dots ? { dots } : {}), tiedToNext: false, tiedFromPrevious: false });
    } else {
      const slot = `${event.pitch.step}:${event.pitch.octave}`;
      const inForce = shown.get(slot) ?? keyAlters[event.pitch.step] ?? 0;
      const needed = !tiedFromPrevious && event.pitch.alter !== inForce;
      shown.set(slot, event.pitch.alter);
      current.push({
        eventIndex,
        kind: 'note',
        pitch: event.pitch,
        code,
        ...(dots ? { dots } : {}),
        ...(needed ? { accidental: signFor(event.pitch.alter) } : {}),
        tiedToNext: event.tiedToNext,
        tiedFromPrevious,
        ...(hasFermata(eventIndex) ? { fermata: true as const } : {}),
      });
    }

    offset = end;
    if (compareDurations(offset, lengthNow()) === 0) {
      measures.push(current);
      current = [];
      offset = ZERO;
      shown = new Map();
    }
  });
  if (current.length > 0) measures.push(current);
  return measures;
}

function signFor(alter: number): AccidentalSign {
  if (Math.abs(alter) === 2) return alter > 0 ? '##' : 'bb';
  return alter === 1 ? '#' : alter === -1 ? 'b' : 'n';
}

// ---------------------------------------------------------------- staff geometry

/** Diatonic index of the top line: F5 on the treble staff, A3 on the bass staff. */
const TOP_LINE: Readonly<Record<Clef, number>> = { treble: 5 * 7 + 3, bass: 3 * 7 + 5 };

/** Vertical position of a diatonic pitch (see `diatonicIndex`) on a staff whose top line is at `topLineY`. */
export function yForDiatonic(clef: Clef, diatonic: number, topLineY: number, lineSpacing: number): number {
  return topLineY + ((TOP_LINE[clef] - diatonic) * lineSpacing) / 2;
}

/** The nearest line or space to a vertical position, as a diatonic index. The inverse of `yForDiatonic`. */
export function diatonicAtY(clef: Clef, y: number, topLineY: number, lineSpacing: number): number {
  return Math.round(TOP_LINE[clef] - ((y - topLineY) * 2) / lineSpacing);
}

export function yForPitch(clef: Clef, pitch: Pitch, topLineY: number, lineSpacing: number): number {
  return yForDiatonic(clef, diatonicIndex(pitch), topLineY, lineSpacing);
}
