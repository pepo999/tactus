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
  type PitchClass,
  type Species,
  type Tonality,
  type Voice,
} from '../../core';
import {
  GenerationError,
  generateCantusFirmus,
  hasMultiSolution,
  MAX_CANTUS_LENGTH,
  MIN_CANTUS_LENGTH,
  solveMulti,
  solveMultiSpecies,
  solveSpecies1,
  solveSpecies2,
  solveSpecies3,
  solveSpecies4,
  solveSpecies5,
} from '../../generator';
import {
  checkExercise,
  messageIt,
  SCORING,
  scoreExercise,
  UnsupportedExerciseError,
  type Severity,
  type Violation,
} from '../../rules';
import { playNotes, stopPlayback } from '../audio';
import type { Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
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
import { tempoControl } from '../tempoControl';
import { THEORY_LABELS } from '../theory/content.it';
import { settingsScreen } from './settings';
import { theoryScreen } from './theory';
import { buildNotation, type NotationSource } from '../notation/model';
import { markKey } from '../notation/render';
import { createNotationView } from '../notation/view';
import { it } from '../strings.it';
import { choiceOf, MODE_CHOICES, randomChoice, samePitchClass, tonalityOf, tonicsFor, type ModeChoice } from '../tonalityChoice';
import { loadWork, saveWorkSlot, slotKey, type SavedWork, type WorkSlots } from '../work';

const PREVIEW_SECONDS = 0.7;

function generate(tonality: Tonality, length: number, seed: number): Exercise {
  try {
    return generateCantusFirmus({ tonality, length, seed });
  } catch (error) {
    if (error instanceof GenerationError) return generateCantusFirmus({ tonality, length, seed: seed + 1 });
    throw error;
  }
}

/** True when the cantus firmus can be completed in this arrangement (always so with two voices). */
function completable(cantus: Exercise, { voices, cantusVoice }: Arrangement): boolean {
  if (voices === 2) return true;
  // the skeleton in semibreves is what decides; filling the active voice usually works (a solution is looked for again at each press)
  return hasMultiSolution({ cantus, voices, cantusVoice });
}

/** Seeds tried to find a cantus firmus that can be completed to three or four voices. */
const MULTI_ATTEMPTS = 8;

/** Every generated cantus firmus can be completed in two voices; with more voices some cannot, so those are skipped. */
function newCantus(tonality: Tonality, length: number, seed: number, arrangement: Arrangement): Exercise {
  let cantus = generate(tonality, length, seed);
  for (let attempt = 1; attempt < MULTI_ATTEMPTS && !completable(cantus, arrangement); attempt++) {
    cantus = generate(tonality, length, seed + 17 * attempt);
  }
  return cantus;
}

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
    let species: Species = initialSpecies;
    let position: 'above' | 'below' = 'above';
    let voices: 2 | 3 | 4 = initialVoices;
    /** With three or four voices: which one sings the cantus firmus (0 = highest). */
    let cantusVoice = voices - 1;
    /** With more voices and a species after the first: the voice that moves in the species (never the cantus firmus). */
    let activeVoice = 0;
    const writtenVoices = (): number[] => Array.from({ length: voices }, (_, voice) => voice).filter((voice) => voice !== cantusVoice);
    const activeOf = (): number => (writtenVoices().includes(activeVoice) ? activeVoice : (writtenVoices()[0] as number));
    const arrangement = (): Arrangement => (voices === 2 ? arrangementOf(position) : { voices, cantusVoice, active: activeOf() });
    /** Mode (or major/minor) and tonic of the cantus firmus: random at the start, then the user's choice. */
    let setup = randomChoice(Math.floor(Math.random() * 1_000_000_000));
    let length = 9;
    let seed = Math.floor(Math.random() * 1_000_000);
    /** What was saved from earlier sessions, one slot for each species and number of voices. */
    let work: WorkSlots = loadWork(localStorage);
    /** A saved exercise is brought back only if something was written in it; an empty one is made again, with a new mode and tonic. */
    const usableSlot = (sp: Species, vs: 2 | 3 | 4): SavedWork | undefined => {
      const saved = work[slotKey(sp, vs)];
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
    let state: EditorState = resumed?.editor ?? createEditor(newCantus(tonalityOf(setup.mode, setup.tonic), length, seed, arrangement()), species, arrangement());
    let history: EditorState[] = [];
    let selected: CellRef | undefined;
    let findings: { violations: Violation[]; score: number; passed: boolean; lost: string[] } | { unsupported: true } | undefined;
    let playing = false;
    /** Species 5: the value (in eighths: 8, 4, 2, 1) of the next note to write. */
    let noteValue = 4;
    /** Length of the history just after a solution was shown: while it is at least this long, the work is the solver's, not the user's. */
    let solutionDepth: number | undefined;
    const solutionOn = (): boolean => solutionDepth !== undefined && history.length >= solutionDepth;

    const view = createNotationView(() => updateOverlay());
    const overlay = h('div', { class: 'overlay' });
    const sourceLine = h('p', { class: 'muted small' });
    const result = h('section', { class: 'card', hidden: '' });
    const solutionNote = h('p', { class: 'muted small', hidden: '' }, it.exercise.solutionShown);

    // ---- changing the state
    function commit(next: EditorState): void {
      if (next === state) return;
      history = [...history, state];
      state = next;
      findings = undefined;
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
      const saved = usableSlot(species, voices);
      syncSetup();
      if (saved) adopt(saved);
      else otherwise();
      syncSetup();
    }

    function startOver(next: EditorState): void {
      stopPlayback();
      state = next;
      history = [];
      solutionDepth = undefined;
      selected = undefined;
      findings = undefined;
      redraw();
    }

    /** Asked when changing the setup in the middle of an exercise, not when it has been checked. */
    function confirmDiscard(): boolean {
      return filledCount(state) === 0 || (findings !== undefined && !('unsupported' in findings)) || window.confirm(it.exercise.confirmReset);
    }

    function regenerate(): void {
      seed = Math.floor(Math.random() * 1_000_000);
      startOver(createEditor(newCantus(tonalityOf(setup.mode, setup.tonic), length, seed, arrangement()), species, arrangement()));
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
      work = saveWorkSlot(localStorage, work, { editor: state }).slots;
      const tonality = state.cantus.tonality;
      view.show(buildNotation(sources(), tonality), marks());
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
          }
        }
      }
    }

    // ---- the tools
    const tool = (label: string, action: () => void) => h('button', { class: 'tool', onclick: action }, label);
    const selectedNote = () => (selected && cellAt(state, selected)?.content.kind === 'note' ? selected : undefined);
    const edit = (change: (ref: CellRef) => EditorState) => () => {
      const ref = selectedNote();
      if (ref) {
        commit(change(ref));
        previewSelected();
      }
  };

  const up = tool(it.exercise.tools.up, edit((ref) => shiftNote(state, ref, 1)));
  const down = tool(it.exercise.tools.down, edit((ref) => shiftNote(state, ref, -1)));
  const sharp = tool(it.exercise.tools.sharp, edit((ref) => setAccidental(state, ref, 'sharp')));
  const natural = tool(it.exercise.tools.natural, edit((ref) => setAccidental(state, ref, 'natural')));
  const flat = tool(it.exercise.tools.flat, edit((ref) => setAccidental(state, ref, 'flat')));
  const restButton = tool(it.exercise.tools.rest, () => selected && commit(setRest(state, selected, noteValue)));
  const tieButton = tool(it.exercise.tools.tie, () => selected && commit(toggleTie(state, selected)));
  const clearButton = tool(it.exercise.tools.clear, () => selected && commit(clearCell(state, selected)));
  const undoButton = tool(it.exercise.tools.undo, () => {
    const previous = history.at(-1);
    if (!previous) return;
    history = history.slice(0, -1);
    state = previous;
    findings = undefined;
    redraw();
  });

  /** Species 5: the user chooses the value of the notes, here, instead of a rhythm for the bar. */
  const valueButtons = ([8, 4, 2, 1] as const).map((units) =>
    h('button', {
      class: 'tool value',
      onclick: () => {
        noteValue = units;
        const cell = selected && cellAt(state, selected);
        if (selected && cell && cell.content.kind !== 'empty' && unitsOfCell(cell) !== units) commit(setValue(state, selected, units));
        else updateControls();
      },
    }, it.exercise.values[units]),
  );
  const valueRow = h('div', { class: 'values', hidden: '' }, h('span', { class: 'muted small' }, it.exercise.value), ...valueButtons);

  function updateControls(): void {
    const note = selectedNote();
    for (const button of [up, down, sharp, natural, flat]) button.disabled = !note;
    restButton.disabled = !selected || !canRest(state, selected);
    tieButton.disabled = !selected || !canTie(state, selected);
    clearButton.disabled = !selected || cellAt(state, selected)?.content.kind === 'empty';
    undoButton.disabled = history.length === 0;
    checkButton.disabled = !isComplete(state) || solutionOn();
    solutionNote.hidden = !solutionOn();
    playAll.disabled = playing;
    playCounterpoint.disabled = playing || filledCount(state) === 0;
    stopButton.disabled = !playing;

    valueRow.hidden = state.species !== 5;
    ([8, 4, 2, 1] as const).forEach((units, index) => {
      const button = valueButtons[index] as HTMLButtonElement;
      button.classList.toggle('active', noteValue === units);
      button.disabled = selected ? !canSetValue(state, selected, units) : false;
    });
  }

  // ---- listening
  function soundOf(pitchMidi: number): void {
    void playNotes([{ voiceIndex: 0, midi: pitchMidi, startSeconds: 0, durationSeconds: PREVIEW_SECONDS }], context.settings().sound);
  }

  /** Plays the selected note alone, as feedback while writing. */
  function previewSelected(): void {
    if (!selected) return;
    const content = cellAt(state, selected)?.content;
    if (content?.kind === 'note' && !playing) soundOf(midi(content.pitch));
  }

  function play(withCantus: boolean): void {
    const { voices, indexes } = playbackVoices(state, withCantus);
    const notes = toSeconds(playbackEvents(voices, indexes), context.settings().tempo);
    playing = true;
    updateControls();
    void playNotes(notes, context.settings().sound, () => {
      playing = false;
      updateControls();
    });
  }

  const playAll = h('button', { class: 'chip', onclick: () => play(true) }, `▶ ${it.exercise.play}`);
  const playCounterpoint = h('button', { class: 'chip', onclick: () => play(false) }, `▶ ${it.exercise.playCounterpoint}`);
  const stopButton = h('button', {
    class: 'chip',
    onclick: () => {
      stopPlayback();
      playing = false;
      updateControls();
    },
  }, `■ ${it.exercise.stop}`);

  // ---- checking
  // ---- a solution
  function solve(solutionSeed: number) {
    if (voices !== 2) {
      if (species !== 1) return solveMultiSpecies({ cantus: state.cantus, voices, cantusVoice, active: activeOf(), species, seed: solutionSeed });
      return solveMulti({ cantus: state.cantus, voices, cantusVoice, seed: solutionSeed });
    }
    const options = { cantus: state.cantus, position, seed: solutionSeed };
    return { 1: solveSpecies1, 2: solveSpecies2, 3: solveSpecies3, 4: solveSpecies4, 5: solveSpecies5 }[species](options);
  }

  /** Writes a solution of the solver into the exercise. It can be undone, like any other change. */
  function showSolution(): void {
    if (filledCount(state) > 0 && !window.confirm(it.exercise.confirmSolution)) return;
    stopPlayback();
    const solved = solve(Math.floor(Math.random() * 1_000_000));
    if (!solved) {
      window.alert(it.exercise.noSolution);
      return;
    }
    let next = createEditor(state.cantus, species, arrangement());
    for (const voice of counterpointVoices(next)) next = writeVoice(next, solved.exercise.voices[voice] as Voice, voice);
    selected = undefined;
    commit(next);
    solutionDepth = history.length;
    updateControls();
  }

  const checkButton = h('button', { class: 'primary', onclick: () => check() }, it.exercise.check);

  function check(): void {
    if (solutionOn()) return;
    const exercise = toExercise(state);
    if (!exercise) return;
    try {
      const violations = checkExercise(exercise);
      const score = scoreExercise(exercise, violations);
      const { imperfectPenalty, contraryPenalty, imperfectShare, contraryShare } = score.breakdown;
      const percent = (share: number) => `${Math.round(share * 100)}%`;
      const lost: string[] = [];
      if (imperfectPenalty >= 0.5) lost.push(`${it.exercise.lostImperfect} ${percent(imperfectShare)} (${it.exercise.lostOf} ${percent(SCORING.imperfectTarget)}): −${Math.round(imperfectPenalty)}`);
      if (contraryPenalty >= 0.5) lost.push(`${it.exercise.lostContrary} ${percent(contraryShare)} (${it.exercise.lostOf} ${percent(SCORING.contraryTarget)}): −${Math.round(contraryPenalty)}`);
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
            h('span', {}, ` ${messageIt(violation)}`),
          ),
        ),
      ),
    );
  }

  // ---- tapping the staff
  view.element.addEventListener('click', (event) => {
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
      if (placed?.kind === 'note' && !playing) soundOf(midi(placed.pitch));
      return;
    }
    commit(placeNote(state, ref, hit.diatonic));
    previewSelected();
  });

  // ---- the page
  const titleHeading = h('h1', {}, it.exercise.title);
  const speciesSelect = h(
    'select',
    {
      onchange: (event) => {
        // the work of the species being left stays saved; each species and number of voices has its own
        species = Number((event.target as HTMLSelectElement).value) as Species;
        openSlot(() => (completable(state.cantus, arrangement()) ? startOver(createEditor(state.cantus, species, arrangement())) : regenerate()));
      },
    },
    ...([1, 2, 3, 4, 5] as const).map((s) => option(String(s), `${it.exercise.species} ${s}`)),
  );
  const positionSelect = h(
    'select',
    {
      onchange: (event) => {
        const value = (event.target as HTMLSelectElement).value as 'above' | 'below';
        if (!confirmDiscard()) {
          (event.target as HTMLSelectElement).value = position;
          return;
        }
        position = value;
        startOver(createEditor(state.cantus, species, arrangement()));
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
    ...([2, 3, 4] as const).map((n) => option(String(n), it.menu.voices[n])),
  );
  const cantusVoiceSelect = h('select', {
    onchange: (event) => {
      const value = Number((event.target as HTMLSelectElement).value);
      if (!confirmDiscard()) {
        (event.target as HTMLSelectElement).value = String(cantusVoice);
        return;
      }
      cantusVoice = value;
      // keep the cantus firmus if it can be completed with the new arrangement, otherwise make a new one
      if (completable(state.cantus, arrangement())) startOver(createEditor(state.cantus, species, arrangement()));
      else regenerate();
    },
  });
  const row = (label: string, control: HTMLElement) => h('label', { class: 'row wide' }, h('span', {}, label), control);
  const positionRow = row(it.exercise.position, positionSelect);
  const activeVoiceSelect = h('select', {
    onchange: (event) => {
      const value = Number((event.target as HTMLSelectElement).value);
      if (!confirmDiscard()) {
        (event.target as HTMLSelectElement).value = String(activeOf());
        return;
      }
      activeVoice = value;
      if (completable(state.cantus, arrangement())) startOver(createEditor(state.cantus, species, arrangement()));
      else regenerate();
    },
  });
  const cantusVoiceRow = row(it.exercise.cantusVoice, cantusVoiceSelect);
  const activeVoiceRow = row(it.exercise.activeVoice, activeVoiceSelect);

  /** Shows what the current choices need: the position with two voices, the voice of the cantus firmus with more. */
  function syncSetup(): void {
    titleHeading.textContent = `${species}ª specie · ${voices} voci`;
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
  }

  const modeSelect = h(
    'select',
    {
      onchange: (event) => {
        const select = event.target as HTMLSelectElement;
        if (!confirmDiscard()) {
          select.value = setup.mode;
          return;
        }
        const mode = select.value as ModeChoice;
        // keep the tonic if the new mode can be written on it, otherwise the nearest the mode offers
        const tonics = tonicsFor(mode);
        const tonic = tonics.find((candidate) => samePitchClass(candidate, setup.tonic)) ?? (tonics[0] as PitchClass);
        setup = { mode, tonic };
        showTonics();
        regenerate();
      },
    },
    ...MODE_CHOICES.map((mode) => option(mode, it.exercise.modes[mode])),
  );
  const tonicSelect = h('select', {
    onchange: (event) => {
      const select = event.target as HTMLSelectElement;
      const chosen = tonicsFor(setup.mode)[Number(select.value)];
      if (!chosen || !confirmDiscard()) {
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
        if (!confirmDiscard()) {
          (event.target as HTMLSelectElement).value = String(length);
          return;
        }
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
  /** A new cantus firmus in a new random mode and tonic. */
  function newRandomCantus(): void {
    setup = randomChoice(Math.floor(Math.random() * 1_000_000_000));
    syncSetup();
    regenerate();
  }
  const newCantusButton = h('button', { class: 'chip', onclick: newRandomCantus }, it.exercise.newCantus);

  redraw();
  return h(
    'main',
    { class: 'screen' },
    h(
      'header',
      { class: 'bar' },
      h('button', { class: 'back', onclick: () => { stopPlayback(); context.back(); } }, '←'),
      titleHeading,
      h('button', { class: 'back gear', 'aria-label': it.exercise.openSettings, onclick: () => context.open(settingsScreen) }, icon('gear')),
      h('button', { class: 'back help', 'aria-label': THEORY_LABELS.help, onclick: () => context.open(theoryScreen(species, voices)) }, '?'),
    ),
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
    h('section', { class: 'card' }, h('div', { class: 'notation-wrap' }, view.element, overlay), sourceLine, h('p', { class: 'muted small' }, it.exercise.hint)),
    h('section', { class: 'card' },
      h('div', { class: 'tools' }, up, down, sharp, natural, flat, restButton, tieButton, clearButton, undoButton),
      valueRow,
    ),
    h('div', { class: 'chips play' }, playAll, playCounterpoint, stopButton),
    tempoControl(context),
    h('div', { class: 'actions' }, newCantusButton, h('button', { class: 'chip', onclick: showSolution }, it.exercise.solution)),
    h('div', { class: 'actions' }, checkButton),
    solutionNote,
    result,
  );
};
}
