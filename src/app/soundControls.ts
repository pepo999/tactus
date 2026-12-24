import {
  CUTOFF_MAX,
  ENVELOPE_RANGES,
  LFO_MAX_RATE,
  LFO_MIN_RATE,
  LFO_TARGETS,
  MAX_CENTS,
  MAX_SEMITONES,
  OSCILLATOR_COUNT,
  SOUND_PRESETS,
  RESONANCE_MAX,
  REVERB_MAX_SECONDS,
  REVERB_MIN_SECONDS,
  VIBRATO_MAX_CENTS,
  VIBRATO_MAX_RATE,
  VIBRATO_MIN_RATE,
  clampMasterVolume,
  cleanPresetName,
  cutoffAt,
  cutoffPosition,
  hasHarmonics,
  presetNameProblem,
  WAVEFORMS,
  type Envelope,
  type LfoTarget,
  type Oscillator,
  type SoundSettings,
  type Waveform,
} from '../core';
import { playTestNote } from './audio';
import type { AppContext } from './context';
import { h } from './dom';
import { icon } from './icons';
import { CUSTOM_KEY, customAfter, presetBeside, presetEntries, presetIndex } from './presetCycle';
import { stepper } from './stepper';
import { tempered } from './temper';
import { it } from './strings.it';

/** The name shown for a built-in preset. */
export const builtInName = (id: string): string => it.settings.presetNames[id as keyof typeof it.settings.presetNames] ?? id;

const presetLabel = (key: string): string => (key === CUSTOM_KEY ? it.settings.presetCustom : key.startsWith('b:') ? builtInName(key.slice(2)) : key.slice(2));

/** The dropdown of the sounds (the settings screen and the keyboard have one each), and the step to the sound beside. `chosen` is called after a choice. */
export function presetPicker(context: AppContext, chosen: () => void) {
  /** The key chosen last, for two presets that sound the same. */
  let last: string | undefined;
  let filled = '';
  const entries = () => presetEntries(context.settings().userPresets, context.settings().customSound);
  const current = (): string => entries()[presetIndex(entries(), context.settings().sound, last)]?.key ?? '';
  const choose = (key: string): void => {
    const entry = entries().find((e) => e.key === key);
    if (!entry) return;
    last = key;
    context.update({ sound: entry.settings });
    show();
    chosen();
  };
  const select = h('select', { 'aria-label': it.settings.presets, onchange: (event) => choose((event.target as HTMLSelectElement).value) });
  /** Shows the sound in use; the options are written again only when they change (this runs at every step of a slider). */
  function show(): void {
    const keys = entries().map((e) => e.key);
    if (keys.join('\n') !== filled) {
      filled = keys.join('\n');
      select.replaceChildren(...keys.map((key) => h('option', { value: key }, presetLabel(key))));
    }
    if (select.value !== current()) select.value = current();
  }
  show();
  return { select, show, current, step: (by: 1 | -1): void => choose(presetBeside(entries(), context.settings().sound, by, last).key) };
}

/** Pitch offsets and volume, which both oscillators have. */
type Tuning = { readonly semitones: number; readonly cents: number; readonly volume: number };

/** What one oscillator has in common with the other: its waveform and envelope. */
type OscillatorPart = { readonly waveform: Waveform; readonly envelope: Envelope; readonly harmonics: number };

const ENVELOPE_LABELS: Record<keyof Envelope, string> = {
  attack: it.settings.attack,
  decay: it.settings.decay,
  sustain: it.settings.sustain,
  release: it.settings.release,
};


/**
 * The sound controls shared by the settings screen and the keyboard's options sheet: the master volume, and the synth (presets,
 * the oscillator cards, vibrato). They edit the saved settings through `context.update`, which applies them to every engine.
 */
