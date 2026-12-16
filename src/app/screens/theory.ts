/**
 * The rules of one species with examples. It opens on top of the exercise (see
 * the screen stack in main.ts): the exercise below is only hidden, so closing
 * this brings it back exactly as it was, with every note still in place.
 */
import type { Species } from '../../core';
import type { HarmonyMelody } from '../../generator';
import type { CounterpointStyle } from '../../rules';
import type { Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
import { buildNotation, metreOptions } from '../notation/model';
import { markKey } from '../notation/render';
import { checkHarmony } from '../../rules';
import { it } from '../strings.it';
import { ornamentExamples } from '../theory/ornamentExamples';
import { createNotationView } from '../notation/view';
import { SCORE_RULES, THEORY_IT, THEORY_LABELS, THEORY_MULTI_IT, THEORY_MULTI_SPECIES2_IT, THEORY_MULTI_SPECIES3_IT, THEORY_MULTI_SPECIES4_IT, THEORY_MULTI_SPECIES5_IT, THEORY_HARMONY_IT, THEORY_HARMONY_ORNAMENTS_IT, THEORY_CANON_IT,
  THEORY_MIXED_IT, THEORY_MODULATION, THEORY_MODULATION_CANON, THEORY_CANON_FAMILIES, THEORY_TONAL_IT, THEORY_TONAL_MULTI_IT, THEORY_TONAL_MULTI_SPECIES2_IT, THEORY_TONAL_MULTI_SPECIES3_IT, THEORY_TONAL_MULTI_SPECIES4_IT, THEORY_TONAL_MULTI_SPECIES5_IT } from '../theory/content.it';
import { CANON_EXAMPLES, canonExamplesFor } from '../theory/canonExamples';
import { captionOf, examplesFor, type TheoryExample } from '../theory/examples';
import { runInWorker } from '../solverClient';

export function theoryScreen(species: Species, voices: 2 | 3 | 4 = 2, style: CounterpointStyle = 'modal'): Screen {
  return (context) => {
    const tonal = style === 'tonal';
    const theory = tonal ? (voices === 2 ? THEORY_TONAL_IT[species] : species === 2 ? THEORY_TONAL_MULTI_SPECIES2_IT : species === 3 ? THEORY_TONAL_MULTI_SPECIES3_IT : species === 4 ? THEORY_TONAL_MULTI_SPECIES4_IT : species === 5 ? THEORY_TONAL_MULTI_SPECIES5_IT : THEORY_TONAL_MULTI_IT) : voices === 2 ? THEORY_IT[species] : species === 2 ? THEORY_MULTI_SPECIES2_IT : species === 3 ? THEORY_MULTI_SPECIES3_IT : species === 4 ? THEORY_MULTI_SPECIES4_IT : species === 5 ? THEORY_MULTI_SPECIES5_IT : THEORY_MULTI_IT;
    const errorColor = getComputedStyle(document.documentElement).getPropertyValue('--error').trim();

    function exampleCard(example: TheoryExample): HTMLElement {
      const view = createNotationView(undefined, () => 'full');
      const marks = example.errors ? new Map(example.errors.map((id) => [id, errorColor])) : undefined;
      view.show(buildNotation(example.exercise.voices, example.exercise.tonality), marks);
      return h('section', { class: 'card' }, view.element, h('p', { class: 'muted small' }, captionOf(example)));
    }

    // two voices: Fux's own examples, quick. More voices: built by the solver, which can take several seconds, so in the worker
    let examples: HTMLElement[];
    const pendingExample = voices === 2 && !tonal ? undefined : h('section', { class: 'card' }, h('div', { class: 'spinner' }), h('p', { class: 'muted small' }, THEORY_LABELS.building));
    if (pendingExample) {
      examples = [pendingExample];
      runInWorker({ kind: 'examples', species, voices, ...(tonal ? { style } : {}) }).then(
        (found) => pendingExample.replaceWith(...(found.length > 0 ? found.map(exampleCard) : [h('p', { class: 'muted small' }, THEORY_LABELS.noExample)])),
        () => pendingExample.replaceWith(h('p', { class: 'muted small' }, THEORY_LABELS.noExample)),
      );
    } else {
      examples = examplesFor(species, voices).map(exampleCard);
    }

    return h(
      'main',
      { class: 'screen theory' },
      h(
        'header',
        { class: 'bar' },
        h('button', { class: 'back', 'aria-label': THEORY_LABELS.close, onclick: () => context.back() }, icon('arrowLeft')),
        h('h1', {}, `${THEORY_LABELS.help} · ${theory.title}`),
      ),
      h('section', { class: 'card' }, h('p', {}, theory.summary), h('p', { class: 'muted small' }, (voices === 2 ? THEORY_LABELS.twoVoices : THEORY_LABELS.moreVoices))),
      // two voices, tonal: the rules as three lists (errors, suggestions, remarks) under one heading
      ...(tonal && voices === 2 ? [h('h2', { class: 'page-heading' }, THEORY_LABELS.rules)] : []),
      ...[...theory.sections, ...(tonal ? [THEORY_MODULATION] : [])].map((section) =>
        h('section', { class: 'card' }, h('h2', {}, section.heading), h('ul', {}, ...section.items.map((item) => h('li', {}, item)))),
      ),
      h('h2', { class: 'page-heading' }, THEORY_LABELS.examples),
      ...examples,
      h('section', { class: 'card' }, h('h2', {}, THEORY_LABELS.scoreHeading), h('ul', {}, ...SCORE_RULES.map((rule) => h('li', {}, rule)))),
    );
  };
}

/** The rules of the harmony exercise, with an example the solver writes over the melody being worked on. */
export function harmonyTheoryScreen(melody: HarmonyMelody, ornaments = false): Screen {
  return (context) => {
    const theory = ornaments ? { ...THEORY_HARMONY_ORNAMENTS_IT, sections: [...THEORY_HARMONY_IT.sections, ...THEORY_HARMONY_ORNAMENTS_IT.sections] } : THEORY_HARMONY_IT;
    // the decorations page also shows three little exercises written by hand (plain, decorated, one wrong note), judged by the real checker
    const handmade = (): HTMLElement[] => {
      const examples = ornamentExamples();
      const errorColor = getComputedStyle(document.documentElement).getPropertyValue('--error').trim();
      return ([['plain', examples.plain, false], ['decorated', examples.decorated, true], ['wrong', examples.wrong, true]] as const).map(([name, exercise, on]) => {
        const view = createNotationView(undefined, () => 'full');
        const marks = new Map<string, string>();
        if (name === 'wrong') for (const found of checkHarmony(exercise, { ornaments: on })) if (found.severity === 'error') for (const ref of found.notes) marks.set(markKey(ref.voiceIndex, ref.eventIndex), errorColor);
        view.show(buildNotation(exercise.voices, exercise.tonality, exercise.metre ? metreOptions(exercise.metre) : undefined), marks);
        return h('section', { class: 'card' }, view.element, h('p', { class: 'muted small' }, it.harmony.ornamentExamples[name]));
      });
    };
    const pending = h('section', { class: 'card' }, h('div', { class: 'spinner' }), h('p', { class: 'muted small' }, THEORY_LABELS.building));
    runInWorker({ kind: 'harmonySolution', melody, seed: 1 }).then(
      (found) => {
        if (!found) return pending.replaceWith(h('p', { class: 'muted small' }, THEORY_LABELS.noExample));
        const view = createNotationView(undefined, () => 'full');
        view.show(buildNotation(found.exercise.voices, found.exercise.tonality, found.exercise.metre ? metreOptions(found.exercise.metre) : undefined), undefined);
        pending.replaceWith(h('section', { class: 'card' }, view.element, h('p', { class: 'muted small' }, THEORY_LABELS.generated)));
      },
      () => pending.replaceWith(h('p', { class: 'muted small' }, THEORY_LABELS.noExample)),
    );
    return h(
      'main',
      { class: 'screen theory' },
      h(
        'header',
        { class: 'bar' },
        h('button', { class: 'back', 'aria-label': THEORY_LABELS.close, onclick: () => context.back() }, icon('arrowLeft')),
        h('h1', {}, `${THEORY_LABELS.help} · ${theory.title}`),
      ),
      h('section', { class: 'card' }, h('p', {}, theory.summary)),
      ...theory.sections.map((section) =>
        h('section', { class: 'card' }, h('h2', {}, section.heading), h('ul', {}, ...section.items.map((item) => h('li', {}, item)))),
      ),
      h('h2', { class: 'page-heading' }, THEORY_LABELS.examples),
      ...(ornaments ? handmade() : []),
      pending,
    );
  };
}

/** The rules of the canon, by topic, with a correct example and a wrong one for each family of canons (fixed examples). */
export const canonTheoryScreen: Screen = (context) => {
  const theory = THEORY_CANON_IT;
  const errorColor = getComputedStyle(document.documentElement).getPropertyValue('--error').trim();

  function exampleCard(example: TheoryExample): HTMLElement {
    const view = createNotationView(undefined, () => 'full');
    const marks = example.errors ? new Map(example.errors.map((id) => [id, errorColor])) : undefined;
    view.show(buildNotation(example.exercise.voices, example.exercise.tonality), marks);
    return h('section', { class: 'card' }, view.element, h('p', { class: 'muted small' }, captionOf(example)));
  }

  const families = CANON_EXAMPLES.map((_, family) => h('div', {}, h('h3', {}, THEORY_CANON_FAMILIES[family] ?? ''), ...canonExamplesFor(family).map(exampleCard)));

  return h(
    'main',
    { class: 'screen theory' },
    h(
      'header',
      { class: 'bar' },
      h('button', { class: 'back', 'aria-label': THEORY_LABELS.close, onclick: () => context.back() }, icon('arrowLeft')),
      h('h1', {}, `${THEORY_LABELS.help} · ${theory.title}`),
    ),
    h('section', { class: 'card' }, h('p', {}, theory.summary)),
    ...[...theory.sections, THEORY_MODULATION_CANON].map((section) => h('section', { class: 'card' }, h('h2', {}, section.heading), h('ul', {}, ...section.items.map((item) => h('li', {}, item))))),
    h('h2', { class: 'page-heading' }, THEORY_LABELS.examples),
    ...families,
  );
};

/** Mixed species (tonal, three or four voices): the rules in words, with no solver-built examples. */
export const mixedTheoryScreen: Screen = (context) => {
  const theory = THEORY_MIXED_IT;
  return h(
    'main',
    { class: 'screen theory' },
    h(
      'header',
      { class: 'bar' },
      h('button', { class: 'back', 'aria-label': THEORY_LABELS.close, onclick: () => context.back() }, icon('arrowLeft')),
      h('h1', {}, `${THEORY_LABELS.help} · ${theory.title}`),
    ),
    h('section', { class: 'card' }, h('p', {}, theory.summary)),
    ...[...theory.sections, THEORY_MODULATION].map((section) => h('section', { class: 'card' }, h('h2', {}, section.heading), h('ul', {}, ...section.items.map((item) => h('li', {}, item))))),
    h('section', { class: 'card' }, h('h2', {}, THEORY_LABELS.scoreHeading), h('ul', {}, ...SCORE_RULES.map((item) => h('li', {}, item)))),
  );
};
