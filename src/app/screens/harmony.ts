/**
 * The harmony screen (Armonia): four voices, one chord per bar. One voice is a given melody, the user writes the other three by
 * tapping the staves, listens, and checks with the harmony rules (`rules/harmony.ts`). It reuses the counterpoint editor model
 * (four voices, first species, `keepRegister` so the melody stays where the generator put it); the melodies and the solution
 * come from the worker (`generator/jobs.ts`).
 */
import { createFocusMemory, previousUsable } from '../editor/focus';
import { canRedo, canUndo, emptyHistory, record, redo, undo, type History } from '../editor/history';
import { HARMONY_ORNAMENTS_SKILL, cantusFirmusOf, key, metre as makeMetre, midi, playbackEvents, toSeconds, type Metre, type Pitch, type PitchClass, type Voice } from '../../core';
import { generateHarmonyMelody, generateMeasuredMelody, melodyExercise, type HarmonyMelody } from '../../generator';
import { analysisLine, checkHarmony, chordNumerals, hasOrnaments, scoreHarmony, type Severity, type Violation } from '../../rules';
import { playNotes, stopPlayback } from '../audio';
import { errorRules, fingerprintOf, recordFirstCheck, suggestionCount } from '../progressStore';
import { createPlayer, transportButton } from '../player';
import { createVeil, solutionColor } from '../solutionVeil';
import type { Screen } from '../context';
import { h } from '../dom';
import { createCheckBar, missingText, showResult } from '../checkBar';
import { pageButtons, pdfButton } from '../pageButtons';
import { icon, type IconName } from '../icons';
import {
  canTie,
  canWriteUnits,
  cellAt,
  clearHeld,
  counterpointVoices,
  createEditor,
  filledCount,
  heldCells,
  emptyCount,
  joinRepeated,
  notationEvents,
  placeHeld,
  placeNote,
  playbackVoices,
  refOfEventIndex,
  eventIndexOf,
  setAccidental,
  shiftNote,
  toExercise,
  toggleTie,
  flipClef,
  keepClefs,
  voiceClefs,
  withOrnaments,
  withUnits,
  writeVoice,
  writtenUnits,
  type CellRef,
  type EditorState,
} from '../editor/model';
import { clefTapped, hitTest, locateCell } from '../editor/hit';
import { buildNotation, metreOptions, type NotationSource } from '../notation/model';
import { markKey } from '../notation/render';
import { createNotationView } from '../notation/view';
import { cancelJobs, runInWorker } from '../solverClient';
import { it, localAuthor, localLocation } from '../strings.it';
import { tempered } from '../temper';
import { violationMessage } from '../violationText';
import { groupFindings, harmonyPlaces } from '../findingGroups';
import { samePitchClass, tonicsFor } from '../tonalityChoice';
import { playbackTempo, tempoAccess, tempoControl, tempoUnitAccess } from '../tempoControl';
import { loadHarmonyWork, saveHarmonyWork } from '../work';
import { harmonyTheoryScreen } from './theory';

const PREVIEW_SECONDS = 0.7;
const LOADER_DELAY_MS = 150;

type Scale = 'major' | 'minor';
const modeOf = (scale: Scale) => (scale === 'major' ? 'ionian' : 'aeolian');

function tonicName(tonic: PitchClass): string {
  return `${it.exercise.tonicLetters[tonic.step]}${tonic.alter === 1 ? '♯' : tonic.alter === -1 ? '♭' : ''}`;
}

const option = (value: string, label: string): HTMLOptionElement => h('option', { value }, label);

/** A melody made at once, not yet checked for harmonizing (the worker's checked one replaces it). */
function quickMelody(scale: Scale, tonic: PitchClass, voice: number, seed: number, metre?: Metre): HarmonyMelody {
  const tonality = key(tonic, scale);
  for (let attempt = 0; attempt < 100; attempt++) {
    const melody = metre ? generateMeasuredMelody(tonality, voice, seed + attempt, { metre }) : generateHarmonyMelody(tonality, voice, seed + attempt);
    if (melody) return melody;
  }
  throw new Error('No melody could be generated');
}

