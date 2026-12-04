/**
 * The rules of one species with examples. It opens on top of the exercise (see
 * the screen stack in main.ts): the exercise below is only hidden, so closing
 * this brings it back exactly as it was, with every note still in place.
 */
import type { Species } from '../../core';
import type { Screen } from '../context';
import { h } from '../dom';
import { buildNotation } from '../notation/model';
import { createNotationView } from '../notation/view';
import { SCORE_RULES, THEORY_IT, THEORY_LABELS, THEORY_MULTI_IT, THEORY_MULTI_SPECIES2_IT, THEORY_MULTI_SPECIES3_IT, THEORY_MULTI_SPECIES4_IT, THEORY_MULTI_SPECIES5_IT } from '../theory/content.it';
import { examplesFor } from '../theory/examples';

export function theoryScreen(species: Species, voices: 2 | 3 | 4 = 2): Screen {
  return (context) => {
    const theory = voices === 2 ? THEORY_IT[species] : species === 2 ? THEORY_MULTI_SPECIES2_IT : species === 3 ? THEORY_MULTI_SPECIES3_IT : species === 4 ? THEORY_MULTI_SPECIES4_IT : species === 5 ? THEORY_MULTI_SPECIES5_IT : THEORY_MULTI_IT;
    const errorColor = getComputedStyle(document.documentElement).getPropertyValue('--error').trim();

    const examples = examplesFor(species, voices).map((example) => {
      const view = createNotationView();
      const marks = example.errors ? new Map(example.errors.map((id) => [id, errorColor])) : undefined;
      view.show(buildNotation(example.exercise.voices, example.exercise.tonality), marks);
      return h('section', { class: 'card' }, view.element, h('p', { class: 'muted small' }, example.caption));
    });

    return h(
      'main',
      { class: 'screen theory' },
      h(
        'header',
        { class: 'bar' },
        h('button', { class: 'back', 'aria-label': THEORY_LABELS.close, onclick: () => context.back() }, '←'),
        h('h1', {}, `${THEORY_LABELS.help} · ${theory.title}`),
      ),
      h('section', { class: 'card' }, h('p', {}, theory.summary), h('p', { class: 'muted small' }, (voices === 2 ? THEORY_LABELS.twoVoices : THEORY_LABELS.moreVoices))),
      ...theory.sections.map((section) =>
        h('section', { class: 'card' }, h('h2', {}, section.heading), h('ul', {}, ...section.items.map((item) => h('li', {}, item)))),
      ),
      h('h2', { class: 'page-heading' }, THEORY_LABELS.examples),
      ...examples,
      h('section', { class: 'card' }, h('h2', {}, THEORY_LABELS.scoreHeading), h('ul', {}, ...SCORE_RULES.map((rule) => h('li', {}, rule)))),
    );
  };
}
