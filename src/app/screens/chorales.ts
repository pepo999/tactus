/**
 * "Corali di Bach": the list of the 369 four-part chorales, and the page of one of them: its four staves with the roman numerals below,
 * which can be hidden to guess them, and listening to all the voices or to some. A place to study: nothing is judged or recorded.
 */
import { playbackEvents, toSeconds, withBreaths, type Voice } from '../../core';
import { CHORALE_ORDERS, finalOf, findChorales, homeKey, isMajor, loadChorales, modeOf, pitchClassOf, readChorale, signatureKey, sortChorales, type ChoraleData, type ChoraleOrder, type KeyName, type ModeFilter } from '../bachChorales';
import type { AppContext, Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
import { buildNotation } from '../notation/model';
import { createNotationView } from '../notation/view';
import { pageButtons, pdfButton } from '../pageButtons';
import { createPlayer, transportButton } from '../player';
import { it } from '../strings.it';
import { tempered } from '../temper';
import { playbackTempo, tempoAccess, tempoControl, tempoUnitAccess } from '../tempoControl';

const TEMPO_KEY = 'chorales';
/** The breath at the end of a phrase: the same at every tempo, as singers need it (owner's request). */
const BREATH_SECONDS = 0.6;

/** "Sol", "si♭": as in the analyses, a capital is a major key. */
const keyName: KeyName = (letters) => {
  const { step, alter } = pitchClassOf(letters);
  const name = it.exercise.tonicLetters[step] as string;
  return `${/^[A-G]/.test(letters) ? name : name.toLowerCase()}${alter === 1 ? '♯' : alter === -1 ? '♭' : ''}`;
};

/** "Sol maggiore", "Re dorico". */
function keyLine(chorale: ChoraleData): string {
  const name = keyName(finalOf(chorale));
  const mode = modeOf(chorale);
  const word = mode === 'ionian' ? it.harmony.major : mode === 'aeolian' ? it.harmony.minor : it.exercise.modes[mode];
  return `${name[0]?.toUpperCase()}${name.slice(1)} ${word.toLowerCase()}`;
}

const bwvLine = ({ bwv }: ChoraleData): string => `BWV ${bwv}`;

export const choralesScreen: Screen = (context) => {
  let chorales: readonly ChoraleData[] = [];
  let filter: ModeFilter = 'all';
  const status = h('p', { class: 'muted chorale-status', role: 'status' }, it.chorales.loading);
  const list = h('ul', { class: 'chorale-list' });
  const search = h('input', { type: 'text', 'aria-label': it.chorales.search, placeholder: it.chorales.search, oninput: () => show() });
  const filters = (['all', 'major', 'minor'] as const).map((value) =>
    h('button', { class: 'chip', onclick: () => {
      filter = value;
      show();
    } }, it.chorales.filters[value]),
  );
  const order = h(
    'select',
    { 'aria-label': it.chorales.order, onchange: () => {
      context.update({ choraleOrder: order.value as ChoraleOrder });
      show();
    } },
    ...CHORALE_ORDERS.map((value) => h('option', { value }, it.chorales.orders[value])),
  );
  order.value = context.settings().choraleOrder;
  const found = (): ChoraleData[] => sortChorales(findChorales(chorales, search.value, filter), context.settings().choraleOrder);
  const open = (chorale: ChoraleData): void => context.open(choraleScreen(chorale));
  /** One of those in the list, so a search or a filter narrows the choice. */
  const random = h('button', { class: 'chip', disabled: '', title: it.chorales.randomHint, onclick: () => {
    const all = found();
    const chosen = all[Math.floor(Math.random() * all.length)];
    if (chosen) open(chosen);
  } }, it.chorales.random);

  function show(): void {
    (['all', 'major', 'minor'] as const).forEach((value, index) => {
      filters[index]?.classList.toggle('active', filter === value);
      filters[index]?.setAttribute('aria-pressed', String(filter === value));
    });
    if (chorales.length === 0) return;
    const shown = found();
    random.disabled = shown.length === 0;
    status.textContent = shown.length === 0 ? it.chorales.none : shown.length === 1 ? it.chorales.countOne : it.chorales.count.replace('{n}', String(shown.length));
    list.replaceChildren(
      ...shown.map((chorale) =>
        h(
          'li',
          {},
          h('button', { class: 'chorale-entry', onclick: () => open(chorale) }, h('span', { class: 'chorale-number' }, String(chorale.n)), h('span', {}, h('span', { class: 'chorale-title', lang: 'de' }, chorale.title), h('small', { class: 'muted' }, `${bwvLine(chorale)} · ${keyLine(chorale)}`))),
        ),
      ),
    );
  }
  show();
  loadChorales().then(
    (all) => {
      chorales = all;
      show();
    },
    () => (status.textContent = it.chorales.failed),
  );

  return h(
    'main',
    { class: 'screen' },
    h(
      'header',
      { class: 'bar' },
      h('button', { class: 'back', onclick: () => context.back() }, icon('arrowLeft')),
      h('h1', {}, it.chorales.title),
      pageButtons(context, { help: () => ({ id: 'chorales', title: it.chorales.title }) }),
    ),
    h('section', { class: 'card' }, search, h('div', { class: 'chips chorale-filters' }, ...filters, random)),
    h('section', { class: 'card' }, h('div', { class: 'chorale-head' }, status, order), list),
    h('p', { class: 'muted small' }, it.chorales.credit),
  );
};

export const choraleScreen = (data: ChoraleData): Screen => (context: AppContext) => {
  const chorale = readChorale(data, keyName);
  const voices = chorale.voices as readonly Voice[];
  const view = createNotationView(undefined, () => context.settings().sheetView);
  const player = createPlayer(view, () => updateControls(), () => context.settings().playhead);
  /** The voices that sound. */
  const heard = new Set([0, 1, 2, 3]);

  function draw(): void {
    const { fermatas, repeats, timeChanges, barLengths, barNumbers, numerals } = chorale;
    const shown = context.settings().choraleNumerals;
    view.show(
      buildNotation(
        voices.map(({ events }, voice) => ({ events, clef: voice < 2 ? ('treble' as const) : ('bass' as const) })),
        signatureKey(data),
        { timeSignature: data.metre, measureLengths: barLengths, numberMeasures: barNumbers, fermatas, repeats, timeChanges, ...(shown ? { numerals } : {}) },
      ),
    );
    numeralsButton.classList.toggle('active', shown);
    numeralsButton.setAttribute('aria-pressed', String(shown));
  }

  function play(): void {
    const tempo = playbackTempo(context, TEMPO_KEY);
    const notes = toSeconds(playbackEvents(voices, [...heard]), tempo);
    const breaths = chorale.breaths.map((wholes) => ({ at: (wholes * 4 * 60) / tempo, seconds: BREATH_SECONDS }));
    player.play({ mode: 'chorale', notes: tempered(context, withBreaths(notes, breaths), homeKey(data)), sequences: voices, tempo, breaths }, context.settings().sound);
  }
  const playButton = transportButton('play', it.exercise.play, play);
  const pauseButton = transportButton('pause', it.exercise.pause, () => player.pause());
  const stopButton = transportButton('stop', it.exercise.stop, () => player.stop());

  const voiceButtons = it.exercise.voiceNames[4]!.map((name, voice) =>
    h('button', { class: 'chip', 'aria-label': name, title: name, onclick: () => {
      if (heard.has(voice)) heard.delete(voice);
      else heard.add(voice);
      // while it plays the change is heard at once, from the same place
      const playing = player.state() === 'playing';
      if (playing) player.pause();
      if (playing && heard.size > 0) play();
      updateControls();
    } }, 'SATB'[voice] as string),
  );
  const numeralsButton = h('button', { class: 'tool numerals-toggle', 'aria-label': it.chorales.numerals, title: it.chorales.numerals, onclick: () => {
    context.update({ choraleNumerals: !context.settings().choraleNumerals });
    draw();
  } }, 'I–V');

  function updateControls(): void {
    const state = player.state();
    voiceButtons.forEach((button, voice) => {
      button.classList.toggle('active', heard.has(voice));
      button.setAttribute('aria-pressed', String(heard.has(voice)));
    });
    playButton.disabled = state === 'playing' || heard.size === 0;
    pauseButton.disabled = state !== 'playing';
    stopButton.disabled = state === 'stopped';
  }
  updateControls();
  draw();

  const source = `Johann Sebastian Bach, ${bwvLine(data)} · ${keyLine(data)}`;
  return h(
    'main',
    { class: 'screen has-bottom-bar' },
    h(
      'header',
      { class: 'bar' },
      h('button', { class: 'back', onclick: () => {
        player.stop();
        context.back();
      } }, icon('arrowLeft')),
      h('h1', { lang: 'de' }, data.title),
      pageButtons(context, { help: () => ({ id: 'chorales', title: it.chorales.title }) }),
    ),
    h(
      'section',
      { class: 'card' },
      h('div', { class: 'sheet-top' }, h('p', { class: 'muted small' }, source), h('span', { class: 'sheet-buttons' }, numeralsButton, pdfButton(view.model, () => ({ title: data.title, lines: [source] })))),
      h('div', { class: 'sheet' }, view.mount(player.playhead)),
    ),
    h(
      'section',
      { class: 'card chorale-listening' },
      h('p', { class: 'muted small' }, it.chorales.voices),
      h('div', { class: 'chips chorale-voices' }, ...voiceButtons),
      h('p', { class: 'muted small' }, it.tempo.label),
      tempoControl(context, tempoAccess(context, () => TEMPO_KEY), false, tempoUnitAccess(context, () => TEMPO_KEY)),
    ),
    h('p', { class: 'muted small' }, it.chorales.credit),
    h('div', { class: 'bottom-bar check-bar' }, h('div', { class: 'chips play' }, playButton, pauseButton, stopButton)),
  );
};
