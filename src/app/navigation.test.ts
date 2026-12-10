import { describe, expect, it } from 'vitest';
import { createNavigation, depthOf, type HistoryPort } from './navigation';

/** A tiny model of the browser history: a list of states and a position. */
function fakeBrowser(onPop: (state: unknown) => void) {
  const entries: unknown[] = [undefined];
  let at = 0;
  const port: HistoryPort = {
    pushState(state) {
      entries.splice(at + 1);
      entries.push(state);
      at++;
    },
    replaceState(state) {
      entries[at] = state;
    },
    back() {
      this.go(-1);
    },
    go(delta) {
      const to = at + delta;
      if (to < 0 || to >= entries.length) return; // leaving the app
      at = to;
      onPop(entries[at]);
    },
  };
  return { port, position: () => at, entries };
}

function setup() {
  let depth = 0;
  const closed: number[] = [];
  const nav = createNavigation(
    {
      pushState: (s) => browser.port.pushState(s),
      replaceState: (s) => browser.port.replaceState(s),
      back: () => browser.port.back(),
      go: (d) => browser.port.go(d),
    },
    {
      depth: () => depth,
      closeTop: () => {
        closed.push(depth);
        depth--; // the arrow's own handler: pops the screen and tells the navigation
        nav.closedByApp();
      },
    },
  );
  const browser = fakeBrowser((state) => nav.popstate(state));
  const open = () => {
    depth++;
    nav.opened(depth);
  };
  const arrow = () => {
    depth--;
    nav.closedByApp();
  };
  nav.start();
  return { open, arrow, depth: () => depth, closed, browser };
}

describe('navigation', () => {
  it('reads the depth of a history state', () => {
    expect(depthOf(undefined)).toBe(0);
    expect(depthOf({ depth: 3 })).toBe(3);
    expect(depthOf({ depth: -1 })).toBe(0);
    expect(depthOf({ depth: 'x' })).toBe(0);
  });

  it('system back closes the top screen through its arrow, one screen at a time', () => {
    const s = setup();
    s.open();
    s.open();
    s.browser.port.back();
    expect(s.depth()).toBe(1);
    expect(s.closed).toEqual([2]);
    s.browser.port.back();
    expect(s.depth()).toBe(0);
    expect(s.browser.position()).toBe(0);
    // from the main menu there is nothing left to go back to: the browser leaves the app
    s.browser.port.back();
    expect(s.depth()).toBe(0);
  });

  it('the arrow takes its history entry with it', () => {
    const s = setup();
    s.open();
    s.open();
    s.arrow();
    expect(s.depth()).toBe(1);
    expect(s.browser.position()).toBe(1);
    s.arrow();
    expect(s.browser.position()).toBe(0);
    expect(s.closed).toEqual([]);
  });

  it('a deep link (main menu, then one screen) is one step from the menu', () => {
    const s = setup();
    s.open();
    s.browser.port.back();
    expect(s.depth()).toBe(0);
  });

  it('a forward entry of an older stack is undone', () => {
    const s = setup();
    s.open();
    s.open();
    s.arrow();
    s.arrow();
    s.browser.port.go(1); // the entry of depth 1 is still there (forward)
    expect(s.depth()).toBe(0);
    expect(s.browser.position()).toBe(0);
  });
});
