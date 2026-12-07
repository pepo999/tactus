/** The readable name of a skill of the progress log (`counterpoint:2:3`, `harmony`...), in the language in use. */
import { it } from './strings.it';

export function skillName(skill: string): string {
  const [family, species, voices] = skill.split(':');
  if (family === 'counterpoint') return `${it.menu.shortSpecies[Number(species) as 1 | 2 | 3 | 4 | 5]} - ${it.menu.shortVoices[Number(voices) as 2 | 3 | 4]}`;
  if (family === 'harmony') return it.progress.harmony;
  if (family === 'dictation') return it.progress.dictation;
  return it.badges.intervals[skill as keyof typeof it.badges.intervals] ?? skill;
}
