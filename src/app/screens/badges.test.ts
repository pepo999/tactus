// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { BADGES_STORAGE_KEY } from '../badgeStore';
import { badgesScreen } from './badges';

const context = { settings: () => ({}) as never, update: () => undefined, open: () => undefined, back: () => undefined };

describe('badges screen', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } });
    localStorage.setItem(BADGES_STORAGE_KEY, JSON.stringify({ earned: { 'perfect/dictation#bronze': new Date(2026, 0, 5).getTime() }, days: [], themeSeconds: { trippy: 4000 } }));
  });

  it('shows the description and the date of an earned medal, and the progress of a locked one', () => {
    const screen = badgesScreen(context);
    document.body.append(screen);
    const detail = screen.querySelector('.badge-detail') as HTMLElement;
    expect(detail.hidden).toBe(true);
    const buttons = [...screen.querySelectorAll<HTMLButtonElement>('.badge-cell')];
    const earned = buttons.find((b) => /dettato|dictation/i.test(b.title))!;
    earned.click();
    expect(detail.hidden).toBe(false);
    expect(detail.textContent).toMatch(/3 (esercizi perfetti|perfect exercises)/);
    expect(detail.textContent).toContain('2026');
    // the locked Hippie medal tells how far it is
    const hippie = buttons.find((b) => b.title.includes('Hippie'))!;
    hippie.click();
    expect(detail.textContent).toContain('Hippie');
    expect(detail.textContent).toContain('1 h 6 min');
    hippie.click();
    expect(detail.hidden).toBe(true);
  });
});
