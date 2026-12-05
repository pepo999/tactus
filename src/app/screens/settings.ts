import {
  ENVELOPE_RANGES,
  SOUND_PRESETS,
  WAVEFORMS,
  type Envelope,
  type SoundSettings,
  type Waveform,
} from '../../core';
import { playTestNote } from '../audio';
import type { AppContext, Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
import { tapOffsetControl } from '../tapOffsetControl';
import { tuningControl } from '../tuningControl';
import { tempoControl } from '../tempoControl';
import { it } from '../strings.it';
import { SHEET_VIEWS, type SheetView } from '../settings';
import { LANGUAGES, type Language } from '../language';
import { SELECTABLE_THEME_IDS, type ThemeId } from '../theme';

const ENVELOPE_LABELS: Record<keyof Envelope, string> = {
  attack: it.settings.attack,
  decay: it.settings.decay,
  sustain: it.settings.sustain,
  release: it.settings.release,
};

export const settingsScreen: Screen = (context: AppContext) => {
  const sound = (): SoundSettings => context.settings().sound;
  const setSound = (next: SoundSettings) => {
    context.update({ sound: next });
    refresh();
  };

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

  /** The waveforms as a row of buttons, each with a small drawing of its shape (a select cannot show icons). */
  const waveButtons = WAVEFORMS.map((w) =>
    h(
      'button',
      { class: 'chip', type: 'button', 'aria-pressed': 'false', onclick: () => setSound({ ...sound(), waveform: w }) },
      icon(w),
      it.settings.waveforms[w],
    ),
  );
  const waveformChoice = h('div', { class: 'wave-choice', role: 'group', 'aria-label': it.settings.waveform }, ...waveButtons);

  const presetButtons = SOUND_PRESETS.map((preset) =>
    h(
      'button',
      { class: 'chip', onclick: () => setSound(preset.settings) },
      it.settings.presetNames[preset.id as keyof typeof it.settings.presetNames] ?? preset.id,
    ),
  );

  const sliders = (Object.keys(ENVELOPE_RANGES) as (keyof Envelope)[]).map((field) => {
    const { min, max } = ENVELOPE_RANGES[field];
    const value = h('span', { class: 'value' });
    const input = h('input', {
      type: 'range',
      min: String(min),
      max: String(max),
      step: field === 'sustain' ? '0.01' : '0.001',
      oninput: (event) => {
        const number = Number((event.target as HTMLInputElement).value);
        context.update({ sound: { ...sound(), envelope: { ...sound().envelope, [field]: number } } });
        value.textContent = number.toFixed(field === 'sustain' ? 2 : 3);
      },
    });
    return { field, input, value, row: h('label', { class: 'row' }, h('span', {}, ENVELOPE_LABELS[field]), input, value) };
  });

  const widthValue = h('span', { class: 'value' });
  const widthInput = h('input', {
    type: 'range',
    min: '0',
    max: '1',
    step: '0.01',
    oninput: (event) => {
      const number = Number((event.target as HTMLInputElement).value);
      context.update({ sound: { ...sound(), supersawWidth: number } });
      widthValue.textContent = number.toFixed(2);
    },
  });
  const widthRow = h('label', { class: 'row' }, h('span', {}, it.settings.supersawWidth), widthInput, widthValue);

  /** Shows the current settings in the controls (after a preset or at the start). */
  function refresh(): void {
    const { theme, sound: current } = context.settings();
    themeSelect.value = theme;
    languageSelect.value = context.settings().language;
    sheetSelect.value = context.settings().sheetView;
    WAVEFORMS.forEach((w, index) => waveButtons[index]?.setAttribute('aria-pressed', String(w === current.waveform)));
    widthRow.hidden = current.waveform !== 'supersaw';
    widthInput.value = String(current.supersawWidth);
    widthValue.textContent = current.supersawWidth.toFixed(2);
    for (const { field, input, value } of sliders) {
      input.value = String(current.envelope[field]);
      value.textContent = current.envelope[field].toFixed(field === 'sustain' ? 2 : 3);
    }
  }
  refresh();

  return h(
    'main',
    { class: 'screen' },
    h('header', { class: 'bar' }, h('button', { class: 'back', onclick: () => context.back() }, icon('arrowLeft')), h('h1', {}, it.settings.title)),
    h('section', { class: 'card' }, h('h2', {}, it.settings.language), languageSelect),
    h('section', { class: 'card' }, h('h2', {}, it.settings.theme), themeSelect),
    h('section', { class: 'card' }, h('label', { class: 'row' }, h('span', {}, `${it.settings.sheet.label}:`), sheetSelect), h('p', { class: 'muted small' }, it.settings.sheet.hint)),
    h('section', { class: 'card' }, h('h2', {}, it.tempo.label), tempoControl(context)),
    h('section', { class: 'card' }, h('h2', {}, it.tempo.intervals), tempoControl(context, 'intervalTempo')),
    h('section', { class: 'card' }, h('h2', {}, it.tapOffset.label), tapOffsetControl(context)),
    h('section', { class: 'card' }, h('h2', {}, it.tuning.label), tuningControl(context)),
    h(
      'section',
      { class: 'card' },
      h('h2', {}, it.settings.sound),
      h('h3', {}, it.settings.waveform),
      waveformChoice,
      widthRow,
      h('h3', {}, it.settings.envelope),
      ...sliders.map((s) => s.row),
      h('h3', {}, it.settings.presets),
      h('div', { class: 'chips' }, ...presetButtons),
      h('button', { class: 'primary', onclick: () => void playTestNote(sound()) }, it.settings.testNote),
    ),
  );
};
