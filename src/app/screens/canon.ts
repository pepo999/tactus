/**
 * The canon screen (design: docs/canon-design.md, sections 6 and 12). The user writes the leader, sets the options and presses
 * "Genera", which writes the follower; then changes its accidentals, writes the free bars and presses "Correggi". The editor
 * logic is `editor/canon.ts` (pure) and the choices of the setup are `editor/canonChoices.ts`; this file connects them to the
 * page, like `harmony.ts` and `exercise.ts`. A new canon and a solution come from the worker (`generator/jobs.ts`).
 */
import { canonKind, hashText, key, midi, playbackEvents, toSeconds, type CanonSpec, type PitchClass, type Tonality } from '../../core';
import { checkExercise, scoreExercise, SCORING, type Severity, type Violation } from '../../rules';
import { playNotes, stopPlayback } from '../audio';
import { errorRules, recordFirstCheck, suggestionCount } from '../progressStore';
import { createPlayer, transportButton } from '../player';
import { createVeil, solutionColor } from '../solutionVeil';
import type { Screen } from '../context';
import { h } from '../dom';
import { icon, type IconName } from '../icons';
import {
  boundaryMarks,
  canCheck,
  canonClefs,
  canonNotationEvents,
  canSetValue,
  cellAt,
  clearCell,
  eventIndexOf,
  filledCount,
  fromGenerated,
  generateFollower,
  hitCell,
  isWritable,
  leaderFrom,
  newCanonState,
  nextEmptyCell,
  placeNote,
  playbackVoices,
  refOfEventIndex,
  setAccidental,
  setSpec,
  setValue,
  shiftNote,
  staffOfVoice,
  toExercise,
  toggleTie,
  toolbarFor,
  voiceOfStaff,
  type CanonCellRef,
  type CanonEditorState,
  type CanonVoice,
} from '../editor/canon';
import { applyChoice, DEFAULT_CANON_SPEC, offeredValues, randomOffered, valueOf, type ChoiceField, type ChoiceValue } from '../editor/canonChoices';
import { locateCell } from '../editor/hit';
import { unitsOfCell } from '../editor/model';
import { buildNotation, type NotationSource } from '../notation/model';
import { markKey } from '../notation/render';
import { createNotationView } from '../notation/view';
import { cancelJobs, runInWorker } from '../solverClient';
import { it } from '../strings.it';
import { violationMessage } from '../violationText';
import { randomChoice, samePitchClass, tonicsFor } from '../tonalityChoice';
import { playbackTempo, tempoControl, tempoUnitAccess } from '../tempoControl';
import { THEORY_LABELS } from '../theory/content.it';
import { loadCanonWork, saveCanonWork } from '../work';
import { settingsScreen } from './settings';
import { canonTheoryScreen } from './theory';

const PREVIEW_SECONDS = 0.7;
const LOADER_DELAY_MS = 150;

type Scale = 'major' | 'minor';
const modeOf = (scale: Scale) => (scale === 'major' ? 'ionian' : 'aeolian');
const randomSeed = (): number => Math.floor(Math.random() * 1_000_000);
const option = (value: string, label: string): HTMLOptionElement => h('option', { value }, label);

function tonicName(tonic: PitchClass): string {
  return `${it.exercise.tonicLetters[tonic.step]}${tonic.alter === 1 ? '♯' : tonic.alter === -1 ? '♭' : ''}`;
}

/** "after 1½ bars": the delay (in eighths of a bar of eight) as words. */
export function delayLabel(eighths: number): string {
  const bars = Math.floor(eighths / 8);
  if (eighths === 0) return it.canon.delayNone;
  const half = eighths % 8 === 4;
  const text = it.canon;
  if (bars === 0) return text.delayHalf;
  if (half) return (bars === 1 ? text.delayOneAndHalf : text.delayBarsAndHalf).replace('{n}', String(bars));
  return (bars === 1 ? text.delayOne : text.delayBars).replace('{n}', String(bars));
}

