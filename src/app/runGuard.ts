/**
 * A run counter for asynchronous starts: a start takes a token before it awaits, and after every await it checks that no
 * other start or stop happened meanwhile (`isCurrent`); if one did, it gives up without scheduling anything.
 */
export interface RunGuard {
  /** A new run: every earlier token stops being current. */
  begin(): number;
  /** A stop: no token is current any more. */
  cancel(): void;
  isCurrent(token: number): boolean;
}

export function createRunGuard(): RunGuard {
  let run = 0;
  return {
    begin: () => ++run,
    cancel: () => {
      run++;
    },
    isCurrent: (token) => token === run,
  };
}
