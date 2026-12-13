/**
 * "Trascrivi una melodia" (design: docs/transcription-design.md): the user sings or plays one voice, the app writes it on a staff,
 * and the melody can then be edited, played, saved as PDF and kept in a notepad. The pure work (frames, notes, tuning, key, tempo,
 * metre, grid, layout) is in `core/transcribe`; this file connects it to the microphone and the page.
 */
import { midi, playbackEvents, toSeconds, type Pitch } from '../../core';
import {
  guessKey,
  guessGrid,
  regrid,
  makeFrame,
  segmentNotes,
  setLength,
  setPitch,
  shiftItems,
  spellMidi,
  toRest,
  transcribeRhythm,
  tuneNotes,
  writeNote,
  WINDOW_SAMPLES,
  type Frame,
  type GridItem,
  type GuessedKey,
  type Melody,
  type PerBeat,
} from '../../core/transcribe';
import { playNotes, resetAudio, stopPlayback } from '../audio';
import type { Screen } from '../context';
import { h } from '../dom';
import { canRedo, canUndo, emptyHistory, record, redo, undo, type History } from '../editor/history';
import { hitTest, locateCell } from '../editor/hit';
import { spellIn } from '../editor/model';
import { icon, type IconName } from '../icons';
import { startMicrophone, type Microphone, type MicrophoneError } from '../microphone';
import { markKey } from '../notation/render';
import { createNotationView } from '../notation/view';
import { createPlayer, transportButton } from '../player';
import { printSheet } from '../printSheet';
import { it, language } from '../strings.it';
import { tempered } from '../temper';
import { notationOf, tonalityOf, tonicOfClass } from '../transcribeModel';
import { clearTranscribeWork, freeName, loadNotepad, loadTranscribeWork, saveNotepad, saveTranscribeWork, type NoteEntry } from '../transcribeStore';

const text = it.transcribe;
/** Recording stops by itself after this many seconds without a note, and at this length. */
const SILENCE_STOP = 3;
const MAX_SECONDS = 60;
const PREVIEW_SECONDS = 0.7;
/** The piano roll shows this many seconds. */
const ROLL_SECONDS = 8;
const MAX_RESTARTS = 3;

const option = (value: string, label: string): HTMLOptionElement => h('option', { value }, label);
const KEY_NAMES: readonly string[] = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const SOLFEGE: readonly string[] = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];

/** The name of a tonic in the language of the app (Do Re Mi in Italian, C D E in English). */
function tonicLabel(pc: number): string {
  const tonic = tonicOfClass(pc);
  void tonic;
  return (it.exercise.tonicLetters[0] === 'Do' ? SOLFEGE : KEY_NAMES)[pc] as string;
}

const keyLabel = (key: GuessedKey): string => `${tonicLabel(key.tonic)} ${key.scale === 'major' ? text.major : text.minor}`;
const keyValue = (key: GuessedKey | undefined): string => (key ? `${key.tonic}:${key.scale}` : 'none');
const keyOfValue = (value: string): GuessedKey | undefined => {
  const [tonic, scale] = value.split(':');
  return value === 'none' || (scale !== 'major' && scale !== 'minor') ? undefined : { tonic: Number(tonic), scale };
};

