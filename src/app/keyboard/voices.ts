/**
 * Which voice of the keyboard's pool sounds which key (pure). Voices are addressed by key, never by frequency, so lifting a
 * finger can only release the voice that finger started (Tone's PolySynth finds a voice by its rounded MIDI number, which
 * can pick the wrong one once temperament and oscillator cents move the frequencies).
 */
export interface VoiceTable {
  /** The key each voice holds now, or undefined when it is free (or only fading out). */
  readonly held: (number | undefined)[];
  /** When each voice was last started or released (a growing counter); a smaller number is older. */
  readonly used: number[];
  readonly byKey: Map<number, number>;
  tick: number;
}

export function createVoiceTable(voices: number): VoiceTable {
  return { held: new Array<number | undefined>(voices).fill(undefined), used: new Array<number>(voices).fill(0), byKey: new Map(), tick: 0 };
}

/**
 * The voice for a key going down: the free voice released longest ago, else the oldest held one (its key is stolen and returned).
 * A key already down is given its own voice again (the caller releases it first with `release`).
 */
export function take(table: VoiceTable, key: number): { voice: number; stolen: number | undefined } {
  let voice = -1;
  for (let v = 0; v < table.held.length; v++) {
    if (table.held[v] === undefined && (voice < 0 || (table.used[v] as number) < (table.used[voice] as number))) voice = v;
  }
  let stolen: number | undefined;
  if (voice < 0) {
    voice = table.used.indexOf(Math.min(...table.used));
    stolen = table.held[voice];
    if (stolen !== undefined) table.byKey.delete(stolen);
  }
  table.held[voice] = key;
  table.used[voice] = ++table.tick;
  table.byKey.set(key, voice);
  return { voice, stolen };
}

/** The voice that a key going up releases (it becomes free, and the newest of the free ones), or undefined when the key is not down. */
export function release(table: VoiceTable, key: number): number | undefined {
  const voice = table.byKey.get(key);
  if (voice === undefined) return undefined;
  table.byKey.delete(key);
  table.held[voice] = undefined;
  table.used[voice] = ++table.tick;
  return voice;
}

export const heldKeys = (table: VoiceTable): number[] => [...table.byKey.keys()];
