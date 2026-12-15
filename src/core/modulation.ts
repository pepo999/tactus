/**
 * Modulation to related keys (Dubois, counterpoint rule 8: "the only modulations used in counterpoint are to the related keys").
 * Pure model, stage 1 of `docs/modulation-design.md`: which keys are related, and the key at each bar of an exercise that modulates.
 */
import { STEP_SEMITONES, type Alter, type Step } from './pitch';
import { key, scalePitchClasses, tonicOf, type PitchClass, type Tonality } from './tonality';

/** From this bar on (0-based) the exercise is in `tonality`, until the next section. The first section starts at bar 0 in the home key. */
export interface KeySection {
  readonly bar: number;
  readonly tonality: Tonality;
}

/** Why a key is related to the home key. */
export type Relation = 'dominant' | 'subdominant' | 'relative' | 'dominantRelative' | 'subdominantRelative';

export interface RelatedKey {
  readonly relation: Relation;
  readonly tonality: Tonality;
}

/**
 * The major or minor key a tonality is: a key, or the Ionian (major) and Aeolian (minor) modes, which the app uses for the major and
 * minor of the tonal setting. Other modes have none.
 */
export function asKey(tonality: Tonality): { readonly tonic: PitchClass; readonly scale: 'major' | 'minor' } | undefined {
  if (tonality.kind === 'key') return { tonic: tonality.tonic, scale: tonality.scale };
  if (tonality.mode === 'ionian') return { tonic: tonality.final, scale: 'major' };
  if (tonality.mode === 'aeolian') return { tonic: tonality.final, scale: 'minor' };
  return undefined;
}

const spell = (tonic: PitchClass, semitones: number, stepOffset: number): PitchClass => {
  const step = ((tonic.step + stepOffset) % 7) as Step;
  const target = STEP_SEMITONES[tonic.step] + tonic.alter + semitones;
  const alter = ((((target - STEP_SEMITONES[step]) % 12) + 18) % 12) - 6;
  return { step, alter: alter as Alter };
};

const fits = (alter: number): boolean => alter >= -1 && alter <= 1;

/**
 * The five related keys of a major or minor key: the keys whose signatures differ from it by at most one accidental
 * (the dominant, the subdominant, the relative, and the relatives of the dominant and of the subdominant). Keys that would need a
 * double accidental in their tonic are left out. Modes have no related keys here (undefined tonalities give an empty list).
 */
export function relatedKeys(tonality: Tonality): RelatedKey[] {
  const home = asKey(tonality);
  if (!home) return [];
  const t = home.tonic;
  const major = home.scale === 'major';
  // degrees by letter distance from the tonic: second 1, third 2, fourth 3, fifth 4, sixth 5
  const candidates: { relation: Relation; tonic: PitchClass; scale: 'major' | 'minor' }[] = major
    ? [
        { relation: 'dominant', tonic: spell(t, 7, 4), scale: 'major' },
        { relation: 'subdominant', tonic: spell(t, 5, 3), scale: 'major' },
        { relation: 'relative', tonic: spell(t, 9, 5), scale: 'minor' },
        { relation: 'dominantRelative', tonic: spell(t, 4, 2), scale: 'minor' },
        { relation: 'subdominantRelative', tonic: spell(t, 2, 1), scale: 'minor' },
      ]
    : [
        { relation: 'relative', tonic: spell(t, 3, 2), scale: 'major' },
        { relation: 'dominant', tonic: spell(t, 7, 4), scale: 'minor' },
        { relation: 'subdominant', tonic: spell(t, 5, 3), scale: 'minor' },
        { relation: 'dominantRelative', tonic: spell(t, 10, 6), scale: 'major' },
        { relation: 'subdominantRelative', tonic: spell(t, 8, 5), scale: 'major' },
      ];
  const result: RelatedKey[] = [];
  for (const { relation, tonic, scale } of candidates) {
    if (!fits(tonic.alter)) continue;
    const local = key(tonic, scale);
    try {
      scalePitchClasses(local); // a scale that needs a double accidental cannot be written
    } catch {
      continue;
    }
    result.push({ relation, tonality: local });
  }
  return result;
}

/** The key sections of a modulating exercise, checked: the first at bar 0, bars strictly increasing, every key after the first related to the home key. */
export function keySections(home: Tonality, sections: readonly KeySection[]): KeySection[] | undefined {
  const first = sections[0];
  if (!first || first.bar !== 0 || !sameKey(first.tonality, home)) return undefined;
  const related = relatedKeys(home);
  for (let i = 1; i < sections.length; i++) {
    const section = sections[i] as KeySection;
    if (section.bar <= (sections[i - 1] as KeySection).bar) return undefined;
    if (!sameKey(section.tonality, home) && !related.some((r) => sameKey(r.tonality, section.tonality))) return undefined;
  }
  return [...sections];
}

/** The key in force at a bar: the last section that has begun. */
export function keyAt(home: Tonality, sections: readonly KeySection[] | undefined, bar: number): Tonality {
  let current = home;
  for (const section of sections ?? []) if (section.bar <= bar) current = section.tonality;
  return current;
}

export function sameKey(a: Tonality, b: Tonality): boolean {
  const [ka, kb] = [asKey(a), asKey(b)];
  if (ka && kb) return ka.scale === kb.scale && ka.tonic.step === kb.tonic.step && ka.tonic.alter === kb.tonic.alter;
  const [ta, tb] = [tonicOf(a), tonicOf(b)];
  return ta.step === tb.step && ta.alter === tb.alter && a.kind === 'mode' && b.kind === 'mode' && a.mode === b.mode;
}

/**
 * The keys a generated cantus firmus modulates to (owner's decision): from a major key the dominant, the subdominant and the relative
 * minor; from a minor key the relative major and the dominant minor.
 */
export function modulationTargets(tonality: Tonality): Tonality[] {
  const wanted: Relation[] = asKey(tonality)?.scale === 'major' ? ['dominant', 'subdominant', 'relative'] : ['relative', 'dominant'];
  return relatedKeys(tonality)
    .filter((r) => wanted.includes(r.relation))
    .map((r) => r.tonality);
}