const melodyOf = (state: EditorState): HarmonyMelody => {
  const events = cantusFirmusOf(state.cantus).events;
  return {
    tonality: state.cantus.tonality,
    pitches: events.flatMap((event) => (event.kind === 'note' ? [event.pitch] : [])) as Pitch[],
    voice: state.cantusVoice,
    source: state.cantus.source,
    ...(state.cantus.metre ? { metre: state.cantus.metre, held: events.map((_, index) => index > 0 && (events[index - 1] as { tiedToNext?: boolean }).tiedToNext === true) } : {}),
  };
};

/** The editor over a melody. With real measures the written voices may always use quavers and ties (`ornaments`). */
const editorFor = (melody: HarmonyMelody): EditorState =>
  withOrnaments(createEditor(melodyExercise(melody), 1, { voices: 4, cantusVoice: melody.voice, keepRegister: true }));

/** The notation options of an exercise: with real measures, the bar length, the first short bar and the time signature. */
const notationOptionsOf = (state: EditorState) => (state.cantus.metre ? metreOptions(state.cantus.metre) : undefined);

const randomSeed = (): number => Math.floor(Math.random() * 1_000_000);

function randomTonic(scale: Scale): PitchClass {
  const tonics = tonicsFor(modeOf(scale));
  return tonics[Math.floor(Math.random() * tonics.length)] as PitchClass;
}

