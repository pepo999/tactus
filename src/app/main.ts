import { applySound, setMasterVolume, setTuning } from './audio';
import type { AppContext, Screen } from './context';
import { loadSettings, saveSettings, type AppSettings } from './settings';
import { homeScreen } from './screens/home';
import { counterpointMenuScreen } from './screens/counterpointMenu';
import { dictationScreen } from './screens/dictation';
import { earMenuScreen } from './screens/earMenu';
import { canonScreen } from './screens/canon';
import { transcribeScreen } from './screens/transcribe';
import { choralesScreen } from './screens/chorales';
import { harmonyScreen } from './screens/harmony';
import { harmonyMenuScreen } from './screens/harmonyMenu';
import { intervalsScreen } from './screens/intervals';
import { metronomeScreen } from './screens/metronome';
import { progressScreen } from './screens/progress';
import { badgeGalleryScreen, badgesScreen } from './screens/badges';
import { tunerScreen } from './screens/tuner';
import { keyboardScreen } from './screens/keyboard';
import { toolsMenuScreen } from './screens/toolsMenu';
import { solfeggioScreen } from './screens/solfeggio';
import { exerciseScreen } from './screens/exercise';
import { theoryScreen } from './screens/theory';
import { settingsScreen } from './screens/settings';
import { language } from './strings.it';
import { THEMES } from './theme';
import { renderDecor } from './decor';
import { startThemeClock } from './badgeStore';
import { toastBadges } from './toast';
import { THEME_CHANGED } from './notation/view';
import { createNavigation } from './navigation';
import { installSelectMenus } from './selectMenu';
import './style.css';

const root = document.getElementById('app') as HTMLElement;
let settings: AppSettings = loadSettings(localStorage);
setTuning(settings.tuning);
setMasterVolume(settings.masterVolume);

function applyTheme(): void {
  const { id, variables } = THEMES[settings.theme];
  document.documentElement.dataset.theme = id;
  for (const [name, value] of Object.entries(variables)) document.documentElement.style.setProperty(name, value);
  renderDecor(settings.theme, skySeed);
  document.dispatchEvent(new Event(THEME_CHANGED));
}

/** A new sky at every start of the app (the seed is not saved: the decoration is only for show). */
const skySeed = Date.now() % 2 ** 31;

/**
 * The screens form a stack. A screen stays in the page (hidden) while another is
 * on top, so closing the top one brings the one below back exactly as it was.
 */
const stack: HTMLElement[] = [];
/** The scroll position of each screen below the top one, restored when it comes back. */
const scrolls: number[] = [];

function show(): void {
  stack.forEach((element, index) => {
    element.hidden = index !== stack.length - 1;
  });
}

/** Removes the top screen (no history work); the on-screen arrow, the system back and `closeTop` all end here. */
function popScreen(): void {
  if (stack.length > 1) {
    stack.pop()?.remove();
    show();
    window.scrollTo(0, scrolls.pop() ?? 0);
  }
}

/**
 * The system back button (Android, browser) closes the top screen exactly as its own arrow does: the arrow is clicked, so
 * its cleanup (stopping playback, workers, the tuner, the metronome rule) runs. If a screen has no arrow, it is just removed.
 */
const navigation = createNavigation(
  {
    pushState: (state) => history.pushState(state, ''),
    replaceState: (state) => history.replaceState(state, ''),
    back: () => history.back(),
    go: (delta) => history.go(delta),
  },
  {
    depth: () => stack.length - 1,
    closeTop() {
      const before = stack.length;
      stack[stack.length - 1]?.querySelector<HTMLButtonElement>('header .back')?.click();
      if (stack.length === before) popScreen();
    },
  },
);
window.addEventListener('popstate', (event) => navigation.popstate(event.state));

const context: AppContext = {
  settings: () => settings,
  update(change) {
    settings = { ...settings, ...change };
    saveSettings(localStorage, settings);
    applyTheme();
    if (change.sound) applySound(settings.sound);
    if (change.tuning !== undefined) setTuning(settings.tuning);
    if (change.masterVolume !== undefined) setMasterVolume(settings.masterVolume);
  },
  open(screen: Screen) {
    const element = screen(context);
    scrolls.push(window.scrollY);
    stack.push(element);
    root.append(element);
    show();
    window.scrollTo(0, 0);
    // the main menu is the first screen and has no history entry of its own: back from it leaves the app
    if (stack.length > 1) navigation.opened(stack.length - 1);
  },
  back() {
    if (stack.length > 1) {
      popScreen();
      navigation.closedByApp();
    }
  },
};

startThemeClock(() => settings.theme, toastBadges);
document.documentElement.lang = language;
applyTheme();
navigation.start();
context.open(homeScreen);
// A link like index.html#counterpoint opens that screen straight away (handy for testing).
const deepLinks: Record<string, Screen> = { counterpoint: counterpointMenuScreen, harmony: harmonyScreen, harmonymenu: harmonyMenuScreen, chorales: choralesScreen, canon: canonScreen, exercise: exerciseScreen(), theory: theoryScreen(1), settings: settingsScreen, ear: earMenuScreen, dictation: dictationScreen, solfeggio: solfeggioScreen, metronome: metronomeScreen, progress: progressScreen, badges: badgesScreen, allbadges: badgeGalleryScreen, tuner: tunerScreen, keyboard: keyboardScreen, transcribe: transcribeScreen, tools: toolsMenuScreen, melodic: intervalsScreen('melodic'), harmonic: intervalsScreen('harmonic') };
const linked = deepLinks[location.hash.slice(1).split('&')[0] ?? ''];
if (linked) context.open(linked);

// Offline use and installation (GitHub Pages): the service worker lives in public/sw.js. Not registered while developing.
if ('serviceWorker' in navigator && import.meta.env.PROD) void navigator.serviceWorker.register('./sw.js');

installSelectMenus();
