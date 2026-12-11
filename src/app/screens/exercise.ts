/**
 * The exercise screen: write a counterpoint over a cantus firmus by tapping the
 * staff, listen to it, and check it against Fux's rules. The editor logic is in
 * `editor/` (pure); this file only connects it to the page.
 */
import {
  cantusFirmusOf,
  playbackEvents,
  toSeconds,
  midi,
  type Exercise,
  type Pitch,
  type PitchClass,
  type Species,
  type Tonality,
  type Voice,
  cantusDrift,
  CLEAR_DRIFT,
} from '../../core';
import { generateCantus, MAX_CANTUS_LENGTH, MIN_CANTUS_LENGTH } from '../../generator';
import {
  checkExercise,
  SCORING,
  type CounterpointStyle,
  scoreExercise,
  UnsupportedExerciseError,
  type Severity,
  type Violation,
} from '../../rules';
import { playNotes, stopPlayback } from '../audio';
import { errorRules, fingerprintOf, recordFirstCheck, suggestionCount } from '../progressStore';
import { createPlayer, transportButton } from '../player';
import { canRedo, canUndo, emptyHistory, record, redo, undo, type History } from '../editor/history';
import { createVeil, solutionColor } from '../solutionVeil';
import type { Screen } from '../context';
import { h } from '../dom';
import { printSheet } from '../printSheet';
import { icon, type IconName } from '../icons';
import {
  arrangementOf,
  barCount,
  canRest,
  canSetValue,
  canTie,
  cellAt,
  clearCell,
  counterpointVoiceIndex,
  counterpointVoices,
  createEditor,
  eventIndexOf,
  isComplete,
  filledCount,
  notationEvents,
  nextEmptyCell,
  placeNote,
  speciesOfVoice,
  placeNoteWithValue,
  playbackVoices,
  refOfEventIndex,
  setAccidental,
  setRest,
  setValue,
  shiftNote,
  toExercise,
  toggleTie,
  voiceClefs,
  writeVoice,
  type Arrangement,
  unitsOfCell,
  type CellRef,
  type EditorState,
} from '../editor/model';
import { hitTest, locateCell } from '../editor/hit';
import { cancelJobs, runInWorker } from '../solverClient';
import { playbackTempo, TEMPO_UNIT_REFRESH, tempoControl, tempoUnitAccess } from '../tempoControl';
import { THEORY_LABELS } from '../theory/content.it';
import { settingsScreen } from './settings';
import { theoryScreen } from './theory';
import { buildNotation, type NotationSource } from '../notation/model';
import { markKey } from '../notation/render';
import { createNotationView } from '../notation/view';
import { it } from '../strings.it';
import { tempered } from '../temper';
import { violationMessage } from '../violationText';
import { choiceOf, modeChoicesFor, randomChoice, samePitchClass, tonalityOf, tonicsFor, type ModeChoice } from '../tonalityChoice';
import { loadWork, saveWorkSlot, slotKey, type SavedWork, type WorkSlots } from '../work';
import { COUNTERPOINT_STYLE_CHANGED } from '../settings';
import { styleOffers } from './counterpointStyleOffer';

const PREVIEW_SECONDS = 0.7;
/** The loader appears only if the work takes longer than this, so quick changes do not flash it. */
const LOADER_DELAY_MS = 150;

/** Italian name of a tonic: Do, Si♭, Fa♯... */
function tonicName(tonic: PitchClass): string {
  return `${it.exercise.tonicLetters[tonic.step]}${tonic.alter === 1 ? '♯' : tonic.alter === -1 ? '♭' : ''}`;
}

function option(value: string, label: string): HTMLOptionElement {
  return h('option', { value }, label);
}

