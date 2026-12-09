/** What each counterpoint style offers (the tonal setting has the five species in two, three and four voices; a species the tonal rules do not cover yet would be switched off here). */
import type { Species } from '../../core';
import type { CounterpointStyle } from '../../rules';
import { tonalMultiSpeciesSupported } from '../../rules/tonal/multiSpecies';

export function styleOffers(style: CounterpointStyle, species: Species, voices: 2 | 3 | 4): boolean {
  return style === 'modal' || voices === 2 || species === 1 || tonalMultiSpeciesSupported(species);
}
