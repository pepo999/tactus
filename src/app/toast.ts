/** A pop-up card that slides down from the top of the screen, like an in-app push notification, for the badges earned. It goes away by itself or at a tap. */
import { h } from './dom';
import { badgeMedal } from './medal';
import { skillName } from './skillNames';
import { it } from './strings.it';
import type { BadgeTier, Earned } from '../core';

const SECONDS = 4;
const MAX_SHOWN = 3;

/** The name of a tier for a message ("Oro"); a fun badge has none. */
export const tierName = (tier: BadgeTier): string => (tier === 'special' ? '' : it.badges.tiers[tier]);

/** The title of a badge: what it is for. */
export function badgeTitle(kind: string, skill: string): string {
  if (kind === 'days') return it.badges.days;
  if (kind === 'fun') return it.badges.fun[skill as keyof typeof it.badges.fun].name;
  if (skill.startsWith('canon:')) return it.badges.canonNames[skill.slice(6) as keyof typeof it.badges.canonNames];
  // no "Senza errori" / "Perfetto" prefix (owner): the goal line of the badge says it
  return skillName(skill);
}

export function toastBadges(earned: readonly Earned[]): void {
  if (earned.length === 0 || typeof document === 'undefined') return;
  const shown = earned.slice(0, MAX_SHOWN);
  const lines = shown.map(({ slot, tier }) =>
    h(
      'div',
      { class: 'toast-line' },
      badgeMedal({ kind: slot.kind, skill: slot.skill, tier, locked: false }),
      h('span', { class: 'toast-text' }, h('small', {}, it.badges.toast), h('strong', {}, `${badgeTitle(slot.kind, slot.skill)}${tier === 'special' ? '' : ` (${tierName(tier)})`}`)),
    ),
  );
  if (earned.length > shown.length) lines.push(h('div', { class: 'toast-more' }, `+${earned.length - shown.length}`));
  const toast = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite', onclick: () => toast.remove() }, ...lines);
  document.body.append(toast);
  setTimeout(() => toast.classList.add('leaving'), SECONDS * 1000);
  setTimeout(() => toast.remove(), SECONDS * 1000 + 400);
}
