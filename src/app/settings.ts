/**
 * What the app saves between sessions (for now: theme and sound). The progress
 * storage will grow here. Reading is forgiving: damaged or old data falls back
 * to the defaults field by field.
 */
import { CHORALE_ORDERS, type ChoraleOrder } from './bachChorales';
import { clampTempo, clampTuning, isTempoUnit, type TempoUnit, DEFAULT_METRONOME, DEFAULT_TUNER_SETTINGS, parseTunerSettings, type TunerSettings, DEFAULT_SOUND_SETTINGS, DEFAULT_TEMPO, DEFAULT_TUNING, parseMetronomeSettings, parseSoundSettings, parseUserPresets, clampMasterVolume, DEFAULT_MASTER_VOLUME, DEFAULT_TEMPERAMENT_SETTINGS, parseTemperamentSettings, type TemperamentSettings, DEFAULT_KEYBOARD_SETTINGS, parseKeyboardSettings, type KeyboardSettings, parseCounterpointChoice, type CounterpointChoice, type UserPreset, type MetronomeSettings, type SoundSettings } from '../core';
import { DEFAULT_INTERVAL_TEMPO } from '../ear';
import { DEFAULT_STYLE, isCounterpointStyle, type CounterpointStyle } from '../rules/style';
import { DEFAULT_LANGUAGE, detectLanguage, isLanguage, type Language } from './language';
import { customAfter } from './presetCycle';
import { DEFAULT_THEME, isThemeId, type ThemeId } from './theme';

export interface AppSettings {
  readonly theme: ThemeId;
  readonly sound: SoundSettings;
  /** Quarter notes per minute, for every playback. */
  readonly tempo: number;
  /** The note each kind of exercise counts the tempo on ("species1".."species5", "harmony"); a missing one counts crotchets. */
  readonly tempoUnits: Readonly<Record<string, TempoUnit>>;
  /** The tempo number last chosen for each kind of exercise (same keys as `tempoUnits`); a missing one starts from `tempo`. */
  readonly tempos: Readonly<Record<string, number>>;
  /** Quarter notes per minute of the two notes of the interval exercises. */
  readonly intervalTempo: number;
  /** Milliseconds to take off the time of a tap (the delay of the phone's touch and sound), for the solfeggio. */
  readonly tapOffset: number;
  /** The frequency of A4 in Hz (the reference pitch of the sound). */
  readonly tuning: number;
  /** How the staves of the note editors are shown: on one row to scroll sideways ("scroll"), or wrapped to fit the width ("full"). */
  readonly sheetView: SheetView;
  /** The metronome: tempo, what it does (sound, flash), the bar and the click sound. */
  readonly metronome: MetronomeSettings;
  /** Which rules the counterpoint exercises follow: Fux's modal ones or the tonal (18th-century) ones. */
  readonly counterpointStyle: CounterpointStyle;
  /** The language of the texts (changing it reloads the app). */
  readonly language: Language;
  /** The tuner's "colours" mode and the colour of each note. */
  readonly tuner: TunerSettings;
  /** Whether a line follows the music on the sheet while it plays (off: nothing moves on the page during playback, easier for a slow phone). */
  readonly playhead: boolean;
  /** Whether "Modifica il suono" was left open. */
  readonly soundOpen: boolean;
  /** Armonia: the roman numerals of the chords are shown while writing (off: only after the correction and with a solution). */
  readonly harmonyNumerals: boolean;
  /** Bach's chorales: the roman numerals are on the sheet (off: the user guesses them). */
  readonly choraleNumerals: boolean;
  /** Bach's chorales: the order of the list. */
  readonly choraleOrder: ChoraleOrder;
  /** The size of the audio output buffer: a bigger one is safer on a phone that crackles, but sound starts later (the app restarts to apply it). */
  readonly audioBuffer: OutputBuffer;
  /** Sounds the user saved under a name (the settings screen's preset list shows them after the built-in ones). */
  readonly userPresets: readonly UserPreset[];
  /** The last sound the user changed without saving it under a name: "Custom", which stays among the presets when another one is chosen. */
  readonly customSound?: SoundSettings | undefined;
  /** The temperament (tuning of the twelve notes) used by every playback, the keyboard and the tuner: the temperament and the tonic of the instruments (for the tonic temperaments). */
  readonly temperament: TemperamentSettings;
  /** The options of the on-screen keyboard. */
  readonly keyboard: KeyboardSettings;
  /** The master volume, 0..1 (the default is 6 dB louder than the level before the setting existed; see `core/masterVolume.ts`). */
  readonly masterVolume: number;
  /** The counterpoint combination last chosen on the progress page (the last exercise made after it wins again). */
  readonly progressChoice?: CounterpointChoice;
}

/** Sent on `document` when the counterpoint style is changed (an open exercise moves to the other style's slot). */
export const COUNTERPOINT_STYLE_CHANGED = 'counterpoint-style-changed';

