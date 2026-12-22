import type { Species } from '../../core';

/**
 * The mixtures of species that Dubois describes for three and four parts: two voices move, in two different species, or both
 * florid (fifth species); every other written voice is in semibreves (and so is the cantus firmus).
 */
export function isDuboisMixture(places: readonly Species[]): boolean {
  const moving = places.filter((species) => species !== 1);
  return moving.length === 2 && (moving[0] !== moving[1] || moving[0] === 5);
}

/**
 * The species of the written voices after the user changed the voice at `changed`: the others are moved as little as needed so
 * that the result is a mixture of Dubois (see `isDuboisMixture`).
 */
export function normaliseMixed(places: readonly Species[], changed: number): Species[] {
  const next = [...places];
  const movers = (): number[] => next.flatMap((species, index) => (species === 1 ? [] : [index]));
  while (movers().length > 2) {
    const other = movers().find((index) => index !== changed);
    if (other === undefined) break;
    next[other] = 1;
  }
  while (movers().length < 2) {
    const still = next.findIndex((species, index) => species === 1 && index !== changed);
    const index = still >= 0 ? still : next.findIndex((species) => species === 1);
    if (index < 0) break;
    next[index] = 5;
  }
  if (!isDuboisMixture(next)) {
    // the same species twice: the other voice becomes florid
    const other = movers().find((index) => index !== changed) ?? movers()[0];
    if (other !== undefined) next[other] = 5;
  }
  return next;
}
