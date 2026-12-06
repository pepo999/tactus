import {
  ENVELOPE_RANGES,
  MAX_CENTS,
  MAX_SEMITONES,
  OSCILLATOR_COUNT,
  SOUND_PRESETS,
  WAVEFORMS,
  type Envelope,
  type Oscillator,
  type SoundSettings,
  type Waveform,
} from '../../core';
import { audioInfo, playTestNote, underruns } from '../audio';
import { microphoneInfo } from '../microphone';
import type { AppContext, Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
import { stepper } from '../stepper';
import { tapOffsetControl } from '../tapOffsetControl';
import { tuningControl } from '../tuningControl';
import { tempoControl } from '../tempoControl';
import { it } from '../strings.it';
import { AUDIO_BUFFERS, SHEET_VIEWS, type OutputBuffer, type SheetView } from '../settings';
import { LANGUAGES, type Language } from '../language';
import { SELECTABLE_THEME_IDS, type ThemeId } from '../theme';

/** Pitch offsets and volume, which both oscillators have. */
type Tuning = { readonly semitones: number; readonly cents: number; readonly volume: number };

/** What one oscillator has in common with the other: its waveform and envelope. */
type OscillatorPart = { readonly waveform: Waveform; readonly envelope: Envelope };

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

  const presetButtons = SOUND_PRESETS.map((preset) =>
    h(
      'button',
      { class: 'chip', onclick: () => setSound(preset.settings) },
      it.settings.presetNames[preset.id as keyof typeof it.settings.presetNames] ?? preset.id,
    ),
  );

  /** The waveform choice and the envelope of one oscillator (the first, or the second): a row of buttons and four sliders. */
  function oscillatorControls(read: () => OscillatorPart, write: (next: OscillatorPart) => void) {
    // the waveforms as a dropdown whose entries have a small drawing of the shape (a native select cannot show icons)
    const currentLabel = h('span', { class: 'wave-current' });
    const trigger = h('button', { class: 'wave-trigger', type: 'button', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', onclick: () => toggle() }, currentLabel, icon('chevronDown'));
    const options = WAVEFORMS.map((w) =>
      h('button', { class: 'wave-option', type: 'button', role: 'option', 'aria-selected': 'false', onclick: () => { toggle(false); write({ ...read(), waveform: w }); } }, icon(w), it.settings.waveforms[w]),
    );
    const menu = h('div', { class: 'wave-menu', role: 'listbox', 'aria-label': it.settings.waveform }, ...options);
    menu.hidden = true;
    const dropdown = h('div', { class: 'wave-dropdown' }, trigger, menu);
    const close = (event: Event): void => {
      if (!dropdown.contains(event.target as Node)) toggle(false);
    };
    function toggle(open: boolean = Boolean(menu.hidden)): void {
      menu.hidden = !open;
      trigger.setAttribute('aria-expanded', String(open));
      if (open) document.addEventListener('pointerdown', close);
      else document.removeEventListener('pointerdown', close);
    }
    const waveButtons = options;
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
          write({ ...read(), envelope: { ...read().envelope, [field]: number } });
          value.textContent = number.toFixed(field === 'sustain' ? 2 : 3);
        },
      });
      return { field, input, value, row: h('label', { class: 'row' }, h('span', {}, ENVELOPE_LABELS[field]), input, value) };
    });
    return {
      elements: [
        h('h3', {}, it.settings.waveform),
        dropdown,
        h('h3', {}, it.settings.envelope),
        ...sliders.map((s) => s.row),
      ],
      show(current: OscillatorPart): void {
        WAVEFORMS.forEach((w, index) => waveButtons[index]?.setAttribute('aria-selected', String(w === current.waveform)));
        currentLabel.replaceChildren(icon(current.waveform), it.settings.waveforms[current.waveform]);
        for (const { field, input, value } of sliders) {
          input.value = String(current.envelope[field]);
          value.textContent = current.envelope[field].toFixed(field === 'sustain' ? 2 : 3);
        }
      },
    };
  }

  function audioInfoCard(): HTMLElement {
  const info = audioInfo();
  const gaps = underruns();
  const used = microphoneInfo.used !== '' || microphoneInfo.inputs.length > 0;
  const mic = [
    h('p', { class: 'muted small' }, `${it.audioInfo.microphone}: ${used ? `${microphoneInfo.used || '?'}${microphoneInfo.released ? '' : ` (${it.audioInfo.open})`}` : it.audioInfo.notUsed}`),
    h('p', { class: 'muted small' }, `${it.audioInfo.inputs}: ${used ? microphoneInfo.inputs.join(', ') || '?' : it.audioInfo.notUsed}`),
  ];
  const gapLine = h('p', { class: 'muted small' }, `${it.audioInfo.gaps}: ${gaps ? `${gaps.events} (${gaps.ms} ms)` : it.audioInfo.unavailable}`);
  return h('section', { class: 'card' }, h('h2', {}, it.audioInfo.label), h('p', {}, it.audioInfo.text.replace('{rate}', String(info.sampleRate)).replace('{ms}', String(info.latencyMs))), h('p', { class: 'muted small' }, it.audioInfo.hint), gapLine, ...mic);
}

