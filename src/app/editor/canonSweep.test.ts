/**
 * A sweep over every offered canon in three and four voices, in several keys and with different bars and codas: the generator
 * builds a canon, the editor is filled the way a user would (the leader and the free cells), and the whole is checked, saved and
 * read back. Three voices in major keys must always work; minor keys and four voices are tried and, when the generator finds a
 * canon, held to the same checks (the app needs no solver for a canon: the user writes it and the correction judges it).
 */
import { describe, expect, it } from 'vitest';
import { canonOrder, diatonicIndex, isCanonOffered, key, MULTI_PLANS, parsePitchClass, type CanonSpec, type Tonality, type VoiceEvent } from '../../core';
import { checkExercise } from '../../rules';
import { generateMultiCanon } from '../../generator/canonMulti';
import { canCheck, cellAt, eventIndexOf, isComplete, isWritable, newCanonState, placeNote, setAccidental, toExercise, voicesOf, type CanonEditorState } from './canon';
import { parseCanon, serializeCanon } from './serializeCanon';

const MAJOR: [string, Tonality][] = [['C', key(parsePitchClass('C'), 'major')], ['B♭', key(parsePitchClass('Bb'), 'major')]];
const MINOR: [string, Tonality][] = [['A', key(parsePitchClass('A'), 'minor')]];

const specOf = (plan: (typeof MULTI_PLANS)[number], bars: number, coda: number): CanonSpec => {
  const [first, ...more] = plan;
  return { level: 'whole', interval: first!.interval, ...(first!.inversion ? { inversion: first!.inversion } : {}), transposition: 'tonal', retrograde: false, scale: 1, delay: first!.delay, bars, coda, more };
};

/** Fills what a user writes (the leader and the free cells) from a generated canon. */
function fill(spec: CanonSpec, tonality: Tonality, events: Record<string, VoiceEvent[]>): CanonEditorState {
  let state = newCanonState(spec, tonality, 1) as CanonEditorState;
  for (const voice of voicesOf(state.spec)) {
    const track = voice === 'leader' ? state.leader : voice === 'follower' ? state.follower : voice === 'follower2' ? state.more[0]! : state.more[1]!;
    track.forEach((cells, bar) =>
      cells.forEach((_, cell) => {
        const ref = { voice, bar, cell };
        if (!isWritable(state, ref) || cellAt(state, ref)?.content.kind !== 'empty') return;
        const event = (events[voice] as VoiceEvent[])[eventIndexOf(state, ref)] as Extract<VoiceEvent, { kind: 'note' }>;
        state = placeNote(state, ref, diatonicIndex(event.pitch));
        // the raised sixth and seventh of a minor key, as the user would press sharp
        const written = cellAt(state, ref)?.content;
        if (written?.kind === 'note' && written.pitch.alter !== event.pitch.alter) state = setAccidental(state, ref, event.pitch.alter === 1 ? 'sharp' : event.pitch.alter === -1 ? 'flat' : 'natural');
      }),
    );
  }
  return state;
}

/** A short and a long setup of the plan: the shortest and the longest bars/coda that make an offered setup. */
const cases = MULTI_PLANS.flatMap((plan, index) => {
  const options: { bars: number; coda: number }[] = [];
  for (const bars of [8, 10, 12, 14]) for (const coda of [1, 2]) if (isCanonOffered(specOf(plan, bars, coda))) options.push({ bars, coda });
  // the inversion plans of three voices and one of four are found reliably in 8 s at 14 bars (generator limit, measured): they use at most 12
  {
    const short = options.filter((o) => o.bars <= 12);
    if (index !== 0 && short.length > 0) options.splice(0, options.length, ...short);
  }
  // one setup per plan (the longest), and the shortest of the first plan of each size
  const picked = index === 0 || index === 8 ? [options[0], options[options.length - 1]] : [options[options.length - 1]];
  return picked.map((o) => ({ index, name: `plan ${index + 1} (${plan.length + 1} voices, ${o!.bars} bars, coda ${o!.coda})`, plan, bars: o!.bars, coda: o!.coda }));
});

describe.each(cases)('$name', ({ plan, bars, coda, index }) => {
  const spec = specOf(plan, bars, coda);
  it('is an offered setup', () => expect(isCanonOffered(spec)).toBe(true));

  const run = (label: string, tonality: Tonality, mustFind: boolean) =>
    it(`${label}: the generated canon, written in the editor, checks, saves and loads`, { timeout: 25_000 }, () => {
      const found = generateMultiCanon({ spec, tonality, seed: 1, deadline: Date.now() + (mustFind ? 8_000 : 4_000) }) ?? generateMultiCanon({ spec, tonality, seed: 2, deadline: Date.now() + (mustFind ? 8_000 : 4_000) });
      if (!found) {
        expect(mustFind, 'no canon found').toBe(false);
        return;
      }
      expect(found.followers).toHaveLength(plan.length);
      const order = canonOrder(spec);
      expect(order.followers).toHaveLength(plan.length);
      const events: Record<string, VoiceEvent[]> = { leader: found.leader, follower: found.followers[0] as VoiceEvent[], follower2: found.followers[1] as VoiceEvent[], follower3: found.followers[2] as VoiceEvent[] };
      const state = fill(spec, tonality, events);
      expect(isComplete(state)).toBe(true);
      expect(canCheck(state)).toBe(true);
      const exercise = toExercise(state)!;
      expect(exercise.voices).toHaveLength(plan.length + 1);
      expect(checkExercise(exercise, 'tonal').filter((v) => v.severity === 'error')).toEqual([]);
      const back = parseCanon(JSON.parse(JSON.stringify(serializeCanon(state))));
      expect(back).toBeDefined();
      expect(JSON.stringify(toExercise(back!)?.voices)).toBe(JSON.stringify(exercise.voices));
    });

  for (const [name, tonality] of MAJOR) run(`${name} major`, tonality, plan.length < 3);
  if (index < 3) for (const [name, tonality] of MINOR) run(`${name} minor`, tonality, false);
});
