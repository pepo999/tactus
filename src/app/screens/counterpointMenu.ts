/** Choosing what to practise: a species and the number of voices, then the exercise. */
import type { Species } from '../../core';
import type { Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
import { it } from '../strings.it';
import { exerciseScreen } from './exercise';

const SPECIES: readonly Species[] = [1, 2, 3, 4, 5];
const VOICE_CHOICES = [2, 3, 4] as const;
/** Every species in two voices; three and four voices in every species. */
const available = (species: Species, voices: 2 | 3 | 4): boolean => true;

export const counterpointMenuScreen: Screen = (context) =>
  h(
    'main',
    { class: 'screen' },
    h('header', { class: 'bar' }, h('button', { class: 'back', onclick: () => context.back() }, icon('arrowLeft')), h('h1', {}, it.menu.title)),
    h('p', { class: 'muted' }, it.menu.hint),
    ...SPECIES.map((species) =>
      h(
        'section',
        { class: 'card' },
        h(
          'div',
          { class: 'menu-heading' },
          h('h2', {}, it.menu.species[species].title),
          h('span', { class: 'menu-subtitle' }, it.menu.species[species].subtitle),
        ),
        h(
          'div',
          { class: 'chips' },
          ...VOICE_CHOICES.map((voices) => {
            const ready = available(species, voices);
            return h(
              'button',
              {
                class: 'chip',
                ...(ready ? { onclick: () => context.open(exerciseScreen(species, voices)) } : { disabled: '' }),
              },
              ready ? it.menu.voices[voices] : `${it.menu.voices[voices]} · ${it.menu.soon}`,
            );
          }),
        ),
      ),
    ),
  );
