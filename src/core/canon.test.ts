import { describe, expect, it } from 'vitest';
import {
  applyMinorInflections,
  canonExercise,
  canonKind,
  canonLayout,
  canonVoices,
  deriveFollower,
  invertedDegree,
  leaderNotes,
  mapTime,
  retrogradeTime,
  toEvents,
  transposeReal,
  transposeTonal,
  type CanonSpec,
  type TimedPitch,
} from './canon';
import { exercise } from './exercise';
import { parseEvents, counterpoint, cantusFirmus } from './voice';
import { diatonicIndex, formatPitch, midi, parsePitch } from './pitch';
import { key, parsePitchClass } from './tonality';

const C_MAJOR = key(parsePitchClass('C'), 'major');
const A_MINOR = key(parsePitchClass('A'), 'minor');
const SOURCE = { kind: 'generated', seed: 1 } as const;

const spec = (changes: Partial<CanonSpec> = {}): CanonSpec => ({
  level: 'whole',
  interval: 4,
  transposition: 'tonal',
  retrograde: false,
  scale: 1,
  delay: 8,
  bars: 10,
  coda: 1,
  ...changes,
});

function timed(text: string, length = 8): TimedPitch[] {
  return text.split(' ').map((name, index) => ({ start: index * length, length, pitch: parsePitch(name) }));
}

function names(notes: readonly TimedPitch[]): string {
  return notes.map((n) => formatPitch(n.pitch)).join(' ');
}

function derive(leader: TimedPitch[], s: CanonSpec, tonality = C_MAJOR): TimedPitch[] {
  const layout = canonLayout(s);
  if (!layout) throw new Error('no layout');
  const result = deriveFollower(leader, s, tonality, layout);
  if (!result.ok) throw new Error('unrepresentable');
  return [...result.notes];
}

describe('canonLayout', () => {
  it('straight: 10 bars, coda 1, delay one bar', () => {
    expect(canonLayout(spec())).toEqual({ total: 80, leaderCanonic: 64, followerStart: 8, followerEnd: 72, codaStart: 72 });
  });

  it('augmentation halves the leader canonic part', () => {
    expect(canonLayout(spec({ scale: 2 }))).toEqual({ total: 80, leaderCanonic: 32, followerStart: 8, followerEnd: 72, codaStart: 72 });
  });

  it('diminution needs the entry in the second half', () => {
    expect(canonLayout(spec({ scale: 0.5, delay: 8 }))).toBeUndefined();
    expect(canonLayout(spec({ scale: 0.5, delay: 36 }))).toEqual({ total: 80, leaderCanonic: 72, followerStart: 36, followerEnd: 72, codaStart: 72 });
  });

  it('is impossible with fewer than three imitated bars, a bad delay or a silly size', () => {
    expect(canonLayout(spec({ delay: 56, bars: 8, coda: 1 }))).toBeUndefined();
    expect(canonLayout(spec({ delay: 6 }))).toBeUndefined();
    expect(canonLayout(spec({ delay: 0 }))).toBeUndefined();
    expect(canonLayout(spec({ bars: 7 }))).toBeUndefined();
    expect(canonLayout(spec({ delay: 0, retrograde: true }))).toBeDefined();
  });

  it('an odd number of minims at level whole ends the follower mid-bar', () => {
    const layout = canonLayout(spec({ delay: 12 }));
    expect(layout).toEqual({ total: 80, leaderCanonic: 56, followerStart: 12, followerEnd: 68, codaStart: 72 });
  });

  it('florid canonic parts end on a minim', () => {
    expect(canonLayout(spec({ level: 'florid', delay: 4 }))?.leaderCanonic).toBe(68);
  });
});

