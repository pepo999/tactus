/**
 * Stored mixed-species exercises, each with its solution: what makes sure that a cantus firmus offered in mixed species can
 * always be completed. The live search (`solverMixed.ts`) finds nothing in a reasonable time for about one four-voice
 * arrangement in nine, so `newCantus` falls back to one of these, moved to the key asked for. The entries were written by the
 * solver in C major and A minor (`mixedBankData.ts`); every one is checked in every key by `mixedBank.test.ts`.
 */
import {
  asKey,
  cantusFirmus,
  cantusFirmusOf,
  counterpoint,
  duration,
  exercise,
  midi,
  note,
  parsePitch,
  pitchEquals,
  placeCantus,
  rest,
  STEP_SEMITONES,
  tonicOf,
  type Alter,
  type Exercise,
  type Pitch,
  type PitchClass,
  type Species,
  type Step,
  type Tonality,
  type VoiceEvent,
} from '../core';
import { MIXED_BANK } from './mixedBankData';

/** "M" or "m" (major, minor), the voice of the cantus firmus, the species of every voice: e.g. "M2521" = major, cantus firmus in voice 2, species 5 and 2 above it. */
function setupKey(tonality: Tonality, cantusVoice: number, mixed: readonly Species[]): string {
  return `${asKey(tonality)?.scale === 'minor' ? 'm' : 'M'}${cantusVoice}${mixed.join('')}`;
}

let index: Map<string, string[]> | undefined;
function entriesOf(key: string): readonly string[] {
  if (!index) {
    index = new Map();
    for (const line of MIXED_BANK.trim().split('\n')) {
      const cut = line.indexOf('|');
      const name = line.slice(0, cut);
      index.set(name, [...(index.get(name) ?? []), line.slice(cut + 1)]);
    }
  }
  return index.get(key) ?? [];
}

/** The arrangements stored, e.g. "M2521" (for the tests). */
export function storedSetups(): string[] {
  entriesOf('');
  return [...(index as Map<string, string[]>).keys()];
}

/** Moves a pitch by an interval given in letters and semitones; undefined when it would need a double accidental. */
function shift(from: Pitch, steps: number, semitones: number): Pitch | undefined {
  const place = from.octave * 7 + from.step + steps;
  const octave = Math.floor(place / 7);
  const step = (place - octave * 7) as Step;
  const alter = midi(from) + semitones - midi({ step, alter: 0, octave });
  return Math.abs(alter) <= 1 ? { step, alter: alter as Alter, octave } : undefined;
}

/** One voice: notes and rests ("R") separated by spaces, "~" = tied on, a leading digit = the length in quavers from here on. */
function parseVoice(text: string, steps: number, semitones: number): VoiceEvent[] | undefined {
  let units = 8;
  const events: VoiceEvent[] = [];
  for (const token of text.split(' ')) {
    const [, digit = '', name = '', tie = ''] = /^(\d?)([^~]+)(~?)$/.exec(token) ?? [];
    if (digit) units = Number(digit);
    const length = duration(units, 8);
    if (name === 'R') {
      events.push(rest(length));
      continue;
    }
    const moved = shift(parsePitch(name), steps, semitones);
    if (!moved) return undefined;
    events.push(note(moved, length, tie === '~'));
  }
  return events;
}

/** A stored exercise with its solution, in the key asked for and with the cantus firmus in the register of its voice. */
function build(entry: string, tonality: Tonality, cantusVoice: number, mixed: readonly Species[], number: number): Exercise | undefined {
  const home: PitchClass = asKey(tonality)?.scale === 'minor' ? { step: 5, alter: 0 } : { step: 0, alter: 0 };
  const tonic = tonicOf(tonality);
  const steps = tonic.step - home.step;
  const semitones = STEP_SEMITONES[tonic.step] + tonic.alter - STEP_SEMITONES[home.step] - home.alter;
  const make = (octaves: number): Exercise | undefined => {
    const lines = entry.split(';').map((text) => parseVoice(text, steps + 7 * octaves, semitones + 12 * octaves));
    if (lines.some((line) => line === undefined)) return undefined;
    return exercise({
      tonality,
      source: { kind: 'generated', seed: number },
      voices: (lines as VoiceEvent[][]).map((events, voice) => (voice === cantusVoice ? cantusFirmus(events) : counterpoint(mixed[voice] as Species, events))),
    });
  };
  const first = make(0);
  if (!first) return undefined;
  // the app puts the cantus firmus in the register of its voice: the whole exercise goes along
  const placed = placeCantus(first, mixed.length, cantusVoice);
  const octaves = (firstPitch(placed)?.octave ?? 0) - (firstPitch(first)?.octave ?? 0);
  return octaves === 0 ? first : make(octaves);
}

function firstPitch(ex: Exercise): Pitch | undefined {
  const [event] = cantusFirmusOf(ex).events;
  return event?.kind === 'note' ? event.pitch : undefined;
}

/** Every stored exercise for this arrangement, complete, in this key. */
export function storedMixed(tonality: Tonality, cantusVoice: number, mixed: readonly Species[]): Exercise[] {
  return entriesOf(setupKey(tonality, cantusVoice, mixed)).flatMap((entry, number) => build(entry, tonality, cantusVoice, mixed, number + 1) ?? []);
}

/** A stored cantus firmus that is known to have a solution in this arrangement. */
export function storedCantus(tonality: Tonality, cantusVoice: number, mixed: readonly Species[], seed: number): Exercise | undefined {
  const all = storedMixed(tonality, cantusVoice, mixed);
  const chosen = all[seed % all.length];
  return chosen && exercise({ tonality, source: chosen.source, voices: [cantusFirmusOf(chosen)] });
}

/** The stored solution of this cantus firmus (already in its register), if it is one of the stored ones. */
export function storedSolution(cantus: Exercise, cantusVoice: number, mixed: readonly Species[]): Exercise | undefined {
  if (cantus.sections) return undefined;
  const line = cantusFirmusOf(cantus).events;
  return storedMixed(cantus.tonality, cantusVoice, mixed).find((stored) => {
    const other = cantusFirmusOf(stored).events;
    return (
      other.length === line.length &&
      other.every((event, i) => {
        const mine = line[i];
        return event.kind === 'note' && mine?.kind === 'note' && pitchEquals(event.pitch, mine.pitch);
      })
    );
  });
}
