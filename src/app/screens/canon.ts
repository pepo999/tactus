/**
 * The canon screen (design: docs/canon-design.md, sections 6 and 12). The user writes the leader and the follower appears by
 * itself (it is derived at every edit and every change of the options); the user may change the accidentals of its notes,
 * writes the free bars of both voices and presses "Correggi". The editor logic is `editor/canon.ts` (pure) and the choices of
 * the setup are `editor/canonChoices.ts`; this file connects them to the page, like `harmony.ts` and `exercise.ts`.
 */
import { barLength, canonKind, duration, hashText, key, midi, playbackEvents, toSeconds, type CantusPart, type PitchClass, type Tonality } from '../../core';
import { checkExercise, scoreExercise, SCORING, type Severity, type Violation } from '../../rules';
import { playNotes, stopPlayback } from '../audio';
import { errorRules, recordFirstCheck, suggestionCount } from '../progressStore';
import { createPlayer, transportButton } from '../player';
import type { Screen } from '../context';
import { h } from '../dom';
import { printSheet } from '../printSheet';
import { icon, type IconName } from '../icons';
import type { Clef } from '../notation/model';
import {
  boundaryMarks,
  canCheck,
  cantusEvents,
  newCantusFirmus,
  canonClefs,
  canonNotationEvents,
  canSetValue,
  cellAt,
  clearCell,
  eventIndexOf,
  filledCount,
  hitCell,
  isWritable,
  newCanonState,
  nextEmptyCell,
  placeNote,
  playbackVoices,
  repeatedBars,
  endlessVoices,
  refOfEventIndex,
  setAccidental,
  setSpec,
  setRest,
  setValue,
  shiftNote,
  staffOfVoice,
  toExercise,
  toggleTie,
  toolbarFor,
  voiceOfStaff,
  voicesOf,
  followerIndexOf,
  type CanonCellRef,
  type CanonEditorState,
  type CanonVoice,
  restLength,
} from '../editor/canon';
import { applyChoice, DEFAULT_CANON_SPEC, DEFAULT_CANON3_SPEC, DEFAULT_CANON4_SPEC, offeredValues, typeOf, valueOf, type CanonType, type ChoiceField, type ChoiceValue } from '../editor/canonChoices';
import { locateCell } from '../editor/hit';
import { createFocusMemory, previousUsable } from '../editor/focus';
import { canRedo, canUndo, emptyHistory, record, redo, undo, type History } from '../editor/history';
import { unitsOfCell } from '../editor/model';
import { buildNotation, type NotationSource } from '../notation/model';
import { markKey } from '../notation/render';
import { createNotationView } from '../notation/view';
import { it } from '../strings.it';
import { tempered } from '../temper';
import { violationMessage } from '../violationText';
import { groupFindings } from '../findingGroups';
import { randomChoice, samePitchClass, tonicsFor } from '../tonalityChoice';
import { playbackTempo, tempoAccess, tempoControl, tempoUnitAccess } from '../tempoControl';
import { THEORY_LABELS } from '../theory/content.it';
import { loadCanonWork, saveCanonWork } from '../work';
import { settingsScreen } from './settings';
import { canonTheoryScreen } from './theory';

const PREVIEW_SECONDS = 0.7;

type Scale = 'major' | 'minor';
const modeOf = (scale: Scale) => (scale === 'major' ? 'ionian' : 'aeolian');
const randomSeed = (): number => Math.floor(Math.random() * 1_000_000);
/** A new canon starts in one of these: C major, A minor, G major, D minor. */
const START_KEYS: readonly Tonality[] = [key({ step: 0, alter: 0 }, 'major'), key({ step: 5, alter: 0 }, 'minor'), key({ step: 4, alter: 0 }, 'major'), key({ step: 1, alter: 0 }, 'minor')];
const option = (value: string, label: string): HTMLOptionElement => h('option', { value }, label);

