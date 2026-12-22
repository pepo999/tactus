/**
 * Pedals in Armonia (Dubois, paragraphs 121-126): the tonic or the dominant held in one voice while the chords change, also to chords it
 * does not belong to. `markPedals` tells the beats where a voice holds such a note; the chord of the beat is then read with that note
 * when it can be, and without it when it cannot (`readChord` in `harmony.ts`, `ChordAnalysis.over`). `pedalFindings` has the rules.
 */
import { finding, pitchClassOf, readChord, type Bar, type ChordAnalysis, type Finding, type HarmonyContext } from './harmony';

/** A pedal lasts at least this many beats; a shorter held note is a common note or a suspension. */
const MIN_BEATS = 3;
/** An upper or inner pedal is foreign to at most two chords in a row (123, 126 ter). */
const MAX_FOREIGN_UPPER = 2;
/** The bass pedal has to come back "from time to time" to a chord it belongs to (122 bis); the number is ours. */
const MAX_FOREIGN_BASS = 4;

/** The end of the run of the note voice `voice` holds from beat `start`; `moves` = the voice has another note inside a beat. */
function runEnd(bars: readonly Bar[], voice: number, start: number, moves: (slot: number, voice: number) => boolean): number {
  let end = start;
  while (end + 1 < bars.length && !moves(end, voice) && bars[end + 1]?.[voice] === bars[start]?.[voice]) end++;
  return end;
}

/** The bars, those under (or over, or around) a held tonic or dominant marked with the voices that hold it. The last chord is never on a pedal. `contexts` are the home key and the others in reach. */
export function markPedals(bars: readonly Bar[], contexts: readonly HarmonyContext[], moves: (slot: number, voice: number) => boolean = () => false): Bar[] {
  const tonic = contexts[0]?.tonic ?? 0;
  const holding: number[][] = bars.map(() => []);
  for (const voice of [3, 0, 1, 2]) {
    for (let start = 0; start < bars.length; ) {
      const end = runEnd(bars, voice, start, moves);
      const degree = pitchClassOf((bars[start]?.[voice] as number) - tonic);
      if (end - start + 1 >= MIN_BEATS && (degree === 0 || degree === 7)) for (let slot = start; slot <= Math.min(end, bars.length - 2); slot++) holding[slot]?.push(voice);
      start = end + 1;
    }
  }
  return bars.map((bar, slot) => ((holding[slot] as number[]).length > 0 ? withPedal(bar, holding[slot] as number[], !contexts.some((context) => readChord(context, bar))) : bar));
}

export const withPedal = (bar: Bar, pedal: readonly number[], foreign: boolean): Bar => Object.assign([...bar], { pedal, foreign }) as unknown as Bar;

/** What a pedal asks for while it is foreign to the chord; `slot` is where the finding stands. */
export function pedalFindings(bars: readonly Bar[], chords: readonly (ChordAnalysis | undefined)[]): { readonly slot: number; readonly found: Finding }[] {
  const result: { slot: number; found: Finding }[] = [];
  for (let voice = 0; voice < 4; voice++) {
    const foreign = (slot: number): boolean => chords[slot]?.over === voice;
    const put = (slot: number, severity: Finding['severity'], reason: string, voices: readonly number[] = [voice]): void => void result.push({ slot, found: finding('pedal', severity, voices, { reason }) });
    let steps = 0;
    let leaps = 0;
    let lastForeign = -1;
    for (let slot = 0; slot < bars.length; slot++) {
      if (!foreign(slot)) continue;
      lastForeign = slot;
      const bar = bars[slot] as Bar;
      const next = bars[slot + 1];
      if (!foreign(slot - 1)) {
        put(slot, 'remark', voice === 3 ? 'held' : 'heldUpper');
        let end = slot;
        while (foreign(end + 1)) end++;
        const length = end - slot + 1;
        if (voice !== 3 && length > MAX_FOREIGN_UPPER) put(slot + MAX_FOREIGN_UPPER, 'error', 'upper');
        if (voice === 3 && length > MAX_FOREIGN_BASS) put(slot + MAX_FOREIGN_BASS, 'suggestion', 'long');
      }
      // it ends on a chord it belongs to, or on one whose follower makes it a chord note, the bass then moving by step (122)
      if (next && next[voice] !== bar[voice]) {
        const belongs = chords[slot + 1]?.chord.tones.includes(pitchClassOf(bar[voice] as number)) === true;
        if (!belongs || Math.abs((next[voice] as number) - (bar[voice] as number)) > 2) put(slot, 'error', 'end');
      }
      // a voice a semitone away leaves the pedal by step (123 bis)
      for (let other = 0; other < 4 && next; other++) {
        const gap = (bar[other] as number) - (bar[voice] as number);
        if (other === voice || Math.abs(gap) !== 1) continue;
        const away = ((next[other] as number) - (bar[other] as number)) * gap;
        if (away !== 0 && away !== 1 && away !== 2) put(slot, 'error', 'friction', [other, voice]);
      }
      // the voice next to a bass pedal is the real bass, by step where it can be (122 bis)
      if (voice === 3 && next) {
        const move = Math.abs((next[2] as number) - (bar[2] as number));
        if (move > 2) leaps++;
        else if (move > 0) steps++;
      }
    }
    if (leaps > 1 && leaps > steps) put(lastForeign, 'suggestion', 'bass', [2]);
  }
  return result;
}
