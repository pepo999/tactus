/**
 * The melodic rules of a canon: each voice is judged by the line rules of florid counterpoint, and a finding of the follower that is
 * the image of a finding of the leader is reported once, with both places marked (the follower repeats the leader, so a
 * leader's mistake would be counted twice).
 */
import { limpingCrotchetsFor } from '../species5';
import { augmentedOutline, compoundOutline, duboisRepeatedNote, lineRange, thirdAcrossBar } from '../tonal/dubois';
import { eighthMotionFor, floridMonotonyFor, manyQuaversFor, valueRunFor } from '../tonal/species5';
import { tonalMultipleClimax3 } from '../tonal/species3';
import {
  tonalConsecutiveLeaps,
  tonalForbiddenLeap,
  tonalLeapNotRecovered,
  tonalLeapsInRow,
  tonalNonDiatonicLine,
} from '../tonal/species1';
import { asKey, relatedKeys, scalePitchClasses, type Exercise, type PitchClass } from '../../core';
import { raisedLeadingTone } from '../cantusFirmus';
import { raisedSixth } from '../tonal/cantusFirmus';
import type { NoteRef, Rule, Violation } from '../types';
import { eventStarts } from './clock';
import { canonContext, type CanonContext, type FollowerContext } from './structure';

/** The style of imitation is freer: a major sixth is only a suggestion. */
const canonForbiddenLeap: Rule = (exercise) =>
  tonalForbiddenLeap(exercise).map((v) => (v.params.number === 6 && v.params.quality === 'major' ? { ...v, severity: 'suggestion' as const } : v));

const COMMON: readonly Rule[] = [canonForbiddenLeap, tonalNonDiatonicLine, tonalLeapNotRecovered, tonalConsecutiveLeaps, tonalLeapsInRow, duboisRepeatedNote, compoundOutline, thirdAcrossBar];
/** Judged on the whole line only. */
const LINE: readonly Rule[] = [augmentedOutline, lineRange];

/** Notes written by the user: the whole leader, and the follower after its canonic part. */
function userWritten(exercise: Exercise, context: CanonContext): (voiceIndex: number, eventIndex: number) => boolean {
  return (voiceIndex, eventIndex) => {
    if (voiceIndex === context.leaderIndex) return true;
    const follower = context.followers.find((f) => f.voiceIndex === voiceIndex);
    return follower !== undefined && (eventStarts(exercise, voiceIndex)[eventIndex] as number) >= follower.layout.followerEnd;
  };
}

/** The rules that look at a few neighbouring notes. */
function localRules(exercise: Exercise, context: CanonContext): readonly Rule[] {
  const written = userWritten(exercise, context);
  // in three Dubois writes the two short notes and the long one in nearly every canon, untied
  const limping = exercise.canon?.metre ? [] : [limpingCrotchetsFor(written, true)];
  return [...COMMON, eighthMotionFor(written), manyQuaversFor(written), ...limping];
}

/** The rules that look at the whole line. */
const wholeRules = (context: CanonContext): readonly Rule[] => [...LINE, tonalMultipleClimax3, valueRunFor(() => [context.leaderIndex]), floridMonotonyFor(() => [context.leaderIndex])];

const lineRules = (exercise: Exercise, context: CanonContext): readonly Rule[] => [...localRules(exercise, context), ...wholeRules(context)];

const sameNotes = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((value, index) => value === b[index]);
const keyOf = (notes: readonly NoteRef[]): number[] => [...new Set(notes.map((n) => n.eventIndex))].sort((x, y) => x - y);

/**
 * Drops the findings of a follower that repeat a finding of the leader, adding their notes to it. A follower finding that
 * has no twin in the leader (the answer changed an interval, an alteration made a leap) stays as it is. With more followers
 * every one of them is merged into the leader's finding.
 */
