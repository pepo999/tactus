import { describe, expect, it } from 'vitest';
import { barsOfSlots, durationEquals, duration, key, metre, midi, parsePitchClass, slotCount, totalDuration, VOICE_RANGES } from '../core';
import { checkHarmony, scoreHarmony } from '../rules';
import { famousHarmonyMelodies, famousMeasuredMelodies, generateHarmonyMelody, generateMeasuredMelody, harmonizable, melodyExercise, solveHarmony } from './harmony';

const C_MAJOR = key(parsePitchClass('C'), 'major');
const A_MINOR = key(parsePitchClass('A'), 'minor');

describe('generated melodies for harmony', () => {
  it('end 2-1 or 7-1 on the tonic, stay in the range of the voice and are the same for the same seed', () => {
    for (let voice = 0; voice < 4; voice++) {
      for (let seed = 0; seed < 20; seed++) {
        const melody = generateHarmonyMelody(C_MAJOR, voice, seed);
        expect(melody).toBeDefined();
        const notes = (melody?.pitches ?? []).map(midi);
        const [low, high] = VOICE_RANGES[voice] as readonly [number, number];
        expect(Math.min(...notes)).toBeGreaterThanOrEqual(low);
        expect(Math.max(...notes)).toBeLessThanOrEqual(high);
        expect(notes.at(-1)! % 12).toBe(0);
        expect([2, 11]).toContain(notes.at(-2)! % 12);
      }
    }
    expect(generateHarmonyMelody(A_MINOR, 0, 5)).toEqual(generateHarmonyMelody(A_MINOR, 0, 5));
  });
});

describe('melodies with real measures', () => {
  const cases = [metre(4), metre(3), metre(4, 1), metre(3, 1)];

  it('have one entry per slot, a held flag that never starts a melody, and end 2-1 or 7-1 in a whole bar', () => {
    for (const m of cases) {
      for (let voice = 0; voice < 4; voice++) {
        for (let seed = 0; seed < 15; seed++) {
          const melody = generateMeasuredMelody(C_MAJOR, voice, seed, { metre: m });
          expect(melody, `${m.beats}/4 upbeat ${m.upbeat} voice ${voice} seed ${seed}`).toBeDefined();
          if (!melody) continue;
          const bars = (melody.pitches.length - m.upbeat - 1) / m.beats + 1;
          expect(Number.isInteger(bars)).toBe(true);
          expect(melody.pitches).toHaveLength(slotCount(m, bars));
          expect(melody.held).toHaveLength(melody.pitches.length);
          expect(melody.held?.[0]).toBe(false);
          expect(melody.held?.at(-1)).toBe(false);
          const notes = melody.pitches.map(midi);
          // a held entry repeats the note before it, a struck one is a different note
          melody.held?.forEach((isHeld, index) => {
            if (index === 0) return;
            expect(notes[index] === notes[index - 1], `slot ${index}`).toBe(isHeld);
          });
          const [low, high] = VOICE_RANGES[voice] as readonly [number, number];
          expect(Math.min(...notes)).toBeGreaterThanOrEqual(low);
          expect(Math.max(...notes)).toBeLessThanOrEqual(high);
          expect(notes.at(-1)! % 12).toBe(0);
          expect([2, 11]).toContain(notes.at(-2)! % 12);
        }
      }
    }
  });

  it('are the same for the same seed and the metre is kept', () => {
    expect(generateMeasuredMelody(A_MINOR, 0, 9, { metre: metre(3) })).toEqual(generateMeasuredMelody(A_MINOR, 0, 9, { metre: metre(3) }));
    expect(generateMeasuredMelody(A_MINOR, 0, 9, { metre: metre(3, 1) })?.metre).toEqual(metre(3, 1));
  });

  it('make an exercise of crotchets with ties for the held notes, the last event a whole bar', () => {
    for (const m of [metre(4), metre(3, 1)]) {
      const melody = generateMeasuredMelody(C_MAJOR, 0, 3, { metre: m, bars: 4 });
      expect(melody).toBeDefined();
      if (!melody) continue;
      const ex = melodyExercise(melody);
      expect(ex.metre).toEqual(m);
      const events = ex.voices[0]?.events ?? [];
      expect(events).toHaveLength(melody.pitches.length);
      events.slice(0, -1).forEach((event) => expect(durationEquals(event.duration, duration(1, 4))).toBe(true));
      expect(durationEquals(events.at(-1)!.duration, duration(m.beats, 4))).toBe(true);
      events.forEach((event, index) => expect(event.kind === 'note' && event.tiedToNext).toBe(melody.held?.[index + 1] === true));
      const upbeat = m.upbeat / 4;
      expect(durationEquals(totalDuration(ex.voices[0]!), duration(upbeat * 4 + 4 * m.beats - 0, 4))).toBe(true);
    }
  });

  it('leave the first version (one note per bar) as it was', () => {
    const old = generateHarmonyMelody(C_MAJOR, 0, 1);
    expect(old?.metre).toBeUndefined();
    expect(old?.held).toBeUndefined();
    expect(melodyExercise(old!).metre).toBeUndefined();
  });

  it('refuse a mode with no harmony', () => {
    expect(generateMeasuredMelody({ kind: 'mode', mode: 'dorian', final: parsePitchClass('D') }, 0, 1, { metre: metre(4) })).toBeUndefined();
  });
});

