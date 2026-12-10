/**
 * The fingers on the keyboard, as a small state machine keyed by pointer id (pure; the screen turns pointer events into these
 * calls and the actions into sound and scrolling). A key sounds at once when a finger goes down and is released when it lifts,
 * leaves the keys, or the pointer is cancelled. Unlocked, one finger that moves sideways more than `SWIPE_SLOP` scrolls instead
 * of playing; locked, or with more than one finger, a finger sliding over the keys plays a glissando.
 */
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
}

export interface Gestures {
  down(id: number, x: number, y: number): GestureAction[];
  move(id: number, x: number, y: number): GestureAction[];
  up(id: number): GestureAction[];
  cancel(id: number): GestureAction[];
  /** Releases every key (the page was hidden, the options opened...). */
  allUp(): GestureAction[];
}

export function createGestures(keyAt: (x: number, y: number) => number | undefined, isLocked: () => boolean): Gestures {
  const fingers = new Map<number, Finger>();

  function end(id: number): GestureAction[] {
    const finger = fingers.get(id);
    if (!finger) return [];
    fingers.delete(id);
    const actions: GestureAction[] = [];
    if (finger.key !== undefined) actions.push({ type: 'release', midi: finger.key, id });
    if (finger.scrolling) actions.push({ type: 'snap' });
    return actions;
  }

  return {
    down(id, x, y) {
      const key = keyAt(x, y);
      fingers.set(id, { startX: x, startY: y, lastX: x, key, scrolling: false });
      return key === undefined ? [] : [{ type: 'press', midi: key, id }];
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
          if (finger.key !== undefined) {
            actions.push({ type: 'release', midi: finger.key, id });
            finger.key = undefined;
          }
          actions.push({ type: 'scrollBy', dx });
          finger.lastX = x;
        }
        return actions;
      }
      const key = keyAt(x, y);
      if (key !== finger.key) {
        if (finger.key !== undefined) actions.push({ type: 'release', midi: finger.key, id });
        if (key !== undefined) actions.push({ type: 'press', midi: key, id });
        finger.key = key;
      }
      return actions;
    },
    up: end,
    cancel: end,
    allUp() {
      return [...fingers.keys()].flatMap((id) => end(id));
    },
  };
}