export function mergeEchoes(findings: readonly Violation[], context: CanonContext): Violation[] {
  const onVoice = (v: Violation, voiceIndex: number): boolean => v.notes.length > 0 && v.notes.every((n) => n.voiceIndex === voiceIndex);
  const replaced = new Map<Violation, Violation>();
  const dropped = new Set<Violation>();
  for (const follower of context.followers) {
    for (const finding of findings) {
      if (dropped.has(finding) || !onVoice(finding, follower.voiceIndex)) continue;
      const images = finding.notes.map((n) => follower.leaderOf.get(n.eventIndex));
      if (images.some((image) => image === undefined)) continue;
      const wanted = [...new Set(images as number[])].sort((x, y) => x - y);
      const twin = findings.find((other) => !dropped.has(other) && other.ruleId === finding.ruleId && onVoice(other, context.leaderIndex) && sameNotes(keyOf(other.notes), wanted));
      if (!twin) continue;
      const base = replaced.get(twin) ?? twin;
      replaced.set(twin, { ...base, notes: [...base.notes, ...finding.notes] });
      dropped.add(finding);
    }
  }
  return findings.filter((finding) => !dropped.has(finding)).map((finding) => replaced.get(finding) ?? finding);
}

/** The accidentals of the followers' canonic notes come from the leader, the real answer or the user: only those the user changed are judged. */
function withoutDerivedAccidentals(findings: readonly Violation[], context: CanonContext): Violation[] {
  const altered = new Set(context.followers.flatMap((f) => f.alterations.map((a) => `${a.follower.voiceIndex}.${a.follower.eventIndex}`)));
  const derived = (n: NoteRef): FollowerContext | undefined => context.followers.find((f) => f.voiceIndex === n.voiceIndex && f.followerCanonic.has(n.eventIndex));
  return findings.filter((finding) => {
    if (finding.ruleId !== 'tonalNonDiatonic' && finding.ruleId !== 'minorAlterations') return true;
    const refs = finding.notes.filter((n) => derived(n) !== undefined);
    return refs.length === 0 || refs.some((n) => altered.has(`${n.voiceIndex}.${n.eventIndex}`));
  });
}

const samePc = (a: PitchClass, b: PitchClass): boolean => a.step === b.step && a.alter === b.alter;

/**
 * A canon that may modulate: a note of the leader or of a free voice that belongs to a related key of the home key (its scale, or the
 * raised sixth and seventh of a minor one) is not outside the key. The home key's own check stays for every other note.
 */
function withoutRelatedKeyNotes(findings: readonly Violation[], exercise: Exercise): Violation[] {
  if (!exercise.canon?.modulate || !asKey(exercise.tonality)) return [...findings];
  const allowed: PitchClass[] = relatedKeys(exercise.tonality).flatMap(({ tonality }) => {
    const extra = asKey(tonality)?.scale === 'minor' ? [raisedLeadingTone(tonality), raisedSixth(tonality)].filter((pc): pc is PitchClass => pc !== undefined) : [];
    return [...scalePitchClasses(tonality), ...extra];
  });
  return findings.filter((finding) => {
    if (finding.ruleId !== 'tonalNonDiatonic' && finding.ruleId !== 'minorAlterations') return true;
    return !finding.notes.every((n) => {
      const event = exercise.voices[n.voiceIndex]?.events[n.eventIndex];
      return event?.kind === 'note' && allowed.some((pc) => samePc(pc, event.pitch));
    });
  });
}

/** Every melodic rule, on all voices, with the echoes merged, given who leads and who follows. */
export function canonLineFindings(exercise: Exercise, context: CanonContext, scope: 'all' | 'local' | 'whole' = 'all'): Violation[] {
  const rules = scope === 'all' ? lineRules(exercise, context) : scope === 'local' ? localRules(exercise, context) : wholeRules(context);
  const found = withoutRelatedKeyNotes(withoutDerivedAccidentals(rules.flatMap((rule) => rule(exercise)), context), exercise);
  return mergeEchoes(found, context);
}

export const canonLines: Rule = (exercise) => {
  const context = canonContext(exercise);
  return context ? canonLineFindings(exercise, context) : [];
};