export function exerciseScreen(initialSpecies: Species = 1, initialVoices: 2 | 3 | 4 = 2): Screen {
  return (context) => {
    // ---- what the user is working on
    /** Modal (Fux) or tonal rules, from the settings; it changes when the user changes it there or on the menu. */
    let style: CounterpointStyle = context.settings().counterpointStyle;
    let species: Species = initialSpecies;
    /** The tempo box, built with the page; it shows the unit of the species on the page. */
    let tempoBox: HTMLElement | undefined;
    let position: 'above' | 'below' = 'above';
    let voices: 2 | 3 | 4 = initialVoices;
    /** With three or four voices: which one sings the cantus firmus (0 = highest). */
    let cantusVoice = voices - 1;
    /** With more voices and a species after the first: the voice that moves in the species (never the cantus firmus). */
    let activeVoice = 0;
    const writtenVoices = (): number[] => Array.from({ length: voices }, (_, voice) => voice).filter((voice) => voice !== cantusVoice);
    const activeOf = (): number => (writtenVoices().includes(activeVoice) ? activeVoice : (writtenVoices()[0] as number));
    const arrangement = (): Arrangement => (voices === 2 ? { ...arrangementOf(position), ...(style === 'tonal' ? { style } : {}) } : { voices, cantusVoice, active: activeOf(), ...(style === 'tonal' ? { style } : {}) });
    /** Mode (or major/minor) and tonic of the cantus firmus: random at the start, then the user's choice. */
    let setup = randomChoice(Math.floor(Math.random() * 1_000_000_000), style);
    let length = 9;
    let seed = Math.floor(Math.random() * 1_000_000);
    /** What was saved from earlier sessions, one slot for each species and number of voices. */
    let work: WorkSlots = loadWork(localStorage);
    /** A saved exercise is brought back only if something was written in it; an empty one is made again, with a new mode and tonic. */
    const usableSlot = (sp: Species, vs: 2 | 3 | 4): SavedWork | undefined => {
      const saved = work[slotKey(sp, vs, style)];
      return saved && filledCount(saved.editor) > 0 ? saved : undefined;
    };
    const resumed = usableSlot(species, voices);
    if (resumed) {
      setup = choiceOf(resumed.editor.cantus.tonality);
      length = barCount(resumed.editor);
      cantusVoice = resumed.editor.cantusVoice;
      activeVoice = resumed.editor.active;
      if (voices === 2) position = cantusVoice === 1 ? 'above' : 'below';
    }
    // a new exercise starts with a cantus firmus at once (quick to make); with more voices it is replaced, after the check that it
    // can be completed, as soon as the worker has it (see the end of this screen)
    let state: EditorState = resumed?.editor ?? createEditor(generateCantus(tonalityOf(setup.mode, setup.tonic), length, seed, style), species, arrangement());
    let hist: History<EditorState> = emptyHistory();
    let selected: CellRef | undefined;
    let findings: { violations: Violation[]; score: number; passed: boolean; lost: string[] } | { unsupported: true } | undefined;
    let playing = false; // true while the player plays (kept for the guards below)
    /** Species 5: the value (in eighths: 8, 4, 2, 1) of the next note to write. */
    let noteValue = 4;
    /** Length of the history just after a solution was shown: while it is at least this long, the work is the solver's, not the user's. */
    let solutionDepth: number | undefined;
    const solutionOn = (): boolean => solutionDepth !== undefined && hist.past.length >= solutionDepth;

    const view = createNotationView(() => updateOverlay(), () => context.settings().sheetView);
    const player = createPlayer(view, () => updateControls(), () => context.settings().playhead);
    const veil = createVeil();
    const overlay = h('div', { class: 'overlay' });
    const sourceLine = h('p', { class: 'muted small' });
    const result = h('section', { class: 'card', hidden: '' });
    const solutionNote = h('p', { class: 'muted small', hidden: '' }, it.exercise.solutionShown);
    /** A short message on the page (no pop-ups: the owner dislikes them), cleared by the next change. */
    const message = h('p', { class: 'muted small', role: 'status', hidden: '' });
    const say = (text?: string): void => {
      message.textContent = text ?? '';
      message.hidden = !text;
    };

    // ---- changing the state
    function commit(next: EditorState): void {
      if (next === state) return;
      hist = record(hist, state);
      state = next;
      findings = undefined;
      say();
      redraw();
    }

    /** Takes up an exercise saved for another species or number of voices. */
    function adopt(saved: SavedWork): void {
      setup = choiceOf(saved.editor.cantus.tonality);
      length = barCount(saved.editor);
      cantusVoice = saved.editor.cantusVoice;
      activeVoice = saved.editor.active;
      if (saved.editor.voices === 2) position = cantusVoice === 1 ? 'above' : 'below';
      startOver(saved.editor);
    }

    /** Goes to the exercise of the chosen species and voices: the one saved there, or what `otherwise` makes. */
    function openSlot(otherwise: () => void): void {
      stopPlayback();
      player.stop();
      const saved = usableSlot(species, voices);
      syncSetup();
      if (saved) adopt(saved);
      else otherwise();
      syncSetup();
    }

    function startOver(next: EditorState): void {
      stopPlayback();
      player.stop();
      state = next;
      view.scrollToStart();
      hist = emptyHistory();
      solutionDepth = undefined;
      selected = undefined;
      findings = undefined;
      redraw();
    }

    /**
     * With two voices, a cantus firmus that clearly climbs belongs in the lower voice (low octave, bass clef, the counterpoint above) and
     * one that clearly sinks in the upper voice; one with no clear direction stays where it is.
     */
    function positionFor(cantus: Exercise): 'above' | 'below' | undefined {
      const drift = cantusDrift(cantus);
      return drift >= CLEAR_DRIFT ? 'above' : drift <= -CLEAR_DRIFT ? 'below' : undefined;
    }

    /** `byDirection`: after the cantus firmus is made, move it to the position its direction asks for, if it can be completed there. */
    function regenerate(byDirection = false): void {
      seed = Math.floor(Math.random() * 1_000_000);
      const layout = arrangement();
      const tonality = tonalityOf(setup.mode, setup.tonic);
      const wanted = { species, arrangement: layout };
      runSlow(
        it.exercise.loading.cantus,
        () => runInWorker({ kind: 'cantus', style, tonality, length, seed, voices: layout.voices, cantusVoice: layout.cantusVoice, species: wanted.species, active: layout.active ?? activeOf() }),
        (cantus) => {
          const better = byDirection && voices === 2 ? positionFor(cantus) : undefined;
          if (!better || better === position) {
            startOver(createEditor(cantus, wanted.species, wanted.arrangement));
            return;
          }
          const other = arrangementOf(better);
          runSlow(
            it.exercise.loading.cantus,
            () => runInWorker({ kind: 'completable', style, cantus, voices: other.voices, cantusVoice: other.cantusVoice, species: wanted.species, active: other.active ?? activeOf() }),
            (ok) => {
              if (ok) {
                position = better;
                syncSetup();
              }
              startOver(createEditor(cantus, wanted.species, ok ? arrangement() : wanted.arrangement));
            },
          );
        },
      );
    }

    /** Keeps the cantus firmus if it can be completed in the chosen arrangement, otherwise makes a new one. */
    function keepOrRegenerate(): void {
      const layout = arrangement();
      runSlow(
        it.exercise.loading.cantus,
        () => runInWorker({ kind: 'completable', style, cantus: state.cantus, voices: layout.voices, cantusVoice: layout.cantusVoice, species, active: layout.active ?? activeOf() }),
        (ok) => (ok ? startOver(createEditor(state.cantus, species, arrangement())) : regenerate()),
      );
    }

    // ---- slow work (the searches of the generator): in a worker, with the loader on the page
    let jobToken = 0;
    const loaderText = h('p', {});
    /** Only for work that can be dropped without changing anything (looking for a solution). */
    const cancelLoading = h('button', { class: 'chip', onclick: () => abandonSlowWork() }, it.exercise.loading.cancel);
    const loader = h(
      'div',
      { class: 'loader', hidden: '', role: 'status' },
      h('div', { class: 'loader-box' }, h('div', { class: 'spinner' }), loaderText, h('p', { class: 'muted small' }, it.exercise.loading.hint), cancelLoading),
    );
    const body = h('div', { class: 'exercise-body' });
    /**
     * Runs `start` (which returns a promise), then `done` with its result. While it runs the page below the header cannot be used
     * (so nothing else is started), and the loader is shown if it takes more than a moment. A newer call replaces an older one.
     */
    function runSlow<T>(label: string, start: () => Promise<T>, done: (value: T) => void, cancellable = false): void {
      const token = ++jobToken;
      cancelJobs();
      body.inert = true;
      const timer = window.setTimeout(() => {
        if (token !== jobToken) return;
        loaderText.textContent = label;
        cancelLoading.hidden = !cancellable;
        loader.hidden = false;
      }, LOADER_DELAY_MS);
      const finish = (): void => {
        if (token !== jobToken) return; // another job took over
        window.clearTimeout(timer);
        loader.hidden = true;
        body.inert = false;
      };
      start().then(
        (value) => {
          if (token !== jobToken) return;
          finish();
          done(value);
        },
        (error: unknown) => {
          if (token !== jobToken) return;
          finish();
          console.error(error);
          say(it.exercise.loading.failed);
        },
      );
    }
    /** Stops the search in progress, if any (when leaving the screen, or when the user cancels it), and gives the page back. */
    function abandonSlowWork(): void {
      jobToken++;
      cancelJobs();
      loader.hidden = true;
      body.inert = false;
    }

    // ---- drawing
    function sources(): NotationSource[] {
      const clefs = voiceClefs(state);
      return clefs.map((clef, voice) => ({
        events: voice === state.cantusVoice ? cantusFirmusOf(state.cantus).events : notationEvents(state, voice),
        clef,
      }));
    }

    function severityColors(): Record<Severity, string> {
      const style = getComputedStyle(document.documentElement);
      return {
        error: style.getPropertyValue('--error').trim(),
        suggestion: style.getPropertyValue('--suggestion').trim(),
        remark: style.getPropertyValue('--remark').trim(),
      };
    }

    /** Notes with a finding are coloured; the worst finding of a note decides the colour. */
    function marks(): Map<string, string> {
      const map = new Map<string, string>();
      if (solutionOn()) {
        // the notes of the solution stand out
        const color = solutionColor();
        for (const voice of counterpointVoices(state)) notationEvents(state, voice).forEach((event, index) => event.kind === 'note' && map.set(markKey(voice, index), color));
        return map;
      }
      if (!findings || 'unsupported' in findings) return map;
      const colors = severityColors();
      const rank: Record<Severity, number> = { error: 3, suggestion: 2, remark: 1 };
      const worst = new Map<string, Severity>();
      for (const violation of findings.violations) {
        for (const ref of violation.notes) {
          const id = markKey(ref.voiceIndex, ref.eventIndex);
          const current = worst.get(id);
          if (!current || rank[violation.severity] > rank[current]) worst.set(id, violation.severity);
        }
      }
      worst.forEach((severity, id) => map.set(id, colors[severity]));
      return map;
    }

    function redraw(): void {
      // a solution on the page is not saved as the user's work: what was there before it is kept
      work = saveWorkSlot(localStorage, work, { editor: solutionOn() ? (hist.past[(solutionDepth as number) - 1] ?? state) : state }, style).slots;
      const tonality = state.cantus.tonality;
      view.show(buildNotation(sources(), tonality, { numberMeasures: true }), marks());
      sourceLine.textContent =
        state.cantus.source.kind === 'generated'
          ? `${it.exercise.source}: ${it.exercise.generated}, ${it.exercise.seed} ${state.cantus.source.seed}`
          : `${it.exercise.source}: ${state.cantus.source.author}, ${state.cantus.source.work}`;
      updateOverlay();
      updateControls();
      renderResult();
    }

    /** Dashed circles in the empty cells, and a cursor on the selected one. */
    function updateOverlay(): void {
      overlay.replaceChildren();
      const geometry = view.geometry();
      if (!geometry) return;
      for (const voice of counterpointVoices(state)) {
        const total = notationEvents(state, voice).length;
        for (let eventIndex = 0; eventIndex < total; eventIndex++) {
          const ref = refOfEventIndex(state, eventIndex, voice);
          const place = locateCell(geometry, voice, eventIndex);
          if (!ref || !place) continue;
          const centreY = place.topLineY + 2 * place.lineSpacing;
          if (cellAt(state, ref)?.content.kind === 'empty') {
            overlay.append(h('div', { class: 'cell-marker', style: `left:${place.x}px;top:${centreY}px` }));
          }
          if (selected && selected.voice === voice && selected.bar === ref.bar && selected.cell === ref.cell) {
            const top = place.topLineY - 2 * place.lineSpacing;
            overlay.append(
              h('div', { class: 'cell-cursor', style: `left:${place.x}px;top:${top}px;height:${8 * place.lineSpacing}px` }),
            );
            view.reveal(place.x);
          }
        }
      }
    }

    // ---- the tools
    /** A tool drawn as an icon; the name is for screen readers and the tooltip. */
    const iconTool = (name: IconName, label: string, action: () => void) =>
      h('button', { class: 'tool', 'aria-label': label, title: label, onclick: action }, icon(name));
    const selectedNote = () => (selected && cellAt(state, selected)?.content.kind === 'note' ? selected : undefined);
    const edit = (change: (ref: CellRef) => EditorState) => () => {
      const ref = selectedNote();
      if (ref) {
        commit(change(ref));
        previewSelected();
      }
  };

  const up = iconTool('arrowUp', it.exercise.tools.up, edit((ref) => shiftNote(state, ref, 1)));
  const down = iconTool('arrowDown', it.exercise.tools.down, edit((ref) => shiftNote(state, ref, -1)));
  const sharp = iconTool('sharp', it.exercise.tools.sharp, edit((ref) => setAccidental(state, ref, 'sharp')));
  const natural = iconTool('natural', it.exercise.tools.natural, edit((ref) => setAccidental(state, ref, 'natural')));
  const flat = iconTool('flat', it.exercise.tools.flat, edit((ref) => setAccidental(state, ref, 'flat')));
  const restButton = iconTool('restMinim', it.exercise.tools.rest, () => selected && commit(setRest(state, selected, noteValue)));
  const tieButton = iconTool('tie', it.exercise.tools.tie, () => selected && commit(toggleTie(state, selected)));
  const clearButton = iconTool('clear', it.exercise.tools.clear, () => selected && commit(clearCell(state, selected)));
  /** The rest drawn on the button is the one the species writes: a semibreve in species 1, minim in 2 and 4, crotchet in 3; in species 5 the rest of the chosen value (only a minim or a crotchet rest can be written, so the button is disabled for the other two). */
  const REST_ICONS: Readonly<Record<Species, IconName>> = { 1: 'restSemibreve', 2: 'restMinim', 3: 'restCrotchet', 4: 'restMinim', 5: 'restMinim' };
  function restIcon(): IconName {
    const sp = speciesOfVoice(state, selected?.voice);
    return sp === 5 ? (noteValue === 8 ? 'restSemibreve' : noteValue === 2 ? 'restCrotchet' : noteValue === 1 ? 'restQuaver' : 'restMinim') : REST_ICONS[sp];
  }
  const goTo = (step: { history: History<EditorState>; state: EditorState } | undefined): void => {
    if (!step) return;
    hist = step.history;
    state = step.state;
    // undoing back past the solution ends it (and the solution cannot be redone: it would count as the user's work); otherwise the next edit would bring the history back to its length and the solution would be "on" again
    if (solutionDepth !== undefined && hist.past.length < solutionDepth) {
      solutionDepth = undefined;
      hist = { past: hist.past, future: [] };
    }
    findings = undefined;
    redraw();
  };
  const undoButton = iconTool('undo', it.exercise.tools.undo, () => goTo(undo(hist, state)));
  const redoButton = iconTool('redo', it.exercise.tools.redo, () => goTo(redo(hist, state)));

  /** Species 5: the user chooses the value of the notes, here, instead of a rhythm for the bar. */
  /** The note values as notes (a semibreve, a minim, a crotchet, a quaver), not as words; the word is the tooltip. */
  const VALUE_ICONS: Readonly<Record<8 | 4 | 2 | 1, IconName>> = { 8: 'semibreve', 4: 'noteMinim', 2: 'noteCrotchet', 1: 'noteQuaver' };
  const valueButtons = ([8, 4, 2, 1] as const).map((units) =>
    h('button', {
      class: 'tool value',
      'aria-label': it.exercise.values[units],
      title: it.exercise.values[units],
      onclick: () => {
        noteValue = units;
        const cell = selected && cellAt(state, selected);
        if (selected && cell && cell.content.kind !== 'empty' && unitsOfCell(cell) !== units) commit(setValue(state, selected, units));
        else updateControls();
      },
    }, icon(VALUE_ICONS[units])),
  );
  const valueRow = h('div', { class: 'values', hidden: '', role: 'group', 'aria-label': it.exercise.value }, ...valueButtons);

  function updateControls(): void {
    const note = selectedNote();
    for (const button of [up, down, sharp, natural, flat]) button.disabled = !note;
    restButton.disabled = !selected || !canRest(state, selected) || (speciesOfVoice(state, selected.voice) === 5 && (noteValue === 8 || noteValue === 1));
    tieButton.disabled = !selected || !canTie(state, selected);
    clearButton.disabled = !selected || cellAt(state, selected)?.content.kind === 'empty';
    undoButton.disabled = !canUndo(hist);
    redoButton.disabled = !canRedo(hist) || solutionOn();
    restButton.replaceChildren(icon(restIcon()));
    checkButton.disabled = !isComplete(state) || solutionOn();
    tempoBox?.dispatchEvent(new Event(TEMPO_UNIT_REFRESH));
    solutionNote.hidden = !solutionOn();
    const status = player.state();
    playing = status === 'playing';
    playAll.disabled = playing;
    playCounterpoint.disabled = playing || filledCount(state) === 0;
    pauseButton.disabled = !playing;
    stopButton.disabled = status === 'stopped';

    veil.hidden = !solutionOn();
    solutionButton.textContent = solutionOn() ? it.exercise.hideSolution : it.exercise.solution;
    valueRow.hidden = state.species !== 5;
    ([8, 4, 2, 1] as const).forEach((units, index) => {
      const button = valueButtons[index] as HTMLButtonElement;
      button.classList.toggle('active', noteValue === units);
      button.disabled = selected ? !canSetValue(state, selected, units) : false;
    });
    if (solutionOn()) {
      // locked: only "Annulla" works
      for (const button of [up, down, sharp, natural, flat, restButton, tieButton, clearButton, ...valueButtons]) (button as HTMLButtonElement).disabled = true;
    }
  }

  // ---- listening
  function soundOf(pitch: Pitch): void {
    void playNotes(tempered(context, [{ voiceIndex: 0, midi: midi(pitch), pitch, startSeconds: 0, durationSeconds: PREVIEW_SECONDS }], state.cantus.tonality), context.settings().sound);
  }

  /** Plays the selected note alone, as feedback while writing. */
  function previewSelected(): void {
    if (!selected) return;
    const content = cellAt(state, selected)?.content;
    if (content?.kind === 'note' && !playing) soundOf(content.pitch);
  }

  function play(withCantus: boolean): void {
    const { voices, indexes } = playbackVoices(state, withCantus);
    const tempo = playbackTempo(context, `species${species}`);
    player.play(
      { mode: withCantus ? 'all' : 'counterpoint', notes: tempered(context, toSeconds(playbackEvents(voices, indexes), tempo), state.cantus.tonality), sequences: voices, tempo },
      context.settings().sound,
    );
  }

  const playAll = transportButton('play', it.exercise.play, () => play(true));
  const playCounterpoint = transportButton('playPart', it.exercise.playCounterpoint, () => play(false));
  const pauseButton = transportButton('pause', it.exercise.pause, () => player.pause());
  const stopButton = transportButton('stop', it.exercise.stop, () => player.stop());

  // ---- checking
  // ---- a solution
  /** Writes a solution of the solver into the exercise. It can be undone, like any other change. */
  function showSolution(): void {
    stopPlayback();
    player.stop();
    const layout = arrangement();
    const cantus = state.cantus;
    const wanted = { species, arrangement: layout };
    runSlow(
      it.exercise.loading.solution,
      () =>
        runInWorker({
          kind: 'solution',
          style,
          cantus,
          voices: layout.voices,
          cantusVoice: layout.cantusVoice,
          species: wanted.species,
          active: layout.active ?? activeOf(),
          seed: Math.floor(Math.random() * 1_000_000),
        }),
      (solved) => {
        if (!solved) {
          say(it.exercise.noSolution);
          return;
        }
        let next = createEditor(cantus, wanted.species, wanted.arrangement);
        for (const voice of counterpointVoices(next)) next = writeVoice(next, solved.exercise.voices[voice] as Voice, voice);
        selected = undefined;
        commit(next);
        solutionDepth = hist.past.length;
        redraw();
      },
      true,
    );
  }

  /** "Mostra soluzione"; while a solution is on the page it is "Nascondi soluzione" and gives the user's work back (like Annulla). */
  const solutionButton = h('button', { class: 'chip', onclick: () => (solutionOn() ? undoButton.click() : showSolution()) }, it.exercise.solution);
  const checkButton = h('button', { class: 'primary', onclick: () => check() }, it.exercise.check);

  function check(): void {
    if (solutionOn()) return;
    const exercise = toExercise(state);
    if (!exercise) return;
    try {
      const violations = checkExercise(exercise, style);
      const score = scoreExercise(exercise, violations);
      const { imperfectPenalty, contraryPenalty, imperfectShare, contraryShare } = score.breakdown;
      const percent = (share: number) => `${Math.round(share * 100)}%`;
      const lost: string[] = [];
      if (imperfectPenalty >= 0.5) lost.push(`${it.exercise.lostImperfect} ${percent(imperfectShare)} (${it.exercise.lostOf} ${percent(SCORING.imperfectTarget)}): −${Math.round(imperfectPenalty)}`);
      if (contraryPenalty >= 0.5) lost.push(`${it.exercise.lostContrary} ${percent(contraryShare)} (${it.exercise.lostOf} ${percent(SCORING.contraryTarget)}): −${Math.round(contraryPenalty)}`);
      recordFirstCheck({ skill: `${style === 'tonal' ? 'tonal' : 'counterpoint'}:${state.species}:${state.voices}`, score: score.score, passed: score.passed, errors: errorRules(violations), suggestions: suggestionCount(violations) }, fingerprintOf(state));
      findings = { violations, score: score.score, passed: score.passed, lost };
    } catch (error) {
      if (!(error instanceof UnsupportedExerciseError)) throw error;
      findings = { unsupported: true };
    }
    redraw();
  }

  function barsOf(violation: Violation): string {
    const written = counterpointVoices(state);
    const bars = new Set(
      violation.notes.map((ref) => (written.includes(ref.voiceIndex) ? (refOfEventIndex(state, ref.eventIndex, ref.voiceIndex)?.bar ?? 0) : ref.eventIndex) + 1),
    );
    const sorted = [...bars].sort((a, b) => a - b);
    if (sorted.length === 0) return '';
    return sorted.length === 1 ? `${it.exercise.bar} ${sorted[0]}` : `${it.exercise.bars} ${sorted.join(', ')}`;
  }

  function renderResult(): void {
    result.replaceChildren();
    result.hidden = findings === undefined;
    if (!findings) return;
    if ('unsupported' in findings) {
      result.append(h('p', {}, it.exercise.unsupported));
      return;
    }
    const order: Record<Severity, number> = { error: 0, suggestion: 1, remark: 2 };
    const sorted = [...findings.violations].sort((a, b) => order[a.severity] - order[b.severity]);
    result.append(
      h(
        'h2',
        { class: findings.passed ? 'passed' : 'failed' },
        `${it.exercise.score}: ${findings.score}/100 — ${findings.passed ? it.exercise.passed : it.exercise.failed}`,
      ),
    );
    if (sorted.filter((v) => v.severity !== 'remark').length === 0) result.append(h('p', {}, it.exercise.noFindings));
    if (findings.lost.length > 0) result.append(h('p', { class: 'muted small' }, `${it.exercise.lostPoints}: ${findings.lost.join('; ')}`));
    result.append(
      h(
        'ul',
        { class: 'findings' },
        ...sorted.map((violation) =>
          h(
            'li',
            { class: `finding ${violation.severity}` },
            h('strong', {}, `${it.exercise.severity[violation.severity]}${barsOf(violation) ? ` · ${barsOf(violation)}` : ''}`),
            h('span', {}, ` ${violationMessage(violation)}`),
          ),
        ),
      ),
    );
  }

  // ---- tapping the staff
  view.element.addEventListener('click', (event) => {
    if (solutionOn()) return; // the sheet is locked until the solution is undone
    const geometry = view.geometry();
    const svg = view.element.querySelector('svg');
    if (!geometry || !svg) return;
    const box = svg.getBoundingClientRect();
    const x = ((event.clientX - box.left) * geometry.width) / box.width;
    const y = ((event.clientY - box.top) * geometry.height) / box.height;
    let voice = counterpointVoiceIndex(state);
    let hit: ReturnType<typeof hitTest>;
    for (const candidate of counterpointVoices(state)) {
      hit = hitTest(geometry, candidate, x, y);
      if (hit) {
        voice = candidate;
        break;
      }
    }
    if (!hit) {
      selected = undefined;
      updateOverlay();
      updateControls();
      return;
    }
    const ref = refOfEventIndex(state, hit.eventIndex, voice);
    if (!ref) return;
    const content = cellAt(state, ref)?.content;
    const samePitch =
      content?.kind === 'note' && content.pitch.octave * 7 + content.pitch.step === hit.diatonic;
    selected = ref;
    // species 5: a tap on a note (or rest) only selects it; to change it use the buttons, or clear it and write another
    if (samePitch || (speciesOfVoice(state, voice) === 5 && content !== undefined && content.kind !== 'empty')) {
      updateOverlay();
      updateControls();
      previewSelected();
      return;
    }
    if (speciesOfVoice(state, voice) === 5 && content?.kind === 'empty') {
      // a note of the chosen value; the cursor goes on to the next empty cell, so the next tap writes the next note
      const next = placeNoteWithValue(state, ref, hit.diatonic, noteValue);
      commit(next);
      const placed = cellAt(next, ref)?.content;
      selected = nextEmptyCell(next, ref) ?? ref;
      updateOverlay();
      updateControls();
      if (placed?.kind === 'note' && !playing) soundOf(placed.pitch);
      return;
    }
    commit(placeNote(state, ref, hit.diatonic));
    previewSelected();
  });

  // ---- the page
  tempoBox = tempoControl(context, 'tempo', false, tempoUnitAccess(context, () => `species${species}`));
  const titleHeading = h('h1', {}, it.exercise.title);
  const speciesSelect = h(
    'select',
    {
      onchange: (event) => {
        // the work of the species being left stays saved; each species and number of voices has its own
        species = Number((event.target as HTMLSelectElement).value) as Species;
        openSlot(keepOrRegenerate);
      },
    },
    ...([1, 2, 3, 4, 5] as const).map((s) => option(String(s), it.menu.shortSpecies[s])),
  );
  const positionSelect = h(
    'select',
    {
      onchange: (event) => {
        const value = (event.target as HTMLSelectElement).value as 'above' | 'below';
        position = value;
        // in the tonal setting the cantus firmus may be completable above and not below: keep it only if it can be completed
        keepOrRegenerate();
      },
    },
    option('above', it.exercise.above),
    option('below', it.exercise.below),
  );
  const voicesSelect = h(
    'select',
    {
      onchange: (event) => {
        voices = Number((event.target as HTMLSelectElement).value) as 2 | 3 | 4;
        cantusVoice = voices - 1;
        openSlot(regenerate);
      },
    },
    ...([2, 3, 4] as const).map((n) => option(String(n), it.menu.shortVoices[n])),
  );
  const cantusVoiceSelect = h('select', {
    onchange: (event) => {
      const value = Number((event.target as HTMLSelectElement).value);
      cantusVoice = value;
      // keep the cantus firmus if it can be completed with the new arrangement, otherwise make a new one
      keepOrRegenerate();
    },
  });
  const row = (label: string, control: HTMLElement) => h('label', { class: 'row wide' }, h('span', {}, label), control);
  const positionRow = row(it.exercise.position, positionSelect);
  const activeVoiceSelect = h('select', {
    onchange: (event) => {
      const value = Number((event.target as HTMLSelectElement).value);
      activeVoice = value;
      keepOrRegenerate();
    },
  });
  const cantusVoiceRow = row(it.exercise.cantusVoice, cantusVoiceSelect);
  const activeVoiceRow = row(it.exercise.activeVoice, activeVoiceSelect);

  /** Shows what the current choices need: the position with two voices, the voice of the cantus firmus with more. */
  function syncSetup(): void {
    titleHeading.textContent = `${it.menu.shortSpecies[species]} - ${it.menu.shortVoices[voices]}`;
    speciesSelect.value = String(species);
    voicesSelect.value = String(voices);
    positionRow.hidden = voices !== 2;
    cantusVoiceRow.hidden = voices === 2;
    cantusVoiceSelect.replaceChildren(...Array.from({ length: voices }, (_, voice) => option(String(voice), it.exercise.voiceNames[voices]?.[voice] ?? '')));
    cantusVoiceSelect.value = String(cantusVoice);
    activeVoiceRow.hidden = voices === 2 || species === 1;
    activeVoiceSelect.replaceChildren(...writtenVoices().map((voice) => option(String(voice), it.exercise.voiceNames[voices]?.[voice] ?? '')));
    activeVoiceSelect.value = String(activeOf());
    modeSelect.value = setup.mode;
    showTonics();
    lengthSelect.value = String(length);
    positionSelect.value = position;
    markOffers();
  }

  const modeSelect = h(
    'select',
    {
      onchange: (event) => {
        const select = event.target as HTMLSelectElement;
        const mode = select.value as ModeChoice;
        // keep the tonic if the new mode can be written on it, otherwise the nearest the mode offers
        const tonics = tonicsFor(mode);
        const tonic = tonics.find((candidate) => samePitchClass(candidate, setup.tonic)) ?? (tonics[0] as PitchClass);
        setup = { mode, tonic };
        showTonics();
        regenerate();
      },
    },
    ...modeChoicesFor(style).map((mode) => option(mode, it.exercise.modes[mode])),
  );
  const tonicSelect = h('select', {
    onchange: (event) => {
      const select = event.target as HTMLSelectElement;
      const chosen = tonicsFor(setup.mode)[Number(select.value)];
      if (!chosen) {
        showTonics();
        return;
      }
      setup = { ...setup, tonic: chosen };
      regenerate();
    },
  });

  /** The tonics the chosen mode can be written on, with the current one selected. */
  function showTonics(): void {
    const tonics = tonicsFor(setup.mode);
    tonicSelect.replaceChildren(...tonics.map((tonic, index) => option(String(index), tonicName(tonic))));
    tonicSelect.value = String(tonics.findIndex((tonic) => samePitchClass(tonic, setup.tonic)));
  }
  const lengthSelect = h(
    'select',
    {
      onchange: (event) => {
        length = Number((event.target as HTMLSelectElement).value);
        regenerate();
      },
    },
    ...Array.from({ length: MAX_CANTUS_LENGTH - MIN_CANTUS_LENGTH + 1 }, (_, i) =>
      option(String(MIN_CANTUS_LENGTH + i), `${MIN_CANTUS_LENGTH + i} ${it.exercise.notes}`),
    ),
  );
  lengthSelect.value = String(length);
  syncSetup();

  /** The style was changed (settings or menu): the mode choices and the species on offer follow it, and its own saved work comes back. */
  function markOffers(): void {
    Array.from(speciesSelect.options).forEach((o) => (o.disabled = !styleOffers(style, Number(o.value) as Species, voices)));
    Array.from(voicesSelect.options).forEach((o) => (o.disabled = !styleOffers(style, species, Number(o.value) as 2 | 3 | 4)));
  }
  markOffers();
  function applyStyle(next: CounterpointStyle): void {
    if (next === style) return;
    stopPlayback();
    player.stop();
    style = next;
    if (!styleOffers(style, species, voices)) {
      species = 1;
      voices = 2;
      cantusVoice = 1;
      say(it.exercise.styleLimited);
    }
    const modes = modeChoicesFor(style);
    modeSelect.replaceChildren(...modes.map((mode) => option(mode, it.exercise.modes[mode])));
    if (!modes.includes(setup.mode)) setup = randomChoice(Math.floor(Math.random() * 1_000_000_000), style);
    markOffers();
    const wasSaid = message.textContent;
    openSlot(regenerate);
    if (wasSaid === it.exercise.styleLimited) say(wasSaid);
  }
  const onStyleChanged = (): void => {
    if (!page.isConnected) {
      document.removeEventListener(COUNTERPOINT_STYLE_CHANGED, onStyleChanged);
      return;
    }
    applyStyle(context.settings().counterpointStyle);
  };
  document.addEventListener(COUNTERPOINT_STYLE_CHANGED, onStyleChanged);
  /** A new cantus firmus in a new random mode and tonic. */
  function newRandomCantus(): void {
    setup = randomChoice(Math.floor(Math.random() * 1_000_000_000), style);
    // the cantus firmus sits in a random place each time (the user can then choose another one)
    if (voices === 2) position = Math.random() < 0.5 ? 'above' : 'below';
    else cantusVoice = Math.floor(Math.random() * voices);
    syncSetup();
    regenerate(true);
  }
  const newCantusButton = h('button', { class: 'chip', onclick: newRandomCantus }, it.exercise.newCantus);

  redraw();
  body.append(
    h(
      'details',
      { class: 'card' },
      h('summary', {}, it.exercise.setup),
      row(it.exercise.species, speciesSelect),
      row(it.exercise.voicesLabel, voicesSelect),
      positionRow,
      cantusVoiceRow,
      activeVoiceRow,
      row(it.exercise.mode, modeSelect),
      row(it.exercise.tonic, tonicSelect),
      row(it.exercise.length, lengthSelect),
    ),
    h('section', { class: 'card' }, sourceLine, h('div', { class: 'sheet' }, view.mount(overlay, player.playhead), veil)),
    h('section', { class: 'card' },
      h('div', { class: 'tools' }, up, down, sharp, natural, flat, restButton, tieButton, clearButton, undoButton, redoButton),
      valueRow,
    ),
    h('div', { class: 'play-row' }, h('div', { class: 'chips play' }, playAll, playCounterpoint, pauseButton, stopButton), tempoBox),
    h('div', { class: 'actions' }, newCantusButton, solutionButton),
    h('div', { class: 'actions' }, checkButton),
    solutionNote,
    message,
    result,
  );
  // with more voices the cantus firmus just made may not be completable: look for one that is, with the loader on the page
  if (!resumed && voices > 2) regenerate();
  const page = h(
    'main',
    { class: 'screen' },
    h(
      'header',
      { class: 'bar' },
      h('button', { class: 'back', onclick: () => { stopPlayback(); player.stop(); abandonSlowWork(); context.back(); } }, icon('arrowLeft')),
      titleHeading,
      h('button', { class: 'back print-btn', 'aria-label': it.exercise.savePdf, title: it.exercise.savePdf, onclick: () => { const model = view.model(); if (model) void printSheet({ title: titleHeading.textContent ?? '', lines: [sourceLine.textContent ?? ''], model }); } }, icon('print')),
      h('button', { class: 'back gear', 'aria-label': it.exercise.openSettings, onclick: () => context.open(settingsScreen) }, icon('gear')),
      h('button', { class: 'back help', 'aria-label': THEORY_LABELS.help, onclick: () => context.open(theoryScreen(species, voices, style)) }, '?'),
    ),
    // the loader is next to the body, not in it: the body cannot be used while it works, the loader's button can
    h('div', { class: 'exercise-page' }, body, loader),
  );
  return page;
};
}