export type OutputBuffer = 'normal' | 'large';
export const AUDIO_BUFFERS: readonly OutputBuffer[] = ['normal', 'large'];
/** The `latencyHint` of the audio context for each size: the browser's own 'playback' choice, or a time in seconds. */
export const LATENCY_HINTS: Readonly<Record<OutputBuffer, 'playback' | number>> = { normal: 'playback', large: 0.3 };

export type SheetView = 'scroll' | 'full';
export const SHEET_VIEWS: readonly SheetView[] = ['scroll', 'full'];
export const DEFAULT_SHEET_VIEW: SheetView = 'scroll';

export const DEFAULT_APP_SETTINGS: AppSettings = { theme: DEFAULT_THEME, sound: DEFAULT_SOUND_SETTINGS, tempo: DEFAULT_TEMPO, tempoUnits: {}, tempos: {},intervalTempo: DEFAULT_INTERVAL_TEMPO, tapOffset: 0, tuning: DEFAULT_TUNING, sheetView: DEFAULT_SHEET_VIEW, metronome: DEFAULT_METRONOME, counterpointStyle: DEFAULT_STYLE, language: DEFAULT_LANGUAGE, tuner: DEFAULT_TUNER_SETTINGS, playhead: true, soundOpen: true, harmonyNumerals: false, choraleNumerals: true, choraleOrder: 'number', audioBuffer: 'large', userPresets: [], masterVolume: DEFAULT_MASTER_VOLUME, temperament: DEFAULT_TEMPERAMENT_SETTINGS, keyboard: DEFAULT_KEYBOARD_SETTINGS };

export const STORAGE_KEY = 'counterpoint-trainer.settings';

/** The part of the browser's Storage that is needed, so tests can pass a fake. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function parseAppSettings(data: unknown): AppSettings {
  const source = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  const sound = parseSoundSettings(source.sound);
  const userPresets = parseUserPresets(source.userPresets);
  // a modified sound saved before it had a place of its own is kept too
  const customSound = customAfter(userPresets, sound, typeof source.customSound === 'object' && source.customSound !== null ? parseSoundSettings(source.customSound) : undefined);
  return {
    // the pink theme was first saved as "special"; the aurora took the place of the water
    theme: isThemeId(source.theme) ? source.theme : source.theme === 'special' ? 'dreamy' : source.theme === 'water' ? 'aurora' : DEFAULT_THEME,
    sound,
    tempo: source.tempo === undefined ? DEFAULT_TEMPO : clampTempo(source.tempo),
    tempoUnits: parseTempoUnits(source.tempoUnits),
    tempos: parseTempos(source.tempos),
    intervalTempo: typeof source.intervalTempo === 'number' ? clampTempo(source.intervalTempo) : DEFAULT_INTERVAL_TEMPO,
    tapOffset: typeof source.tapOffset === 'number' && Number.isFinite(source.tapOffset) ? Math.min(300, Math.max(-300, Math.round(source.tapOffset))) : 0,
    tuning: clampTuning(source.tuning),
    sheetView: SHEET_VIEWS.find((view) => view === source.sheetView) ?? DEFAULT_SHEET_VIEW,
    metronome: parseMetronomeSettings(source.metronome),
    counterpointStyle: isCounterpointStyle(source.counterpointStyle) ? source.counterpointStyle : DEFAULT_STYLE,
    language: isLanguage(source.language) ? source.language : detectLanguage(),
    tuner: parseTunerSettings(source.tuner),
    playhead: source.playhead !== false,
    soundOpen: source.soundOpen !== false,
    harmonyNumerals: source.harmonyNumerals === true,
    choraleNumerals: source.choraleNumerals !== false,
    choraleOrder: CHORALE_ORDERS.find((order) => order === source.choraleOrder) ?? 'number',
    audioBuffer: AUDIO_BUFFERS.find((size) => size === source.audioBuffer) ?? 'large',
    userPresets,
    ...(customSound ? { customSound } : {}),
    masterVolume: clampMasterVolume(source.masterVolume),
    temperament: parseTemperamentSettings(source.temperament),
    keyboard: parseKeyboardSettings(source.keyboard),
    ...(parseCounterpointChoice(source.progressChoice) ? { progressChoice: parseCounterpointChoice(source.progressChoice) as CounterpointChoice } : {}),
  };
}

function parseTempoUnits(data: unknown): Record<string, TempoUnit> {
  const units: Record<string, TempoUnit> = {};
  if (typeof data === 'object' && data !== null) {
    for (const [key, unit] of Object.entries(data)) if (isTempoUnit(unit)) units[key] = unit;
  }
  return units;
}

function parseTempos(data: unknown): Record<string, number> {
  const tempos: Record<string, number> = {};
  if (typeof data === 'object' && data !== null) {
    for (const [key, tempo] of Object.entries(data)) if (typeof tempo === 'number' && Number.isFinite(tempo)) tempos[key] = clampTempo(tempo);
  }
  return tempos;
}

export function loadSettings(storage: KeyValueStorage): AppSettings {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    return parseAppSettings(raw === null ? undefined : JSON.parse(raw));
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

/** Returns false when saving failed (private mode, storage full): the app keeps working without saving. */
export function saveSettings(storage: KeyValueStorage, settings: AppSettings): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}
