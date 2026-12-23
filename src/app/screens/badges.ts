/**
 * "Badge": a plain grid of medals (owner's request): coloured when earned, darkened when not, with no groups or captions. A badge is
 * one medal that gets better (bronze, silver, gold); Ad Parnassum, the last one, is alone on its row. Tapping a medal opens a sheet
 * with what it is for, the date of each tier earned and how far the next one is.
 */
import { CANON_SPECIAL, badgeSlots, currentStreak, tierKey, tiersOf, type BadgeSlot, type BadgeState, type BadgeTier } from '../../core';
import type { Screen } from '../context';
import { h } from '../dom';
import { icon } from '../icons';
import { loadBadges } from '../badgeStore';
import { badgeMedal } from '../medal';
import { loadProgress } from '../progressStore';
import { it, language } from '../strings.it';
import { badgeTitle, tierName } from '../toast';

const dateOf = (t: number): string => new Date(t).toLocaleDateString(language === 'en' ? 'en-GB' : 'it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

/** "5 h", "1 h 20 min", "40 min". */
function duration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours === 0 ? `${minutes} min` : minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

/** The tier a medal shows: the best earned, or the first one while none is. */
function shownTier(slot: BadgeSlot, state: BadgeState): { tier: BadgeTier; earned: number } {
  const tiers = tiersOf(slot);
  const earned = tiers.filter((tier) => state.earned[tierKey(slot.id, tier)] !== undefined);
  return { tier: earned.length > 0 ? (earned[earned.length - 1] as BadgeTier) : (tiers[0] as BadgeTier), earned: earned.length };
}

type Section = keyof typeof it.badges.sections;
const SECTIONS: readonly Section[] = ['counterpoint', 'canon', 'harmony', 'ear', 'practice', 'themes'];
/** Sections where every tier is a medal of its own (a row of three for each badge); in the others one medal changes metal as the badge improves. */
const SEPARATE_TIERS: readonly Section[] = ['harmony', 'ear', 'practice'];

/** A badge of the tonal setting. */
const isTonalSlot = (slot: BadgeSlot): boolean => slot.skill.startsWith('tonal');

/** The single medal of a whole section (Ad Parnassum, Ouroboros): counted in points or exercises, not in hours. */
const isClosing = (slot: BadgeSlot): boolean => slot.skill === 'parnassum' || slot.skill === CANON_SPECIAL;

/** The part of the app a badge belongs to (its group on the page); Ad Parnassum closes the counterpoint on a row of its own. */
function sectionOf(slot: BadgeSlot): Section | undefined {
  if (slot.kind === 'days') return 'practice';
  if (slot.kind === 'intervals' || slot.skill === 'dictation') return 'ear';
  if (slot.skill.startsWith('canon:') || slot.skill === CANON_SPECIAL) return 'canon';
  if (slot.kind === 'fun') return slot.skill === 'parnassum' ? 'counterpoint' : 'themes';
  return slot.skill.startsWith('counterpoint') || slot.skill.startsWith('tonal') ? 'counterpoint' : 'harmony';
}

/** `gallery`: every badge of both styles as if it were earned, to look at the pictures (`#allbadges`, linked from nowhere); nothing is saved. */
const badgesPage = (gallery: boolean): Screen => (context) => {
  const saved = loadBadges();
  const state: BadgeState = gallery ? { ...saved, earned: Object.fromEntries(badgeSlots().flatMap((slot) => tiersOf(slot).map((tier) => [tierKey(slot.id, tier), Date.now()]))) } : saved;
  const log = loadProgress();
  const now = Date.now();
  const slots = badgeSlots();

  /** What a tier asks for, in words (`goal` is the number: a streak, seconds or dots). */
  const goalText = (slot: BadgeSlot, goal: number): string => {
    const n = String(goal);
    switch (slot.kind) {
      case 'perfect': return it.badges.perfectGoal.replace('{n}', n);
      case 'clean': return (slot.skill.startsWith('canon:') ? it.badges.canonGoal[slot.skill.slice(6) as keyof typeof it.badges.canonGoal] : it.badges.cleanGoal).replace('{n}', n);
      case 'intervals': return it.badges.intervalsGoal.replace('{n}', n);
      case 'days': return it.badges.daysGoal.replace('{n}', n);
      default: return it.badges.fun[slot.skill as keyof typeof it.badges.fun].goal.replace('{theme}', it.settings.themes[slot.skill as keyof typeof it.settings.themes] ?? '').replace('{n}', isClosing(slot) ? n : duration(goal));
    }
  };
  const progressText = (slot: BadgeSlot, goal: number): string => {
    const value = currentStreak(slot, log, state, now);
    return slot.kind === 'fun' && !isClosing(slot) ? `${it.badges.now} ${duration(Math.min(value, goal))} / ${duration(goal)}` : `${it.badges.now} ${Math.min(value, goal)} / ${goal}`;
  };

  // the description of the badge that was tapped: a sheet at the bottom of the screen
  const detail = h('div', { class: 'badge-detail', role: 'dialog', 'aria-live': 'polite' });
  detail.hidden = true;
  let shown: string | undefined;
  /** `only`: the tier of a medal that stands alone (then only that tier is described). */
  function showDetail(slot: BadgeSlot, only?: BadgeTier): void {
    const key = `${slot.id}${only ?? ''}`;
    if (shown === key) return closeDetail();
    shown = key;
    const best = shownTier(slot, state);
    const tier = only ?? best.tier;
    const earned = only ? (state.earned[tierKey(slot.id, only)] === undefined ? 0 : 1) : best.earned;
    const lines = tiersOf(slot).flatMap((each, index) => {
      if (only && each !== only) return [];
      const t = state.earned[tierKey(slot.id, each)];
      const goal = slot.thresholds[index] as number;
      const name = tierName(each);
      return [h(
        'span',
        { class: t === undefined ? 'muted small' : 'small' },
        `${name && !only ? `${name}: ` : ''}${goalText(slot, goal)}${gallery ? '' : ` · ${t === undefined ? `${it.badges.notYet} (${progressText(slot, goal)})` : `${it.badges.earnedOn} ${dateOf(t)}`}`}`,
      )];
    });
    detail.replaceChildren(
      badgeMedal({ kind: slot.kind, skill: slot.skill, tier, locked: earned === 0 }),
      h('div', { class: 'badge-detail-text' }, h('strong', {}, `${badgeTitle(slot.kind, slot.skill)}${only && tierName(only) ? ` (${tierName(only)})` : ''}`), ...lines),
      h('button', { class: 'chip', type: 'button', 'aria-label': it.badges.closeDetail, title: it.badges.closeDetail, onclick: () => closeDetail() }, '×'),
    );
    detail.hidden = false;
  }
  function closeDetail(): void {
    shown = undefined;
    detail.hidden = true;
  }

  const tonalStyle = context.settings().counterpointStyle === 'tonal';
  const cell = (slot: BadgeSlot, only?: BadgeTier) => {
    const label = badgeTitle(slot.kind, slot.skill);
    const best = shownTier(slot, state);
    const tier = only ?? best.tier;
    const locked = only ? state.earned[tierKey(slot.id, only)] === undefined : best.earned === 0;
    return h('button', { class: 'badge-cell', type: 'button', 'aria-label': only ? `${label} (${tierName(only)})` : label, title: label, onclick: () => showDetail(slot, only) }, badgeMedal({ kind: slot.kind, skill: slot.skill, tier, locked }));
  };
  const divider = (name: string) => h('div', { class: 'badge-divider' }, h('span', {}, name));
  /** The content of a section: one grid of medals, or for each badge a row with its three medals. */
  const sectionBody = (section: Section, tonal = tonalStyle) => {
    // the counterpoint badges are those of the style chosen in the settings (modal badges: Fux; the tonal ones are still to come)
    const inSection = slots.filter((slot) => sectionOf(slot) === section && (section !== 'counterpoint' || isTonalSlot(slot) === tonal));
    if (gallery && section === 'canon') {
      // the three metals of each
      return h('div', { class: 'badge-grid' }, ...inSection.flatMap((slot) => tiersOf(slot).map((tier) => cell(slot, tier))));
    }
    if (SEPARATE_TIERS.includes(section)) {
      return h('div', { class: 'badge-rows' }, ...inSection.map((slot) => h('div', { class: 'badge-tier-row' }, ...tiersOf(slot).map((tier) => cell(slot, tier)))));
    }
    // the single medal of the section goes last, alone on its row
    const closing = inSection.filter(isClosing);
    return h(
      'div',
      {},
      h('div', { class: 'badge-grid' }, ...inSection.filter((slot) => !isClosing(slot)).map((slot) => cell(slot))),
      ...(closing.length > 0 ? [h('div', { class: 'badge-grid badge-last' }, ...closing.map((slot) => cell(slot)))] : []),
    );
  };

  return h(
    'main',
    { class: 'screen has-bottom-bar' },
    h('header', { class: 'bar' }, h('button', { class: 'back', onclick: () => context.back() }, icon('arrowLeft')), h('h1', {}, it.badges.title)),
    // the canon badges belong to the tonal setting: they are shown only while it is the one chosen in the settings
    ...(gallery ? [divider(it.badges.sections.counterpoint), sectionBody('counterpoint', false)] : []),
    ...SECTIONS.filter((section) => section !== 'canon' || tonalStyle || gallery).flatMap((section) => [
      divider(section === 'counterpoint' && (tonalStyle || gallery) ? it.badges.sections.tonal : it.badges.sections[section]),
      sectionBody(section, tonalStyle || gallery),
    ]),
    detail,
  );
};

export const badgesScreen = badgesPage(false);
export const badgeGalleryScreen = badgesPage(true);
