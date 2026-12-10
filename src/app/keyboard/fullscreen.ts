/**
 * Full screen for the keyboard: the Fullscreen API on the screen element and, while in it, a landscape lock when the browser has
 * one. Where either is missing (an iPhone has no element full screen) a CSS "pseudo full screen" covers the page instead (the
 * class `kb-full`, set by the caller). Nothing is rotated by CSS: it would break the pointer coordinates.
 */
export interface FullscreenState {
  /** 'native' = the browser's full screen, 'pseudo' = the page covers the viewport by CSS. */
  readonly kind: 'native' | 'pseudo';
  /** Whether the screen was locked to landscape. */
  readonly landscapeLocked: boolean;
}

interface LockableOrientation {
  lock?: (orientation: string) => Promise<void>;
  unlock?: () => void;
}

export async function enterFullscreen(element: HTMLElement): Promise<FullscreenState> {
  let kind: 'native' | 'pseudo' = 'pseudo';
  if (typeof element.requestFullscreen === 'function') {
    await element.requestFullscreen({ navigationUI: 'hide' }).then(
      () => {
        kind = 'native';
      },
      () => {
        kind = 'pseudo'; // refused (a browser setting, an embedded page): the page covers the viewport instead
      },
    );
  }
  const orientation = screen.orientation as unknown as LockableOrientation | undefined;
  let landscapeLocked = false;
  if (orientation && typeof orientation.lock === 'function') {
    await orientation.lock('landscape').then(
      () => {
        landscapeLocked = true;
      },
      () => {
        landscapeLocked = false; // not allowed here (desktop, iPhone): the keyboard stays usable in portrait
      },
    );
  }
  return { kind, landscapeLocked };
}

export async function exitFullscreen(): Promise<void> {
  if (document.fullscreenElement) await document.exitFullscreen();
  (screen.orientation as unknown as LockableOrientation | undefined)?.unlock?.();
}
