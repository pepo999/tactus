import type { AppContext, Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
import { soundControls } from '../soundControls';
import { tapOffsetControl } from '../tapOffsetControl';
import { tuningControl } from '../tuningControl';
import { temperamentControl } from '../temperamentControl';
import { it } from '../strings.it';
import type { CounterpointStyle } from '../../rules/style';
import { AUDIO_BUFFERS, COUNTERPOINT_STYLE_CHANGED, SHEET_VIEWS, type OutputBuffer, type SheetView } from '../settings';
import { LANGUAGES, type Language } from '../language';
import { SELECTABLE_THEME_IDS, type ThemeId } from '../theme';

/** The settings opened with the "Esercizi" group (the counterpoint style first) at the top of the screen. */
export const settingsAtExercises: Screen = (context) => {
  const page = settingsScreen(context);
  // the app scrolls every new screen to its top: this comes after
  requestAnimationFrame(() => page.querySelector('.exercises-heading')?.scrollIntoView({ block: 'start' }));
  return page;
};

export const settingsScreen: Screen = (context: AppContext) => {
  const sounds = soundControls(context);
  /** Changing the language reloads the app (the texts are read once, when it starts), and comes back to this page. */
  const languageSelect = h(
    'select',
    {
      onchange: (event) => {
        context.update({ language: (event.target as HTMLSelectElement).value as Language });
        location.hash = 'settings';
        location.reload();
      },
    },
    ...LANGUAGES.map((id) => h('option', { value: id }, it.settings.languages[id])),
  );
  const themeSelect = h(
    'select',
    { onchange: (event) => context.update({ theme: (event.target as HTMLSelectElement).value as ThemeId }) },
    ...SELECTABLE_THEME_IDS.map((id) => h('option', { value: id }, it.settings.themes[id])),
  );

  const sheetSelect = h(
    'select',
    { onchange: (event) => context.update({ sheetView: (event.target as HTMLSelectElement).value as SheetView }) },
    ...SHEET_VIEWS.map((view) => h('option', { value: view }, it.settings.sheet[view])),
  );

  const styleSelect = h(
    'select',
    {
      onchange: (event) => {
        context.update({ counterpointStyle: (event.target as HTMLSelectElement).value as CounterpointStyle });
        document.dispatchEvent(new Event(COUNTERPOINT_STYLE_CHANGED));
      },
    },
    h('option', { value: 'modal' }, it.settings.style.modal),
    h('option', { value: 'tonal' }, it.settings.style.tonal),
  );

  const playheadSelect = h(
    'select',
    { onchange: (event) => context.update({ playhead: (event.target as HTMLSelectElement).value === 'on' }) },
    h('option', { value: 'on' }, it.settings.playhead.on),
    h('option', { value: 'off' }, it.settings.playhead.off),
  );

  /** A different buffer is read when the app starts: the app reloads and comes back to this page. */
  const bufferSelect = h(
    'select',
    {
      onchange: (event) => {
        context.update({ audioBuffer: (event.target as HTMLSelectElement).value as OutputBuffer });
        location.hash = 'settings';
        location.reload();
      },
    },
    ...AUDIO_BUFFERS.map((size) => h('option', { value: size }, it.settings.buffer[size])),
  );

  /** Shows the current settings in the controls (after a preset or at the start). */
  function refresh(): void {
    const { theme } = context.settings();
    themeSelect.value = theme;
    languageSelect.value = context.settings().language;
    sheetSelect.value = context.settings().sheetView;
    styleSelect.value = context.settings().counterpointStyle;
    playheadSelect.value = context.settings().playhead ? 'on' : 'off';
    bufferSelect.value = context.settings().audioBuffer;
  }
  refresh();

  return h(
    'main',
    { class: 'screen' },
    h('header', { class: 'bar' }, h('button', { class: 'back', onclick: () => context.back() }, icon('arrowLeft')), h('h1', {}, it.settings.title)),
    h('h2', { class: 'page-heading' }, it.settings.groups.general),
    h('section', { class: 'card' }, h('h2', {}, it.settings.language), languageSelect),
    h('section', { class: 'card' }, h('h2', {}, it.settings.theme), themeSelect),
    h('h2', { class: 'page-heading exercises-heading' }, it.settings.groups.exercises),
    h('section', { class: 'card' }, h('label', { class: 'row' }, h('span', {}, `${it.settings.style.label}:`), styleSelect), h('p', { class: 'muted small' }, it.settings.style.hint)),
    h('section', { class: 'card' }, h('label', { class: 'row' }, h('span', {}, `${it.settings.sheet.label}:`), sheetSelect), h('p', { class: 'muted small' }, it.settings.sheet.hint)),
    h('h2', { class: 'page-heading' }, it.settings.sound),
    h('section', { class: 'card' }, ...sounds.volume),
    h('section', { class: 'card' }, ...sounds.synth),
    h('section', { class: 'card' }, h('h2', {}, it.tuning.label), tuningControl(context)),
    h('section', { class: 'card' }, h('h2', {}, it.temperament.label), temperamentControl(context)),
    h('h2', { class: 'page-heading' }, it.settings.groups.advanced),
    h('section', { class: 'card' }, h('label', { class: 'row' }, h('span', {}, `${it.settings.playhead.label}:`), playheadSelect), h('p', { class: 'muted small' }, it.settings.playhead.hint)),
    h('section', { class: 'card' }, h('label', { class: 'row' }, h('span', {}, `${it.settings.buffer.label}:`), bufferSelect), h('p', { class: 'muted small' }, it.settings.buffer.hint)),
    h('section', { class: 'card' }, h('h2', {}, it.tapOffset.label), tapOffsetControl(context)),
    h('p', { class: 'muted small build-line' }, `${it.settings.build}: ${__BUILD_TIME__}`),
  );
};