describe('time maps', () => {
  const straight = spec();
  const layout = canonLayout(straight)!;

  it('straight, augmented and diminished', () => {
    expect(mapTime(straight, layout, 16, 8)).toEqual({ start: 24, length: 8 });
    const aug = spec({ scale: 2 });
    expect(mapTime(aug, canonLayout(aug)!, 16, 8)).toEqual({ start: 40, length: 16 });
    const dim = spec({ scale: 0.5, delay: 36 });
    expect(mapTime(dim, canonLayout(dim)!, 16, 8)).toEqual({ start: 44, length: 4 });
  });

  it('retrograde mirrors the canonic part', () => {
    expect(retrogradeTime(0, 8, 64)).toBe(56);
    const retro = spec({ retrograde: true });
    expect(mapTime(retro, canonLayout(retro)!, 8, 16)).toEqual({ start: 8 + 40, length: 16 });
  });

  it('leaderNotes merges ties and keeps only the canonic part', () => {
    const events = parseEvents('C4:1/2~ C4:1/2 D4:1 E4:1 F4:1 G4:1 A4:1 B4:1 C5:1 D5:1');
    const notes = leaderNotes(events, layout);
    expect(notes.map((n) => [n.start, n.length])).toEqual([[0, 8], [8, 8], [16, 8], [24, 8], [32, 8], [40, 8], [48, 8], [56, 8]]);
    const tied = leaderNotes(parseEvents('C4:1/2 D4:1/2~ D4:1/2 E4:1/2 F4:1 G4:1 A4:1 B4:1 C5:1 D5:1'), layout);
    expect(tied.map((n) => [n.start, n.length])[1]).toEqual([4, 8]);
  });

  it('toEvents cuts at bar lines into tied pieces and fills gaps with rests', () => {
    const events = toEvents([{ start: 12, length: 8, pitch: parsePitch('C4') }, { start: 24, length: 16, pitch: parsePitch('D4') }], 0, 40);
    expect(events.map((e) => `${e.kind}${e.duration.numerator}/${e.duration.denominator}${e.kind === 'note' && e.tiedToNext ? '~' : ''}`)).toEqual([
      'rest1/1', 'rest1/2', 'note1/2~', 'note1/2', 'rest1/2', 'note1/1~', 'note1/1',
    ]);
  });

  it('toEvents round-trips through leaderNotes', () => {
    const lay = canonLayout(spec())!;
    const source = [
      { start: 0, length: 4, pitch: parsePitch('C4') },
      { start: 4, length: 12, pitch: parsePitch('D4') },
      { start: 16, length: 8, pitch: parsePitch('E4') },
      { start: 24, length: 40, pitch: parsePitch('F4') },
    ];
    const events = toEvents(source, 0, 64);
    expect(events.some((e) => e.duration.numerator * 8 / e.duration.denominator > 8)).toBe(false);
    // Bars never crossed.
    let time = 0;
    for (const e of events) {
      const length = (e.duration.numerator * 8) / e.duration.denominator;
      expect(Math.floor(time / 8)).toBe(Math.floor((time + length - 1) / 8));
      time += length;
    }
    expect(leaderNotes(toEvents(source, 0, 80), lay).map((n) => [n.start, n.length])).toEqual(source.map((n) => [n.start, n.length]));
  });
});

describe('canonKind and voices', () => {
  it('names the rarest feature', () => {
    expect(canonKind(spec())).toBe('simple');
    expect(canonKind(spec({ inversion: { axis: 5, register: 'above' } }))).toBe('inversion');
    expect(canonKind(spec({ scale: 2 }))).toBe('augmentation');
    expect(canonKind(spec({ scale: 0.5, delay: 36 }))).toBe('diminution');
    expect(canonKind(spec({ retrograde: true, scale: 2, inversion: { axis: 1, register: 'below' } }))).toBe('retrograde');
  });

  it('the higher voice is first', () => {
    expect(canonVoices(spec({ interval: 4 }))).toEqual({ leader: 1, follower: 0 });
    expect(canonVoices(spec({ interval: -7 }))).toEqual({ leader: 0, follower: 1 });
    expect(canonVoices(spec({ interval: 0 }))).toEqual({ leader: 0, follower: 1 });
    expect(canonVoices(spec({ inversion: { axis: 5, register: 'above' } }))).toEqual({ leader: 1, follower: 0 });
  });
});

