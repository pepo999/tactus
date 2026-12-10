/**
 * The fingers on the keyboard, as a small state machine keyed by pointer id (pure; the screen turns pointer events into these
 * calls and the actions into sound and scrolling). A key sounds at once when a finger goes down and is released when it lifts,
 * leaves the keys, or the pointer is cancelled. Unlocked, one finger that moves sideways more than `SWIPE_SLOP` scrolls instead
 * of playing, so its attack waits (`pending`) until the touch is a tap: the screen calls `hold(id)` after `HOLD_MS`, a lift or a
 * second finger plays it at once, a swipe never sounds. Locked, or with more than one finger, a finger sliding over the keys plays
 * a glissando and a key sounds at once.
 */
/** How long an unlocked touch waits before it sounds if it has not moved or lifted (ms). */
export const HOLD_MS = 60;
export const SWIPE_SLOP = 12;

export type GestureAction =
  | { readonly type: 'press'; readonly midi: number; readonly id: number }
  | { readonly type: 'release'; readonly midi: number; readonly id: number }
  | { readonly type: 'scrollBy'; readonly dx: number }
  | { readonly type: 'snap' };

interface Finger {
  readonly startX: number;
  readonly startY: number;
  lastX: number;
  key: number | undefined;
  scrolling: boolean;
  /** The key under the finger has not sounded yet (unlocked, undecided between tap and swipe). */
  pending: boolean;
}

export interface Gestures {
  down(id: number, x: number, y: number): GestureAction[];
  move(id: number, x: number, y: number): GestureAction[];
  /** The wait is over: an undecided touch that is still there sounds. */
  hold(id: number): GestureAction[];
  up(id: number): GestureAction[];
  cancel(id: number): GestureAction[];
  /** Releases every key (the page was hidden, the options opened...). */
  allUp(): GestureAction[];
}

export function createGestures(keyAt: (x: number, y: number) => number | undefined, isLocked: () => boolean): Gestures {
  const fingers = new Map<number, Finger>();

  function end(id: number, lifted = false): GestureAction[] {
    const finger = fingers.get(id);
    if (!finger) return [];
    fingers.delete(id);
    const actions: GestureAction[] = [];
    if (finger.key !== undefined) {
      if (finger.pending && lifted) actions.push({ type: 'press', midi: finger.key, id });
      if (!finger.pending || lifted) actions.push({ type: 'release', midi: finger.key, id });
    }
    if (finger.scrolling) actions.push({ type: 'snap' });
    return actions;
  }

  return {
    down(id, x, y) {
      const key = keyAt(x, y);
      const actions: GestureAction[] = [];
      // a second finger: the touches waiting sound now, it is a chord or a glissando and no swipe
      for (const [other, finger] of fingers) {
        if (finger.pending && finger.key !== undefined) actions.push({ type: 'press', midi: finger.key, id: other });
        finger.pending = false;
      }
      const pending = !isLocked() && fingers.size === 0 && key !== undefined;
      fingers.set(id, { startX: x, startY: y, lastX: x, key, scrolling: false, pending });
      if (key !== undefined && !pending) actions.push({ type: 'press', midi: key, id });
      return actions;
    },
    hold(id) {
      const finger = fingers.get(id);
      if (!finger || !finger.pending || finger.key === undefined) return [];
      finger.pending = false;
      return [{ type: 'press', midi: finger.key, id }];
    },
    move(id, x, y) {
      const finger = fingers.get(id);
      if (!finger) return [];
      const actions: GestureAction[] = [];
      if (finger.scrolling) {
        actions.push({ type: 'scrollBy', dx: x - finger.lastX });
        finger.lastX = x;
        return actions;
      }
      if (!isLocked() && fingers.size === 1) {
        const dx = x - finger.startX;
        if (Math.abs(dx) > SWIPE_SLOP && Math.abs(dx) > Math.abs(y - finger.startY)) {
          finger.scrolling = true;
          // a swipe never sounds; a note that already sounded (the wait was over) stops
          if (finger.key !== undefined && !finger.pending) actions.push({ type: 'release', midi: finger.key, id });
          finger.key = undefined;
          finger.pending = false;
          actions.push({ type: 'scrollBy', dx });
          finger.lastX = x;
        }
        return actions;
      }
      if (finger.pending) {
        finger.pending = false;
        finger.key = undefined;
      }
      const key = keyAt(x, y);
      if (key !== finger.key) {
        if (finger.key !== undefined) actions.push({ type: 'release', midi: finger.key, id });
        if (key !== undefined) actions.push({ type: 'press', midi: key, id });
        finger.key = key;
      }
      return actions;
    },
    up: (id) => end(id, true),
    cancel: (id) => end(id),
    allUp() {
      return [...fingers.keys()].flatMap((id) => end(id));
    },
  };
}
