/**
 * "Trascrivi una melodia" (design: docs/transcription-design.md): the user sings or plays one voice, the app writes it on a staff,
 * and the melody can then be edited, played, saved as PDF and kept in a notepad. The pure work (frames, notes, key, tempo,
 * rhythm, layout) is in `core/transcribe`; this file connects it to the microphone and the page.
 */
import { midi, playbackEvents, scalePitchClasses, toSeconds, type Pitch } from '../../core';
import {
  createAnalyser,
  FRAMES_PER_SECOND,
  hearNotes,
  KEY_SCALES,
  regrid,
  setLength,
  setPitch,
  shiftItems,
  spellMidi,
  toRest,
  transcribeRhythm,
  writeNote,
  type Analyser,
  type Frame,
  type GridItem,
  type GuessedKey,
  type Melody,
  type PerBeat,
  addBar,
  barCount,
  removeBar,
  MAX_BARS,
  type MetreUnit,
} from '../../core/transcribe';
import { playNotes, resetAudio, stopPlayback } from '../audio';
import type { Screen } from '../context';
import { h } from '../dom';
import { createFocusMemory } from '../editor/focus';
import { canRedo, canUndo, emptyHistory, record, redo, undo, type History } from '../editor/history';
import { hitTest, locateCell } from '../editor/hit';
import { spellIn } from '../editor/model';
import { icon, type IconName } from '../icons';
import { startRecorder, type Microphone, type MicrophoneError } from '../microphone';
import { markKey } from '../notation/render';
import { createNotationView } from '../notation/view';
import { createPlayer, transportButton } from '../player';
import { printSheet } from '../printSheet';
import { it, language } from '../strings.it';
import { tempered } from '../temper';
import { notationOf, tonalityOf, tonicOfClass } from '../transcribeModel';
import { freeName, loadNotepad, loadTranscribeWork, saveNotepad, saveTranscribeWork, type NoteEntry } from '../transcribeStore';

const text = it.transcribe;
/** Recording stops by itself after this many seconds without a note, and at this length. */
const SILENCE_STOP = 3;
const MAX_SECONDS = 60;
const PREVIEW_SECONDS = 0.7;
/** The piano roll shows this many seconds. */
const ROLL_SECONDS = 8;
const MAX_RESTARTS = 3;
/** While listening: a sound counts when its pitch is this clear and its level at least this share of the loudest so far. */
const CLEAR_DOUBT = 0.35;
const SOUND_SHARE = 0.05;
/** The silence that ends the recording counts only after this much singing (seconds). */
const SINGING_FIRST = 0.5;

const option = (value: string, label: string): HTMLOptionElement => h('option', { value }, label);
const KEY_NAMES: readonly string[] = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const SOLFEGE: readonly string[] = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];

/** The name of a tonic in the language of the app (Do Re Mi in Italian, C D E in English). */
function tonicLabel(pc: number): string {
  const tonic = tonicOfClass(pc);
  void tonic;
  return (it.exercise.tonicLetters[0] === 'Do' ? SOLFEGE : KEY_NAMES)[pc] as string;
}

const SCALE_NAMES: Readonly<Record<GuessedKey['scale'], string>> = {
  major: it.exercise.modes.ionian,
  minor: it.exercise.modes.aeolian,
  dorian: it.exercise.modes.dorian,
  phrygian: it.exercise.modes.phrygian,
  lydian: it.exercise.modes.lydian,
  mixolydian: it.exercise.modes.mixolydian,
};
const keyLabel = (key: GuessedKey): string => `${tonicLabel(key.tonic)} ${SCALE_NAMES[key.scale]}`;
/** A scale on a tonic is offered only when its signature needs no double accidental. */
function scaleFits(tonic: number, scale: GuessedKey['scale']): boolean {
  try {
    return scalePitchClasses(tonalityOf({ tonic, scale })).every((p) => Math.abs(p.alter) <= 1);
  } catch {
    return false;
  }
}

/** An empty bar of rests: the page always has a sheet to write on, so the tool works as a plain melody editor without a recording. */
const blankMelody = (): Melody => ({ items: [{ start: 0, length: 8 }], bpm: 90, beats: 4, perBeat: 2, free: true });
const hasNotes = (melody: Melody | undefined): boolean => melody?.items.some((item) => item.midi !== undefined) === true;

