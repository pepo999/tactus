/** Which cell has the focus, for undo / redo and for deleting backwards. Not tied to any editor. */

/**
 * The focus each state of the history goes back to. `remember(state, focus)` is called with the state that is being left and the
 * focus it had; `recall` gives it back when undo or redo returns to that state (states are told apart by identity).
 */
export function createFocusMemory<S extends object, F>() {
  const seen = new WeakMap<S, F>();
  return {
    remember(state: S | undefined, focus: F | undefined): void {
      if (!state) return;
      if (focus === undefined) seen.delete(state);
      else seen.set(state, focus);
    },
    recall: (state: S | undefined): F | undefined => (state ? seen.get(state) : undefined),
  };
}

/** The nearest cell before event `index` that `usable` accepts, going backwards; `undefined` when there is none. */
export function previousUsable<R>(index: number, refAt: (index: number) => R | undefined, usable: (ref: R) => boolean): R | undefined {
  for (let i = index - 1; i >= 0; i--) {
    const ref = refAt(i);
    if (ref !== undefined && usable(ref)) return ref;
  }
  return undefined;
}
