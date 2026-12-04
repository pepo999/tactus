import type { AppSettings } from './settings';

/** What every screen gets from the app. */
export interface AppContext {
  readonly settings: () => AppSettings;
  readonly update: (change: Partial<AppSettings>) => void;
  /** Open a screen on top of the current one. */
  readonly open: (screen: Screen) => void;
  /** Close the top screen; the one below is shown again as it was. */
  readonly back: () => void;
}

/** A screen builds its element once; the app keeps it alive while another screen is on top. */
export type Screen = (context: AppContext) => HTMLElement;