export function soundControls(context: AppContext): { readonly volume: HTMLElement[]; readonly synth: HTMLElement[]; refresh(): void } {
  const sound = (): SoundSettings => context.settings().sound;
  /** The test note is middle C, tuned like the keyboard (the temperament's tonic for the tonic ones). */
  const testNote = (): Promise<void> => playTestNote(sound(), tempered(context, [{ voiceIndex: 0, midi: 60, startSeconds: 0, durationSeconds: 1 }])[0]?.cents ?? 0);
  /** Every change of the synth goes through here: a sound that is no preset becomes "Custom" at once, so that it can be saved and is not lost. */
  const edit = (next: SoundSettings): void => {
    context.update({ sound: next, customSound: customAfter(userPresets(), next, context.settings().customSound) });
    showPresets();
  };
  const setSound = (next: SoundSettings) => {
    edit(next);
    refresh();
  };


  // the presets: a dropdown (built-in sounds, then the user's own), a save button that asks for a name, and a delete button for the user's own
  const userPresets = () => context.settings().userPresets;
  const picker = presetPicker(context, () => refresh());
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
    context.update({ userPresets: [...userPresets(), { name: cleanPresetName(nameInput.value), settings: sound() }], customSound: undefined });
    refresh();
  }
  function deleteCurrent(): void {
    const current = userPresets().find((p) => `u:${p.name}` === picker.current());
    if (!current || !window.confirm(it.settings.presetDeleteAsk.replace('{name}', current.name))) return;
    // on to the sound before it: the deleted one must not stay as "Custom"
    picker.step(-1);
    context.update({ userPresets: userPresets().filter((p) => p !== current) });
    refresh();
  }
  /** Shows the sound in use in the dropdown; only a modified sound can be saved, only a saved one deleted. */
  function showPresets(): void {
    picker.show();
    deleteButton.toggleAttribute('disabled', !picker.current().startsWith('u:'));
    saveButton.toggleAttribute('disabled', picker.current() !== CUSTOM_KEY);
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
    const harmonicsValue = h('span', { class: 'value' });
    const showHarmonics = (amount: number): void => {
      harmonicsValue.textContent = `${Math.round(amount * 100)}%`;
    };
    const harmonicsInput = h('input', {
      type: 'range',
      min: '0',
      max: '1',
      step: '0.01',
      oninput: (event) => showHarmonics(Number((event.target as HTMLInputElement).value)),
      // the oscillators are built again for it: once, when the slider is let go
      onchange: (event) => write({ ...read(), harmonics: Number((event.target as HTMLInputElement).value) }),
    });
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
        h('label', { class: 'row' }, h('span', {}, it.settings.harmonics), harmonicsInput, harmonicsValue),
        h('h3', {}, it.settings.envelope),
        ...sliders.map((s) => s.row),
      ],
      show(current: OscillatorPart): void {
        WAVEFORMS.forEach((w, index) => waveButtons[index]?.setAttribute('aria-selected', String(w === current.waveform)));
        currentLabel.replaceChildren(icon(current.waveform), it.settings.waveforms[current.waveform]);
        harmonicsInput.value = String(current.harmonics);
        harmonicsInput.toggleAttribute('disabled', !hasHarmonics(current.waveform));
        showHarmonics(hasHarmonics(current.waveform) ? current.harmonics : 1);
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
      const updated = withOscillator(index, { waveform: next.waveform, envelope: next.envelope, harmonics: next.harmonics });
      if (changed) setSound(updated);
      else edit(updated);
    });
    const tuning = tuningControls(part, (next) => edit(withOscillator(index, { semitones: next.semitones, cents: next.cents, volume: next.volume })));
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
      edit({ ...sound(), vibrato: { ...sound().vibrato, depthCents } });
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
      edit({ ...sound(), vibrato: { ...sound().vibrato, rateHz } });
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

  /** A slider of the whole sound: `show` writes the value beside it. With `whileMoving` (the text to show) it writes only when it is let go. */
  function slider(label: string, min: number, max: number, step: number, write: (value: number) => void, whileMoving?: (value: number) => string) {
    const value = h('span', { class: 'value' });
    const input = h('input', {
      type: 'range',
      min: String(min),
      max: String(max),
      step: String(step),
      oninput: () => {
        if (whileMoving) value.textContent = whileMoving(Number(input.value));
        else write(Number(input.value));
        if (!whileMoving) showEffects();
      },
      onchange: () => {
        if (!whileMoving) return;
        write(Number(input.value));
        showEffects();
      },
    });
    return {
      row: h('label', { class: 'row' }, h('span', {}, label), input, value),
      show(position: number, text: string, enabled = true): void {
        // not while it is being dragged: a rounded value would pull it back
        if (document.activeElement !== input || Number(input.value) !== position) input.value = String(position);
        value.textContent = text;
        input.toggleAttribute('disabled', !enabled);
      },
    };
  }
  const change = (part: Partial<SoundSettings>): void => edit({ ...sound(), ...part });
  const cutoff = slider(it.settings.filter.cutoff, 0, 1, 0.005, (position) => change({ filter: { ...sound().filter, cutoff: cutoffAt(position) } }));
  const resonance = slider(it.settings.filter.resonance, 0, RESONANCE_MAX, 0.5, (value) => change({ filter: { ...sound().filter, resonance: value } }));
  const lfoTarget = h(
    'select',
    {
      'aria-label': it.settings.lfo.target,
      onchange: (event) => {
        change({ lfo: { ...sound().lfo, target: (event.target as HTMLSelectElement).value as LfoTarget } });
        showEffects();
      },
    },
    ...LFO_TARGETS.map((target) => h('option', { value: target }, it.settings.lfo.targets[target])),
  );
  const lfoDepth = slider(it.settings.lfo.depth, 0, 1, 0.01, (depth) => change({ lfo: { ...sound().lfo, depth } }));
  const lfoRate = slider(it.settings.lfo.rate, LFO_MIN_RATE, LFO_MAX_RATE, 0.05, (rateHz) => change({ lfo: { ...sound().lfo, rateHz } }));
  const secondsText = (seconds: number): string => `${seconds.toFixed(1)} s`;
  const reverbAmount = slider(it.settings.reverb.amount, 0, 1, 0.01, (amount) => change({ reverb: { ...sound().reverb, amount } }));
  // a new length is a new room to make: once, when the slider is let go
  const reverbSeconds = slider(it.settings.reverb.seconds, REVERB_MIN_SECONDS, REVERB_MAX_SECONDS, 0.1, (seconds) => change({ reverb: { ...sound().reverb, seconds } }), secondsText);
  function showEffects(): void {
    const { filter, lfo, reverb } = sound();
    reverbAmount.show(reverb.amount, reverb.amount === 0 ? it.settings.reverb.off : `${Math.round(reverb.amount * 100)}%`);
    reverbSeconds.show(reverb.seconds, secondsText(reverb.seconds), reverb.amount > 0);
    cutoff.show(cutoffPosition(filter.cutoff), filter.cutoff >= CUTOFF_MAX ? it.settings.filter.open : `${filter.cutoff} Hz`);
    resonance.show(filter.resonance, `${filter.resonance.toFixed(1)} dB`);
    lfoTarget.value = lfo.target;
    lfoDepth.show(lfo.depth, lfo.depth === 0 ? it.settings.lfo.off : `${Math.round(lfo.depth * 100)}%`);
    lfoRate.show(lfo.rateHz, `${lfo.rateHz.toFixed(2)} Hz`, lfo.depth > 0);
  }
  const filterRows = [h('h3', {}, it.settings.filter.title), cutoff.row, resonance.row, h('p', { class: 'muted small' }, it.settings.filter.hint)];
  const lfoRows = [h('h3', {}, it.settings.lfo.title), h('label', { class: 'row' }, h('span', {}, it.settings.lfo.target), lfoTarget), lfoDepth.row, lfoRate.row, h('p', { class: 'muted small' }, it.settings.lfo.hint)];
  const reverbRows = [h('h3', {}, it.settings.reverb.title), reverbAmount.row, reverbSeconds.row, h('p', { class: 'muted small' }, it.settings.reverb.hint)];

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
    volumeInput.value = String(context.settings().masterVolume);
    volumeValue.textContent = `${Math.round(context.settings().masterVolume * 100)}%`;
    cards.forEach((c) => c.show(sound()));
    showVibrato();
    showEffects();
    showOscillator();
    showPresets();
  }
  /** What the sound is made of: open at first, then as the user left it. */
  const editor = h(
    'details',
    { class: 'edit-sound', ontoggle: () => { if (editor.open !== context.settings().soundOpen) context.update({ soundOpen: editor.open }); } },
    h('summary', {}, it.settings.editSound), oscillatorTabs, ...cards.map((c) => c.panel), ...filterRows, ...vibratoRows, ...lfoRows, ...reverbRows,
  );
  editor.open = context.settings().soundOpen;
  refresh();

  return {
    volume: [h('h2', {}, it.volume.label), h('label', { class: 'row master-volume' }, volumeInput, volumeValue), h('p', { class: 'muted small' }, it.volume.hint)],
    synth: [
      h('h2', {}, it.settings.timbre),
      h('div', { class: 'preset-row' }, picker.select, saveButton, deleteButton),
      nameForm,
      h('button', { class: 'primary', type: 'button', onclick: () => void testNote() }, it.settings.testNote),
      editor,
    ],
    refresh,
  };
}