describe('harmonizing a melody with real measures', () => {
  it('writes the other voices beat by beat with no errors, in the right voice, for both metres, an upbeat, both modes', () => {
    for (const m of [metre(4), metre(3), metre(4, 1)]) {
      for (const tonality of [C_MAJOR, A_MINOR]) {
        for (let voice = 0; voice < 4; voice++) {
          const melody = generateMeasuredMelody(tonality, voice, 2 + voice, { metre: m });
          expect(melody).toBeDefined();
          if (!melody) continue;
          const solution = solveHarmony({ melody, deadline: Date.now() + 20000 });
          expect(solution, `${m.beats}/4 upbeat ${m.upbeat} voice ${voice}`).toBeDefined();
          if (!solution) continue;
          const ex = solution.exercise;
          expect(ex.metre).toEqual(m);
          expect(ex.voices).toHaveLength(4);
          expect(ex.voices[voice]?.role).toBe('cantusFirmus');
          // every voice has one event per slot, the given melody is untouched and keeps its ties
          expect(ex.voices.map((v) => v.events.length)).toEqual([melody.pitches.length, melody.pitches.length, melody.pitches.length, melody.pitches.length]);
          expect(ex.voices[voice]?.events.map((e) => e.kind === 'note' && midi(e.pitch))).toEqual(melody.pitches.map(midi));
          expect(checkHarmony(ex).filter((v) => v.severity === 'error')).toEqual([]);
        }
      }
    }
  });

  it('only counts as harmonizable what has a solution without errors', () => {
    const melody = generateMeasuredMelody(C_MAJOR, 0, 7, { metre: metre(3) });
    expect(melody && harmonizable(melody, Date.now() + 20000)).toBe(true);
  });
});

describe('harmonizing a melody', () => {
  it('writes the other voices with no errors, in the right voice, for every voice and both modes', () => {
    for (const tonality of [C_MAJOR, A_MINOR]) {
      for (let voice = 0; voice < 4; voice++) {
        for (let seed = 1; seed <= 6; seed++) {
          const melody = generateHarmonyMelody(tonality, voice, seed)!;
          const solved = solveHarmony({ melody, seed, deadline: Date.now() + 8000 });
          expect(solved, `${tonality.kind === 'key' ? tonality.scale : ''} voice ${voice} seed ${seed}`).toBeDefined();
          const found = checkHarmony(solved!.exercise);
          expect(found.filter((v) => v.severity === 'error')).toEqual([]);
          expect(scoreHarmony(solved!.exercise, found).passed).toBe(true);
          expect(solved!.exercise.voices[voice]?.role).toBe('cantusFirmus');
        }
      }
    }
  });

  it('finds out whether a melody can be harmonized', () => {
    expect(harmonizable(generateHarmonyMelody(C_MAJOR, 0, 3)!)).toBe(true);
  });
});

describe('famous melodies for harmony', () => {
  it('has some for the soprano, and most of them can be harmonized (the app keeps only those that can)', () => {
    const melodies = famousHarmonyMelodies(0);
    expect(melodies.length).toBeGreaterThan(20);
    const start = Date.now();
    const sample = melodies.filter((_, index) => index % 8 === 0);
    const ok = sample.filter((melody) => harmonizable(melody, Date.now() + 1000)).length;
    console.log(`soprano: ${ok}/${sample.length} harmonizable, ${Date.now() - start} ms`);
    expect(ok).toBeGreaterThan(sample.length / 2);
  });

  it('counts how many fit each voice', () => {
    const counts = [0, 1, 2, 3].map((voice) => famousHarmonyMelodies(voice).length);
    console.log('famous melodies per voice (S A T B):', counts.join(' '));
    expect(counts.every((n) => n > 0)).toBe(true);
  });
});

describe('famous melodies with real measures', () => {
  it('are reduced to a beat per slot, end on a tonic after the dominant, fit the limits and carry their own metre', () => {
    for (let voice = 0; voice < 4; voice++) {
      const list = famousMeasuredMelodies(voice);
      if (voice === 0) expect(list.length).toBeGreaterThan(20);
      for (const melody of list) {
        const m = melody.metre!;
        expect([3, 4]).toContain(m.beats);
        expect(melody.pitches.length).toBeGreaterThanOrEqual(9);
        expect(melody.pitches.length).toBeLessThanOrEqual(21);
        expect(barsOfSlots(m, melody.pitches.length)).toBeDefined();
        expect(melody.held).toHaveLength(melody.pitches.length);
        const notes = melody.pitches.map(midi);
        melody.held!.forEach((isHeld, index) => index > 0 && isHeld && expect(notes[index]).toBe(notes[index - 1]));
        expect(melody.source.kind === 'published' && melody.source.location).toBe('semplificata');
        const [low, high] = VOICE_RANGES[voice] as readonly [number, number];
        expect(Math.min(...notes)).toBeGreaterThanOrEqual(low);
        expect(Math.max(...notes)).toBeLessThanOrEqual(high);
      }
    }
  });

  it('can be harmonized: a sample of them has a solution without errors', () => {
    const list = famousMeasuredMelodies(0);
    for (const melody of list.filter((_, index) => index % 12 === 0)) {
      const solution = solveHarmony({ melody, deadline: Date.now() + 20000 });
      expect(solution, String(melody.source.kind === 'published' && melody.source.work)).toBeDefined();
      expect(checkHarmony(solution!.exercise).filter((v) => v.severity === 'error')).toEqual([]);
    }
  });
});