function tonicName(tonic: PitchClass): string {
  return `${it.exercise.tonicLetters[tonic.step]}${tonic.alter === 1 ? '♯' : tonic.alter === -1 ? '♭' : ''}`;
}

/** "after 1½ bars": the delay (in eighths; `bar` is the length of a bar) as words. */
export function delayLabel(eighths: number, bar = 8): string {
  const bars = Math.floor(eighths / bar);
  const half = bar === 8 && eighths % bar === 4;
  const text = it.canon;
  // counter-time: a number of crotchets
  if (eighths % bar !== 0 && !half) return (eighths === 2 ? text.delayCrotchet : text.delayCrotchets).replace('{n}', String(eighths / 2));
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

/** How many times an infinite canon goes round after the sheet, unless it is stopped. */
const ROUNDS = 8;

/**
 * The canon screen for two, three or four voices; each has its own saved slot and setup. With three or four voices a setting
 * switches a given cantus firmus on: it takes the place of the last follower.
 */
export const canonScreenWith = (voices: number): Screen => (context) => {
  const resumed = loadCanonWork(localStorage, voices);
  const firstSpec = voices === 4 ? DEFAULT_CANON4_SPEC : voices === 3 ? DEFAULT_CANON3_SPEC : DEFAULT_CANON_SPEC;
  const kept = resumed !== undefined && resumed.leader.flat().some((cell) => cell.content.kind === 'note');
  const freshTonality = (): Tonality => START_KEYS[Math.floor(Math.random() * START_KEYS.length)] as Tonality;
  let state: CanonEditorState = kept ? resumed : (newCanonState(firstSpec, freshTonality(), randomSeed()) as CanonEditorState);
  let history: History<CanonEditorState> = emptyHistory();
  let selected: CanonCellRef | undefined;
  const focus = createFocusMemory<CanonEditorState, CanonCellRef>();
  let findings: { violations: Violation[]; score: number; passed: boolean; lost: string[] } | undefined;
  let playing = false;
  /** The value (in eighths) of the next note written. */
  let noteValue = 4;

  const view = createNotationView(() => updateOverlay(), () => context.settings().sheetView);
  const player = createPlayer(view, () => updateControls(), () => context.settings().playhead);
  const overlay = h('div', { class: 'overlay' });
  const result = h('section', { class: 'card', hidden: '' });
  const issueLine = h('p', { class: 'muted small', role: 'status', hidden: '' });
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
  function commit(next: CanonEditorState, before: CanonCellRef | undefined = selected): void {
    if (next === state) return;
    focus.remember(state, before);
    history = record(history, state);
    state = next;
    findings = undefined;
    say();
    redraw();
  }

  const body = h('div', { class: 'exercise-body' });

  // ---- drawing
  function sources(): NotationSource[] {
    const clefs = canonClefs(state);
    const staves = voicesOf(state.spec).length + (state.cantus ? 1 : 0);
    return Array.from({ length: staves }, (_, staff) => {
      const voice = voiceOfStaff(state.spec, staff);
      if (!voice) return { events: cantusEvents(state), clef: clefs.cantus as Clef };
      const clef = voice === 'leader' ? clefs.leader : voice === 'follower' ? clefs.follower : (clefs.more[followerIndexOf(voice) - 1] as Clef);
      return { events: canonNotationEvents(state, voice), clef };
    });
  }

  function marks(): Map<string, string> {
    const map = new Map<string, string>();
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
    saveCanonWork(localStorage, state);
    const repeat = repeatedBars(state);
    view.show(buildNotation(sources(), state.tonality, { numberMeasures: true, ...(state.spec.metre ? { measureLength: duration(3, 4), timeSignature: '3/4' } : {}), ...(repeat ? { repeat } : {}) }), marks());
    updateOverlay();
    updateControls();
    renderResult();
  }

  /** Dashed circles in the empty cells, a cursor on the selected one and a mark where the canon ends and where the follower enters. */
  function updateOverlay(): void {
    overlay.replaceChildren();
    const geometry = view.geometry();
    if (!geometry) return;
    for (const voice of voicesOf(state.spec)) {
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
    drawMark('leader', marksOf.leaderEnd.cell, state.spec.infinite ? it.canon.marks.returns : it.canon.marks.leaderEnd);
    drawMark('follower', marksOf.followerStart.cell, it.canon.marks.followerStart);
    drawMark('follower', marksOf.followerEnd.cell, it.canon.marks.followerEnd);
    for (const extra of marksOf.more) {
      drawMark(extra.voice, extra.start.cell, it.canon.marks.followerStart);
      drawMark(extra.voice, extra.end.cell, it.canon.marks.followerEnd);
    }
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
  const restButton = iconTool('restMinim', it.exercise.tools.rest, () => selected && commit(setRest(state, selected, noteValue)));
  const tieButton = iconTool('tie', it.exercise.tools.tie, () => selected && commit(toggleTie(state, selected)));
  const clearButton = iconTool('clear', it.exercise.tools.clear, () => selected && erase(selected));
  /** Deletes the cell and moves the focus to the note before it, so that the canon can be deleted going backwards. */
  function erase(ref: CanonCellRef): void {
    const next = clearCell(state, ref);
    if (next === state) return;
    selected = previousUsable(eventIndexOf(state, ref), (i) => refOfEventIndex(state, ref.voice, i), (r) => isWritable(state, r) && cellAt(state, r)?.content.kind !== 'empty') ?? ref;
    commit(next, ref);
  }
  /** Empties the whole sheet (both voices), keeping the options; undo brings it back. */
  const clearAllButton = iconTool('trash', it.canon.clearAll, () => {
    const empty = newCanonState(state.spec, state.tonality, state.seed);
    if (empty) {
      selected = undefined;
      view.scrollToStart();
      commit(empty);
    }
  });
  const goTo = (step: { history: History<CanonEditorState>; state: CanonEditorState } | undefined): void => {
    if (!step) return;
    focus.remember(state, selected);
    selected = focus.recall(step.state) ?? selected;
    history = step.history;
    state = step.state;
    findings = undefined;
    say();
    syncSetup();
    redraw();
  };
  const undoButton = iconTool('undo', it.exercise.tools.undo, () => goTo(undo(history, state)));
  const redoButton = iconTool('redo', it.exercise.tools.redo, () => goTo(redo(history, state)));

  /** The note values as notes, as in the species 5 editor; which ones are shown depends on the metre. */
  const VALUES = [8, 6, 4, 3, 2, 1] as const;
  const VALUE_ICONS: Readonly<Record<(typeof VALUES)[number], IconName>> = { 8: 'semibreve', 6: 'noteDottedMinim', 3: 'noteDottedCrotchet', 4: 'noteMinim', 2: 'noteCrotchet', 1: 'noteQuaver' };
  const valueButtons = VALUES.map((units) =>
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
  const valueRow = h('div', { class: 'values five', role: 'group', 'aria-label': it.exercise.value }, ...valueButtons);

  function updateControls(): void {
    const bar = toolbarFor(state, selected);
    const note = selectedNote();
    for (const button of [up, down]) button.disabled = !bar.pitch;
    for (const button of [sharp, natural, flat]) button.disabled = !bar.accidental || !note;
    const chosen = selected && cellAt(state, selected);
    const wholeBar = barLength(state.spec);
    // the value that only the other metre has
    if (noteValue === (wholeBar === 6 ? 8 : 3)) noteValue = wholeBar === 6 ? 6 : 2;
    const restUnits = restLength(state.spec, chosen && chosen.content.kind !== 'empty' ? unitsOfCell(chosen) : noteValue);
    restButton.replaceChildren(icon(restUnits === wholeBar ? 'restSemibreve' : restUnits === 4 ? 'restMinim' : 'restCrotchet'));
    restButton.disabled = !bar.rest;
    tieButton.disabled = !bar.tie;
    clearButton.disabled = !bar.clear;
    undoButton.disabled = !canUndo(history);
    redoButton.disabled = !canRedo(history);
    VALUES.forEach((units, index) => {
      const button = valueButtons[index] as HTMLButtonElement;
      button.hidden = units === (wholeBar === 6 ? 8 : 3);
      button.classList.toggle('active', noteValue === units);
      button.disabled = selected ? !canSetValue(state, selected, units) : false;
    });
    checkButton.disabled = !canCheck(state);
    issueLine.textContent = state.issue ? it.canon.errors[state.issue.error] : '';
    issueLine.hidden = !state.issue;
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
    if (content?.kind === 'note') void playNotes(tempered(context, [{ voiceIndex: 0, midi: midi(content.pitch), pitch: content.pitch, startSeconds: 0, durationSeconds: PREVIEW_SECONDS }], state.tonality), context.settings().sound);
  }

  function play(leaderOnly: boolean): void {
    const { voices, indexes } = playbackVoices(state, leaderOnly);
    const tempo = playbackTempo(context, 'canon');
    // an infinite canon goes round several times (until stopped), the line going back with it
    const repeat = repeatedBars(state);
    const barSeconds = ((barLength(state.spec) / 2) * 60) / tempo;
    const loop = repeat ? { loop: { from: repeat.from * barSeconds, to: repeat.to * barSeconds } } : {};
    player.play({ mode: leaderOnly ? 'leader' : 'all', notes: tempered(context, toSeconds(playbackEvents(endlessVoices(state, voices, ROUNDS), indexes), tempo), state.tonality), sequences: voices, tempo, ...loop }, context.settings().sound);
  }
  const playAll = transportButton('play', it.exercise.play, () => play(false));
  const playLeader = transportButton('playPart', it.canon.playLeader, () => play(true));
  const pauseButton = transportButton('pause', it.exercise.pause, () => player.pause());
  const stopButton = transportButton('stop', it.exercise.stop, () => player.stop());

  // ---- another cantus firmus (only the canon that has one)
  const newCantusButton = h(
    'button',
    {
      class: 'chip',
      onclick: () => {
        player.stop();
        view.scrollToStart();
        // everything about the given voice is drawn again: the melody, the key and the voice that sings it (the other settings stay)
        const seed = randomSeed();
        const { mode, tonic } = randomChoice(seed, 'tonal');
        const tonality = key(tonic, mode === 'aeolian' ? 'minor' : 'major');
        const parts = offeredValues(state.spec, 'cantus');
        const part = parts[Math.floor(Math.random() * parts.length)];
        const spec = part === undefined ? state.spec : (applyChoice(state.spec, 'cantus', part) ?? state.spec);
        const moved = setSpec(state, { ...spec, inversion: spec.inversion, more: spec.more, retrograde: spec.retrograde, cantus: spec.cantus, infinite: spec.infinite, metre: spec.metre }, tonality);
        commit(newCantusFirmus(moved ?? state, seed));
        syncSetup();
      },
    },
    it.exercise.newCantus,
  );

  // ---- checking
  const checkButton = h('button', { class: 'primary', onclick: () => check() }, it.exercise.check);
  function check(): void {
    const exercise = toExercise(state);
    if (!exercise) return;
    const violations = checkExercise(exercise, 'tonal');
    const score = scoreExercise(exercise, violations);
    const { imperfectPenalty, contraryPenalty, imperfectShare, contraryShare } = score.breakdown;
    const percent = (share: number) => `${Math.round(share * 100)}%`;
    const lost: string[] = [];
    if (imperfectPenalty >= 0.5) lost.push(`${it.exercise.lostImperfect} ${percent(imperfectShare)} (${it.exercise.lostOf} ${percent(SCORING.imperfectTarget)}): −${Math.round(imperfectPenalty)}`);
    if (contraryPenalty >= 0.5) lost.push(`${it.exercise.lostContraryOblique} ${percent(contraryShare)} (${it.exercise.lostOf} ${percent(SCORING.contraryTarget)}): −${Math.round(contraryPenalty)}`);
    const fingerprint = hashText(JSON.stringify([state.spec, state.tonality, state.seed]));
    recordFirstCheck({ skill: `canon:${canonKind(state.spec)}${state.more.length > 0 || state.cantus ? `:${state.more.length + (state.cantus ? 3 : 2)}` : ''}`, score: score.score, passed: score.passed, errors: errorRules(violations), suggestions: suggestionCount(violations) }, fingerprint);
    findings = { violations, score: score.score, passed: score.passed, lost };
    redraw();
  }

  function barsOf(violations: readonly Violation[]): string {
    const bars = new Set(
      violations.flatMap((violation) => violation.notes).map((ref) => {
        const voice = voiceOfStaff(state.spec, ref.voiceIndex);
        return (voice ? (refOfEventIndex(state, voice, ref.eventIndex)?.bar ?? 0) : ref.eventIndex) + 1;
      }),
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
        ...groupFindings(sorted, violationMessage).map(({ severity, message, violations }) =>
          h('li', { class: `finding ${severity}` }, h('strong', {}, `${it.exercise.severity[severity]}${barsOf(violations) ? ` · ${barsOf(violations)}` : ''}`), h('span', {}, ` ${message}`)),
        ),
      ),
    );
  }

  // ---- tapping the staves
  view.element.addEventListener('click', (event) => {
    const geometry = view.geometry();
    const svg = view.element.querySelector('svg');
    if (!geometry || !svg) return;
    const box = svg.getBoundingClientRect();
    const x = ((event.clientX - box.left) * geometry.width) / box.width;
    const y = ((event.clientY - box.top) * geometry.height) / box.height;
    for (let staff = 0; staff < voicesOf(state.spec).length + (state.cantus ? 1 : 0); staff++) {
      const hit = hitCell(state, geometry, staff, x, y);
      if (!hit) continue;
      const { ref } = hit;
      const content = cellAt(state, ref)?.content;
      const before = selected;
      selected = ref;
      const samePitch = content?.kind === 'note' && content.pitch.octave * 7 + content.pitch.step === hit.diatonic;
      // a tap on a note or a rest only selects it (change it with the buttons); the follower's canonic notes are not written by tapping
      if (!isWritable(state, ref) || samePitch || (content !== undefined && content.kind !== 'empty')) {
        updateOverlay();
        updateControls();
        previewSelected();
        return;
      }
      const next = placeNote(state, ref, hit.diatonic, noteValue);
      commit(next, before);
      const placed = cellAt(next, ref)?.content;
      updateOverlay();
      updateControls();
      if (placed?.kind === 'note' && !playing) void playNotes(tempered(context, [{ voiceIndex: 0, midi: midi(placed.pitch), pitch: placed.pitch, startSeconds: 0, durationSeconds: PREVIEW_SECONDS }], state.tonality), context.settings().sound);
      return;
    }
    selected = undefined;
    updateOverlay();
    updateControls();
  });

  // ---- the setup
  const row = (label: string | HTMLElement, control: HTMLElement) => h('label', { class: 'row wide stack' }, typeof label === 'string' ? h('span', {}, label) : label, control);
  const fieldSelects = new Map<ChoiceField, HTMLSelectElement>();
  const placeLabel = h('span', {}, it.canon.place);
  const delayLabelEl = h('span', {}, it.canon.delay);
  const place2Label = h('span', {}, it.canon.place);
  const place3Label = h('span', {}, it.canon.place);
  const axisLabel = h('span', {}, it.canon.axis);
  const divider = (text: string) => h('div', { class: 'setup-divider', role: 'separator' }, h('span', {}, text));
  const divider1 = divider(it.canon.answer);
  const divider2 = divider(it.canon.answer2);
  const divider3 = divider(it.canon.answer3);
  const transpositionLabel = h('span', {}, it.canon.transposition);

  function choiceLabel(field: ChoiceField, value: ChoiceValue): string {
    const text = it.canon;
    switch (field) {
      case 'type': return text.types[value as CanonType];
      case 'unit': return text.units[value as 1 | 2];
      case 'withCantus':
      case 'infinite':
      case 'modulate':
      case 'free': return value === 'yes' ? text.yes : text.no;
      case 'cantus': return text.cantusParts[value as CantusPart];
      case 'transposition': return text.transpositions[value as 'tonal' | 'real'];
      case 'axis':
      case 'axis2':
      case 'axis3': return text.axes[value as 0 | 1 | 3 | 5];
      case 'delay':
      case 'delay2':
      case 'delay3': return delayLabel(Number(value), barLength(state.spec));
      case 'metre':
      case 'bars': return String(value);
      case 'coda': return text.codaBars[value as 1 | 2 | 3 | 4];
      // an interval, or for an inversion the side of the leader it answers on
      case 'place':
      case 'place2':
      case 'place3':
        if (field === 'place2' && state.spec.more?.[0]?.free) return Number(value) > 0 ? text.freeAbove : text.freeBelow;
        return typeof value === 'string' ? text.registers[value as 'above' | 'below'] : intervalLabel(value);
    }
  }

  function choiceSelect(field: ChoiceField): HTMLSelectElement {
    const select = h('select', {
      onchange: () => {
        const raw = select.value;
        const value: ChoiceValue = typeof valueOf(state.spec, field) === 'string' ? raw : Number(raw);
        const spec = applyChoice(state.spec, field, value);
        const changed = spec ? setSpec(state, { ...spec, inversion: spec.inversion, more: spec.more, retrograde: spec.retrograde, cantus: spec.cantus, infinite: spec.infinite, metre: spec.metre }) : undefined;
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
      // the registers stay in their order, the highest first
      const values = field === 'cantus' || field === 'metre' ? offeredValues(state.spec, field) : sortedValues(offeredValues(state.spec, field));
      if (!values.includes(current)) values.push(current);
      select.replaceChildren(...values.map((value) => option(String(value), choiceLabel(field, value))));
      select.value = String(current);
    }
    const type = typeOf(state.spec);
    const free = state.spec.more?.[0]?.free === true;
    const several = state.more.length > 0;
    const shown = (field: ChoiceField, visible: boolean): void => {
      (fieldSelects.get(field)?.closest('label') as HTMLElement).hidden = !visible;
    };
    placeLabel.textContent = state.spec.inversion ? it.canon.register : it.canon.place;
    delayLabelEl.textContent = it.canon.delay;
    axisLabel.textContent = it.canon.axis;
    divider1.firstElementChild!.textContent = several ? it.canon.answerFirst : it.canon.answer;
    // one setting for every answer
    transpositionLabel.textContent = several ? it.canon.transpositionAll : it.canon.transposition;
    place2Label.textContent = free ? it.canon.freePlace : state.spec.more?.[0]?.inversion ? it.canon.register : it.canon.place;
    divider2.firstElementChild!.textContent = free ? it.canon.freeVoice : it.canon.answer2;
    place3Label.textContent = state.spec.more?.[1]?.inversion ? it.canon.register : it.canon.place;
    divider2.hidden = !several;
    divider3.hidden = state.more.length < 2;
    // the type is a choice of the two-voice canon only (the number of voices comes from the counterpoint menu)
    shown('type', !several);
    // the axis belongs to inversions; with more voices every answer may be one, and has its own selects
    shown('axis', several || type === 'contrary' || type === 'retrograde' || type === 'countertime');
    shown('unit', type === 'retrograde');
    shown('infinite', offeredValues(state.spec, 'infinite').length > 0);
    shown('metre', state.spec.cantus === undefined);
    shown('coda', !state.spec.infinite);
    shown('withCantus', voices >= 3);
    shown('free', offeredValues(state.spec, 'free').length > 0);
    shown('cantus', state.spec.cantus !== undefined);
    newCantusButton.hidden = state.spec.cantus === undefined;
    for (const field of ['place2', 'axis2', 'delay2'] as const) shown(field, several && (field === 'place2' || !free));
    for (const field of ['place3', 'axis3', 'delay3'] as const) shown(field, state.more.length > 1);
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
    // what is true of the whole exercise first, then one block for each answer
    row(it.canon.type, choiceSelect('type')),
    row(it.canon.unit, choiceSelect('unit')),
    row(it.canon.infinite, choiceSelect('infinite')),
    row(transpositionLabel, choiceSelect('transposition')),
    row(it.canon.withCantus, choiceSelect('withCantus')),
    row(it.canon.freeVoice, choiceSelect('free')),
    row(it.canon.cantusPart, choiceSelect('cantus')),
    row(it.canon.metre, choiceSelect('metre')),
    row(it.canon.bars, choiceSelect('bars')),
    row(it.canon.coda, choiceSelect('coda')),
    row(it.canon.tonality, h('span', { class: 'pair' }, scaleSelect, tonicSelect)),
    row(it.canon.modulation, choiceSelect('modulate')),
    divider1,
    row(placeLabel, choiceSelect('place')),
    row(axisLabel, choiceSelect('axis')),
    row(delayLabelEl, choiceSelect('delay')),
    divider2,
    row(place2Label, choiceSelect('place2')),
    row(it.canon.axis, choiceSelect('axis2')),
    row(it.canon.delay, choiceSelect('delay2')),
    divider3,
    row(place3Label, choiceSelect('place3')),
    row(it.canon.axis, choiceSelect('axis3')),
    row(it.canon.delay, choiceSelect('delay3')),
  );
  scaleSelect.replaceChildren(option('major', it.canon.major), option('minor', it.canon.minor));
  syncSetup();

  redraw();
  body.append(
    setupCard,
    h('section', { class: 'card' }, h('div', { class: 'sheet' }, view.mount(overlay, player.playhead))),
    h('section', { class: 'card' }, h('div', { class: 'tools' }, up, down, sharp, natural, flat, restButton, tieButton, clearButton, clearAllButton, undoButton, redoButton), valueRow),
    issueLine,
    h('div', { class: 'play-row' }, h('div', { class: 'chips play' }, playAll, playLeader, pauseButton, stopButton), tempoControl(context, tempoAccess(context, () => 'canon'), false, tempoUnitAccess(context, () => 'canon'))),
    h('div', { class: 'actions' }, newCantusButton),
    h('div', { class: 'actions' }, checkButton),
    message,
    result,
  );
  return h(
    'main',
    { class: 'screen' },
    h(
      'header',
      { class: 'bar' },
      h('button', { class: 'back', onclick: () => { stopPlayback(); player.stop(); context.back(); } }, icon('arrowLeft')),
      h('h1', {}, it.canon.title),
      h('button', { class: 'back print-btn', 'aria-label': it.exercise.savePdf, title: it.exercise.savePdf, onclick: () => { const model = view.model(); if (model) void printSheet({ title: it.canon.title, lines: [], model }); } }, icon('print')),
      h('button', { class: 'back gear', 'aria-label': it.exercise.openSettings, onclick: () => context.open(settingsScreen) }, icon('gear')),
      h('button', { class: 'back help', 'aria-label': THEORY_LABELS.help, onclick: () => context.open(canonTheoryScreen) }, '?'),
    ),
    h('div', { class: 'exercise-page' }, body),
  );
};

export const canonScreen: Screen = canonScreenWith(2);
