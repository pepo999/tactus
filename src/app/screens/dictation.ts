/**
 * Melodic dictation: the app plays a melody and the user writes it on a staff. The first note is given (a
 * reference, for ears without absolute pitch) and so are the bars and the note values: every other note is an
 * empty cell of the right value, to be filled with its pitch. "Verifica" is enabled when all are filled.
 * The editing is the one of the counterpoint editor (`editor/model.ts`), used with a single written voice.
 */
import { cantusFirmus, diatonicIndex, duration, exercise, midi, note, toSeconds, type Pitch, type Tonality } from '../../core';
import { FAMOUS_MELODIES, UNITS_PER_SEMIBREVE, checkDictation, famousMelody, generateMelody, melodyEvents, melodyWithContext, sequenceEvents, suggestedTempo, type Melody } from '../../ear';
import type { Screen } from '../context';
import { h } from '../dom';
import { icon, type IconName } from '../icons';
import { createFocusMemory, previousUsable } from '../editor/focus';
import { canRedo, canUndo, emptyHistory, record, redo, undo, type History } from '../editor/history';
import { clefTapped, hitTest, locateCell } from '../editor/hit';
import {
  cellAt,
  clearCell,
  createEditor,
  placeNote,
  refOfEventIndex,
  eventIndexOf,
  setAccidental,
  shiftNote,
  type Cell,
  type CellRef,
  type EditorState,
} from '../editor/model';
import { buildNotation, type Clef } from '../notation/model';
import { markKey } from '../notation/render';
import { createNotationView } from '../notation/view';
import { playNotes, stopPlayback } from '../audio';
import { fingerprintOf, recordFirstCheck } from '../progressStore';
import { createPlayer, transportButton } from '../player';
import { createVeil, solutionColor } from '../solutionVeil';
import { tempoControl } from '../tempoControl';
import { it, localAuthor, localLocation } from '../strings.it';
import { tempered } from '../temper';
import { MODE_CHOICES, randomChoice, samePitchClass, tonalityOf, tonicsFor, type ModeChoice } from '../tonalityChoice';
import { createCheckBar, missingText, showResult } from '../checkBar';
import { pageButtons } from '../pageButtons';

const PREVIEW_SECONDS = 0.7;
const TONIC_NAMES = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'] as const;

const tonicName = (tonic: { step: number; alter: number }): string => `${TONIC_NAMES[tonic.step]}${tonic.alter === 1 ? '♯' : tonic.alter === -1 ? '♭' : ''}`;

/** The empty answer: the bars and note values of the melody, the first note written. */
function answerFor(melody: Melody, tonality: Tonality): EditorState {
  const bars = melody.rhythm.length;
  const cantus = exercise({
    tonality,
    voices: [cantusFirmus(Array.from({ length: bars }, () => note(melody.pitches[0] as Pitch, duration(1, 1))))],
    source: melody.source,
  });
  const base = createEditor(cantus, 1, 'above'); // one written voice, on the treble staff
  const tracks = base.tracks.map(() =>
    melody.rhythm.map((bar): Cell[] => bar.map((units) => ({ duration: duration(units, UNITS_PER_SEMIBREVE), content: { kind: 'empty' } }))),
  );
  const empty: EditorState = { ...base, tracks };
  const first = refOfEventIndex(empty, 0, 0);
  if (!first) return empty;
  const given = melody.pitches[0] as Pitch;
  const placed = placeNote(empty, first, diatonicIndex(given));
  const written = cellAt(placed, first)?.content;
  return written?.kind === 'note' && written.pitch.alter !== given.alter
    ? setAccidental(placed, first, given.alter === 1 ? 'sharp' : given.alter === -1 ? 'flat' : 'natural')
    : placed;
}

