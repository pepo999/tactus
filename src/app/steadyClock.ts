/**
 * The audio clock moves in blocks as long as the output buffer: with a large one it stands still for a fifth of a second and then
 * jumps, and whatever follows it on the screen does the same. This clock runs evenly on the time of the page and is drawn slowly
 * towards the audio clock, so it stays with the music without its jumps.
 */

/** How slowly it is drawn (seconds, the time constant): much longer than a block. */
const PULL = 2;
/** Further away than this the audio really is elsewhere (it was late, or the page slept): the clock goes there at once. */
const LOST = 0.5;

/** Gives the steady position for the audio clock's `position` at the page's time `now` (both in seconds). One for each playback. */
export function createSteadyClock(): (position: number, now: number) => number {
  let first: number | undefined;
  let steady: number | undefined;
  let before = 0;
  return (position, now) => {
    first ??= position;
    const passed = now - before;
    before = now;
    // before the first note the audio clock waits at the start
    if (position === first) return position;
    if (steady === undefined || Math.abs(position - steady - passed) > LOST) steady = position;
    else steady += passed + (position - steady - passed) * (1 - Math.exp(-passed / PULL));
    return steady;
  };
}