describe('exercise with a canon', () => {
  const events = parseEvents('C4:1 D4:1');
  it('needs two counterpoint voices of the right species and no cantus firmus', () => {
    expect(canonExercise(spec(), C_MAJOR, events, events, SOURCE).canon).toBeDefined();
    expect(() => exercise({ tonality: C_MAJOR, voices: [counterpoint(1, events), cantusFirmus(events)], source: SOURCE, canon: spec() })).toThrow(RangeError);
    expect(() => exercise({ tonality: C_MAJOR, voices: [counterpoint(5, events), counterpoint(5, events)], source: SOURCE, canon: spec() })).toThrow(RangeError);
    expect(() => exercise({ tonality: C_MAJOR, voices: [counterpoint(1, events), counterpoint(1, events), counterpoint(1, events)], source: SOURCE, canon: spec() })).toThrow(RangeError);
  });

  it('without a canon it still needs one cantus firmus', () => {
    expect(() => exercise({ tonality: C_MAJOR, voices: [counterpoint(1, events), counterpoint(1, events)], source: SOURCE })).toThrow(RangeError);
  });
});

describe('tonal transposition', () => {
  it('C D E F G at the fifth above is G A B C D', () => {
    expect(names(derive(timed('C4 D4 E4 F4 G4'), spec()))).toBe('G4 A4 B4 C5 D5');
  });

  it('C-F at the fourth above is F-B, an augmented fourth', () => {
    const follower = derive(timed('C4 F4'), spec({ interval: 3 }));
    expect(names(follower)).toBe('F4 B4');
    expect(midi(follower[1]!.pitch) - midi(follower[0]!.pitch)).toBe(6);
  });

  it('carries a chromatic note', () => {
    expect(names(derive(timed('C4 F#4 G4'), spec({ interval: 4 })))).toBe('G4 C#5 D5');
  });

  it('answers the minor inflections with naturals and raises the follower own 7th before the tonic', () => {
    expect(names(derive(timed('G#4 A4'), spec(), A_MINOR))).toBe('D5 E5');
    // Leader C D rising; the answer G A: the G rises to the tonic and is raised.
    expect(names(derive(timed('C4 D4'), spec(), A_MINOR))).toBe('G#4 A4');
    // Raised 6th before a raised 7th: F# G# A.
    expect(names(derive(timed('B3 C4 D4'), spec({ interval: 4 }), A_MINOR))).toBe('F#4 G#4 A4');
  });

  it('inflections need a rise by step', () => {
    const notes = applyMinorInflections(derive(timed('C4 B3'), spec(), A_MINOR), A_MINOR);
    expect(names(notes)).toBe('G4 F4');
  });
});

describe('real transposition', () => {
  const real = spec({ transposition: 'real' });
  it('at the fifth: F -> C, B -> F#', () => {
    expect(formatPitch(transposeReal(parsePitch('F4'), 4, C_MAJOR)!)).toBe('C5');
    expect(formatPitch(transposeReal(parsePitch('B4'), 4, C_MAJOR)!)).toBe('F#5');
    expect(names(derive(timed('F4 B4'), real))).toBe('C5 F#5');
  });

  it('a third above uses the key scale (major in major, minor in minor)', () => {
    expect(formatPitch(transposeReal(parsePitch('C4'), 2, C_MAJOR)!)).toBe('E4');
    expect(formatPitch(transposeReal(parsePitch('A4'), 2, A_MINOR)!)).toBe('C5');
    expect(formatPitch(transposeReal(parsePitch('C4'), 2, A_MINOR)!)).toBe('Eb4');
  });

  it('works below and by an octave', () => {
    expect(formatPitch(transposeReal(parsePitch('C4'), -7, C_MAJOR)!)).toBe('C3');
    expect(formatPitch(transposeReal(parsePitch('G4'), -3, C_MAJOR)!)).toBe('D4');
  });

  it('reports a note that needs a double accidental', () => {
    const layout = canonLayout(spec({ transposition: 'real' }))!;
    const result = deriveFollower(timed('C4 B#4 F#4').map((n, i) => (i === 1 ? { ...n, pitch: { step: 6, alter: 1, octave: 4 } } : n)), real, C_MAJOR, layout);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.unrepresentable).toEqual([1]);
  });

  it('F# in the leader answered a fifth above in real transposition is C#', () => {
    expect(formatPitch(transposeReal(parsePitch('F#4'), 4, C_MAJOR)!)).toBe('C#5');
  });
});

