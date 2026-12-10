import {
  ENVELOPE_RANGES,
  MAX_CENTS,
  MAX_SEMITONES,
  OSCILLATOR_COUNT,
  SOUND_PRESETS,
  VIBRATO_MAX_CENTS,
  VIBRATO_MAX_RATE,
  VIBRATO_MIN_RATE,
  clampMasterVolume,
  cleanPresetName,
  presetNameProblem,
  sameSound,
  WAVEFORMS,
  type Envelope,
  type Oscillator,
  type SoundSettings,
  type Waveform,
} from '../../core';
import { playTestNote } from '../audio';
import type { AppContext, Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
import { stepper } from '../stepper';
import { tapOffsetControl } from '../tapOffsetControl';
import { tuningControl } from '../tuningControl';
import { temperamentControl } from '../temperamentControl';
import { tempered } from '../temper';
import { it } from '../strings.it';
import type { CounterpointStyle } from '../../rules/style';
import { AUDIO_BUFFERS, COUNTERPOINT_STYLE_CHANGED, SHEET_VIEWS, type OutputBuffer, type SheetView } from '../settings';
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
  /** The test note is middle C, tuned like the keyboard (the temperament's tonic for the tonic ones). */
  const testNote = (): Promise<void> => playTestNote(sound(), tempered(context, [{ voiceIndex: 0, midi: 60, startSeconds: 0, durationSeconds: 1 }])[0]?.cents ?? 0);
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

  // the presets: a dropdown (built-in sounds, then the user's own), a save button that asks for a name, and a delete button for the user's own
  const builtInName = (id: string): string => it.settings.presetNames[id as keyof typeof it.settings.presetNames] ?? id;
  const userPresets = () => context.settings().userPresets;
  const presetSelect = h('select', {
    'aria-label': it.settings.presets,
    onchange: (event) => {
      const value = (event.target as HTMLSelectElement).value;
      const chosen = value.startsWith('b:') ? SOUND_PRESETS.find((p) => p.id === value.slice(2))?.settings : userPresets().find((p) => p.name === value.slice(2))?.settings;
      if (chosen) setSound(chosen);
    },
  });
  const saveButton = h('button', { class: 'chip icon-button', type: 'button', title: it.settings.savePreset, 'aria-label': it.settings.savePreset, onclick: () => openNameForm() }, icon('save'));
  const deleteButton = h('button', { class: 'chip icon-button', type: 'button', title: it.settings.deletePreset, 'aria-label': it.settings.deletePreset, onclick: () => deleteCurrent() }, icon('trash'));
  const nameInput = h('input', { type: 'text', maxlength: '24', autocomplete: 'off', 'aria-label': it.settings.presetNameLabel, placeholder: it.settings.presetNameLabel, onkeydown: (event) => { if ((event as KeyboardEvent).key === 'Enter') confirmName(); } });
  const nameError = h('p', { class: 'muted small', role: 'alert' });
  const nameForm = h(
    'div',
    { class: 'preset-name' },
    nameInput,
    h('span', { class: 'chips' }, h('button', { class: 'chip', type: 'button', onclick: () => confirmName() }, it.settings.presetSaveConfirm), h('button', { class: 'chip', type: 'button', onclick: () => { nameForm.hidden = true; } }, it.settings.presetCancel)),
    nameError,
  );
  nameForm.hidden = true;
  const takenNames = (): string[] => [...SOUND_PRESETS.map((p) => builtInName(p.id)), ...SOUND_PRESETS.map((p) => p.id), ...userPresets().map((p) => p.name)];
  function openNameForm(): void {
    nameInput.value = '';
    nameError.textContent = '';
    nameForm.hidden = false;
    nameInput.focus();
  }
  function confirmName(): void {
    const problem = presetNameProblem(nameInput.value, takenNames());
    if (problem) {
      nameError.textContent = it.settings.presetProblems[problem];
      return;
    }
    nameForm.hidden = true;
    context.update({ userPresets: [...userPresets(), { name: cleanPresetName(nameInput.value), settings: sound() }] });
    refresh();
  }
  function deleteCurrent(): void {
    const current = userPresets().find((p) => sameSound(p.settings, sound()));
    if (!current || !window.confirm(it.settings.presetDeleteAsk.replace('{name}', current.name))) return;
    context.update({ userPresets: userPresets().filter((p) => p !== current) });
    refresh();
  }
  /** Fills the dropdown and selects the entry that is the current sound (or "Custom" when it is none of them). */
  function showPresets(): void {
    const builtIn = h('optgroup', { label: it.settings.presetBuiltIn }, ...SOUND_PRESETS.map((p) => h('option', { value: `b:${p.id}` }, builtInName(p.id))));
    const own = userPresets();
    const groups = [builtIn, ...(own.length ? [h('optgroup', { label: it.settings.presetSaved }, ...own.map((p) => h('option', { value: `u:${p.name}` }, p.name)))] : [])];
    const custom = h('option', { value: '' }, it.settings.presetCustom);
    presetSelect.replaceChildren(custom, ...groups);
    const builtInMatch = SOUND_PRESETS.find((p) => sameSound(p.settings, sound()));
    const ownMatch = own.find((p) => sameSound(p.settings, sound()));
    presetSelect.value = builtInMatch ? `b:${builtInMatch.id}` : ownMatch ? `u:${ownMatch.name}` : '';
    custom.hidden = presetSelect.value !== '';
    deleteButton.hidden = !ownMatch || Boolean(builtInMatch);
    saveButton.toggleAttribute('disabled', Boolean(builtInMatch || ownMatch));
  }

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
    ...sound(),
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

  /** The master volume: a slider, and a test note when it is let go. */
  const volumeValue = h('span', { class: 'value' });
  const volumeInput = h('input', {
    type: 'range',
    min: '0',
    max: '1',
    step: '0.01',
    'aria-label': it.volume.label,
    oninput: (event) => {
      context.update({ masterVolume: clampMasterVolume(Number((event.target as HTMLInputElement).value)) });
      volumeValue.textContent = `${Math.round(context.settings().masterVolume * 100)}%`;
    },
    onchange: () => void testNote(),
  });
  volumeInput.value = String(context.settings().masterVolume);
  volumeValue.textContent = `${Math.round(context.settings().masterVolume * 100)}%`;

  /** The vibrato of the whole sound: its depth (cents, 0 = off) and speed (Hz), two sliders under the oscillator cards. */
  const depthValue = h('span', { class: 'value' });
  const depthInput = h('input', {
    type: 'range',
    min: '0',
    max: String(VIBRATO_MAX_CENTS),
    step: '1',
    'aria-label': it.settings.vibrato.depth,
    oninput: (event) => {
      const depthCents = Number((event.target as HTMLInputElement).value);
      context.update({ sound: { ...sound(), vibrato: { ...sound().vibrato, depthCents } } });
      showVibrato();
    },
  });
  const rateValue = h('span', { class: 'value' });
  const rateInput = h('input', {
    type: 'range',
    min: String(VIBRATO_MIN_RATE),
    max: String(VIBRATO_MAX_RATE),
    step: '0.1',
    'aria-label': it.settings.vibrato.rate,
    oninput: (event) => {
      const rateHz = Number((event.target as HTMLInputElement).value);
      context.update({ sound: { ...sound(), vibrato: { ...sound().vibrato, rateHz } } });
      showVibrato();
    },
  });
  function showVibrato(): void {
    const { depthCents, rateHz } = sound().vibrato;
    depthInput.value = String(depthCents);
    rateInput.value = String(rateHz);
    depthValue.textContent = depthCents === 0 ? it.settings.vibrato.off : `${depthCents} ${it.settings.cents.toLowerCase()}`;
    rateValue.textContent = `${rateHz.toFixed(1)} Hz`;
    rateInput.toggleAttribute('disabled', depthCents === 0);
  }
  const vibratoRows = [
    h('h3', {}, it.settings.vibrato.title),
    h('label', { class: 'row' }, h('span', {}, it.settings.vibrato.depth), depthInput, depthValue),
    h('label', { class: 'row' }, h('span', {}, it.settings.vibrato.rate), rateInput, rateValue),
    h('p', { class: 'muted small' }, it.settings.vibrato.hint),
  ];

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
    styleSelect.value = context.settings().counterpointStyle;
    playheadSelect.value = context.settings().playhead ? 'on' : 'off';
    bufferSelect.value = context.settings().audioBuffer;
    cards.forEach((c) => c.show(current));
    showVibrato();
    showOscillator();
    showPresets();
  }
  refresh();

  return h(
    'main',
    { class: 'screen' },
    h('header', { class: 'bar' }, h('button', { class: 'back', onclick: () => context.back() }, icon('arrowLeft')), h('h1', {}, it.settings.title)),
    h('section', { class: 'card' }, h('h2', {}, it.settings.language), languageSelect),
    h('section', { class: 'card' }, h('h2', {}, it.settings.theme), themeSelect),
    h('section', { class: 'card' }, h('label', { class: 'row' }, h('span', {}, `${it.settings.style.label}:`), styleSelect), h('p', { class: 'muted small' }, it.settings.style.hint)),
    h('section', { class: 'card' }, h('label', { class: 'row' }, h('span', {}, `${it.settings.sheet.label}:`), sheetSelect), h('p', { class: 'muted small' }, it.settings.sheet.hint)),
    h('section', { class: 'card' }, h('label', { class: 'row' }, h('span', {}, `${it.settings.playhead.label}:`), playheadSelect), h('p', { class: 'muted small' }, it.settings.playhead.hint)),
    h('section', { class: 'card' }, h('h2', {}, it.volume.label), h('label', { class: 'row' }, volumeInput, volumeValue), h('p', { class: 'muted small' }, it.volume.hint)),
    h('section', { class: 'card' }, h('h2', {}, it.tapOffset.label), tapOffsetControl(context)),
    h('section', { class: 'card' }, h('h2', {}, it.tuning.label), tuningControl(context)),
    h('section', { class: 'card' }, h('h2', {}, it.temperament.label), temperamentControl(context)),
    h('section', { class: 'card' }, h('label', { class: 'row' }, h('span', {}, `${it.settings.buffer.label}:`), bufferSelect), h('p', { class: 'muted small' }, it.settings.buffer.hint)),
    h(
      'section',
      { class: 'card' },
      h('h2', {}, it.settings.sound),
      oscillatorTabs,
      ...cards.map((c) => c.panel),
      ...vibratoRows,
      h('h3', {}, it.settings.presets),
      h('div', { class: 'preset-row' }, presetSelect, saveButton, deleteButton),
      nameForm,
      h('button', { class: 'primary', onclick: () => void testNote() }, it.settings.testNote),
    ),
    h('p', { class: 'muted small build-line' }, `${it.settings.build}: ${__BUILD_TIME__}`),
  );
};