export const transcribeScreen: Screen = (context) => {
  let melody: Melody | undefined = loadTranscribeWork(localStorage) ?? blankMelody();
  let history: History<Melody | undefined> = emptyHistory();
  /** The start (in steps) of the selected note or rest. */
  let selectedStart: number | undefined;
  const focus = createFocusMemory<Melody, number>();
  let guessed: { bpm: boolean; key: boolean; keyUnclear: boolean } | undefined;
  let notepad: NoteEntry[] = loadNotepad(localStorage);
  let armedDelete: string | undefined;

  // what the user fixed before recording
  const choice: { bpm: number | undefined; beats: number | undefined; unit: 2 | 4 | 8; free: boolean; key: 'auto' | 'none' | GuessedKey} = { bpm: undefined, beats: 4, unit: 4, free: true, key: 'auto' };
  let noteIndex = 2; // the value of the next note written on a rest: index in `text.values`
  let dotted = false;
  let shiftSize: 'crotchet' | 'quaver' | 'semiquaver' = 'crotchet';
  let removeBarButton: HTMLButtonElement | undefined;
  let addBarButton: HTMLButtonElement | undefined;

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

  function commit(next: Melody | undefined, before: number | undefined = selectedStart): void {
    if (next === melody) return;
    focus.remember(melody, before);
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
  let loudest = 0;
  /** Seconds: the last sound with a pitch, and how much of it there has been. */
  let lastVoiced = 0;
  let sung = 0;
  let restarts = 0;
  /** When the input went dead (page time), to leave its silence in the recording. */
  let lostAt: number | undefined;
  const roll = h('canvas', { class: 'roll', height: '120' }) as HTMLCanvasElement;
  const rollBox = h('div', { class: 'roll-box', hidden: '' }, roll);
  const timer = h('p', { class: 'muted small' });
  const recordButton = h('button', { class: 'primary big', onclick: () => (microphone ? finish() : void startRecording()) }, text.record);

  /** The pitch shown while listening: the most believable of the moment (the notes are decided at the end, on the whole recording). */
  const heardIn = (frame: Frame): number | undefined => {
    if (frame.level < loudest * SOUND_SHARE) return undefined;
    const least = Math.min(...frame.candidates.map((c) => c.doubt));
    if (!(least < CLEAR_DOUBT)) return undefined;
    return Math.max(...frame.candidates.filter((c) => c.doubt <= least + 0.05).map((c) => c.midi));
  };

  function drawRoll(now: number): void {
    const width = Math.max(200, Math.floor(roll.clientWidth || 300));
    if (roll.width !== width) roll.width = width;
    const ctx = roll.getContext('2d');
    if (!ctx) return;
    const style = getComputedStyle(roll);
    ctx.clearRect(0, 0, roll.width, roll.height);
    const from = now - ROLL_SECONDS;
    const visible = frames
      .slice(-ROLL_SECONDS * FRAMES_PER_SECOND)
      .map((frame) => ({ time: frame.time, midi: heardIn(frame) }))
      .filter((dot): dot is { time: number; midi: number } => dot.midi !== undefined);
    const pitches = visible.map((dot) => dot.midi);
    const low = Math.min(...pitches, 55) - 2;
    const high = Math.max(...pitches, 72) + 2;
    ctx.fillStyle = style.getPropertyValue('--accent').trim() || style.color;
    for (const dot of visible) {
      const x = ((dot.time - from) / ROLL_SECONDS) * roll.width;
      const y = roll.height - (((dot.midi - low) / (high - low)) * (roll.height - 8) + 4);
      ctx.fillRect(x, y - 2, 2, 4);
    }
  }

  async function startRecording(resume = false): Promise<void> {
    stopPlayback();
    player.stop();
    say();
    if (!resume) {
      // a new recording over a melody starts from scratch: everything is guessed again (the choices only last until the first melody)
      if (hasNotes(melody)) {
        choice.bpm = undefined;
        choice.beats = 4;
        choice.unit = 4;
        choice.free = true;
        choice.key = 'auto';
        updateSettings();
      }
      frames = [];
      loudest = 0;
      lastVoiced = 0;
      sung = 0;
      restarts = 0;
      lostAt = undefined;
    }
    recordButton.disabled = true;
    try {
      let analyser: Analyser | undefined;
      let offset = 0;
      microphone = await startRecorder(
        (samples, sampleRate) => {
          if (!analyser) {
            analyser = createAnalyser(sampleRate, context.settings().tuning);
            if (lostAt !== undefined) {
              // the input was away for a moment: that time is a silence
              const missing = Math.round(((performance.now() - lostAt) / 1000) * FRAMES_PER_SECOND);
              for (let i = 0; i < missing; i++) frames.push({ time: ((frames[frames.length - 1]?.time ?? 0) + 1 / FRAMES_PER_SECOND), level: 0, candidates: [] });
              lostAt = undefined;
            }
            offset = frames[frames.length - 1]?.time ?? 0;
          }
          for (const heard of analyser.push(samples)) {
            const frame = { ...heard, time: offset + heard.time };
            frames.push(frame);
            loudest = Math.max(loudest, frame.level);
            if (heardIn(frame) !== undefined) {
              lastVoiced = frame.time;
              sung += 1 / FRAMES_PER_SECOND;
              restarts = 0;
            }
          }
          const now = frames[frames.length - 1]?.time ?? 0;
          drawRoll(now);
          timer.textContent = `${Math.floor(now)} ${text.seconds} / ${MAX_SECONDS} ${text.seconds}`;
          if ((sung >= SINGING_FIRST && now - lastVoiced >= SILENCE_STOP) || now >= MAX_SECONDS) finish();
        },
        () => {
          // the phone silenced the input: open it again a few times, keeping what was heard
          microphone?.stop();
          microphone = undefined;
          lostAt = performance.now();
          if (restarts < MAX_RESTARTS) {
            restarts++;
            void startRecording(true);
          } else {
            endListening();
            say(text.stalled);
          }
        },
      );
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
    endListening();
  }
  function endListening(): void {
    void resetAudio(); // the phone's audio goes back to normal after the microphone
    recordButton.textContent = text.record;
    recordButton.disabled = true;
    rollBox.hidden = true;
    timer.textContent = text.writing;
    // the page shows that it is working before the work (a second or two on a phone) starts
    setTimeout(() => {
      try {
        transcribe();
      } finally {
        timer.textContent = '';
        recordButton.disabled = false;
      }
    }, 50);
  }

  const sheetParts: HTMLElement[] = [];
  const details = h('pre', { class: 'muted', style: 'white-space:pre-wrap;font-size:0.75rem;user-select:text' });

  function transcribe(): void {
    const { notes, key: found } = hearNotes(frames, typeof choice.key === 'object' ? choice.key : undefined);
    const pitched = frames.filter((frame) => heardIn(frame) !== undefined).length;
    const doubts = frames.filter((frame) => heardIn(frame) !== undefined).map((frame) => Math.min(...frame.candidates.map((c) => c.doubt)));
    const audio = `frames ${frames.length}: with a clear pitch ${pitched}; max level ${loudest.toFixed(4)}; mean doubt ${(doubts.reduce((a, b) => a + b, 0) / Math.max(1, doubts.length)).toFixed(3)}`;
    frames = [];
    if (notes.length === 0) {
      say(text.noNotes);
      return;
    }
    const rhythm = transcribeRhythm(notes, { ...(choice.bpm ? { bpm: choice.bpm } : {}), beats: choice.beats ?? 4, unit: choice.unit });
    const key = choice.key === 'none' ? undefined : found;
    guessed = { bpm: rhythm.guessed.bpm, key: choice.key === 'auto', keyUnclear: choice.key === 'auto' && !found };
    selectedStart = undefined;
    details.textContent = [
      audio,
      `tempo ${rhythm.bpm} (${rhythm.guessed.bpm ? 'guessed' : 'fixed'}), ${rhythm.beats}/${rhythm.unit}, grid ${rhythm.perBeat}/beat`,
      'raw pitch (semitones), start-end (s), level -> written note',
      ...notes.map((n) => `${n.heard.toFixed(2)}  ${n.start.toFixed(2)}-${n.end.toFixed(2)}  ${n.level.toFixed(4)} -> ${n.midi}`),
    ].join('\n');
    commit({ items: rhythm.items, bpm: rhythm.bpm, beats: rhythm.beats, perBeat: rhythm.perBeat, ...(choice.unit !== 4 ? { unit: choice.unit } : {}), ...(choice.free ? { free: true as const } : {}), ...(key ? { key } : {}) });
    view.scrollToStart();
  }

  // ---------------------------------------------------------------- the setup before recording
  /** The tempo shown: the melody's own after a recording (so it can be changed), else the choice made (empty = Auto). */
  const shownTempo = (): number | undefined => (hasNotes(melody) && melody ? melody.bpm : choice.bpm);
  const setTempo = (value: number | undefined): void => {
    choice.bpm = value === undefined ? undefined : Math.min(200, Math.max(40, Math.round(value)));
    if (choice.bpm !== undefined && hasNotes(melody) && melody) commit({ ...melody, bpm: choice.bpm });
    else updateSettings();
  };
  const tempoInput = h('input', {
    type: 'number',
    min: '40',
    max: '200',
    inputmode: 'numeric',
    class: 'tempo-input',
    placeholder: 'Auto',
    'aria-label': text.tempo,
    onchange: () => setTempo(tempoInput.value === '' || !Number.isFinite(Number(tempoInput.value)) ? undefined : Number(tempoInput.value)),
  }) as HTMLInputElement;
  const tempoStep = (delta: number) => () => setTempo((shownTempo() ?? 90) + delta);
  const tempoControl = h(
    'div',
    { class: 'tempo' },
    h('button', { class: 'tool', type: 'button', 'aria-label': it.tempo.slower, onclick: tempoStep(-1) }, '−'),
    tempoInput,
    h('button', { class: 'tool', type: 'button', 'aria-label': it.tempo.faster, onclick: tempoStep(1) }, '+'),
  );
  /** Two dropdowns for the time signature: the beats (or no measures) over the note value (2, 4 or 8). */
  function metrePicker(onPick: (pick: { free: boolean; beats: number; unit: 2 | 4 | 8 }) => void) {
    const top = h('select', { 'aria-label': text.beatsLabel, style: 'flex:1;min-width:0' }, option('none', text.noMeasures), ...Array.from({ length: 11 }, (_, i) => option(String(i + 2), String(i + 2)))) as HTMLSelectElement;
    const bottom = h('select', { 'aria-label': text.unitLabel, style: 'flex:1;min-width:0' }, option('2', '2'), option('4', '4'), option('8', '8')) as HTMLSelectElement;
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
    return { element: h('div', { class: 'row wide', style: 'display:flex;flex-wrap:nowrap;align-items:center;gap:0.5rem;min-width:0' }, top, h('span', {}, '/'), bottom), show };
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
  /** The tonality: a mode dropdown (Auto, no key signature, then the scales) and a tonic dropdown, enabled once a scale is chosen. */
  const modeSelect = h(
    'select',
    { 'aria-label': text.key, onchange: () => pickKey() },
    option('auto', text.auto),
    option('none', text.noKey),
    ...KEY_SCALES.map((scale) => option(scale, SCALE_NAMES[scale])),
  ) as HTMLSelectElement;
  const tonicSelect = h(
    'select',
    { 'aria-label': it.exercise.tonic, onchange: () => pickKey() },
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((pc) => option(String(pc), tonicLabel(pc))),
  ) as HTMLSelectElement;
  function pickKey(): void {
    const scale = modeSelect.value;
    if (scale === 'auto' || scale === 'none') choice.key = scale;
    else {
      const tonic = Number(tonicSelect.value);
      choice.key = { tonic, scale: scale as GuessedKey['scale'] };
    }
    if (!melody || choice.key === 'auto') return updateSettings();
    const { key: _old, ...rest } = melody;
    commit(choice.key === 'none' ? rest : { ...rest, key: choice.key });
  }
  const keyControl = h('div', { class: 'row wide', style: 'display:flex;flex-wrap:nowrap;align-items:center;gap:0.5rem;min-width:0' }, modeSelect, tonicSelect);
  modeSelect.style.cssText = tonicSelect.style.cssText = 'flex:1;min-width:0';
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
    commit(blankMelody());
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
    row(text.tempo, tempoControl),
    row(text.metre, setupMetre.element),
    row(text.key, keyControl),
    shiftRow,
    guessLine,
  );

  function updateSettings(): void {
    for (const part of sheetParts) part.hidden = !melody;
    shiftRow.hidden = !melody;
    // with a melody the card shows the melody's own values (and a re-recording keeps them); without one, the choices
    const tempo = shownTempo();
    tempoInput.value = tempo === undefined ? '' : String(tempo);
    if (melody) setupMetre.show(melody.free === true, melody.beats, melody.unit ?? 4);
    else setupMetre.show(choice.free, choice.beats ?? 4, choice.unit);
    const withNotes = hasNotes(melody) && melody;
    const shownKey = choice.key === 'auto' ? (withNotes ? withNotes.key : undefined) : choice.key === 'none' ? undefined : choice.key;
    const autoOption = modeSelect.querySelector('option[value="auto"]') as HTMLOptionElement;
    autoOption.textContent = withNotes && choice.key === 'auto' ? `${text.auto}${withNotes.key ? ` · ${keyLabel(withNotes.key)}` : ''}` : text.auto;
    modeSelect.value = choice.key === 'auto' || choice.key === 'none' ? choice.key : choice.key.scale;
    if (shownKey) tonicSelect.value = String(shownKey.tonic);
    const scale = shownKey?.scale ?? (choice.key !== 'auto' && choice.key !== 'none' ? choice.key.scale : undefined);
    Array.from(tonicSelect.options).forEach((o) => (o.disabled = scale !== undefined && !scaleFits(Number(o.value), scale)));
    tonicSelect.disabled = choice.key === 'auto' || choice.key === 'none';
    guessLine.hidden = true;
    if (!melody) return;
    const names: string[] = [];
    if (guessed?.bpm) names.push(text.guessedNames.bpm);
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
  // the eraser leaves the focus on the note before, so that the melody can be deleted going backwards (the rest button does not)
  const eraseButton = iconTool('clear', it.exercise.tools.clear, () => {
    const index = itemIndex();
    if (!melody || index < 0) return;
    const before = selectedStart;
    selectedStart = melody.items.slice(0, index).filter((item) => item.midi !== undefined).at(-1)?.start ?? before;
    commit(withItems(toRest(melody.items, index)), before);
  });
  const undoButton = iconTool('undo', it.exercise.tools.undo, () => goTo(undo(history, melody)));
  const redoButton = iconTool('redo', it.exercise.tools.redo, () => goTo(redo(history, melody)));
  function goTo(step: { history: History<Melody | undefined>; state: Melody | undefined } | undefined): void {
    if (!step) return;
    focus.remember(melody, selectedStart);
    selectedStart = focus.recall(step.state) ?? selectedStart;
    history = step.history;
    melody = step.state;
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
    const has = hasNotes(melody);
    const note = selectedNote();
    for (const button of [up, down, sharp, flat, natural]) button.disabled = !note;
    restButton.disabled = eraseButton.disabled = itemIndex() < 0;
    undoButton.disabled = !canUndo(history);
    redoButton.disabled = !canRedo(history);
    dotButton.classList.toggle('active', dotted);
    valueButtons.forEach((button, index) => {
      const steps = melody ? stepsOf(index, melody.perBeat, dotted) : 0;
      (button as HTMLButtonElement).disabled = melody === undefined || !Number.isInteger(steps) || steps < 1;
      button.classList.toggle('active', noteIndex === index);
    });
    const status = player.state();
    playAll.disabled = !has || status === 'playing';
    pauseButton.disabled = status !== 'playing';
    stopButton.disabled = status === 'stopped';
    saveButton.disabled = !has;
    const bars = melody ? barCount(melody.items, melody.beats, melody.perBeat, melody.unit ?? 4) : 0;
    if (removeBarButton) removeBarButton.disabled = bars <= 1;
    if (addBarButton) addBarButton.disabled = bars === 0 || bars >= MAX_BARS;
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
    const before = selectedStart;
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
      commit(withItems(writeNote(melody.items, index, tapped, Number.isInteger(steps) && steps >= 1 ? steps : melody.perBeat)), before);
    } else commit(withItems(setPitch(melody.items, index, tapped)), before);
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
  const changeBars = (change: (items: readonly GridItem[], beats: number, perBeat: PerBeat, unit: MetreUnit) => GridItem[]) => () => {
    if (!melody) return;
    selectedStart = undefined;
    commit(withItems(change(melody.items, melody.beats, melody.perBeat, melody.unit ?? 4)));
  };
  const barButton = (label: string, sign: string, action: () => void) => h('button', { class: 'tool', type: 'button', 'aria-label': label, title: label, onclick: action }, sign);
  removeBarButton = barButton(text.removeBar, '−', changeBars(removeBar)) as HTMLButtonElement;
  addBarButton = barButton(text.addBar, '+', changeBars(addBar)) as HTMLButtonElement;
  const sheetCard = h('section', { class: 'card' }, h('div', { class: 'sheet-bars' }, removeBarButton, addBarButton), sheet);
  const toolsCard = h('section', { class: 'card' }, h('div', { class: 'tools' }, up, down, sharp, natural, flat, restButton, eraseButton, undoButton, redoButton), valueRow, h('div', { class: 'tools shift-tools' }, shiftBack, shiftForward));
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
