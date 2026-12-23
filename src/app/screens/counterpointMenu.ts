/** Choosing what to practise: a species and the number of voices, then the exercise. */
import type { Species } from '../../core';
import type { Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
import { it } from '../strings.it';
import { canonScreenWith } from './canon';
import { exerciseScreen } from './exercise';
import { settingsAtExercises } from './settings';
import { styleOffers } from './counterpointStyleOffer';
import { COUNTERPOINT_STYLE_CHANGED } from '../settings';
import type { CounterpointStyle } from '../../rules';

const SPECIES: readonly Species[] = [1, 2, 3, 4, 5];
const VOICE_CHOICES = [2, 3, 4] as const;
/** The numbers of voices a canon is built for. */
const CANON_VOICES: readonly number[] = [2, 3, 4];

export const counterpointMenuScreen: Screen = (context) => {
  const current = (): CounterpointStyle => context.settings().counterpointStyle;
  /** One card per number of voices, with its five species; what the style does not offer yet is disabled. */
  const chipsOf = new Map<number, HTMLElement>();
  /** The canon is a tonal exercise: its button closes the row of each group (only the voices it is built for are open). */
  const canonChip = (voices: number): HTMLElement =>
    CANON_VOICES.includes(voices)
      ? h('button', { class: 'chip', onclick: () => context.open(canonScreenWith(voices)) }, it.canon.title)
      : h('button', { class: 'chip', disabled: '' }, `${it.canon.title} · ${it.menu.soon}`);
  const mixedChip = (voices: 3 | 4): HTMLElement => h('button', { class: 'chip', onclick: () => context.open(exerciseScreen(2, voices, true)) }, it.menu.mixed);
  function fillChips(): void {
    for (const voices of VOICE_CHOICES) {
      chipsOf.get(voices)?.replaceChildren(
        ...SPECIES.map((species) => {
          const ready = styleOffers(current(), species, voices);
          return h(
            'button',
            { class: 'chip', ...(ready ? { onclick: () => context.open(exerciseScreen(species, voices)) } : { disabled: '' }) },
            ready ? it.menu.shortSpecies[species] : `${it.menu.shortSpecies[species]} · ${it.menu.soon}`,
          );
        }),
        ...(current() === 'tonal' && voices >= 3 ? [mixedChip(voices as 3 | 4)] : []),
        ...(current() === 'tonal' ? [canonChip(voices)] : []),
      );
    }
  }
  /** The heading names the style set in the settings: "Contrappunto (tonale)". */
  /** The title stays "Contrappunto"; under it the style in use (in the heading font) and a line about it. */
  const styleName = (): string => (current() === 'tonal' ? it.settings.style.tonal : it.settings.style.modal);
  const nameLine = h('p', { class: 'menu-style-name' }, styleName());
  const textLine = h('span', {}, it.menu.styleLine[current()]);
  // the style is changed only in the settings: this opens them where that choice is
  const changeLink = h('button', { class: 'link-button', type: 'button', onclick: () => context.open(settingsAtExercises) }, it.menu.changeStyle);
  const styleLine = h('div', {}, nameLine, h('p', { class: 'muted small' }, textLine, ' ', changeLink));
  const sections = VOICE_CHOICES.map((voices) => {
    const chips = h('div', { class: 'chips menu-chips' });
    chipsOf.set(voices, chips);
    return h('section', { class: 'card' }, h('div', { class: 'menu-heading' }, h('h2', {}, it.menu.voices[voices])), chips);
  });
  fillChips();
  const page = h(
    'main',
    { class: 'screen' },
    h('header', { class: 'bar' }, h('button', { class: 'back', onclick: () => context.back() }, icon('arrowLeft')), h('h1', {}, it.menu.title)),
    styleLine,
    h('p', { class: 'muted menu-choose' }, it.menu.hint),
    ...sections,
  );
  // the style can also be changed in the settings: the menu stays built under the other screens
  const onChanged = (): void => {
    if (!page.isConnected) {
      document.removeEventListener(COUNTERPOINT_STYLE_CHANGED, onChanged);
      return;
    }
    nameLine.textContent = styleName();
    textLine.textContent = it.menu.styleLine[current()];
    fillChips();
  };
  document.addEventListener(COUNTERPOINT_STYLE_CHANGED, onChanged);
  return page;
};