describe('inversion', () => {
  const inv = (axis: 1 | 3 | 5, register: 'above' | 'below', transposition: 'real' | 'tonal' = 'tonal') =>
    spec({ inversion: { axis, register }, transposition });

  it('degree tables of the three axes', () => {
    const table = (axis: 1 | 3 | 5) => [0, 1, 2, 3, 4, 5, 6].map((d) => invertedDegree(d, axis) + 1);
    expect(table(1)).toEqual([1, 7, 6, 5, 4, 3, 2]);
    expect(table(5)).toEqual([5, 4, 3, 2, 1, 7, 6]);
    expect(table(3)).toEqual([3, 2, 1, 7, 6, 5, 4]);
  });

  it('axis 5 below: C D E F G -> G F E D C', () => {
    expect(names(derive(timed('C4 D4 E4 F4 G4'), inv(5, 'below')))).toBe('G3 F3 E3 D3 C3');
  });

  it('axis 5 above and axis 1 (the tonic answers itself in the octave)', () => {
    expect(names(derive(timed('C4 D4 E4'), inv(5, 'above')))).toBe('G4 F4 E4');
    expect(names(derive(timed('C4 D4 E4'), inv(1, 'above')))).toBe('C5 B4 A4');
    expect(names(derive(timed('C4 D4 E4'), inv(1, 'below')))).toBe('C3 B2 A2');
  });

  it('axis 3: the tonic is answered by the third', () => {
    expect(names(derive(timed('C4 D4 E4 F4'), inv(3, 'above')))).toBe('E4 D4 C4 B3');
  });

  it('axis 3 in major: real and tonal inversion coincide', () => {
    const leader = timed('C4 D4 E4 F4 G4 A4 B4 C5');
    expect(names(derive(leader, inv(3, 'above', 'real')))).toBe(names(derive(leader, inv(3, 'above', 'tonal'))));
  });

  it('negates the chromatic deviation in a tonal inversion; a real one mirrors the semitones', () => {
    const leader = timed('C4 F#4 G4');
    const tonal = derive(leader, inv(5, 'below'));
    expect(names(tonal)).toBe('G3 Db3 C3');
    const real = derive(leader, inv(5, 'below', 'real'));
    expect(midi(real[0]!.pitch) + midi(leader[0]!.pitch)).toBe(midi(real[1]!.pitch) + midi(leader[1]!.pitch));
  });

  it('in minor the answer is spelled in the key', () => {
    expect(names(derive(timed('A3 B3 C4'), inv(5, 'above'), A_MINOR))).toBe('E4 D4 C4');
    expect(names(derive(timed('A3 G#3 A3'), inv(5, 'above'), A_MINOR))).toBe('E4 F4 E4');
  });

  it('diatonic index of an inverted note mirrors the leader', () => {
    const leader = timed('C4 E4 D4');
    const follower = derive(leader, inv(5, 'below'));
    const sum = (i: number) => diatonicIndex(leader[i]!.pitch) + diatonicIndex(follower[i]!.pitch);
    expect(sum(1)).toBe(sum(0));
    expect(sum(2)).toBe(sum(0));
  });
});

describe('time order and sources', () => {
  it('retrograde reverses the notes and keeps their source', () => {
    const s = spec({ retrograde: true, delay: 0, interval: 0 });
    const layout = canonLayout(s)!;
    const leader = timed('C4 D4 E4');
    const result = deriveFollower(leader, s, C_MAJOR, layout);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.notes.map((n) => n.source)).toEqual([2, 1, 0]);
    expect(result.notes.map((n) => n.start)).toEqual([layout.leaderCanonic - 24, layout.leaderCanonic - 16, layout.leaderCanonic - 8]);
  });

  it('transposeTonal drops the minor inflection', () => {
    expect(formatPitch(transposeTonal(parsePitch('G#4'), 0, A_MINOR)!)).toBe('G4');
  });
});
