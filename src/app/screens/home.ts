import type { AppContext, Screen } from '../context';
import { h } from '../dom';
import { icon, withIcon } from '../icons';
import { it } from '../strings.it';
import { counterpointMenuScreen } from './counterpointMenu';
import { earMenuScreen } from './earMenu';
import { harmonyMenuScreen } from './harmonyMenu';
import { badgesScreen } from './badges';
import { progressScreen } from './progress';
import { settingsScreen } from './settings';
import { solfeggioScreen } from './solfeggio';
import { toolsMenuScreen } from './toolsMenu';

export const homeScreen: Screen = (context: AppContext) =>
  h(
    'main',
    { class: 'screen home' },
    h('h1', { class: 'home-title' }, it.appName, icon('logo')),
    h(
      'nav',
      { class: 'menu' },
      h('button', { class: 'menu-item', onclick: () => context.open(counterpointMenuScreen) }, withIcon('semibreve', it.home.counterpoint)),
      h('button', { class: 'menu-item', onclick: () => context.open(harmonyMenuScreen) }, withIcon('chord', it.home.harmony)),
      h('button', { class: 'menu-item', onclick: () => context.open(earMenuScreen) }, withIcon('ear', it.home.ear)),
      h('button', { class: 'menu-item', onclick: () => context.open(solfeggioScreen) }, withIcon('snare', it.home.solfeggio)),
      h('button', { class: 'menu-item', onclick: () => context.open(toolsMenuScreen) }, withIcon('metronome', it.home.tools)),
      h('button', { class: 'menu-item', onclick: () => context.open(progressScreen) }, withIcon('chart', it.home.progress)),
      h('button', { class: 'menu-item', onclick: () => context.open(badgesScreen) }, withIcon('medal', it.home.badges)),
      h('button', { class: 'menu-item', onclick: () => context.open(settingsScreen) }, withIcon('gear', it.home.settings)),
    ),
  );
