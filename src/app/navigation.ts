/**
 * Keeps the browser history in step with the screen stack, so the phone's back button (and the browser's) does what the arrow
 * on the screen does, and the app is left only from the main menu. Every screen opened pushes one history entry whose state
 * is the depth of the stack (the main menu is depth 0 and never pushes). Pure: the browser is reached through two small
 * interfaces, so the bookkeeping is tested without one.
 */
export interface HistoryPort {
  pushState(state: unknown): void;
  replaceState(state: unknown): void;
  back(): void;
  go(delta: number): void;
}

export interface NavigationHost {
  /** Screens open above the main menu (0 = only the main menu). */
  depth(): number;
  /** Closes the top screen as its own back arrow does (stopping playback and so on); the depth must go down by one. */
  closeTop(): void;
}

/** The depth saved in a history state; an entry with no state (the one the page was opened on) is depth 0. */
export function depthOf(state: unknown): number {
  const depth = typeof state === 'object' && state !== null ? (state as { depth?: unknown }).depth : undefined;
  return typeof depth === 'number' && Number.isInteger(depth) && depth >= 0 ? depth : 0;
}

export interface Navigation {
  /** Call once before any screen is opened. */
  start(): void;
  /** A screen was opened on top of the stack (not the main menu). */
  opened(depth: number): void;
  /** The app closed the top screen with the arrow (`context.back`): the history entry of that screen goes too. */
  closedByApp(): void;
  /** The browser changed the history entry (system back or forward). */
  popstate(state: unknown): void;
}

export function createNavigation(port: HistoryPort, host: NavigationHost): Navigation {
  /** `history.back()` calls we made ourselves whose popstate must be ignored. */
  let ignored = 0;
  /** True while a system back is being turned into a click on the arrow (the history already moved). */
  let closing = false;
  return {
    start() {
      port.replaceState({ depth: 0 });
    },
    opened(depth) {
      port.pushState({ depth });
    },
    closedByApp() {
      if (closing) return;
      ignored++;
      port.back();
    },
    popstate(state) {
      if (ignored > 0) {
        ignored--;
        return;
      }
      const target = depthOf(state);
      const current = host.depth();
      if (target > current) {
        // a forward entry of an older stack: there is no screen to bring back, so go back to the entry that matches
        port.go(current - target);
        return;
      }
      closing = true;
      try {
        while (host.depth() > target) {
          const before = host.depth();
          host.closeTop();
          if (host.depth() >= before) break;
        }
      } finally {
        closing = false;
      }
    },
  };
}