export const dictationScreen: Screen = (context) => {
  /** Whether a note sounds when it is written (off by default: the ear has to do the work). */
  let soundOnWrite = false;
  /** True once a note written in this melody has sounded ("Suono mentre scrivo"): it makes the dictation too easy, so its result is not recorded in the progress. */
  let assisted = false;
  /** "Ascolta le mie note" (the written notes played back) is off by default, as it makes the dictation too easy; once played, the result is not recorded, like the sound while writing. */
  let listenMineOn = false;
  /** Whether the tonic chord is played before the melody (off by default). */
  let startingChord = false;
  /** Id of the famous melody being used, or undefined for a generated one. */
  let famousId: string | undefined;
  /** 'given': the key signature is shown; 'write': the staff has none and the user puts every accidental. */
  let signature: 'given' | 'write' = 'given';
  const staffTonality = (): Tonality => (signature === 'write' ? tonalityOf('ionian', { step: 0, alter: 0 }) : melody.tonality);
  let setup = randomChoice(Math.floor(Math.random() * 1_000_000_000));
  let melody: Melody;
  let state: EditorState;
  let hist: History<EditorState> = emptyHistory();
  let selected: CellRef | undefined;
  const focus = createFocusMemory<EditorState, CellRef>();
  let result: ReturnType<typeof checkDictation> | undefined;
  let plays = 0;
  let playing = false;
  /** History length just after the answer was shown: while it is at least this long the work is not the user's. */
  let revealedDepth: number | undefined;
  /** The clef of the staff; a tap on it swaps it (only the drawing changes). A new melody starts again in treble. */
  let clef: Clef = 'treble';
  const revealedOn = (): boolean => revealedDepth !== undefined && hist.past.length >= revealedDepth;

  const view = createNotationView(() => updateOverlay(), () => context.settings().sheetView);
  const player = createPlayer(view, () => updateControls(), () => context.settings().playhead);
  const veil = createVeil();
  const overlay = h('div', { class: 'overlay' });
  const sourceLine = h('p', { class: 'muted small' });
  const resultCard = h('section', { class: 'card', hidden: '' });
  const revealedNote = h('p', { class: 'muted small', hidden: '' }, it.dictation.revealed);
  const playsLine = h('p', { class: 'muted small' });

  const locked = (ref: CellRef | undefined): boolean => ref !== undefined && ref.bar === 0 && ref.cell === 0;
  const cellsOf = (): { ref: CellRef; cell: Cell }[] =>
    state.tracks[0]!.flatMap((bar, barIndex) => bar.map((cell, cellIndex) => ({ ref: { voice: 0, bar: barIndex, cell: cellIndex }, cell })));
  const answer = (): (Pitch | undefined)[] => cellsOf().map(({ cell }) => (cell.content.kind === 'note' ? cell.content.pitch : undefined));
  const complete = (): boolean => answer().every((pitch) => pitch !== undefined);

  // ---- making an exercise
  /** 'random': a generated melody or a famous one (another than the last), 'generated': a generated one, 'same': the one on the page, written again. */
  function newMelody(which: 'random' | 'generated' | 'same'): void {
    stopSound();
    const seed = Math.floor(Math.random() * 1_000_000);
    if (which === 'generated') famousId = undefined;
    if (which === 'random') {
      const others = FAMOUS_MELODIES.filter((entry) => entry.id !== famousId);
      famousId = others.length > 0 && Math.random() < 0.5 ? others[Math.floor(Math.random() * others.length)]!.id : undefined;
      // a generated melody comes in a new random mode and tonic (as "Nuovo canto fermo" does)
      if (famousId === undefined) setup = randomChoice(Math.floor(Math.random() * 1_000_000_000));
    }
    const famous = FAMOUS_MELODIES.find((entry) => entry.id === famousId);
    melody = famous ? famousMelody(famous) : generateMelody({ tonality: tonalityOf(setup.mode, setup.tonic), seed });
    context.update({ tempo: suggestedTempo(melody.values) });
    state = answerFor(melody, staffTonality());
    hist = emptyHistory();
    view.scrollToStart();
    selected = refOfEventIndex(state, 1, 0);
    result = undefined;
    assisted = false;
    plays = 0;
    clef = 'treble';
    revealedDepth = undefined;
    syncSetup();
    redraw();
  }

  function commit(next: EditorState, before: CellRef | undefined = selected): void {
    if (next === state) return;
    focus.remember(state, before);
    hist = record(hist, state);
    state = next;
    result = undefined;
    redraw();
  }

  // ---- drawing
  function marks(): Map<string, string> {
    const map = new Map<string, string>();
    if (revealedOn()) {
      const color = solutionColor();
      notationOf().forEach((event, index) => event.kind === 'note' && map.set(markKey(0, index), color));
      return map;
    }
    if (!result) return map;
    const color = getComputedStyle(document.documentElement).getPropertyValue('--error').trim();
    for (const index of result.wrong) map.set(markKey(0, index), color);
    return map;
  }

  function redraw(): void {
    const sum = (bar: readonly number[]): number => bar.reduce((a, b) => a + b, 0);
    const full = sum(melody.rhythm[1] ?? melody.rhythm[0] ?? [UNITS_PER_SEMIBREVE]);
    view.show(
      buildNotation([{ events: notationOf(), clef }], staffTonality(), {
        numberMeasures: true,
        measureLength: duration(full, UNITS_PER_SEMIBREVE),
        firstMeasureLength: duration(sum(melody.rhythm[0] ?? [UNITS_PER_SEMIBREVE]), UNITS_PER_SEMIBREVE),
      }),
      marks(),
    );
    sourceLine.textContent =
      melody.source.kind === 'generated'
        ? `${it.dictation.source}: ${it.dictation.generated}`
        : `${localAuthor(melody.source.author)}, ${melody.source.work}${melody.source.location ? `, ${localLocation(melody.source.location)}` : ''}`;
    playsLine.textContent = `${it.dictation.plays}: ${plays}`;
    updateOverlay();
    updateControls();
    renderResult();
  }

  function notationOf() {
    return cellsOf().map(({ cell }) =>
      cell.content.kind === 'note'
        ? note(cell.content.pitch, cell.duration)
        : ({ kind: 'ghost', duration: cell.duration } as const),
    );
  }

  function updateOverlay(): void {
    overlay.replaceChildren();
    const geometry = view.geometry();
    if (!geometry) return;
    cellsOf().forEach(({ ref, cell }, eventIndex) => {
      const place = locateCell(geometry, 0, eventIndex);
      if (!place) return;
      if (cell.content.kind === 'empty') {
        overlay.append(h('div', { class: 'cell-marker', style: `left:${place.x}px;top:${place.topLineY + 2 * place.lineSpacing}px` }));
      }
      if (selected && selected.bar === ref.bar && selected.cell === ref.cell) {
        overlay.append(h('div', { class: 'cell-cursor', style: `left:${place.x}px;top:${place.topLineY - 2 * place.lineSpacing}px;height:${8 * place.lineSpacing}px` }));
        view.reveal(place.x);
      }
    });
  }

  // ---- sound
  function stopSound(): void {
    stopPlayback();
    player.stop();
    playing = false;
  }

  function sound(pitch: Pitch, always = false): void {
    if (!soundOnWrite && !always) return;
    if (!always) assisted = true;
    void playNotes(tempered(context, [{ voiceIndex: 0, midi: midi(pitch), pitch, startSeconds: 0, durationSeconds: PREVIEW_SECONDS }], melody.tonality), context.settings().sound);
  }

  /** What the player needs to place its line: the cells of the sheet, with their note values. */
  const sheetSequences = () => [{ events: cellsOf().map(({ cell }) => ({ duration: cell.duration })) }];

  function playMelody(): void {
    plays++;
    const tempo = context.settings().tempo;
    const notes = tempered(context, toSeconds(startingChord ? melodyWithContext(melody) : melodyEvents(melody), tempo), melody.tonality);
    // the tonic chord takes a minim and a crotchet of silence (three quarters of a semibreve) before the melody
    const lead = startingChord ? (3 / 4) * ((4 * 60) / tempo) : 0;
    player.play({ mode: 'melody', notes, sequences: sheetSequences(), tempo, lead }, context.settings().sound);
    redraw();
  }

  function playMine(): void {
    assisted = true;
    const tempo = context.settings().tempo;
    const events = sequenceEvents(answer(), cellsOf().map(({ cell }) => cell.duration));
    player.play({ mode: 'mine', notes: tempered(context, toSeconds(events, tempo), melody.tonality), sequences: sheetSequences(), tempo }, context.settings().sound);
  }

  // ---- tools
  /** A tool drawn as an icon; the name is for screen readers and the tooltip. */
  const iconTool = (name: IconName, label: string, action: () => void) =>
    h('button', { class: 'tool', 'aria-label': label, title: label, onclick: action }, icon(name));
  const selectedNote = (): CellRef | undefined => (selected && !locked(selected) && cellAt(state, selected)?.content.kind === 'note' ? selected : undefined);
  const edit = (change: (ref: CellRef) => EditorState) => () => {
    const ref = selectedNote();
    if (!ref) return;
    commit(change(ref));
    const content = cellAt(state, ref)?.content;
    if (content?.kind === 'note') sound(content.pitch);
  };
  const up = iconTool('arrowUp', it.dictation.tools.up, edit((ref) => shiftNote(state, ref, 1)));
  const down = iconTool('arrowDown', it.dictation.tools.down, edit((ref) => shiftNote(state, ref, -1)));
  const sharp = iconTool('sharp', '♯', edit((ref) => setAccidental(state, ref, 'sharp')));
  const natural = iconTool('natural', '♮', edit((ref) => setAccidental(state, ref, 'natural')));
  const flat = iconTool('flat', '♭', edit((ref) => setAccidental(state, ref, 'flat')));
  const clearButton = iconTool('clear', it.dictation.tools.clear, () => selected && !locked(selected) && erase(selected));
  /** Deletes the cell and moves the focus to the note before it, so that the answer can be deleted going backwards. */
  function erase(ref: CellRef): void {
    const next = clearCell(state, ref);
    if (next === state) return;
    selected = previousUsable(eventIndexOf(state, ref), (i) => refOfEventIndex(state, i, 0), (r) => !locked(r) && cellAt(state, r)?.content.kind !== 'empty') ?? ref;
    commit(next, ref);
  }
  const goTo = (step: { history: History<EditorState>; state: EditorState } | undefined): void => {
    if (!step) return;
    focus.remember(state, selected);
    selected = focus.recall(step.state) ?? selected;
    hist = step.history;
    state = step.state;
    if (selected && !cellAt(state, selected)) selected = undefined;
    // undoing back past the solution ends it (and it cannot be redone: it would count as the user's work); otherwise the next edit would bring the history back to its length and the solution would be "on" again
    if (revealedDepth !== undefined && hist.past.length < revealedDepth) {
      revealedDepth = undefined;
      hist = { past: hist.past, future: [] };
    }
    result = undefined;
    redraw();
  };
  const undoButton = iconTool('undo', it.dictation.tools.undo, () => goTo(undo(hist, state)));
  const redoButton = iconTool('redo', it.dictation.tools.redo, () => goTo(redo(hist, state)));
  const listen = transportButton('play', it.dictation.listen, playMelody);
  const listenMine = transportButton('playPart', it.dictation.listenMine, playMine);
  listenMine.hidden = true;
  const pauseButton = transportButton('pause', it.exercise.pause, () => player.pause());
  const stopButton = transportButton('stop', it.exercise.stop, () => { stopSound(); updateControls(); });
  const checkBar = createCheckBar([listen, listenMine, pauseButton, stopButton], it.dictation.check, () => check());
  /** "Mostra risposta"; while the answer is on the page it is "Nascondi risposta" and gives the user's work back (like Annulla). */
  const revealButton = h('button', { class: 'chip', onclick: () => (revealedOn() ? undoButton.click() : reveal()) }, it.dictation.reveal);

  function updateControls(): void {
    const note_ = selectedNote();
    for (const button of [up, down, sharp, natural, flat]) button.disabled = !note_;
    clearButton.disabled = !selected || locked(selected) || cellAt(state, selected)?.content.kind === 'empty';
    undoButton.disabled = !canUndo(hist);
    redoButton.disabled = !canRedo(hist) || revealedOn();
    checkBar.show(revealedOn() ? it.exercise.missing.answerShown : missingText(answer().filter((pitch) => pitch === undefined).length));
    revealedNote.hidden = !revealedOn();
    veil.hidden = !revealedOn();
    revealButton.textContent = revealedOn() ? it.dictation.hideReveal : it.dictation.reveal;
    if (revealedOn()) for (const button of [up, down, sharp, natural, flat, clearButton]) button.disabled = true;
    const status = player.state();
    playing = status === 'playing';
    listen.disabled = playing;
    listenMine.disabled = playing || answer().every((pitch) => pitch === undefined);
    pauseButton.disabled = !playing;
    stopButton.disabled = status === 'stopped';
  }

  function check(): void {
    if (revealedOn() || !complete()) return;
    result = checkDictation(melody.pitches, answer());
    if (!assisted) recordFirstCheck({ skill: 'dictation', score: result.score, passed: result.passed }, fingerprintOf(state));
    redraw();
    showResult(resultCard);
  }

  /** Writes the right answer into the staff; it can be undone. */
  function reveal(): void {
    stopSound();
    let next = answerFor(melody, staffTonality());
    melody.pitches.forEach((pitch, index) => {
      const ref = refOfEventIndex(next, index, 0);
      if (!ref || index === 0) return;
      next = placeNote(next, ref, diatonicIndex(pitch));
      const written = cellAt(next, ref)?.content;
      if (written?.kind === 'note' && written.pitch.alter !== pitch.alter) {
        next = setAccidental(next, ref, pitch.alter === 1 ? 'sharp' : pitch.alter === -1 ? 'flat' : 'natural');
      }
    });
    const before = selected;
    selected = undefined;
    commit(next, before);
    revealedDepth = hist.past.length;
    redraw();
  }

  function renderResult(): void {
    resultCard.replaceChildren();
    resultCard.hidden = result === undefined;
    if (!result) return;
    resultCard.append(
      h('h2', { class: result.passed ? 'passed' : 'failed' }, `${it.dictation.result}: ${result.score}/100`),
      h(
        'p',
        {},
        result.passed ? it.dictation.allRight : `${it.dictation.wrongNotes}: ${result.wrong.map((index) => index + 1).join(', ')}`,
      ),
    );
  }

  // ---- tapping the staff
  view.element.addEventListener('click', (event) => {
    if (revealedOn()) return; // the sheet is locked until the answer is undone
    const geometry = view.geometry();
    const svg = view.element.querySelector('svg');
    if (!geometry || !svg) return;
    const box = svg.getBoundingClientRect();
    const x = ((event.clientX - box.left) * geometry.width) / box.width;
    const y = ((event.clientY - box.top) * geometry.height) / box.height;
    // a tap on the clef swaps it, as in the counterpoint exercise
    if (clefTapped(geometry, x, y) !== undefined) {
      clef = clef === 'treble' ? 'bass' : 'treble';
      redraw();
      return;
    }
    const hit = hitTest(geometry, 0, x, y);
    if (!hit) {
      selected = undefined;
      updateOverlay();
      updateControls();
      return;
    }
    const ref = refOfEventIndex(state, hit.eventIndex, 0);
    if (!ref) return;
    const before = selected;
    selected = ref;
    if (locked(ref)) {
      updateOverlay();
      updateControls();
      sound(melody.pitches[0] as Pitch, true);
      return;
    }
    const content = cellAt(state, ref)?.content;
    const same = content?.kind === 'note' && content.pitch.octave * 7 + content.pitch.step === hit.diatonic;
    if (same) {
      updateOverlay();
      updateControls();
      if (content.kind === 'note') sound(content.pitch);
      return;
    }
    const next = placeNote(state, ref, hit.diatonic);
    commit(next, before);
    const placed = cellAt(next, ref)?.content;
    if (placed?.kind === 'note') sound(placed.pitch);
  });

  // ---- the page
  const option = (value: string, label: string) => h('option', { value }, label);
  const row = (label: string, control: HTMLElement) => h('label', { class: 'row wide' }, h('span', {}, label), control);
  const modeSelect = h(
    'select',
    {
      onchange: (event) => {
        const select = event.target as HTMLSelectElement;
        const mode = select.value as ModeChoice;
        const tonics = tonicsFor(mode);
        setup = { mode, tonic: tonics.find((candidate) => samePitchClass(candidate, setup.tonic)) ?? tonics[0]! };
        newMelody('generated');
      },
    },
    ...MODE_CHOICES.map((mode) => option(mode, it.exercise.modes[mode])),
  );
  const tonicSelect = h('select', {
    onchange: (event) => {
      const chosen = tonicsFor(setup.mode)[Number((event.target as HTMLSelectElement).value)];
      if (!chosen) {
        syncSetup();
        return;
      }
      setup = { ...setup, tonic: chosen };
      newMelody('generated');
    },
  });

  function syncSetup(): void {
    signatureSelect.value = signature;
    // a famous melody keeps its own mode and tonic: they are shown, and cannot be changed
    const famous = FAMOUS_MELODIES.find((entry) => entry.id === famousId);
    const shown = famous ? { mode: famous.mode, tonic: famous.tonic } : setup;
    modeSelect.value = shown.mode;
    const tonics = [...tonicsFor(shown.mode)];
    if (!tonics.some((tonic) => samePitchClass(tonic, shown.tonic))) tonics.push(shown.tonic);
    tonicSelect.replaceChildren(...tonics.map((tonic, index) => option(String(index), tonicName(tonic))));
    tonicSelect.value = String(tonics.findIndex((tonic) => samePitchClass(tonic, shown.tonic)));
    modeSelect.disabled = famous !== undefined;
    tonicSelect.disabled = famous !== undefined;
  }

  const chordBox = h('input', { type: 'checkbox', onchange: (event) => { startingChord = (event.target as HTMLInputElement).checked; } });
  const mineBox = h('input', { type: 'checkbox', onchange: (event) => { listenMineOn = (event.target as HTMLInputElement).checked; listenMine.hidden = !listenMineOn; } });
  const soundBox = h('input', { type: 'checkbox', onchange: (event) => { soundOnWrite = (event.target as HTMLInputElement).checked; } });
  const signatureSelect = h(
    'select',
    {
      onchange: (event) => {
        const select = event.target as HTMLSelectElement;
        signature = select.value as 'given' | 'write';
        newMelody('same');
      },
    },
    option('given', it.dictation.signatures.given),
    option('write', it.dictation.signatures.write),
  );

  const newButton = h('button', { class: 'chip', onclick: () => newMelody('random') }, it.dictation.newMelody);

  newMelody('random');
  return h(
    'main',
    { class: 'screen has-bottom-bar' },
    h(
      'header',
      { class: 'bar' },
      h('button', { class: 'back', onclick: () => { stopSound(); context.back(); } }, icon('arrowLeft')),
      h('h1', {}, it.dictation.title),
      pageButtons(context, { help: () => ({ id: 'dictation', title: it.dictation.title }) }),
    ),
    h(
      'details',
      { class: 'card' },
      h('summary', {}, it.dictation.setup),
      row(it.exercise.mode, modeSelect),
      row(it.exercise.tonic, tonicSelect),
      row(it.dictation.signature, signatureSelect),
      row(it.dictation.soundOnWrite, soundBox),
      row(it.dictation.listenMineOption, mineBox),
      row(it.dictation.startingChord, chordBox),
    ),
    h('section', { class: 'card' }, h('div', { class: 'sheet' }, view.mount(overlay, player.playhead), veil)),
    h('div', { class: 'play-row' }, tempoControl(context, 'tempo', false)),
    h('section', { class: 'card' }, h('div', { class: 'tools' }, up, down, sharp, natural, flat, clearButton, undoButton, redoButton)),
    h('div', { class: 'under-tools' }, sourceLine, h('p', { class: 'muted small' }, it.dictation.hint), playsLine),
    h('div', { class: 'actions' }, newButton, revealButton),
    revealedNote,
    resultCard,
    checkBar.element,
  );
};