export const harmonyScreen: Screen = (context) => {
  const resumed = loadHarmonyWork(localStorage);
  const startTonality = resumed?.cantus.tonality;
  let scale: Scale = startTonality?.kind === 'key' ? startTonality.scale : Math.random() < 0.5 ? 'major' : 'minor';
  let tonic: PitchClass = startTonality?.kind === 'key' ? startTonality.tonic : randomTonic(scale);
  let voice = resumed?.cantusVoice ?? 0;
  /** The time signature and upbeat chosen in the setup (a resumed exercise from before the measures has none: it shows 4/4, and the next melody has measures). */
  let metre: Metre = resumed?.cantus.metre ?? makeMetre(4);
  let state: EditorState = resumed && filledCount(resumed) > 0 ? withOrnaments(resumed) : editorFor(quickMelody(scale, tonic, voice, randomSeed(), metre));
  const kept = resumed !== undefined && filledCount(resumed) > 0;
  let hist: History<EditorState> = emptyHistory();
  let selected: CellRef | undefined;
  const focus = createFocusMemory<EditorState, CellRef>();
  let findings: { violations: Violation[]; score: number; passed: boolean; lost: string[]; chords: string } | undefined;
  let playing = false;
  let solutionDepth: number | undefined;
  /** The famous melody shown last, so it does not come twice in a row. */
  let lastFamous: string | undefined;
  const solutionOn = (): boolean => solutionDepth !== undefined && hist.past.length >= solutionDepth;
  /** The roman numerals are on the sheet: always after the correction and with a solution, while writing only if the user wants them. */
  const numeralsOn = (): boolean => findings !== undefined || solutionOn() || context.settings().harmonyNumerals;

  const view = createNotationView(() => updateOverlay(), () => context.settings().sheetView);
  const player = createPlayer(view, () => updateControls(), () => context.settings().playhead);
  const veil = createVeil();
  const overlay = h('div', { class: 'overlay' });
  const sourceLine = h('p', { class: 'muted small' });
  const result = h('section', { class: 'card', hidden: '' });
  const solutionNote = h('p', { class: 'muted small', hidden: '' }, it.exercise.solutionShown);
  const message = h('p', { class: 'muted small', role: 'status', hidden: '' });
  const say = (text?: string): void => {
    message.textContent = text ?? '';
    message.hidden = !text;
  };

  // ---- changing the state
  function commit(next: EditorState, before: CellRef | undefined = selected): void {
    if (next === state) return;
    focus.remember(state, before);
    hist = record(hist, state);
    state = next;
    findings = undefined;
    say();
    redraw();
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
    say();
    const tonality = next.cantus.tonality;
    if (tonality.kind === 'key') {
      scale = tonality.scale;
      tonic = tonality.tonic;
    }
    voice = next.cantusVoice;
    if (next.cantus.metre) metre = next.cantus.metre;
    syncSetup();
    redraw();
  }

  // ---- slow work (the worker), with the loader on the page
  let jobToken = 0;
  const loaderText = h('p', {});
  const cancelLoading = h('button', { class: 'chip', onclick: () => abandonSlowWork() }, it.exercise.loading.cancel);
  const loader = h(
    'div',
    { class: 'loader', hidden: '', role: 'status' },
    h('div', { class: 'loader-box' }, h('div', { class: 'spinner' }), loaderText, h('p', { class: 'muted small' }, it.exercise.loading.hint), cancelLoading),
  );
  const body = h('div', { class: 'exercise-body' });
  function runSlow<T>(label: string, start: () => Promise<T>, done: (value: T) => void): void {
    const token = ++jobToken;
    cancelJobs();
    body.inert = true;
    const timer = window.setTimeout(() => {
      if (token !== jobToken) return;
      loaderText.textContent = label;
      loader.hidden = false;
    }, LOADER_DELAY_MS);
    const finish = (): void => {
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
        say(it.harmony.failed);
      },
    );
  }
  function abandonSlowWork(): void {
    jobToken++;
    cancelJobs();
    loader.hidden = true;
    body.inert = false;
  }

  /** A new melody that can be harmonized, from the worker: a generated one in the chosen key, or (`famous`) possibly a famous one. */
  function newMelody(famous: boolean): void {
    const tonality = key(tonic, scale);
    runSlow(
      it.harmony.loading,
      () => runInWorker({ kind: 'harmonyMelody', tonality, voice, seed: randomSeed(), famous, metre, ...(lastFamous !== undefined ? { avoid: lastFamous } : {}) }),
      (melody) => {
        if (!melody) {
          say(it.harmony.noMelody);
          return;
        }
        lastFamous = melody.source.kind === 'published' ? melody.source.work : lastFamous;
        startOver(editorFor(melody));
      },
    );
  }

  /** "Nuova melodia": a new random major or minor key, and a generated or a famous melody. */
  function newRandomMelody(): void {
    scale = Math.random() < 0.5 ? 'major' : 'minor';
    tonic = randomTonic(scale);
    // the given melody sits in a random voice each time (the user can then choose another one)
    voice = Math.floor(Math.random() * 4);
    metre = makeMetre(Math.random() < 0.5 ? 4 : 3, Math.random() < 0.3 ? 1 : 0);
    syncSetup();
    newMelody(Math.random() < 0.4);
  }

  // ---- drawing
  function sources(): NotationSource[] {
    return voiceClefs(state).map((clef, index) => ({
      events: index === state.cantusVoice ? cantusFirmusOf(state.cantus).events : notationEvents(state, index),
      clef,
    }));
  }

  function marks(): Map<string, string> {
    const map = new Map<string, string>();
    if (solutionOn()) {
      const color = solutionColor();
      for (const voice of counterpointVoices(state)) notationEvents(state, voice).forEach((event, index) => event.kind === 'note' && map.set(markKey(voice, index), color));
      return map;
    }
    if (!findings) return map;
    const style = getComputedStyle(document.documentElement);
    const colors: Record<Severity, string> = {
      error: style.getPropertyValue('--error').trim(),
      suggestion: style.getPropertyValue('--suggestion').trim(),
      remark: style.getPropertyValue('--remark').trim(),
    };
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
    // a note held over several beats is selected at its beginning, where it is drawn
    if (selected && cellAt(state, selected)) selected = heldCells(state, selected)[0];
    // a solution on the page is not saved as the user's work: what was there before it is kept
    saveHarmonyWork(localStorage, solutionOn() ? (hist.past[(solutionDepth as number) - 1] ?? state) : state);
    const numerals = numeralsOn() ? { numerals: chordNumerals({ ...state.cantus, voices: playbackVoices(state, true).voices }) } : {};
    view.show(buildNotation(sources(), state.cantus.tonality, { ...notationOptionsOf(state), ...numerals, numberMeasures: true }), marks());
    const source = state.cantus.source;
    sourceLine.textContent =
      source.kind === 'generated' ? `${it.exercise.source}: ${it.exercise.generated}` : `${it.exercise.source}: ${localAuthor(source.author)}, ${source.work}${source.location ? `, ${localLocation(source.location)}` : ''}`;
    updateOverlay();
    updateControls();
    renderResult();
  }

  function updateOverlay(): void {
    overlay.replaceChildren();
    const geometry = view.geometry();
    if (!geometry) return;
    for (const written of counterpointVoices(state)) {
      const total = notationEvents(state, written).length;
      for (let eventIndex = 0; eventIndex < total; eventIndex++) {
        const ref = refOfEventIndex(state, eventIndex, written);
        const place = locateCell(geometry, written, eventIndex);
        if (!ref || !place) continue;
        if (cellAt(state, ref)?.content.kind === 'empty') {
          overlay.append(h('div', { class: 'cell-marker', style: `left:${place.x}px;top:${place.topLineY + 2 * place.lineSpacing}px` }));
        }
        if (selected && selected.voice === written && selected.bar === ref.bar && selected.cell === ref.cell) {
          overlay.append(h('div', { class: 'cell-cursor', style: `left:${place.x}px;top:${place.topLineY - 2 * place.lineSpacing}px;height:${8 * place.lineSpacing}px` }));
          view.reveal(place.x);
        }
      }
    }
  }

  // ---- the tools
  const iconTool = (name: IconName, label: string, action: () => void) => h('button', { class: 'tool', 'aria-label': label, title: label, onclick: action }, icon(name));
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
  const tieButton = iconTool('tie', it.exercise.tools.tie, () => selected && commit(toggleTie(state, lastHeld(selected))));
  /** The last beat of the note at a cell: the one a tie starts from. */
  const lastHeld = (ref: CellRef): CellRef => heldCells(state, ref).at(-1) ?? ref;
  const clearButton = iconTool('clear', it.exercise.tools.clear, () => selected && erase(selected));
  /** Deletes the cell and moves the focus to the note before it, so that the exercise can be deleted going backwards. */
  function erase(ref: CellRef): void {
    const next = clearHeld(state, ref);
    if (next === state) return;
    selected = previousUsable(eventIndexOf(state, ref), (i) => refOfEventIndex(state, i, ref.voice), (r) => cellAt(state, r)?.content.kind !== 'empty') ?? ref;
    commit(next, ref);
  }
  /** Empties the written voices, keeping the melody; undo brings them back. */
  const clearAllButton = iconTool('trash', it.canon.clearAll, () => {
    const before = selected;
    player.stop();
    selected = undefined;
    view.scrollToStart();
    commit(keepClefs(editorFor(melodyOf(state)), state), before);
  });
  const goTo = (step: { history: History<EditorState>; state: EditorState } | undefined): void => {
    if (!step) return;
    focus.remember(state, selected);
    selected = focus.recall(step.state) ?? selected;
    hist = step.history;
    state = keepClefs(step.state, state);
    if (selected && !cellAt(state, selected)) selected = undefined;
    // undoing back past the solution ends it (and it cannot be redone: it would count as the user's work); otherwise the next edit would bring the history back to its length and the solution would be "on" again
    if (solutionDepth !== undefined && hist.past.length < solutionDepth) {
      solutionDepth = undefined;
      hist = { past: hist.past, future: [] };
    }
    findings = undefined;
    redraw();
  };
  const undoButton = iconTool('undo', it.exercise.tools.undo, () => goTo(undo(hist, state)));
  const redoButton = iconTool('redo', it.exercise.tools.redo, () => goTo(redo(hist, state)));

  /**
   * The value of the next note, in eighths (the palette sets it, as in the fifth species): a note lasts one or more whole beats of its bar,
   * or half a beat; the semibreve only in 4/4. The dot is a button of its own, for the minim and the crotchet; choosing a value takes it off.
   */
  type NoteValue = 8 | 4 | 2 | 1;
  const VALUES: readonly NoteValue[] = [8, 4, 2, 1];
  let noteValue: NoteValue = 2;
  let dotted = false;
  const VALUE_ICONS: Readonly<Record<NoteValue, IconName>> = { 8: 'semibreve', 4: 'noteMinim', 2: 'noteCrotchet', 1: 'noteQuaver' };
  const valueOffered = (units: NoteValue): boolean => units !== 8 || state.cantus.metre?.beats === 4;
  const canDot = (units: number): boolean => units === 4 || units === 2;
  const chosenUnits = (): number => (dotted && canDot(noteValue) ? noteValue * 1.5 : noteValue);
  /** The palette shows the value of a note the user taps, so that the dot and the values act on what is seen. */
  function takeValueOf(ref: CellRef): void {
    const units = writtenUnits(state, ref);
    dotted = units === 3 || units === 6;
    noteValue = (dotted ? units / 1.5 : units) as NoteValue;
  }
  /** The selected note takes the value of the palette (with nothing selected, or an empty cell, it is the value of the next note). */
  function applyValue(): void {
    const ref = selectedNote();
    const units = chosenUnits();
    if (ref && writtenUnits(state, ref) !== units) commit(withUnits(state, ref, units));
    else updateControls();
  }
  const valueButtons = VALUES.map((units) =>
    h('button', { class: 'tool value', 'aria-label': it.exercise.values[units], title: it.exercise.values[units], onclick: () => {
      noteValue = units;
      dotted = false;
      applyValue();
    } }, icon(VALUE_ICONS[units])),
  );
  const dotButton = h('button', { class: 'tool value', 'aria-label': it.transcribe.dot, title: it.transcribe.dot, onclick: () => {
    const ref = selectedNote();
    if (ref) takeValueOf(ref);
    dotted = !dotted;
    applyValue();
  } }, icon('dot'));
  const valueRow = h('div', { class: 'values', hidden: '', role: 'group', 'aria-label': it.exercise.value }, ...valueButtons, dotButton);

  /** Shows or hides the numerals while writing; the choice is saved with the settings. */
  const numeralsButton = h('button', { class: 'tool numerals-toggle', 'aria-label': it.harmony.numerals, title: it.harmony.numerals, onclick: () => {
    context.update({ harmonyNumerals: !context.settings().harmonyNumerals });
    redraw();
  } }, 'I–V');

  function updateControls(): void {
    const note = selectedNote();
    numeralsButton.classList.toggle('active', numeralsOn());
    numeralsButton.setAttribute('aria-pressed', String(numeralsOn()));
    // after the correction and with a solution they are always shown
    numeralsButton.disabled = findings !== undefined || solutionOn();
    tieButton.hidden = !state.ornaments;
    valueRow.hidden = !state.cantus.metre;
    if (!valueOffered(noteValue)) noteValue = 2;
    valueRow.classList.toggle('five', valueOffered(8));
    tieButton.disabled = !selected || !canTie(state, lastHeld(selected));
    VALUES.forEach((units, index) => {
      const button = valueButtons[index] as HTMLButtonElement;
      button.classList.toggle('active', noteValue === units);
      button.hidden = !valueOffered(units);
      button.disabled = selected ? !canWriteUnits(state, selected, units) : false;
    });
    // the dot: on the selected note when there is one, else on the value of the next note
    const plainUnits = note ? writtenUnits(state, note) : noteValue;
    const hasDot = note ? plainUnits === 3 || plainUnits === 6 : dotted;
    dotButton.classList.toggle('active', hasDot);
    dotButton.disabled = !hasDot && (!canDot(plainUnits) || (selected !== undefined && !canWriteUnits(state, selected, plainUnits * 1.5)));
    for (const button of [up, down, sharp, natural, flat]) button.disabled = !note;
    clearButton.disabled = !selected || cellAt(state, selected)?.content.kind === 'empty';
    clearAllButton.disabled = filledCount(state) === 0 || solutionOn();
    undoButton.disabled = !canUndo(hist);
    redoButton.disabled = !canRedo(hist) || solutionOn();
    checkBar.show(solutionOn() ? it.exercise.missing.solution : missingText(emptyCount(state), true));
    solutionNote.hidden = !solutionOn();
    veil.hidden = !solutionOn();
    solutionButton.textContent = solutionOn() ? it.exercise.hideSolution : it.exercise.solution;
    if (solutionOn()) for (const button of [up, down, sharp, natural, flat, clearButton, tieButton, ...valueButtons, dotButton]) button.disabled = true;
    const status = player.state();
    playing = status === 'playing';
    playAll.disabled = playing;
    playWritten.disabled = playing || filledCount(state) === 0;
    pauseButton.disabled = !playing;
    stopButton.disabled = status === 'stopped';
  }

  // ---- listening
  function previewSelected(): void {
    if (!selected || playing) return;
    const content = cellAt(state, selected)?.content;
    if (content?.kind === 'note') void playNotes(tempered(context, [{ voiceIndex: 0, midi: midi(content.pitch), pitch: content.pitch, startSeconds: 0, durationSeconds: PREVIEW_SECONDS }], state.cantus.tonality), context.settings().sound);
  }

  function play(withGiven: boolean): void {
    const { voices, indexes } = playbackVoices(state, withGiven);
    const tempo = playbackTempo(context, 'harmony');
    player.play(
      { mode: withGiven ? 'all' : 'written', notes: tempered(context, toSeconds(playbackEvents(voices, indexes), tempo), state.cantus.tonality), sequences: voices, tempo },
      context.settings().sound,
    );
  }
  const playAll = transportButton('play', it.exercise.play, () => play(true));
  const playWritten = transportButton('playPart', it.harmony.playWritten, () => play(false));
  const pauseButton = transportButton('pause', it.exercise.pause, () => player.pause());
  const stopButton = transportButton('stop', it.exercise.stop, () => player.stop());

  /** "Mostra soluzione"; while a solution is on the page it is "Nascondi soluzione" and gives the user's work back (like Annulla). */
  const solutionButton = h('button', { class: 'chip', onclick: () => (solutionOn() ? undoButton.click() : showSolution()) }, it.exercise.solution);

  // ---- a solution
  function showSolution(): void {
    stopPlayback();
    player.stop();
    const melody = melodyOf(state);
    runSlow(
      it.harmony.solutionLoading,
      () => runInWorker({ kind: 'harmonySolution', melody, seed: randomSeed() }),
      (solved) => {
        if (!solved) {
          say(it.harmony.noSolution);
          return;
        }
        let next = editorFor(melody);
        for (const written of counterpointVoices(next)) next = writeVoice(next, solved.exercise.voices[written] as Voice, written);
        const before = selected;
        selected = undefined;
        commit(keepClefs(joinRepeated(next), state), before);
        solutionDepth = hist.past.length;
        redraw();
      },
    );
  }

  // ---- checking
  const checkBar = createCheckBar([playAll, playWritten, pauseButton, stopButton], it.exercise.check, () => check());
  function check(): void {
    if (solutionOn()) return;
    const exercise = toExercise(state);
    if (!exercise) return;
    // the answer itself says how to read it: with quavers or suspensions the notes outside the chords are judged as decorations
    const ornaments = hasOrnaments(exercise);
    const violations = checkHarmony(exercise, { ornaments });
    const score = scoreHarmony(exercise, violations, { ornaments });
    const lost: string[] = [];
    const { contraryPenalty, contraryShare } = score.breakdown;
    if (contraryPenalty >= 0.5) lost.push(`${it.exercise.lostContrary} ${Math.round(contraryShare * 100)}%: −${Math.round(contraryPenalty)}`);
    recordFirstCheck({ skill: ornaments ? HARMONY_ORNAMENTS_SKILL : 'harmony', score: score.score, passed: score.passed, errors: errorRules(violations), suggestions: suggestionCount(violations) }, fingerprintOf(state));
    findings = { violations, score: score.score, passed: score.passed, lost, chords: analysisLine(exercise, { ornaments }) };
    redraw();
    showResult(result);
  }

  function renderResult(): void {
    result.replaceChildren();
    result.hidden = findings === undefined;
    if (!findings) return;
    const order: Record<Severity, number> = { error: 0, suggestion: 1, remark: 2 };
    const sorted = [...findings.violations].sort((a, b) => order[a.severity] - order[b.severity]);
    result.append(h('h2', { class: findings.passed ? 'passed' : 'failed' }, `${it.exercise.score}: ${findings.score}/100 — ${findings.passed ? it.exercise.passed : it.exercise.failed}`));
    result.append(h('p', { class: 'muted small' }, `${it.harmony.chords}: ${findings.chords}`));
    if (sorted.filter((v) => v.severity !== 'remark').length === 0) result.append(h('p', {}, it.exercise.noFindings));
    if (findings.lost.length > 0) result.append(h('p', { class: 'muted small' }, `${it.exercise.lostPoints}: ${findings.lost.join('; ')}`));
    result.append(
      h(
        'ul',
        { class: 'findings' },
        ...groupFindings(sorted, violationMessage).map(({ severity, message, violations }) => {
          const places = harmonyPlaces(violations, { bar: it.exercise.bar, bars: it.exercise.bars, beat: it.harmony.beat, secondQuaver: it.harmony.secondQuaver });
          return h('li', { class: `finding ${severity}` }, h('strong', {}, `${it.exercise.severity[severity]}${places ? ` · ${places}` : ''}`), h('span', {}, ` ${message}`));
        }),
      ),
    );
  }

  // ---- tapping the staves
  view.element.addEventListener('click', (event) => {
    if (solutionOn()) return; // the sheet is locked until the solution is undone
    const geometry = view.geometry();
    const svg = view.element.querySelector('svg');
    if (!geometry || !svg) return;
    const box = svg.getBoundingClientRect();
    const x = ((event.clientX - box.left) * geometry.width) / box.width;
    const y = ((event.clientY - box.top) * geometry.height) / box.height;
    // a tap on a clef swaps it, as in the counterpoint exercise: only the drawing changes, so it is not in the undo history
    const flipped = clefTapped(geometry, x, y);
    if (flipped !== undefined) {
      state = flipClef(state, flipped);
      redraw();
      return;
    }
    for (const written of counterpointVoices(state)) {
      const hit = hitTest(geometry, written, x, y);
      if (!hit) continue;
      const ref = refOfEventIndex(state, hit.eventIndex, written);
      if (!ref) return;
      const content = cellAt(state, ref)?.content;
      const before = selected;
      selected = heldCells(state, ref)[0] ?? ref;
      if (content?.kind === 'note' && content.pitch.octave * 7 + content.pitch.step === hit.diatonic) {
        takeValueOf(selected);
        updateOverlay();
        updateControls();
        previewSelected();
        return;
      }
      if (content?.kind === 'empty') {
        // an empty cell takes a note of the chosen value, as in the fifth species
        commit(placeHeld(state, ref, hit.diatonic, chosenUnits()), before);
        previewSelected();
        return;
      }
      takeValueOf(selected);
      commit(placeNote(state, ref, hit.diatonic), before);
      previewSelected();
      return;
    }
    selected = undefined;
    updateOverlay();
    updateControls();
  });

  // ---- the page
  const row = (label: string, control: HTMLElement) => h('label', { class: 'row wide' }, h('span', {}, label), control);
  const voiceSelect = h(
    'select',
    {
      onchange: (event) => {
        voice = Number((event.target as HTMLSelectElement).value);
        newMelody(false);
      },
    },
    ...it.exercise.voiceNames[4]!.map((name, index) => option(String(index), name)),
  );
  const scaleSelect = h(
    'select',
    {
      onchange: (event) => {
        scale = (event.target as HTMLSelectElement).value as Scale;
        const tonics = tonicsFor(modeOf(scale));
        tonic = tonics.find((candidate) => samePitchClass(candidate, tonic)) ?? (tonics[0] as PitchClass);
        syncSetup();
        newMelody(false);
      },
    },
    option('major', it.harmony.major),
    option('minor', it.harmony.minor),
  );
  const tonicSelect = h('select', {
    onchange: (event) => {
      const chosen = tonicsFor(modeOf(scale))[Number((event.target as HTMLSelectElement).value)];
      if (!chosen) return;
      tonic = chosen;
      newMelody(false);
    },
  });
  const metreSelect = h(
    'select',
    {
      onchange: (event) => {
        metre = makeMetre(Number((event.target as HTMLSelectElement).value) as 3 | 4, metre.upbeat);
        newMelody(false);
      },
    },
    option('4', '4/4'),
    option('3', '3/4'),
  );
  const upbeatSelect = h(
    'select',
    {
      onchange: (event) => {
        metre = makeMetre(metre.beats, Number((event.target as HTMLSelectElement).value));
        newMelody(false);
      },
    },
    option('0', it.harmony.upbeatNone),
    option('1', it.harmony.upbeatBeats[1]),
    option('2', it.harmony.upbeatBeats[2]),
  );
  function syncSetup(): void {
    metreSelect.value = String(metre.beats);
    upbeatSelect.value = String(metre.upbeat);
    voiceSelect.value = String(voice);
    scaleSelect.value = scale;
    const tonics = tonicsFor(modeOf(scale));
    tonicSelect.replaceChildren(...tonics.map((candidate, index) => option(String(index), tonicName(candidate))));
    tonicSelect.value = String(tonics.findIndex((candidate) => samePitchClass(candidate, tonic)));
  }
  syncSetup();

  redraw();
  body.append(
    h('details', { class: 'card' }, h('summary', {}, it.harmony.setup), row(it.harmony.givenVoice, voiceSelect), row(it.harmony.scale, scaleSelect), row(it.exercise.tonic, tonicSelect), row(it.harmony.metre, metreSelect), row(it.harmony.upbeat, upbeatSelect)),
    h('section', { class: 'card' }, h('div', { class: 'sheet-top' }, sourceLine, h('span', { class: 'sheet-buttons' }, numeralsButton, pdfButton(view.model, () => ({ title: it.harmony.title, lines: [sourceLine.textContent ?? ''] })))), h('div', { class: 'sheet' }, view.mount(overlay, player.playhead), veil)),
    h('section', { class: 'card' }, h('div', { class: 'tools' }, up, down, sharp, natural, flat, tieButton, clearButton, clearAllButton, undoButton, redoButton), valueRow),
    h('div', { class: 'play-row' }, tempoControl(context, tempoAccess(context, () => 'harmony'), false, tempoUnitAccess(context, () => 'harmony'))),
    h('div', { class: 'actions' }, h('button', { class: 'chip', onclick: newRandomMelody }, it.harmony.newMelody), solutionButton),
    solutionNote,
    message,
    result,
    checkBar.element,
  );
  // a new exercise starts with a melody made at once; the worker's one, checked to be harmonizable, replaces it
  if (!kept) newMelody(false);
  return h(
    'main',
    { class: 'screen has-bottom-bar' },
    h(
      'header',
      { class: 'bar' },
      h('button', { class: 'back', onclick: () => { stopPlayback(); player.stop(); abandonSlowWork(); context.back(); } }, icon('arrowLeft')),
      h('h1', {}, it.harmony.title),
      pageButtons(context, { theory: () => harmonyTheoryScreen(melodyOf(state)), help: () => ({ id: 'harmony', title: it.harmony.title }) }),
    ),
    h('div', { class: 'exercise-page' }, body, loader),
  );
};