/** "Quinta sopra", "Ottava sotto", "Unisono". */
export function intervalLabel(steps: number): string {
  const name = it.canon.intervalNames[Math.abs(steps)] ?? String(steps);
  return steps === 0 ? name : `${name} ${steps > 0 ? it.canon.above : it.canon.below}`;
}

const sortedValues = (values: ChoiceValue[]): ChoiceValue[] => [...values].sort((a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b))));

export const canonScreen: Screen = (context) => {
  const resumed = loadCanonWork(localStorage);
  const kept = resumed !== undefined && filledCount(resumed) > 0;
  const freshTonality = (): Tonality => {
    const { mode, tonic } = randomChoice(randomSeed(), 'tonal');
    return key(tonic, mode === 'ionian' ? 'major' : 'minor');
  };
  let state: CanonEditorState = kept ? resumed : (newCanonState(DEFAULT_CANON_SPEC, freshTonality(), randomSeed()) as CanonEditorState);
  let history: CanonEditorState[] = [];
  let selected: CanonCellRef | undefined;
  let findings: { violations: Violation[]; score: number; passed: boolean; lost: string[] } | undefined;
  let playing = false;
  /** The value (in eighths: 8, 4, 2, 1) of the next note written in the florid level. */
  let noteValue = 4;
  let solutionDepth: number | undefined;
  const solutionOn = (): boolean => solutionDepth !== undefined && history.length >= solutionDepth;

  const view = createNotationView(() => updateOverlay(), () => context.settings().sheetView);
  const player = createPlayer(view, () => updateControls(), () => context.settings().playhead);
  const veil = createVeil();
  const overlay = h('div', { class: 'overlay' });
  const sourceLine = h('p', { class: 'muted small' });
  const result = h('section', { class: 'card', hidden: '' });
  const solutionNote = h('p', { class: 'muted small', hidden: '' }, it.exercise.solutionShown);
  const statusLine = h('p', { class: 'muted small', role: 'status' });
  const message = h('p', { class: 'muted small', role: 'status', hidden: '' });
  const say = (text?: string): void => {
    message.textContent = text ?? '';
    message.hidden = !text;
  };

  const tonalityOf = (): { scale: Scale; tonic: PitchClass } => {
    const { tonality } = state;
    return tonality.kind === 'key' ? { scale: tonality.scale, tonic: tonality.tonic } : { scale: 'major', tonic: { step: 0, alter: 0 } };
  };

  // ---- changing the state
  function commit(next: CanonEditorState): void {
    if (next === state) return;
    history = [...history, state];
    state = next;
    findings = undefined;
    say();
    redraw();
  }

  function startOver(next: CanonEditorState): void {
    stopPlayback();
    player.stop();
    state = next;
    history = [];
    solutionDepth = undefined;
    selected = undefined;
    findings = undefined;
    say();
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
        say(it.canon.failed);
      },
    );
  }
  function abandonSlowWork(): void {
    jobToken++;
    cancelJobs();
    loader.hidden = true;
    body.inert = false;
  }

  /** "Nuovo canone": a random offered setup and key, and a generated leader to start from. */
  function newCanon(): void {
    const spec = randomOffered(Math.random());
    const tonality = freshTonality();
    runSlow(
      it.canon.loading,
      () => runInWorker({ kind: 'canon', spec, tonality, seed: randomSeed() }),
      (solution) => {
        const next = solution ? leaderFrom(solution) : undefined;
        if (!next) {
          say(it.canon.noCanon);
          return;
        }
        startOver(next);
      },
    );
  }

  // ---- drawing
  function sources(): NotationSource[] {
    const clefs = canonClefs(state);
    return [0, 1].map((staff) => {
      const voice = voiceOfStaff(state.spec, staff);
      return { events: canonNotationEvents(state, voice), clef: clefs[voice] };
    });
  }

  function marks(): Map<string, string> {
    const map = new Map<string, string>();
    if (solutionOn()) {
      const color = solutionColor();
      for (const staff of [0, 1]) canonNotationEvents(state, voiceOfStaff(state.spec, staff)).forEach((event, index) => event.kind === 'note' && map.set(markKey(staff, index), color));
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
    if (selected && !cellAt(state, selected)) selected = undefined;
    // a solution on the page is not saved as the user's work: what was there before it is kept
    saveCanonWork(localStorage, solutionOn() ? (history[(solutionDepth as number) - 1] ?? state) : state);
    view.show(buildNotation(sources(), state.tonality), marks());
    const { leader, follower } = it.canon;
    const higher = staffOfVoice(state.spec, 'leader') === 0 ? `${leader} / ${follower}` : `${follower} / ${leader}`;
    sourceLine.textContent = `${higher} · ${it.exercise.source}: ${it.exercise.generated}, ${it.exercise.seed} ${state.seed}`;
    updateOverlay();
    updateControls();
    renderResult();
  }

  /** Dashed circles in the empty cells, a cursor on the selected one and a mark where the canon ends and where the follower enters. */
  function updateOverlay(): void {
    overlay.replaceChildren();
    const geometry = view.geometry();
    if (!geometry) return;
    for (const voice of ['leader', 'follower'] as const) {
      const staff = staffOfVoice(state.spec, voice);
      canonNotationEvents(state, voice).forEach((_, eventIndex) => {
        const ref = refOfEventIndex(state, voice, eventIndex);
        const place = locateCell(geometry, staff, eventIndex);
        if (!ref || !place) return;
        if (cellAt(state, ref)?.content.kind === 'empty') {
          overlay.append(h('div', { class: 'cell-marker', style: `left:${place.x}px;top:${place.topLineY + 2 * place.lineSpacing}px${isWritable(state, ref) ? '' : ';opacity:0.25'}` }));
        }
        if (selected && selected.voice === voice && selected.bar === ref.bar && selected.cell === ref.cell) {
          overlay.append(h('div', { class: 'cell-cursor', style: `left:${place.x}px;top:${place.topLineY - 2 * place.lineSpacing}px;height:${8 * place.lineSpacing}px` }));
          view.reveal(place.x);
        }
      });
    }
    const marksOf = boundaryMarks(state);
    const drawMark = (voice: CanonVoice, cell: CanonCellRef | undefined, label: string): void => {
      if (!cell) return;
      const place = locateCell(geometry, staffOfVoice(state.spec, voice), eventIndexOf(state, cell));
      if (!place) return;
      overlay.append(h('div', { class: 'canon-mark', title: label, style: `left:${place.x - 14}px;top:${place.topLineY - place.lineSpacing}px;height:${6 * place.lineSpacing}px` }));
    };
    drawMark('leader', marksOf.leaderEnd.cell, it.canon.marks.leaderEnd);
    drawMark('follower', marksOf.followerStart.cell, it.canon.marks.followerStart);
    drawMark('follower', marksOf.followerEnd.cell, it.canon.marks.followerEnd);
  }

  // ---- the tools
  const tool = (label: string, action: () => void) => h('button', { class: 'tool', onclick: action }, label);
  const iconTool = (name: IconName, label: string, action: () => void) => h('button', { class: 'tool', 'aria-label': label, title: label, onclick: action }, icon(name));
  const selectedNote = () => (selected && cellAt(state, selected)?.content.kind === 'note' ? selected : undefined);
  const edit = (change: (ref: CanonCellRef) => CanonEditorState) => () => {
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
  const tieButton = tool(it.exercise.tools.tie, () => selected && commit(toggleTie(state, selected)));
  const clearButton = tool(it.exercise.tools.clear, () => selected && commit(clearCell(state, selected)));
  const undoButton = iconTool('undo', it.exercise.tools.undo, () => {
    const previous = history.at(-1);
    if (!previous) return;
    history = history.slice(0, -1);
    state = previous;
    // undoing back past the solution ends it; otherwise the next edit would bring the history back to its length and the solution would be "on" again
    if (solutionDepth !== undefined && history.length < solutionDepth) solutionDepth = undefined;
    findings = undefined;
    syncSetup();
    redraw();
  });

  /** The note values as notes, as in the species 5 editor (florid level only). */
  const VALUE_ICONS: Readonly<Record<8 | 4 | 2 | 1, IconName>> = { 8: 'semibreve', 4: 'noteMinim', 2: 'noteCrotchet', 1: 'noteQuaver' };
  const valueButtons = ([8, 4, 2, 1] as const).map((units) =>
    h(
      'button',
      {
        class: 'tool value',
        'aria-label': it.exercise.values[units],
        title: it.exercise.values[units],
        onclick: () => {
          noteValue = units;
          const cell = selected && cellAt(state, selected);
          if (selected && cell && cell.content.kind !== 'empty' && unitsOfCell(cell) !== units) commit(setValue(state, selected, units));
          else updateControls();
        },
      },
      icon(VALUE_ICONS[units]),
    ),
  );
  const valueRow = h('div', { class: 'values', hidden: '' }, h('span', { class: 'muted small' }, it.exercise.value), ...valueButtons);

  function updateControls(): void {
    const bar = toolbarFor(state, selected);
    const note = selectedNote();
    const locked = solutionOn();
    for (const button of [up, down]) button.disabled = !bar.pitch || locked;
    for (const button of [sharp, natural, flat]) button.disabled = !bar.accidental || !note || locked;
    tieButton.hidden = state.spec.level !== 'florid';
    tieButton.disabled = !bar.tie || locked;
    clearButton.disabled = !bar.clear || locked;
    undoButton.disabled = history.length === 0;
    valueRow.hidden = state.spec.level !== 'florid';
    ([8, 4, 2, 1] as const).forEach((units, index) => {
      const button = valueButtons[index] as HTMLButtonElement;
      button.classList.toggle('active', noteValue === units);
      button.disabled = locked || (selected ? !canSetValue(state, selected, units) : false);
    });
    generateButton.disabled = locked;
    checkButton.disabled = !canCheck(state) || locked;
    statusLine.textContent = locked ? '' : state.stale ? it.canon.stale : state.generated ? it.canon.hintGenerated : it.canon.hint;
    solutionNote.hidden = !locked;
    veil.hidden = !locked;
    solutionButton.textContent = locked ? it.exercise.hideSolution : it.exercise.solution;
    const status = player.state();
    playing = status === 'playing';
    playAll.disabled = playing;
    playLeader.disabled = playing || filledCount(state) === 0;
    pauseButton.disabled = !playing;
    stopButton.disabled = status === 'stopped';
  }

  // ---- listening
  function previewSelected(): void {
    if (!selected || playing) return;
    const content = cellAt(state, selected)?.content;
    if (content?.kind === 'note') void playNotes([{ voiceIndex: 0, midi: midi(content.pitch), startSeconds: 0, durationSeconds: PREVIEW_SECONDS }], context.settings().sound);
  }

  function play(leaderOnly: boolean): void {
    const { voices, indexes } = playbackVoices(state, leaderOnly);
    const tempo = playbackTempo(context, 'canon');
    player.play({ mode: leaderOnly ? 'leader' : 'all', notes: toSeconds(playbackEvents(voices, indexes), tempo), sequences: voices, tempo }, context.settings().sound);
  }
  const playAll = transportButton('play', it.exercise.play, () => play(false));
  const playLeader = transportButton('playPart', it.canon.playLeader, () => play(true));
  const pauseButton = transportButton('pause', it.exercise.pause, () => player.pause());
  const stopButton = transportButton('stop', it.exercise.stop, () => player.stop());

  // ---- "Genera"
  const generateButton = h('button', { class: 'primary', onclick: () => generate() }, it.canon.generate);
  function generate(): void {
    if (solutionOn()) return;
    const made = generateFollower(state);
    if (!made.ok) {
      selected = made.cells[0] ?? selected;
      say(it.canon.errors[made.error]);
      updateOverlay();
      updateControls();
      return;
    }
    commit(made.state);
  }

  // ---- a solution
  /** "Mostra soluzione"; while a solution is on the page it is "Nascondi soluzione" and gives the user's work back (like Annulla). */
  const solutionButton = h('button', { class: 'chip', onclick: () => (solutionOn() ? undoButton.click() : showSolution()) }, it.exercise.solution);
  function showSolution(): void {
    stopPlayback();
    player.stop();
    const { spec, tonality } = state;
    runSlow(
      it.canon.solutionLoading,
      () => runInWorker({ kind: 'canon', spec, tonality, seed: randomSeed() }),
      (solution) => {
        const next = solution ? fromGenerated(solution) : undefined;
        if (!next) {
          say(it.canon.noSolution);
          return;
        }
        selected = undefined;
        commit(next);
        solutionDepth = history.length;
        redraw();
      },
    );
  }

  // ---- checking
  const checkButton = h('button', { class: 'primary', onclick: () => check() }, it.exercise.check);
  function check(): void {
    if (solutionOn()) return;
    const exercise = toExercise(state);
    if (!exercise) return;
    const violations = checkExercise(exercise, 'tonal');
    const score = scoreExercise(exercise, violations);
    const { imperfectPenalty, contraryPenalty, imperfectShare, contraryShare } = score.breakdown;
    const percent = (share: number) => `${Math.round(share * 100)}%`;
    const lost: string[] = [];
    if (imperfectPenalty >= 0.5) lost.push(`${it.exercise.lostImperfect} ${percent(imperfectShare)} (${it.exercise.lostOf} ${percent(SCORING.imperfectTarget)}): −${Math.round(imperfectPenalty)}`);
    if (contraryPenalty >= 0.5) lost.push(`${it.exercise.lostContrary} ${percent(contraryShare)} (${it.exercise.lostOf} ${percent(SCORING.contraryTarget)}): −${Math.round(contraryPenalty)}`);
    const fingerprint = hashText(JSON.stringify([state.spec, state.tonality, state.seed]));
    recordFirstCheck({ skill: `canon:${canonKind(state.spec)}`, score: score.score, passed: score.passed, errors: errorRules(violations), suggestions: suggestionCount(violations) }, fingerprint);
    findings = { violations, score: score.score, passed: score.passed, lost };
    redraw();
  }

  function barsOf(violation: Violation): string {
    const bars = new Set(
      violation.notes.map((ref) => (refOfEventIndex(state, voiceOfStaff(state.spec, ref.voiceIndex), ref.eventIndex)?.bar ?? 0) + 1),
    );
    const sorted = [...bars].sort((a, b) => a - b);
    if (sorted.length === 0) return '';
    return sorted.length === 1 ? `${it.exercise.bar} ${sorted[0]}` : `${it.exercise.bars} ${sorted.join(', ')}`;
  }

  function renderResult(): void {
    result.replaceChildren();
    result.hidden = findings === undefined;
    if (!findings) return;
    const order: Record<Severity, number> = { error: 0, suggestion: 1, remark: 2 };
    const sorted = [...findings.violations].sort((a, b) => order[a.severity] - order[b.severity]);
    result.append(h('h2', { class: findings.passed ? 'passed' : 'failed' }, `${it.exercise.score}: ${findings.score}/100 — ${findings.passed ? it.exercise.passed : it.exercise.failed}`));
    if (sorted.filter((v) => v.severity !== 'remark').length === 0) result.append(h('p', {}, it.exercise.noFindings));
    if (findings.lost.length > 0) result.append(h('p', { class: 'muted small' }, `${it.exercise.lostPoints}: ${findings.lost.join('; ')}`));
    result.append(
      h(
        'ul',
        { class: 'findings' },
        ...sorted.map((violation) =>
          h('li', { class: `finding ${violation.severity}` }, h('strong', {}, `${it.exercise.severity[violation.severity]}${barsOf(violation) ? ` · ${barsOf(violation)}` : ''}`), h('span', {}, ` ${violationMessage(violation)}`)),
        ),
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
    for (const staff of [0, 1]) {
      const hit = hitCell(state, geometry, staff, x, y);
      if (!hit) continue;
      const { ref } = hit;
      const content = cellAt(state, ref)?.content;
      selected = ref;
      const samePitch = content?.kind === 'note' && content.pitch.octave * 7 + content.pitch.step === hit.diatonic;
      // a tap on a note or a rest only selects it (the florid level: change it with the buttons); the follower's canonic notes are not written by tapping
      if (!isWritable(state, ref) || samePitch || (state.spec.level === 'florid' && content !== undefined && content.kind !== 'empty')) {
        updateOverlay();
        updateControls();
        previewSelected();
        return;
      }
      const next = placeNote(state, ref, hit.diatonic, noteValue);
      commit(next);
      const placed = cellAt(next, ref)?.content;
      if (state.spec.level === 'florid') selected = nextEmptyCell(next, ref) ?? ref;
      updateOverlay();
      updateControls();
      if (placed?.kind === 'note' && !playing) void playNotes([{ voiceIndex: 0, midi: midi(placed.pitch), startSeconds: 0, durationSeconds: PREVIEW_SECONDS }], context.settings().sound);
      return;
    }
    selected = undefined;
    updateOverlay();
    updateControls();
  });

  // ---- the setup
  const row = (label: string | HTMLElement, control: HTMLElement) => h('label', { class: 'row wide' }, typeof label === 'string' ? h('span', {}, label) : label, control);
  const fieldSelects = new Map<ChoiceField, HTMLSelectElement>();
  const placeLabel = h('span', {}, it.canon.place);

  function choiceLabel(field: ChoiceField, value: ChoiceValue): string {
    const text = it.canon;
    switch (field) {
      case 'level': return text.levels[value as 'whole' | 'florid'];
      case 'place': return state.spec.inversion ? text.registers[value as 'above' | 'below'] : intervalLabel(Number(value));
      case 'axis': return text.axes[value as 0 | 1 | 3 | 5];
      case 'transposition': return text.transpositions[value as 'tonal' | 'real'];
      case 'retrograde': return text.retrogrades[value as 0 | 1];
      case 'scale': return text.scales[value as 1 | 2 | 0.5];
      case 'delay': return delayLabel(Number(value));
      case 'bars': return String(value);
      case 'coda': return text.codaBars[value as 1 | 2];
    }
  }

  function choiceSelect(field: ChoiceField): HTMLSelectElement {
    const select = h('select', {
      onchange: () => {
        const raw = select.value;
        const value: ChoiceValue = ['level', 'transposition'].includes(field) || (field === 'place' && state.spec.inversion) ? raw : Number(raw);
        const spec = applyChoice(state.spec, field, value);
        const changed = spec ? setSpec(state, { ...spec, inversion: spec.inversion }) : undefined;
        if (!changed) say(it.canon.noLayout);
        else commit(changed);
        syncSetup();
      },
    });
    fieldSelects.set(field, select);
    return select;
  }

  const scaleSelect = h('select', {
    onchange: (event) => {
      const { tonic } = tonalityOf();
      const scale = (event.target as HTMLSelectElement).value as Scale;
      const tonics = tonicsFor(modeOf(scale));
      const chosen = tonics.find((candidate) => samePitchClass(candidate, tonic)) ?? (tonics[0] as PitchClass);
      changeKey(key(chosen, scale));
    },
  });
  const tonicSelect = h('select', {
    onchange: (event) => {
      const { scale } = tonalityOf();
      const chosen = tonicsFor(modeOf(scale))[Number((event.target as HTMLSelectElement).value)];
      if (chosen) changeKey(key(chosen, scale));
    },
  });
  function changeKey(tonality: Tonality): void {
    const next = setSpec(state, {}, tonality);
    if (next) commit(next);
    syncSetup();
  }

  function syncSetup(): void {
    for (const [field, select] of fieldSelects) {
      const current = valueOf(state.spec, field);
      const values = sortedValues(offeredValues(state.spec, field));
      if (!values.includes(current)) values.push(current);
      select.replaceChildren(...values.map((value) => option(String(value), choiceLabel(field, value))));
      select.value = String(current);
    }
    placeLabel.textContent = state.spec.inversion ? it.canon.register : it.canon.place;
    const { scale, tonic } = tonalityOf();
    scaleSelect.value = scale;
    const tonics = tonicsFor(modeOf(scale));
    tonicSelect.replaceChildren(...tonics.map((candidate, index) => option(String(index), tonicName(candidate))));
    tonicSelect.value = String(tonics.findIndex((candidate) => samePitchClass(candidate, tonic)));
  }

  const setupCard = h(
    'details',
    { class: 'card' },
    h('summary', {}, it.canon.setup),
    row(it.canon.level, choiceSelect('level')),
    row(placeLabel, choiceSelect('place')),
    row(it.canon.transposition, choiceSelect('transposition')),
    row(it.canon.axis, choiceSelect('axis')),
    row(it.canon.retrograde, choiceSelect('retrograde')),
    row(it.canon.scale, choiceSelect('scale')),
    row(it.canon.delay, choiceSelect('delay')),
    row(it.canon.bars, choiceSelect('bars')),
    row(it.canon.coda, choiceSelect('coda')),
    row(it.canon.tonality, h('span', { class: 'row' }, scaleSelect, tonicSelect)),
  );
  scaleSelect.replaceChildren(option('major', it.canon.major), option('minor', it.canon.minor));
  syncSetup();

  redraw();
  body.append(
    setupCard,
    h('section', { class: 'card' }, h('div', { class: 'sheet' }, view.mount(overlay, player.playhead), veil), sourceLine, statusLine),
    h('section', { class: 'card' }, h('div', { class: 'tools' }, up, down, sharp, natural, flat, tieButton, clearButton, undoButton), valueRow),
    h('div', { class: 'play-row' }, h('div', { class: 'chips play' }, playAll, playLeader, pauseButton, stopButton), tempoControl(context, 'tempo', false, tempoUnitAccess(context, () => 'canon'))),
    h('div', { class: 'actions' }, generateButton),
    h('div', { class: 'actions' }, h('button', { class: 'chip', onclick: newCanon }, it.canon.newCanon), solutionButton),
    h('div', { class: 'actions' }, checkButton),
    solutionNote,
    message,
    result,
  );
  // a new exercise starts with a leader from the worker; until it comes the sheet is empty
  if (!kept) newCanon();
  return h(
    'main',
    { class: 'screen' },
    h(
      'header',
      { class: 'bar' },
      h('button', { class: 'back', onclick: () => { stopPlayback(); player.stop(); abandonSlowWork(); context.back(); } }, icon('arrowLeft')),
      h('h1', {}, it.canon.title),
      h('button', { class: 'back gear', 'aria-label': it.exercise.openSettings, onclick: () => context.open(settingsScreen) }, icon('gear')),
      h('button', { class: 'back help', 'aria-label': THEORY_LABELS.help, onclick: () => context.open(canonTheoryScreen) }, '?'),
    ),
    h('div', { class: 'exercise-page' }, body, loader),
  );
};
