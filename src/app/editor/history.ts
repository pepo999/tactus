/**
 * Undo and redo for an editor screen, as pure functions on an immutable history. `record` is called with the state BEFORE an
 * edit; it clears what could be redone. Not tied to any editor: a screen keeps one `History<State>` next to its state.
 */
export interface History<T> {
  readonly past: readonly T[];
  readonly future: readonly T[];
}

export const emptyHistory = <T>(): History<T> => ({ past: [], future: [] });

/** The history after an edit made on `before`: it can be undone, and nothing can be redone any more. */
export const record = <T>(history: History<T>, before: T): History<T> => ({ past: [...history.past, before], future: [] });

/** One step back from `current`; `undefined` when there is nothing to undo. */
export function undo<T>(history: History<T>, current: T): { history: History<T>; state: T } | undefined {
  const state = history.past.at(-1);
  if (state === undefined) return undefined;
  return { history: { past: history.past.slice(0, -1), future: [current, ...history.future] }, state };
}

/** One step forward from `current`; `undefined` when there is nothing to redo. */
export function redo<T>(history: History<T>, current: T): { history: History<T>; state: T } | undefined {
  const state = history.future[0];
  if (state === undefined) return undefined;
  return { history: { past: [...history.past, current], future: history.future.slice(1) }, state };
}

export const canUndo = <T>(history: History<T>): boolean => history.past.length > 0;
export const canRedo = <T>(history: History<T>): boolean => history.future.length > 0;
