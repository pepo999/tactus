/** How many bars still need notes, for the text on the check button of the florid editors. */
export interface OpenBars {
  /** Bars that have nothing written in some voice. */
  readonly empty: number;
  /** The other bars with an empty place. */
  readonly unfinished: number;
}

/** From the cells the user has to write, one entry each: its voice, its bar and whether it is empty. A bar counts once, however many voices it has. */
export function openBars(cells: readonly { readonly voice: string | number; readonly bar: number; readonly isEmpty: boolean }[]): OpenBars {
  const parts = new Map<string, { bar: number; written: boolean; open: boolean }>();
  for (const { voice, bar, isEmpty } of cells) {
    const part = parts.get(`${voice}:${bar}`) ?? { bar, written: false, open: false };
    if (isEmpty) part.open = true;
    else part.written = true;
    parts.set(`${voice}:${bar}`, part);
  }
  const open = [...parts.values()].filter((part) => part.open);
  const empty = new Set(open.filter((part) => !part.written).map((part) => part.bar));
  return { empty: empty.size, unfinished: new Set(open.map((part) => part.bar).filter((bar) => !empty.has(bar))).size };
}
