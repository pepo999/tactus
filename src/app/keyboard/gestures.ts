/**
 * The fingers on the keyboard, as a small state machine keyed by pointer id (pure; the screen turns pointer events into these
 * calls and the actions into sound). A key sounds at once when a finger goes down, any number of fingers play chords, and a
 * finger sliding over the keys plays a glissando (the old key is released, the new one starts). A key is released when its finger
 * lifts, leaves the keys, or the pointer is cancelled. There is no swipe: only the range bar moves the keyboard.
 */
export type GestureAction =
  | { readonly type: 'press'; readonly midi: number; readonly id: number }
  | { readonly type: 'release'; readonly midi: number; readonly id: number };

export interface Gestures {
  down(id: number, x: number, y: number): GestureAction[];
  move(id: number, x: number, y: number): GestureAction[];
  up(id: number): GestureAction[];
  cancel(id: number): GestureAction[];
  /** Releases every key (the page was hidden, the options opened...). */
  allUp(): GestureAction[];
}

export function createGestures(keyAt: (x: number, y: number) => number | undefined): Gestures {
  /** The key each finger holds (undefined: a finger that is off the keys). */
  const fingers = new Map<number, number | undefined>();

  function end(id: number): GestureAction[] {
    if (!fingers.has(id)) return [];
    const key = fingers.get(id);
    fingers.delete(id);
    return key === undefined ? [] : [{ type: 'release', midi: key, id }];
  }

  return {
    down(id, x, y) {
      const actions = end(id);
      const key = keyAt(x, y);
      fingers.set(id, key);
      if (key !== undefined) actions.push({ type: 'press', midi: key, id });
      return actions;
    },
    move(id, x, y) {
      if (!fingers.has(id)) return [];
      const old = fingers.get(id);
      const key = keyAt(x, y);
      if (key === old) return [];
      const actions: GestureAction[] = [];
      if (old !== undefined) actions.push({ type: 'release', midi: old, id });
      if (key !== undefined) actions.push({ type: 'press', midi: key, id });
      fingers.set(id, key);
      return actions;
    },
    up: end,
    cancel: end,
    allUp() {
      return [...fingers.keys()].flatMap(end);
    },
  };
}