export const transcribeScreen: Screen = (context) => {
  let melody: Melody | undefined = loadTranscribeWork(localStorage);
  let history: History<Melody | undefined> = emptyHistory();
  /** The start (in steps) of the selected note or rest. */
  let selectedStart: number | undefined;
  let guessed: { bpm: boolean; beats: boolean; key: boolean; keyUnclear: boolean } | undefined;
  let notepad: NoteEntry[] = loadNotepad(localStorage);
  let armedDelete: string | undefined;

  // what the user fixed before recording
  const choice: { bpm: number | undefined; beats: number | undefined; unit: 2 | 4 | 8; free: boolean; key: 'auto' | 'none' | GuessedKey} = { bpm: undefined, beats: 4, unit: 4, free: true, key: 'auto' };
  let noteIndex = 2; // the value of the next note written on a rest: index in `text.values`
  let dotted = false;
  let shiftSize: 'crotchet' | 'quaver' | 'semiquaver' = 'crotchet';

  const view = createNotationView(() => updateOverlay(), () => context.settings().sheetView);
  const player = createPlayer(view, () => updateControls(), () => context.settings().playhead);
  const overlay = h('div', { class: 'overlay' });
  const message = h('p', { class: 'muted small', role: 'status', hidden: '' });
  const say = (line?: string): void => {
    message.textContent = line ?? '';
    message.hidden = !line;
  };

  // ---------------------------------------------------------------- the melody
  const stepsOf = (index: number, perBeat: PerBeat, dot: boolean): number => (4 * perBeat * (dot ? 1.5 : 1)) / 2 ** index;
  const itemIndex = (): number => (melody && selectedStart !== undefined ? melody.items.findIndex((item) => item.start === selectedStart) : -1);

  function commit(next: Melody | undefined): void {
    if (next === melody) return;
    history = record(history, melody);
    melody = next;
    say();
    redraw();
  }
  const withItems = (items: readonly GridItem[]): Melody | undefined => (melody ? { ...melody, items } : undefined);

  // ---------------------------------------------------------------- drawing
  const sheet = h('div', { class: 'sheet' }, view.mount(overlay, player.playhead));

  function redraw(): void {
    if (melody) saveTranscribeWork(localStorage, melody);
    if (melody) {
      const { laid, model } = notationOf(melody);
      const marks = new Map<string, string>();
      const colour = getComputedStyle(document.documentElement).getPropertyValue('--suggestion').trim();
      laid.pieces.forEach((piece, index) => {
        if (piece.uncertain) marks.set(markKey(0, index), colour);
      });
      view.show(model, marks);
    }
    updateOverlay();
    updateControls();
    updateSettings();
  }

  function updateOverlay(): void {
    overlay.replaceChildren();
    const geometry = view.geometry();
    if (!geometry || !melody || selectedStart === undefined) return;
    const { laid } = notationOf(melody);
    const index = laid.pieces.findIndex((piece) => melody?.items[piece.item]?.start === selectedStart);
    const place = index < 0 ? undefined : locateCell(geometry, 0, index);
    if (!place) return;
    overlay.append(h('div', { class: 'cell-cursor', style: `left:${place.x}px;top:${place.topLineY - 2 * place.lineSpacing}px;height:${8 * place.lineSpacing}px` }));
    view.reveal(place.x);
  }

  // ---------------------------------------------------------------- sounds
  function preview(midiNumber: number): void {
    if (!melody || player.state() === 'playing') return;
    const tonality = tonalityOf(melody.key);
    const pitch: Pitch = spellMidi(midiNumber, melody.key ? tonality : undefined);
    void playNotes(tempered(context, [{ voiceIndex: 0, midi: midiNumber, pitch, startSeconds: 0, durationSeconds: PREVIEW_SECONDS }], tonality), context.settings().sound);
  }

  // ---------------------------------------------------------------- recording
  let microphone: Microphone | undefined;
  let frames: Frame[] = [];
  let startedAt = 0;
  let lastVoiced = -1;
  let restarts = 0;
  /** Seconds already recorded when the input had to be opened again (the timeline goes on). */
  let offset = 0;
  const roll = h('canvas', { class: 'roll', height: '120' }) as HTMLCanvasElement;
  const rollBox = h('div', { class: 'roll-box', hidden: '' }, roll);
  const timer = h('p', { class: 'muted small' });
  const recordButton = h('button', { class: 'primary big', onclick: () => (microphone ? finish() : void startRecording()) }, text.record);

  function drawRoll(now: number): void {
    const width = Math.max(200, Math.floor(roll.clientWidth || 300));
    if (roll.width !== width) roll.width = width;
    const ctx = roll.getContext('2d');
    if (!ctx) return;
    const style = getComputedStyle(roll);
    ctx.clearRect(0, 0, roll.width, roll.height);
    const from = now - ROLL_SECONDS;
    const visible = frames.filter((frame) => frame.time >= from && frame.midi !== undefined);
    const pitches = visible.map((frame) => frame.midi as number);
    const low = Math.min(...pitches, 55) - 2;
    const high = Math.max(...pitches, 72) + 2;
    ctx.fillStyle = style.getPropertyValue('--accent').trim() || style.color;
    for (const frame of visible) {
      const x = ((frame.time - from) / ROLL_SECONDS) * roll.width;
      const y = roll.height - ((((frame.midi as number) - low) / (high - low)) * (roll.height - 8) + 4);
      ctx.fillRect(x, y - 2, 3, 4);
    }
  }

  async function startRecording(resume = false): Promise<void> {
    stopPlayback();
    player.stop();
    say();
    if (!resume) {
      // a new recording over a melody starts from scratch: everything is guessed again (the choices only last until the first melody)
      if (melody) {
        choice.bpm = undefined;
        choice.beats = 4;
        choice.unit = 4;
        choice.free = true;
        choice.key = 'auto';
        updateSettings();
      }
      frames = [];
      lastVoiced = -1;
      offset = 0;
    } else offset = frames.length > 0 ? (frames[frames.length - 1] as Frame).time : offset;
    recordButton.disabled = true;
    try {
      microphone = await startMicrophone(
        (samples, sampleRate) => {
          const now = offset + Math.max(0, (performance.now() - startedAt) / 1000 - WINDOW_SAMPLES / 2 / sampleRate);
          const frame = makeFrame(samples, sampleRate, now, { a4: context.settings().tuning });
          frames.push(frame);
          if (frame.midi !== undefined) {
            lastVoiced = now;
            restarts = 0;
          }
          drawRoll(now);
          timer.textContent = `${Math.floor(now)} ${text.seconds} / ${MAX_SECONDS} ${text.seconds}`;
          if ((lastVoiced >= 0 && now - lastVoiced >= SILENCE_STOP) || now >= MAX_SECONDS) finish();
        },
        () => {
          // the phone silenced the input: open it again a few times, keeping what was heard
          microphone?.stop();
          microphone = undefined;
          if (restarts < MAX_RESTARTS) {
            restarts++;
            void startRecording(true);
          } else {
            finish();
            say(text.stalled);
          }
        },
      );
      startedAt = performance.now();
      recordButton.textContent = text.stop;
      rollBox.hidden = false;
      timer.textContent = text.listening;
    } catch (error) {
      const kind = (typeof error === 'string' ? error : 'failed') as MicrophoneError;
      say(kind === 'unsupported' ? text.noMicrophone : kind === 'denied' ? text.denied : text.failed);
    } finally {
      recordButton.disabled = false;
    }
  }

  /** Stops listening and writes what was heard. */
  function finish(): void {
    if (!microphone) return;
    microphone.stop();
    microphone = undefined;
    void resetAudio(); // the phone's audio goes back to normal after the microphone
    recordButton.textContent = text.record;
    rollBox.hidden = true;
    timer.textContent = '';
    transcribe();
  }

  const sheetParts: HTMLElement[] = [];
  const details = h('pre', { class: 'muted', style: 'white-space:pre-wrap;font-size:0.75rem;user-select:text' });

  function transcribe(): void {
    const raw = segmentNotes(frames);
    const tuned = tuneNotes(raw);
    frames = [];
    if (tuned.length === 0) {
      say(text.noNotes);
      return;
    }
    const rhythm = transcribeRhythm(tuned, { ...(choice.bpm ? { bpm: choice.bpm } : {}), beats: choice.beats ?? 4, unit: choice.unit, perBeat: guessGrid(tuned, choice.bpm) });
    const found = choice.key === 'auto' ? guessKey(tuned) : undefined;
    const key = choice.key === 'auto' ? found : choice.key === 'none' ? undefined : choice.key;
    guessed = { bpm: rhythm.guessed.bpm, beats: rhythm.guessed.beats, key: choice.key === 'auto', keyUnclear: choice.key === 'auto' && !found };
    selectedStart = undefined;
    details.textContent = [
      `tempo ${rhythm.bpm} (${rhythm.guessed.bpm ? 'guessed' : 'fixed'}), ${rhythm.beats}/${rhythm.unit}, grid ${rhythm.perBeat}/beat`,
      'raw pitch (semitones), start-end (s), level -> written note',
      ...raw.map((n, i) => `${n.midi.toFixed(2)}  ${n.start.toFixed(2)}-${n.end.toFixed(2)}  ${n.level.toFixed(3)} -> ${(tuned[i] as { midi: number }).midi}`),
    ].join('\n');
    commit({ items: rhythm.items, bpm: rhythm.bpm, beats: rhythm.beats, perBeat: rhythm.perBeat, ...(choice.unit !== 4 ? { unit: choice.unit } : {}), ...(choice.free ? { free: true as const } : {}), ...(key ? { key } : {}) });
    view.scrollToStart();
  }

  // ---------------------------------------------------------------- the setup before recording
  const tempoInput = h('input', {
    type: 'number',
    min: '40',
    max: '200',
    inputmode: 'numeric',
    class: 'tempo-input',
    style: 'width:8rem',
    placeholder: text.auto,
    'aria-label': text.tempo,
    onchange: () => {
      const value = Math.round(Number(tempoInput.value));
      choice.bpm = tempoInput.value === '' || !(value >= 40 && value <= 200) ? undefined : value;
      if (choice.bpm !== undefined && melody) commit({ ...melody, bpm: choice.bpm });
      else updateSettings();
    },
  }) as HTMLInputElement;
  /** Two dropdowns for the time signature: the beats (or no measures) over the note value (2, 4 or 8). */
  function metrePicker(onPick: (pick: { free: boolean; beats: number; unit: 2 | 4 | 8 }) => void) {
    const top = h('select', { 'aria-label': text.beatsLabel }, option('none', text.noMeasures), ...Array.from({ length: 11 }, (_, i) => option(String(i + 2), String(i + 2)))) as HTMLSelectElement;
    const bottom = h('select', { 'aria-label': text.unitLabel }, option('2', '2'), option('4', '4'), option('8', '8')) as HTMLSelectElement;
    const read = (): void => {
      const unit = Number(bottom.value) as 2 | 4 | 8;
      // half-note metres stay small (2/2, 3/2, 4/2)
      Array.from(top.options).forEach((o) => (o.disabled = unit === 2 && Number(o.value) > 4));
      if (unit === 2 && Number(top.value) > 4) top.value = '4';
      bottom.disabled = top.value === 'none';
      onPick({ free: top.value === 'none', beats: top.value === 'none' ? 4 : Number(top.value), unit });
    };
    top.onchange = read;
    bottom.onchange = read;
    const show = (free: boolean, beats: number, unit: 2 | 4 | 8): void => {
      top.value = free ? 'none' : String(beats);
      bottom.value = String(unit);
      bottom.disabled = free;
      Array.from(top.options).forEach((o) => (o.disabled = unit === 2 && Number(o.value) > 4));
    };
    return { element: h('div', { class: 'row wide' }, top, h('span', {}, '/'), bottom), show };
  }
  const setupMetre = metrePicker((pick) => {
    choice.free = pick.free;
    choice.beats = pick.beats;
    choice.unit = pick.unit;
    if (!melody) return;
    const { free: _free, unit: _unit, ...rest } = melody;
    if (pick.free) return commit({ ...melody, free: true });
    // a /8 bar on a crotchet grid has half steps: the same melody goes on a grid of quavers
    const finer = pick.unit === 8 && melody.perBeat === 1;
    commit({ ...rest, ...(pick.unit !== 4 ? { unit: pick.unit as 2 | 8 } : {}), beats: pick.beats, ...(finer ? { items: regrid(melody.items, 1, 2), perBeat: 2 as const } : {}) });
  });
  const keyOptions = (auto: boolean): HTMLOptionElement[] => [
    ...(auto ? [option('auto', text.auto)] : []),
    option('none', text.noKey),
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].flatMap((pc) => (['major', 'minor'] as const).map((scale) => option(`${pc}:${scale}`, keyLabel({ tonic: pc, scale })))),
  ];
  const keySelect = h(
    'select',
    {
      onchange: () => {
        choice.key = keySelect.value === 'auto' ? 'auto' : (keyOfValue(keySelect.value) ?? 'none');
        if (!melody || choice.key === 'auto') return updateSettings();
        const { key: _old, ...rest } = melody;
        commit(choice.key === 'none' ? rest : { ...rest, key: choice.key });
      },
    },
    ...keyOptions(true),
  ) as HTMLSelectElement;
  const row = (label: string, control: HTMLElement) => h('label', { class: 'row wide stack' }, h('span', {}, label), control);
  /** The bin: forgets the recording, the melody and the choices made before recording. */
  function resetAll(): void {
    stopPlayback();
    player.stop();
    frames = [];
    guessed = undefined;
    selectedStart = undefined;
    details.textContent = '';
    choice.bpm = undefined;
    choice.beats = 4;
    choice.unit = 4;
    choice.free = true;
    choice.key = 'auto';
    commit(undefined);
    clearTranscribeWork(localStorage);
    updateSettings();
  }
  const recordCard = h('section', { class: 'card' }, h('div', { class: 'actions' }, recordButton), rollBox, timer);

  // ---------------------------------------------------------------- the settings, before and after recording
  const guessLine = h('p', { class: 'muted small', hidden: '' });
  const shiftSelect = h(
    'select',
    { onchange: () => (shiftSize = shiftSelect.value as typeof shiftSize), 'aria-label': text.shiftStep },
    option('crotchet', text.values[2] as string),
    option('quaver', text.values[3] as string),
    option('semiquaver', text.values[4] as string),
  ) as HTMLSelectElement;
  const shiftSteps = (): number | undefined => {
    if (!melody) return undefined;
    const steps = shiftSize === 'crotchet' ? melody.perBeat : shiftSize === 'quaver' ? melody.perBeat / 2 : melody.perBeat / 4;
    return Number.isInteger(steps) && steps >= 1 ? steps : undefined;
  };
  const shift = (direction: 1 | -1) => () => {
    const steps = shiftSteps();
    if (!melody || steps === undefined) return;
    selectedStart = undefined;
    commit(withItems(shiftItems(melody.items, direction * steps, melody.beats, melody.perBeat, melody.unit ?? 4)));
  };
  const shiftBack = h('button', { class: 'tool', 'aria-label': text.shiftBack, title: text.shiftBack, onclick: shift(-1) }, icon('arrowLeft'));
  const shiftForward = h('button', { class: 'tool', 'aria-label': text.shiftForward, title: text.shiftForward, onclick: shift(1) }, h('span', { style: 'display:inline-flex;transform:scaleX(-1)' }, icon('arrowLeft')));
  const shiftRow = h('div', { class: 'row wide' }, h('span', {}, text.shiftStep), shiftSelect);
  const settingsCard = h(
    'details',
    { class: 'card', open: '' },
    h('summary', {}, text.setup),
    row(text.tempo, tempoInput),
    row(text.metre, setupMetre.element),
    row(text.key, keySelect),
    shiftRow,
    guessLine,
  );

  function updateSettings(): void {
    for (const part of sheetParts) part.hidden = !melody;
    shiftRow.hidden = !melody;
    // with a melody the card shows the melody's own values (and a re-recording keeps them); without one, the choices
    tempoInput.value = choice.bpm === undefined ? '' : String(choice.bpm);
    tempoInput.placeholder = melody && choice.bpm === undefined ? `${text.auto} · ${melody.bpm}` : text.auto;
    if (melody) setupMetre.show(melody.free === true, melody.beats, melody.unit ?? 4);
    else setupMetre.show(choice.free, choice.beats ?? 4, choice.unit);
    const autoOption = keySelect.querySelector('option[value="auto"]') as HTMLOptionElement;
    autoOption.textContent = melody && choice.key === 'auto' ? `${text.auto}${melody.key ? ` · ${keyLabel(melody.key)}` : ''}` : text.auto;
    keySelect.value = choice.key === 'auto' ? 'auto' : keyValue(choice.key === 'none' ? undefined : choice.key);
    guessLine.hidden = true;
    if (!melody) return;
    const names: string[] = [];
    if (guessed?.bpm) names.push(text.guessedNames.bpm);
    if (guessed?.beats) names.push(text.guessedNames.beats);
    if (guessed?.key && !guessed.keyUnclear) names.push(text.guessedNames.key);
    guessLine.textContent = [names.length > 0 ? `${text.guessed} ${names.join(', ')}.` : '', guessed?.keyUnclear ? text.keyUnclear : '', melody.items.some((item) => item.uncertain) ? text.uncertainLegend : '']
      .filter(Boolean)
      .join(' ');
    guessLine.hidden = guessLine.textContent === '';
    const steps = shiftSteps();
    shiftBack.disabled = shiftForward.disabled = steps === undefined;
  }

  // ---------------------------------------------------------------- the tools
  const iconTool = (name: IconName, label: string, action: () => void) => h('button', { class: 'tool', 'aria-label': label, title: label, onclick: action }, icon(name));
  const selectedNote = (): { index: number; item: GridItem } | undefined => {
    const index = itemIndex();
    const item = index >= 0 ? melody?.items[index] : undefined;
    return item && item.midi !== undefined ? { index, item } : undefined;
  };
  const edit = (change: (index: number, item: GridItem, midiNumber: number) => number): (() => void) => () => {
    const found = selectedNote();
    if (!melody || !found) return;
    const next = change(found.index, found.item, found.item.midi as number);
    commit(withItems(setPitch(melody.items, found.index, next)));
    preview(next);
  };
  /** The pitch one step up or down the scale, spelled as the key spells it. */
  const stepOf = (delta: 1 | -1) => (_i: number, _item: GridItem, m: number): number => {
    const tonality = melody?.key ? tonalityOf(melody.key) : undefined;
    const spelled = spellMidi(m, tonality);
    return midi(spellIn(tonalityOf(melody?.key), spelled.octave * 7 + spelled.step + delta));
  };
  const spelledAlter = (m: number): number => spellMidi(m, melody?.key ? tonalityOf(melody.key) : undefined).alter;
  const up = iconTool('arrowUp', it.exercise.tools.up, edit(stepOf(1)));
  const down = iconTool('arrowDown', it.exercise.tools.down, edit(stepOf(-1)));
  const sharp = iconTool('sharp', it.exercise.tools.sharp, edit((_i, _item, m) => m + 1));
  const flat = iconTool('flat', it.exercise.tools.flat, edit((_i, _item, m) => m - 1));
  const natural = iconTool('natural', it.exercise.tools.natural, edit((_i, _item, m) => m - spelledAlter(m)));
  const restButton = iconTool('restCrotchet', text.rest, () => {
    const index = itemIndex();
    if (melody && index >= 0) commit(withItems(toRest(melody.items, index)));
  });
  const undoButton = iconTool('undo', it.exercise.tools.undo, () => goTo(undo(history, melody)));
  const redoButton = iconTool('redo', it.exercise.tools.redo, () => goTo(redo(history, melody)));
  function goTo(step: { history: History<Melody | undefined>; state: Melody | undefined } | undefined): void {
    if (!step) return;
    history = step.history;
    melody = step.state;
    selectedStart = undefined;
    say();
    redraw();
  }
  const VALUE_ICONS: readonly IconName[] = ['semibreve', 'noteMinim', 'noteCrotchet', 'noteQuaver', 'noteQuaver'];
  const valueButtons = text.values.map((name, index) =>
    h(
      'button',
      {
        class: 'tool value',
        'aria-label': name,
        title: name,
        onclick: () => {
          noteIndex = index;
          const at = itemIndex();
          const steps = melody ? stepsOf(index, melody.perBeat, dotted) : 0;
          if (melody && at >= 0 && Number.isInteger(steps) && steps >= 1) commit(withItems(setLength(melody.items, at, steps)));
          else updateControls();
        },
      },
      icon(VALUE_ICONS[index] as IconName),
    ),
  );
  const dotButton = h('button', { class: 'tool', 'aria-label': text.dot, title: text.dot, onclick: () => { dotted = !dotted; updateControls(); } }, '·');
  const valueRow = h('div', { class: 'values', role: 'group', 'aria-label': it.exercise.value }, ...valueButtons, dotButton);

  function updateControls(): void {
    const has = melody !== undefined;
    const note = selectedNote();
    for (const button of [up, down, sharp, flat, natural]) button.disabled = !note;
    restButton.disabled = itemIndex() < 0;
    undoButton.disabled = !canUndo(history);
    redoButton.disabled = !canRedo(history);
    dotButton.classList.toggle('active', dotted);
    valueButtons.forEach((button, index) => {
      const steps = melody ? stepsOf(index, melody.perBeat, dotted) : 0;
      (button as HTMLButtonElement).disabled = !has || !Number.isInteger(steps) || steps < 1;
      button.classList.toggle('active', noteIndex === index);
    });
    const status = player.state();
    playAll.disabled = !has || status === 'playing';
    pauseButton.disabled = status !== 'playing';
    stopButton.disabled = status === 'stopped';
    saveButton.disabled = !has;
  }

  // ---------------------------------------------------------------- listening
  function play(): void {
    if (!melody) return;
    const { laid } = notationOf(melody);
    const notes = tempered(context, toSeconds(playbackEvents([laid.voice]), melody.bpm), tonalityOf(melody.key));
    player.play({ mode: 'all', notes, sequences: [laid.voice], tempo: melody.bpm }, context.settings().sound);
  }
  const playAll = transportButton('play', it.exercise.play, play);
  const pauseButton = transportButton('pause', it.exercise.pause, () => player.pause());
  const stopButton = transportButton('stop', it.exercise.stop, () => player.stop());

  // ---------------------------------------------------------------- tapping the staff
  view.element.addEventListener('click', (event) => {
    const geometry = view.geometry();
    const svg = view.element.querySelector('svg');
    if (!geometry || !svg || !melody) return;
    const box = svg.getBoundingClientRect();
    const x = ((event.clientX - box.left) * geometry.width) / box.width;
    const y = ((event.clientY - box.top) * geometry.height) / box.height;
    const hit = hitTest(geometry, 0, x, y);
    const { laid } = notationOf(melody);
    const piece = hit ? laid.pieces[hit.eventIndex] : undefined;
    const index = piece ? piece.item : -1;
    const item = melody.items[index];
    if (!hit || !piece || !item) {
      selectedStart = undefined;
      updateOverlay();
      updateControls();
      return;
    }
    selectedStart = item.start;
    const tapped = midi(spellIn(tonalityOf(melody.key), hit.diatonic));
    if (item.midi === tapped) {
      updateOverlay();
      updateControls();
      preview(tapped);
      return;
    }
    if (item.midi === undefined) {
      const steps = stepsOf(noteIndex, melody.perBeat, dotted);
      commit(withItems(writeNote(melody.items, index, tapped, Number.isInteger(steps) && steps >= 1 ? steps : melody.perBeat)));
    } else commit(withItems(setPitch(melody.items, index, tapped)));
    preview(tapped);
  });

  // ---------------------------------------------------------------- the notepad
  const nameInput = h('input', { style: 'flex:1;min-width:0', type: 'text', maxlength: '40', placeholder: text.namePlaceholder, 'aria-label': text.namePlaceholder }) as HTMLInputElement;
  const saveButton = h('button', { style: 'flex:none', class: 'chip', onclick: () => saveCurrent() }, text.save) as HTMLButtonElement;
  const notepadList = h('div', { class: 'notepad' });
  function saveCurrent(): void {
    if (!melody) return;
    const name = freeName(notepad, nameInput.value, text.fallbackName);
    notepad = [{ id: `${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`, name, date: new Date().toISOString(), melody }, ...notepad];
    saveNotepad(localStorage, notepad);
    nameInput.value = '';
    say(text.saved);
    drawNotepad();
  }
  function drawNotepad(): void {
    notepadList.replaceChildren(
      ...(notepad.length === 0
        ? [h('p', { class: 'muted small' }, text.emptyNotepad)]
        : notepad.map((entry) =>
            h(
              'div',
              { class: 'row wide' },
              h('span', {}, `${entry.name} · ${new Date(entry.date).toLocaleDateString(language)}`),
              h('button', { class: 'chip', onclick: () => { selectedStart = undefined; guessed = undefined; commit(entry.melody); view.scrollToStart(); } }, text.open),
              h(
                'button',
                {
                  class: 'chip',
                  onclick: () => {
                    if (armedDelete !== entry.id) {
                      armedDelete = entry.id;
                      drawNotepad();
                      return;
                    }
                    notepad = notepad.filter((other) => other.id !== entry.id);
                    armedDelete = undefined;
                    saveNotepad(localStorage, notepad);
                    drawNotepad();
                  },
                },
                armedDelete === entry.id ? text.removeAgain : text.remove,
              ),
            ),
          )),
    );
  }

  // ---------------------------------------------------------------- the page
  const stopWhenHidden = (): void => {
    if (document.hidden && microphone) finish();
  };
  document.addEventListener('visibilitychange', stopWhenHidden);
  const sheetCard = h('section', { class: 'card' }, sheet);
  const toolsCard = h('section', { class: 'card' }, h('div', { class: 'tools' }, up, down, sharp, natural, flat, restButton, undoButton, redoButton, shiftBack, shiftForward), valueRow);
  const playRow = h('div', { class: 'play-row' }, h('div', { class: 'chips play' }, playAll, pauseButton, stopButton));
  const saveCard = h('section', { class: 'card' }, h('div', { class: 'row wide', style: 'display:flex;gap:0.5rem;align-items:stretch' }, nameInput, saveButton));
  sheetParts.push(sheetCard, toolsCard, playRow, saveCard);
  const leave = (): void => {
    stopPlayback();
    player.stop();
    if (microphone) {
      microphone.stop();
      microphone = undefined;
      void resetAudio();
    }
    document.removeEventListener('visibilitychange', stopWhenHidden);
    context.back();
  };

  drawNotepad();
  redraw();
  const page = h(
    'main',
    { class: 'screen' },
    h(
      'header',
      { class: 'bar' },
      h('button', { class: 'back', onclick: leave }, icon('arrowLeft')),
      h('h1', {}, text.title),
      h('button', { class: 'back print-btn', 'aria-label': text.reset, title: text.reset, onclick: resetAll }, icon('trash')),
      h('button', { class: 'back print-btn', 'aria-label': it.exercise.savePdf, title: it.exercise.savePdf, onclick: () => { const model = view.model(); if (model) void printSheet({ title: text.title, lines: [], model }); } }, icon('print')),
    ),
    h(
      'div',
      { class: 'exercise-page' },
      h('div', { class: 'exercise-body' },
        h('p', { class: 'muted' }, text.hint),
        settingsCard,
        recordCard,
        message,
        h('details', { class: 'card' }, h('summary', {}, text.details), details),
        sheetCard,
        toolsCard,
        playRow,
        saveCard,
        h('section', { class: 'card' }, h('h2', {}, text.notepad), notepadList),
      ),
    ),
  );
  return page;
};