function tuningControls(read: () => Tuning, write: (next: Tuning) => void) {
    const field = (name: 'semitones' | 'cents', label: string, range: number) =>
      stepper({
        label,
        min: -range,
        max: range,
        get: () => read()[name],
        set: (value) => write({ ...read(), [name]: value }),
        lower: it.settings.lowerPitch,
        higher: it.settings.higherPitch,
      });
    const semitones = field('semitones', it.settings.semitones, MAX_SEMITONES);
    const cents = field('cents', it.settings.cents, MAX_CENTS);
    const volumeValue = h('span', { class: 'value' });
    const volumeInput = h('input', {
      type: 'range',
      min: '0',
      max: '1',
      step: '0.01',
      oninput: (event) => {
        const number = Number((event.target as HTMLInputElement).value);
        write({ ...read(), volume: number });
        volumeValue.textContent = number.toFixed(2);
      },
    });
    return {
      elements: [h('div', { class: 'osc-pitch' }, semitones.element, cents.element), h('label', { class: 'row' }, h('span', {}, it.settings.volume), volumeInput, volumeValue)],
      show(current: Tuning): void {
        semitones.show();
        cents.show();
        volumeInput.value = String(current.volume);
        volumeValue.textContent = current.volume.toFixed(2);
      },
    };
  }

  /** The settings of oscillator `index` (0-based) with the others as they are. */
  const withOscillator = (index: number, change: Partial<Oscillator>): SoundSettings => ({
    oscillators: sound().oscillators.map((o, i) => (i === index ? { ...o, ...change } : o)),
  });

  /** One card: the On / Off switch (the last oscillator that is on cannot be switched off), pitch, volume, waveform and envelope. */
  function card(index: number) {
    const name = `${it.settings.oscillator} ${index + 1}`;
    const part = () => sound().oscillators[index] as Oscillator;
    const waveEnvelope = oscillatorControls(part, (next) => {
      const changed = next.waveform !== part().waveform;
      const updated = withOscillator(index, { waveform: next.waveform, envelope: next.envelope });
      if (changed) setSound(updated);
      else context.update({ sound: updated });
    });
    const tuning = tuningControls(part, (next) => context.update({ sound: withOscillator(index, { semitones: next.semitones, cents: next.cents, volume: next.volume }) }));
    const setOn = (on: boolean) => {
      if (!on && sound().oscillators.filter((o) => o.on).length <= 1 && part().on) return;
      setSound(withOscillator(index, { on }));
    };
    const onButton = h('button', { class: 'chip', type: 'button', onclick: () => setOn(true) }, it.settings.on);
    const offButton = h('button', { class: 'chip', type: 'button', onclick: () => setOn(false) }, it.settings.off);
    const switchRow = h('div', { class: 'row osc-switch', role: 'group', 'aria-label': name }, h('span', {}, name), h('span', { class: 'chips' }, onButton, offButton));
    const body = h('div', {}, ...tuning.elements, ...waveEnvelope.elements);
    const tab = h('button', { class: 'osc-tab', type: 'button', role: 'tab', 'aria-label': name, title: name, onclick: () => { shownOscillator = index; showOscillator(); } }, String(index + 1));
    const panel = h('div', { class: 'osc-panel', role: 'tabpanel' }, switchRow, body);
    return {
      tab,
      panel,
      show(current: SoundSettings): void {
        const o = current.oscillators[index] as Oscillator;
        const lastOn = o.on && current.oscillators.filter((x) => x.on).length <= 1;
        waveEnvelope.show(o);
        tuning.show(o);
        onButton.setAttribute('aria-pressed', String(o.on));
        offButton.setAttribute('aria-pressed', String(!o.on));
        offButton.toggleAttribute('disabled', lastOn);
        body.classList.toggle('disabled', !o.on);
        body.toggleAttribute('inert', !o.on);
        tab.classList.toggle('on', o.on);
      },
    };
  }

  // the oscillators as cards with bookmarks: pressing a bookmark brings that oscillator's settings to the front
  let shownOscillator = 0;
  const cards = Array.from({ length: OSCILLATOR_COUNT }, (_, index) => card(index));
  const oscillatorTabs = h('div', { class: 'osc-tabs', role: 'tablist' }, ...cards.map((c) => c.tab));
  function showOscillator(): void {
    cards.forEach((c, index) => {
      c.tab.setAttribute('aria-selected', String(index === shownOscillator));
      c.panel.hidden = index !== shownOscillator;
    });
  }

  /** Shows the current settings in the controls (after a preset or at the start). */
  function refresh(): void {
    const { theme, sound: current } = context.settings();
    themeSelect.value = theme;
    languageSelect.value = context.settings().language;
    sheetSelect.value = context.settings().sheetView;
    playheadSelect.value = context.settings().playhead ? 'on' : 'off';
    bufferSelect.value = context.settings().audioBuffer;
    cards.forEach((c) => c.show(current));
    showOscillator();
  }
  refresh();

  return h(
    'main',
    { class: 'screen' },
    h('header', { class: 'bar' }, h('button', { class: 'back', onclick: () => context.back() }, icon('arrowLeft')), h('h1', {}, it.settings.title)),
    h('section', { class: 'card' }, h('h2', {}, it.settings.language), languageSelect),
    h('section', { class: 'card' }, h('h2', {}, it.settings.theme), themeSelect),
    h('section', { class: 'card' }, h('label', { class: 'row' }, h('span', {}, `${it.settings.sheet.label}:`), sheetSelect), h('p', { class: 'muted small' }, it.settings.sheet.hint)),
    h('section', { class: 'card' }, h('label', { class: 'row' }, h('span', {}, `${it.settings.playhead.label}:`), playheadSelect), h('p', { class: 'muted small' }, it.settings.playhead.hint)),
    h('section', { class: 'card' }, h('h2', {}, it.tempo.label), tempoControl(context)),
    h('section', { class: 'card' }, h('h2', {}, it.tempo.intervals), tempoControl(context, 'intervalTempo')),
    h('section', { class: 'card' }, h('h2', {}, it.tapOffset.label), tapOffsetControl(context)),
    h('section', { class: 'card' }, h('h2', {}, it.tuning.label), tuningControl(context)),
    audioInfoCard(),
    h('section', { class: 'card' }, h('label', { class: 'row' }, h('span', {}, `${it.settings.buffer.label}:`), bufferSelect), h('p', { class: 'muted small' }, it.settings.buffer.hint)),
    h(
      'section',
      { class: 'card' },
      h('h2', {}, it.settings.sound),
      oscillatorTabs,
      ...cards.map((c) => c.panel),
      h('h3', {}, it.settings.presets),
      h('div', { class: 'chips' }, ...presetButtons),
      h('button', { class: 'primary', onclick: () => void playTestNote(sound()) }, it.settings.testNote),
    ),
    h('p', { class: 'muted small' }, `${it.settings.build}: ${__BUILD_TIME__}`),
  );
};
