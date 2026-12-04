/**
 * Famous melodies for melodic dictation, transcribed by hand from public-domain scores that the owner put in the
 * project folder. Only the tune is kept: grace notes are left out and a rest is absorbed by the note before it (the
 * dictation has no rests), which is said in `note`. The original key and mode are kept. Each entry may be an excerpt, to
 * keep it short. Transcriptions are to be checked by the owner.
 *
 * What the user sees is only "composer, title" and, for an excerpt of a larger work, the bars (`excerpt`); the exact file
 * and page are in `origin`, for us.
 *
 * Notation of `bars`: bars separated by `|`, each note `pitch:value` with the pitch as in `parsePitch` (e.g. `F#4`) and the
 * value in sixteenths of a semibreve (16 semibreve, 8 minim, 6 dotted crotchet, 4 crotchet, 2 quaver, 1 semiquaver).
 */
import { modal, parsePitch, type Mode, type Pitch, type PitchClass } from '../core';
import { CHORALE_MELODIES } from './chorales';
import { LIEDER_MELODIES } from './lieder';
import type { Melody } from './melody';

export interface FamousMelody {
  readonly id: string;
  readonly title: string;
  readonly composer: string;
  readonly mode: Mode;
  readonly tonic: PitchClass;
  readonly bars: string;
  /** Bars of the work, shown only when the melody is a part of a larger piece (e.g. "bb. 1-8"). */
  readonly excerpt?: string;
  /** Where it was transcribed from: file, number and page. */
  readonly origin: string;
  /** What was changed from the printed score, if anything. */
  readonly note?: string;
}

const MELODIES_2 = 'IMSLP651626-PMLP1045090-melodies-2.pdf';

const TRANSCRIBED_MELODIES: readonly FamousMelody[] = [
  {
    id: 'du-du-liegst',
    title: 'Du, du liegst mir am Herzen',
    composer: 'Canto popolare tedesco',
    mode: 'ionian',
    tonic: { step: 4, alter: 0 },
    bars: 'B4:6 | B4:6 | B4:2 A4:2 B4:2 | D5:4 C5:2 | A4:6',
    origin: `${MELODIES_2}, no. 5, p. 5, violin part, bars 1-5`,
    note: 'grace note in bar 3 left out; the eighth rests after the crotchets are added to them',
  },
  {
    id: 'kong-christian',
    title: 'Kong Christian stod ved højen mast',
    composer: 'Inno nazionale danese',
    mode: 'ionian',
    tonic: { step: 0, alter: 0 },
    bars: 'G4:4 | C5:4 C4:4 E4:4 G4:4 | C5:6 D5:2 E5:4 F5:4 | E5:8 D5:8 | C5:8',
    origin: `${MELODIES_2}, no. 8, p. 8, violin part, first system`,
    note: 'the last bar stops at the minim (a rest and the next upbeat follow in the score)',
  },
];

/** Every famous melody: the ones transcribed by hand from scans, and the Bach chorales and songs of the OpenScore corpus read from digital scores. */
export const FAMOUS_MELODIES: readonly FamousMelody[] = [...TRANSCRIBED_MELODIES, ...CHORALE_MELODIES, ...LIEDER_MELODIES];

function parseBars(bars: string): { pitches: Pitch[]; rhythm: number[][] } {
  const pitches: Pitch[] = [];
  const rhythm = bars.split('|').map((bar) =>
    bar
      .trim()
      .split(/\s+/)
      .map((token) => {
        const [name, value] = token.split(':') as [string, string];
        pitches.push(parsePitch(name));
        return Number(value);
      }),
  );
  return { pitches, rhythm };
}

/** The melody ready for the dictation. */
export function famousMelody(entry: FamousMelody): Melody {
  const { pitches, rhythm } = parseBars(entry.bars);
  const values = rhythm.flat();
  return {
    tonality: modal(entry.mode, entry.tonic),
    pitches,
    rhythm,
    values,
    degrees: [],
    source: {
      kind: 'published',
      author: entry.composer,
      work: entry.title,
      ...(entry.excerpt ? { location: entry.excerpt } : {}),
    },
  };
}
