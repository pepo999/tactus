/**
 * Dubois' own complete examples against the tonal rule book. A master's solution should have no errors; where it has some, the
 * case is an open doubt in docs/rule-check.md and the expected errors are written here, so a rule change shows up at once.
 */
import { describe, expect, it } from 'vitest';
import { checkExercise } from './check';
import { scoreExercise } from './score';
import { duboisChorale, duboisExercise, SPECIES1, SPECIES2, SPECIES3, SPECIES4, SPECIES5, THREE_SPECIES1, THREE_SPECIES2, THREE_SPECIES3, THREE_SPECIES4, THREE_MIXED23, THREE_MIXED24, THREE_MIXED34, THREE_SPECIES5, FOUR_SPECIES1, FOUR_SPECIES2, FOUR_SPECIES3, FOUR_SPECIES4, FOUR_MIXED, FOUR_SPECIES5, type DuboisChorale, type DuboisExample } from './fixtures/dubois';

const errors = (example: DuboisExample) =>
  checkExercise(duboisExercise(example), 'tonal')
    .filter((v) => v.severity === 'error')
    .map((v) => v.ruleId)
    .sort();

describe('Dubois, first species, two voices (PDF 14)', () => {
  it.each(SPECIES1.map((e) => [e.name, e] as const))('%s has no errors', (_, example) => {
    expect(errors(example)).toEqual([]);
  });
});

/** Errors still found in his second-species examples (a key section the fixture lacks). */
const OPEN_SPECIES2: Record<string, string[]> = {
  // G# of the modulation to A (no key section here)
  'A: D major, above': ['tonalNonDiatonic', 'tonalNonDiatonic'],
  'B: D major, below': ['tonalNonDiatonic'],
};

describe('Dubois, second species, two voices (PDF 16)', () => {
  it.each(SPECIES2.map((e) => [e.name, e] as const))('%s: only the errors of the open doubts', (name, example) => {
    expect(errors(example)).toEqual([...(OPEN_SPECIES2[name] ?? [])].sort());
  });
});

/** Errors still found in his third-species examples (a key section the fixture lacks). */
const OPEN_SPECIES3: Record<string, string[]> = {
};

describe('Dubois, third species, two voices (PDF 19)', () => {
  it.each(SPECIES3.map((e) => [e.name, e] as const))('%s: only the errors of the open doubts', (name, example) => {
    expect(errors(example)).toEqual([...(OPEN_SPECIES3[name] ?? [])].sort());
  });
});

/** Errors still found in his fourth-species examples (a key section the fixture lacks). */
const OPEN_SPECIES4: Record<string, string[]> = {
  // F sharp of the passage through G major (bars 6-7; no key section here)
  'A: C major, above': ['tonalNonDiatonic'],
  "A': C major, above (Oppure)": ['tonalNonDiatonic'],
};

describe('Dubois, fourth species, two voices (PDF 22)', () => {
  it.each(SPECIES4.map((e) => [e.name, e] as const))('%s: only the errors of the open doubts', (name, example) => {
    expect(errors(example)).toEqual([...(OPEN_SPECIES4[name] ?? [])].sort());
  });
});

/** Errors still found in his fifth-species examples (a key section the fixture lacks). */
const OPEN_SPECIES5: Record<string, string[]> = {
};

describe('Dubois, fifth species, two voices (PDF 25)', () => {
  it.each(SPECIES5.map((e) => [e.name, e] as const))('%s: only the errors of the open doubts', (name, example) => {
    expect(errors(example)).toEqual([...(OPEN_SPECIES5[name] ?? [])].sort());
  });
});

/** Errors still found in his three-voice first-species examples: notes of a passing modulation (no key section here). */
const OPEN_THREE1: Record<string, string[]> = {
  'C major, cantus firmus in the bass': ['tonalNonDiatonic'], // F sharp (towards G)
  'Nine combinations, C major': ['tonalNonDiatonic'], // F sharp
  'Nine combinations, A major': ['tonalNonDiatonic'], // D sharp
  'Nine combinations, B flat major': ['tonalNonDiatonic', 'tonalNonDiatonic'], // F sharp, B natural
  'Nine combinations, F major, cantus firmus on top': ['tonalNonDiatonic', 'tonalNonDiatonic', 'tonalNonDiatonic'], // F sharp, B natural
  'Nine combinations, A flat major': ['tonalNonDiatonic'], // D natural
};

describe('Dubois, first species, three voices (PDF 27-28)', () => {
  const findings = (example: DuboisChorale) => checkExercise(duboisChorale(example), 'tonal');
  it.each(THREE_SPECIES1.map((e) => [e.name, e] as const))('%s: only the errors of the open doubts', (name, example) => {
    const found = findings(example).filter((v) => v.severity === 'error').map((v) => v.ruleId).sort();
    expect(found).toEqual([...(OPEN_THREE1[name] ?? [])].sort());
  });
  it.each(THREE_SPECIES1.map((e) => [e.name, e] as const))('%s passes, the notes of the modulation set aside', (_, example) => {
    const kept = findings(example).filter((v) => v.ruleId !== 'tonalNonDiatonic');
    expect(scoreExercise(duboisChorale(example), kept).passed).toBe(true);
  });
});

const OPEN_THREE2: Record<string, string[]> = {
  'C major, minims in the middle, cantus firmus in the bass': ['tonalNonDiatonic'], // B flat (towards F)
  'D major, minims on top, cantus firmus in the bass': ['tonalNonDiatonic'], // C natural (towards G)
  'B major, minims in the bass, cantus firmus on top': ['tonalNonDiatonic', 'tonalNonDiatonic'], // B sharp twice (towards C sharp minor)
};

describe('Dubois, second species, three voices (PDF 29-30)', () => {
  const findings = (example: DuboisChorale) => checkExercise(duboisChorale(example), 'tonal');
  it.each(THREE_SPECIES2.map((e) => [e.name, e] as const))('%s: only the errors of the open doubts', (name, example) => {
    const found = findings(example).filter((v) => v.severity === 'error').map((v) => v.ruleId).sort();
    expect(found).toEqual([...(OPEN_THREE2[name] ?? [])].sort());
  });
  it.each(THREE_SPECIES2.map((e) => [e.name, e] as const))('%s passes, the notes of the modulation set aside', (_, example) => {
    const kept = findings(example).filter((v) => v.ruleId !== 'tonalNonDiatonic');
    expect(scoreExercise(duboisChorale(example), kept).passed).toBe(true);
  });
  it('rule 6: with the minims in the bass, the voice just above starts on the tonic', () => {
    const [b] = THREE_SPECIES2.filter((e) => e.name.startsWith('B major'));
    const voices = [...(b as DuboisChorale).voices];
    voices[1] = voices[1]!.replace(/^B3/, 'D#4');
    const found = findings({ ...(b as DuboisChorale), voices }).filter((v) => v.ruleId === 'speciesStart');
    expect(found.map((v) => v.params.reason)).toEqual(['tonic']);
  });
});

const OPEN_THREE3: Record<string, string[]> = {
  'B: E major, crotchets on top, cantus firmus in the middle': ['tonalNonDiatonic', 'tonalNonDiatonic'], // A sharp twice (towards B major)
};

describe('Dubois, third species, three voices (PDF 31-33)', () => {
  const findings = (example: DuboisChorale) => checkExercise(duboisChorale(example), 'tonal');
  it.each(THREE_SPECIES3.map((e) => [e.name, e] as const))('%s: only the errors of the open doubts', (name, example) => {
    const found = findings(example).filter((v) => v.severity === 'error').map((v) => v.ruleId).sort();
    expect(found).toEqual([...(OPEN_THREE3[name] ?? [])].sort());
  });
  it.each(THREE_SPECIES3.map((e) => [e.name, e] as const))('%s passes, the notes of the modulation set aside', (_, example) => {
    const kept = findings(example).filter((v) => v.ruleId !== 'tonalNonDiatonic');
    expect(scoreExercise(duboisChorale(example), kept).passed).toBe(true);
  });
  const named = (prefix: string) => THREE_SPECIES3.find((e) => e.name.startsWith(prefix)) as DuboisChorale;
  it('the cadence chord may be spread over the penultimate bar, but must be there', () => {
    const a = named('A:');
    expect(findings(a).filter((v) => v.ruleId === 'multiCadence' && v.severity === 'error')).toEqual([]);
    // the crotchets without the leading tone (E) and the fourth degree (B flat): no cadence chord in the bar
    const voices = [...a.voices];
    voices[1] = voices[1]!.replace('Bb3 C4 D4 E4 F4!', 'D4 C4 D4 C4 F4!');
    expect(findings({ ...a, voices }).some((v) => v.ruleId === 'multiCadence' && v.severity === 'error')).toBe(true);
  });
  it('a passing fifth, then a fifth by leap off the first beat: saved in three voices, but only after a passing or neighbour note', () => {
    const c = named('C:');
    expect(findings(c).filter((v) => v.ruleId === 'separatedFifths')).toEqual([]);
    // bar 2 of the bass G3 F#3 E3 A3: the first fifth (A3 against E4) is reached by leap, no longer a passing note
    const voices = [...c.voices];
    voices[2] = voices[2]!.replace('G3 F#3 G3 A3 B3', 'G3 F#3 E3 A3 B3');
    expect(findings({ ...c, voices }).some((v) => v.ruleId === 'separatedFifths' && v.severity === 'error')).toBe(true);
  });
});

describe('Dubois, fourth species, three voices (PDF 37-39)', () => {
  const findings = (example: DuboisChorale) => checkExercise(duboisChorale(example), 'tonal');
  it.each(THREE_SPECIES4.map((e) => [e.name, e] as const))('%s has no errors and passes', (_, example) => {
    const found = findings(example);
    expect(found.filter((v) => v.severity === 'error').map((v) => v.ruleId)).toEqual([]);
    expect(scoreExercise(duboisChorale(example), found).passed).toBe(true);
  });
  const named = (prefix: string) => THREE_SPECIES4.find((e) => e.name.startsWith(prefix)) as DuboisChorale;
  it('rule 2: the diminished chord after a syncope, not after a struck note', () => {
    // sixth combination, bar 9: E flat held in the bass under A flat and F, then D (D F A flat), then E flat
    const sixth = named('E flat major, syncopes in the bass');
    const voices = [...sixth.voices];
    voices[2] = voices[2]!.replace('G3~ G3 Eb3~ Eb3 D3 Eb3!', 'G3~ G3 Bb2 Eb3 D3 Eb3!');
    const errors = findings({ ...sixth, voices }).filter((v) => v.severity === 'error' && v.notes.some((n) => n.voiceIndex === 2 && n.eventIndex === 17));
    expect(errors.length).toBeGreaterThan(0);
  });
  // rule 3 (PDF 37): cantus firmus on top, syncopes in the second voice, a direct octave of the outer voices into the end
  const rule3 = (end: string): DuboisChorale => ({ name: 'rule 3', tonic: 'C', mode: 'major', cantus: 0, species: [1, 4, 1], voices: ['C5 E5 D5 C5', `R G4~ G4 C4~ C4 B3 ${end}`, 'C3 C3 G3 C3'] });
  it('rule 3: the direct octave into the end is tolerated only to avoid a unison of the lower voices', () => {
    const octaves = (example: DuboisChorale) => findings(example).filter((v) => v.ruleId === 'hiddenOctaves' && v.severity === 'error');
    expect(octaves(rule3('C4!'))).toEqual([]);
    expect(octaves(rule3('E4!'))).toHaveLength(1);
  });
  it('rule 8: a syncope delaying the doubled bass of the 6 chord on the third degree is weak', () => {
    const example: DuboisChorale = { name: 'rule 8', tonic: 'C', mode: 'major', cantus: 1, species: [4, 1, 1], voices: ['R F4~ F4 E4~ E4 D4 C4!', 'C4 C4 B3 C4', 'F3 E3 D3 C3'] };
    const weak = findings(example).filter((v) => v.ruleId === 'chordDoubling' && v.params.reason === 'suspendedBass');
    // bar 2 (F to E over E, a 6 chord of the third degree), not bar 3 (E to D over D, the second degree)
    expect(weak).toHaveLength(1);
    expect(weak[0]!.notes).toContainEqual({ voiceIndex: 0, eventIndex: 3 });
  });
  it('rule 6: the six-four at the end only as a retardation (the fourth tied into the penultimate bar, falling a step)', () => {
    const rule6 = (top: string): DuboisChorale => ({ name: 'rule 6', tonic: 'C', mode: 'major', cantus: 1, species: [4, 1, 1], voices: [top, 'E4 G4 E4 D4 C4', 'C3 G3 G3 G2 C3'] });
    const onFourth = (example: DuboisChorale) =>
      findings(example).filter((v) => v.severity === 'error' && v.notes.some((n) => n.voiceIndex === 0 && n.eventIndex === 5) && v.notes.some((n) => n.voiceIndex === 2));
    // his example: G3, E4 and C5 on the weak half, C5 held over G2 and resolved to B4
    expect(onFourth(rule6('R E5~ E5 D5~ D5 C5~ C5 B4 C5!'))).toEqual([]);
    // the same six-four left by leap: no retardation
    expect(onFourth(rule6('R E5~ E5 D5~ D5 C5 A4 B4 C5!')).length).toBeGreaterThan(0);
  });
  it('rule 9: the syncopes need not begin on an octave, a fifth or a unison', () => {
    // his example (G major): B4 over D4 and G3, then held over A3 and resolved to A4
    const example: DuboisChorale = { name: 'rule 9', tonic: 'G', mode: 'major', cantus: 2, species: [4, 1, 1], voices: ['R B4~ B4 A4 G4!', 'D4 C4 B3', 'G3 A3 G3'] };
    expect(findings(example).filter((v) => v.ruleId === 'speciesStart')).toEqual([]);
  });
  it('the second combination: an incomplete cadence chord over the syncope is only a suggestion', () => {
    const cadence = findings(named('E flat major, syncopes in the middle')).filter((v) => v.ruleId === 'multiCadence');
    expect(cadence.map((v) => [v.severity, v.params.reason])).toEqual([['suggestion', 'incomplete']]);
  });
});

describe('Dubois, mixture of minims and crotchets, three voices (PDF 34-36)', () => {
  const findings = (example: DuboisChorale) => checkExercise(duboisChorale(example), 'tonal');
  it.each(THREE_MIXED23.map((e) => [e.name, e] as const))('%s has no errors and passes', (_, example) => {
    const found = findings(example);
    expect(found.filter((v) => v.severity === 'error').map((v) => v.ruleId)).toEqual([]);
    expect(scoreExercise(duboisChorale(example), found).passed).toBe(true);
  });
  // PDF 35: bar 3, the minim D5 (top, event 5) against the crotchet C4 (middle, event 10): a ninth struck by contrary motion, by step
  const pdf35 = THREE_MIXED23[0] as DuboisChorale;
  const withMiddleBar3 = (bar: string): DuboisChorale => ({ ...pdf35, voices: [pdf35.voices[0]!, pdf35.voices[1]!.replace('A3 B3 C4 D4 E4 A4', `${bar} E4 A4`), pdf35.voices[2]!] });
  const clash = (example: DuboisChorale) =>
    findings(example).filter(
      (v) => v.ruleId === 'dissonance' && v.severity === 'error' && v.notes.some((n) => n.voiceIndex === 0 && n.eventIndex === 5) && v.notes.some((n) => n.voiceIndex === 1 && n.eventIndex === 10),
    );
  it('rule 4: a clash struck at once is good by contrary motion and step, not in contact of a second', () => {
    expect(clash(pdf35)).toEqual([]);
    expect(clash(withMiddleBar3('A4 B4 C5 B4'))).toHaveLength(1);
  });
  it('rule 4: by similar motion only when both notes are passing', () => {
    // D4-C4 falls with the minim E5-D5, but C4 is left by leap
    expect(clash(withMiddleBar3('A3 D4 C4 E4'))).toHaveLength(1);
  });
  it('the tie of the minims only into the penultimate bar', () => {
    const fifth = THREE_MIXED23.find((e) => e.name.startsWith('G major, cantus firmus on top, crotchets')) as DuboisChorale;
    const voices = [...fifth.voices];
    voices[2] = voices[2]!.replace('B3 A3 G3 E3', 'B3 A3~ A3 E3');
    expect(findings({ ...fifth, voices }).some((v) => v.ruleId === 'species2Rhythm')).toBe(true);
  });
});

describe('Dubois, mixture of minims and syncopes, three voices (PDF 40-41)', () => {
  const findings = (example: DuboisChorale) => checkExercise(duboisChorale(example), 'tonal');
  it.each(THREE_MIXED24.map((e) => [e.name, e] as const))('%s has no errors and passes', (_, example) => {
    const found = findings(example);
    expect(found.filter((v) => v.severity === 'error').map((v) => v.ruleId)).toEqual([]);
    expect(scoreExercise(duboisChorale(example), found).passed).toBe(true);
  });
  const fMajor = THREE_MIXED24.find((e) => e.name.startsWith('F major')) as DuboisChorale;
  const rhythm = (example: DuboisChorale) => findings(example).filter((v) => v.ruleId === 'species2Rhythm' || v.ruleId === 'species4Rhythm');
  it('the second moving part may enter a bar late, not both', () => {
    expect(rhythm(fMajor)).toEqual([]);
    const both: DuboisChorale = { ...fMajor, voices: [fMajor.voices[0]!.replace(/^R C5~ C5 A4~/, 'R R R A4~'), fMajor.voices[1]!, fMajor.voices[2]!] };
    expect(rhythm(both).length).toBeGreaterThan(0);
  });
  it('octaves made with a held syncope are free, with its struck note they are not', () => {
    // bar 4: G4 held over G3, then F4 over D3; with F3 instead of D3 the struck F4 makes octaves by similar motion
    const octaves = (example: DuboisChorale) => findings(example).filter((v) => v.ruleId === 'parallelOctaves' && v.severity === 'error');
    expect(octaves(fMajor)).toEqual([]);
    const struck: DuboisChorale = { ...fMajor, voices: [fMajor.voices[0]!, fMajor.voices[1]!, fMajor.voices[2]!.replace('G3 D3 F3 F2', 'G3 F3 A3 F2')] };
    expect(octaves(struck).length).toBeGreaterThan(0);
  });
  it('footnote: a direct fifth between the two lower parts is tolerated', () => {
    // G major, cantus firmus on top: the minims G4 C4 E4 F#4 B3 over the syncopes, the last reaching a fifth with the bass by similar motion
    const gMajor = THREE_MIXED24.find((e) => e.name.startsWith('G major, cantus firmus on top, minims')) as DuboisChorale;
    const middle = gMajor.voices[1]!.split(' ');
    middle[7] = 'B3';
    const changed: DuboisChorale = { ...gMajor, voices: [gMajor.voices[0]!, middle.join(' '), gMajor.voices[2]!] };
    expect(findings(changed).filter((v) => v.ruleId === 'hiddenFifths' && v.notes.every((n) => n.voiceIndex >= 1))).toEqual([]);
  });
});

describe('Dubois, mixture of crotchets and syncopes, three voices (PDF 42-43)', () => {
  const findings = (example: DuboisChorale) => checkExercise(duboisChorale(example), 'tonal');
  it.each(THREE_MIXED34.map((e) => [e.name, e] as const))('%s has no errors and passes', (_, example) => {
    const found = findings(example);
    expect(found.filter((v) => v.severity === 'error').map((v) => v.ruleId)).toEqual([]);
    expect(scoreExercise(duboisChorale(example), found).passed).toBe(true);
  });
  const last = THREE_MIXED34.find((e) => e.name.startsWith('C minor, cantus firmus on top, syncopes')) as DuboisChorale;
  const aFlat = THREE_MIXED34.find((e) => e.name.startsWith('A flat')) as DuboisChorale;
  const separated = (example: DuboisChorale) => findings(example).filter((v) => (v.ruleId === 'separatedFifths' || v.ruleId === 'separatedOctaves') && v.severity === 'error');
  it('a unison struck by the crotchets off the downbeat is a remark, also left by leap', () => {
    // bar 2: the bass strikes C4 against the held C4 of the syncopes, then leaps to A flat
    const found = findings(last);
    expect(found.filter((v) => v.ruleId === 'unisonInMiddle')).toEqual([]);
    expect(found.some((v) => v.ruleId === 'weakBeatUnison' && v.severity === 'remark')).toBe(true);
  });
  it('rule 2: fifths with the semibreves two or three crotchets apart are tolerated, closer ones are not', () => {
    // bass A flat 3 (bar 2, third crotchet) and G3 (bar 3, second crotchet) a fifth under the cantus firmus E flat 5, D5
    const twoBetween: DuboisChorale = { ...last, voices: [last.voices[0]!, last.voices[1]!, last.voices[2]!.replace('F3 Eb3 D3 C3 B2', 'F3 G3 D3 C3 B2')] };
    expect(separated(twoBetween)).toEqual([]);
    // one crotchet between: middle E flat 4 (bar 5) changed to F3, a fifth under the cantus firmus again after one crotchet
    const middle = aFlat.voices[1]!.split(' ');
    middle[16] = 'F3';
    const oneBetween: DuboisChorale = { ...aFlat, voices: [aFlat.voices[0]!, middle.join(' '), aFlat.voices[2]!] };
    expect(separated(oneBetween).length).toBeGreaterThan(0);
  });
});

/** Errors still found in his three-voice fifth-species examples: notes of a passing modulation (no key section here). */
const OPEN_THREE5: Record<string, string[]> = {
  // D sharp (towards E minor, bar 6); C-B in the bass under E-F sharp is a tritone relation only without that modulation
  'Combinations, first manner, G major, florid in the middle, cantus firmus on top': ['tonalNonDiatonic', 'tritoneRelation'],
  // B natural (bar 3) and C sharp (bar 8), towards C major and D minor
  'Combinations, second manner, F major, minims on top, florid middle, cantus firmus in the bass': ['tonalNonDiatonic', 'tonalNonDiatonic'],
};

describe('Dubois, fifth species, three voices (PDF 45-47)', () => {
  const findings = (example: DuboisChorale) => checkExercise(duboisChorale(example), 'tonal');
  const named = (prefix: string) => THREE_SPECIES5.find((e) => e.name.startsWith(prefix)) as DuboisChorale;
  const replaced = (example: DuboisChorale, voice: number, from: string, to: string): DuboisChorale => {
    const voices = [...example.voices];
    if (!voices[voice]!.includes(from)) throw new Error(`${from} not in voice ${voice}`);
    voices[voice] = voices[voice]!.replace(from, to);
    return { ...example, voices };
  };
  it.each(THREE_SPECIES5.map((e) => [e.name, e] as const))('%s: only the errors of the open doubts', (name, example) => {
    const found = findings(example).filter((v) => v.severity === 'error').map((v) => v.ruleId).sort();
    expect(found).toEqual([...(OPEN_THREE5[name] ?? [])].sort());
  });
  it.each(THREE_SPECIES5.map((e) => [e.name, e] as const))('%s passes, the notes of the modulation set aside', (name, example) => {
    const open = new Set(OPEN_THREE5[name] ?? []);
    const kept = findings(example).filter((v) => !(v.severity === 'error' && open.has(v.ruleId)));
    expect(scoreExercise(duboisChorale(example), kept).passed).toBe(true);
  });
  it('rule 6: one of two florid parts may hold a semibreve, but not in two successive bars', () => {
    const d = named('Combinations, third manner, A minor');
    const rhythm = (example: DuboisChorale) => findings(example).filter((v) => v.ruleId === 'species5Rhythm');
    expect(rhythm(d)).toEqual([]);
    // the bass E3 of the penultimate bar held from the bar before as well
    expect(rhythm(replaced(d, 2, 'E3_6 C3_1 D3_1', 'E3_8')).length).toBeGreaterThan(0);
  });
  it('rule 8: two crotchets and an untied minim are no longer limping when another part strikes the fourth crotchet', () => {
    const a = named('Third manner, C major, cantus firmus in the bass');
    const limping = (example: DuboisChorale) => findings(example).filter((v) => v.ruleId === 'limpingCrotchets');
    // bar 8 of the top voice: A4 G4 B4 against the middle F4 dotted, E4 D4 quavers (E4 on the fourth crotchet)
    const top = replaced(a, 0, 'A4_4 B4_4 | C5_8', 'A4_2 G4_2 B4_4 | C5_8');
    expect(limping(top)).toEqual([]);
    expect(limping(replaced(top, 1, 'F4_6 E4_1 D4_1', 'F4_4 D4_4')).length).toBeGreaterThan(0);
  });
  it('a part entering after a whole bar of rest is not bound by the opening of its species', () => {
    const c = named('Combinations, second manner, F major');
    expect(findings(c).filter((v) => v.ruleId === 'speciesStart')).toEqual([]);
  });
  it('mixtures, rule 6: octaves a whole bar apart off the first beat are tolerated', () => {
    const c = named('Combinations, second manner, F major');
    const octaves = (example: DuboisChorale) => findings(example).filter((v) => v.ruleId === 'separatedOctaves' && v.severity === 'error');
    // bars 10-11 of the minims: G5 over G3, then C5 over C4, on the third beats
    expect(octaves(c)).toEqual([]);
  });
  it('rule 2: no more than three thirds or three sixths in a row in the two parts in semibreves', () => {
    const e = named('First manner, A flat major, florid in the middle');
    const runs = (example: DuboisChorale) => findings(example).filter((v) => v.ruleId === 'consecutiveImperfect' && v.params.number === 6);
    expect(runs(e)).toEqual([]);
    // four sixths in a row between the top and the bass
    const sixths = replaced(replaced(e, 0, 'Ab4 Bb4 Ab4 F4', 'F4 Eb4 F4 Bb4'), 2, 'Ab3 G3 Ab3 Db3', 'Ab3 G3 Ab3 Db4');
    expect(runs(sixths).length).toBeGreaterThan(0);
  });
});

/**
 * The mixtures of the fifth species (PDF 47) have no example: semibreves, crotchets and a florid part, or semibreves, syncopes and a florid
 * part, "no harder than the preceding ones". A florid line may be written in minims (or crotchets), so Dubois' own mixtures, the minim
 * part (or the crotchet part) read as a florid part, are such mixtures with his notes: they must have no errors either, except the two
 * rules on the variety of the florid line (rule 14 and the mixture of values), which a line of one value all along breaks by design:
 * these cases check the harmonic licences, not the rhythm.
 */
describe('Dubois, mixtures of the fifth species, three voices (PDF 47)', () => {
  const toEighths = (row: string, unit: number) =>
    row.trim().split(/\s+/).map((t) => (t === 'R' ? `R_${unit}` : t.endsWith('!') ? `${t.slice(0, -1)}_8` : t.endsWith('~') ? `${t.slice(0, -1)}_${unit}~` : `${t}_${unit}`)).join(' ');
  const asFlorid = (e: DuboisChorale, from: 2 | 3): DuboisChorale => ({
    ...e,
    name: `${e.name}, the ${from === 2 ? 'minims' : 'crotchets'} as a florid part`,
    species: (e.species ?? []).map((s) => (s === from ? 5 : s)),
    voices: e.voices.map((row, i) => ((e.species ?? [])[i] === from ? toEighths(row, from === 2 ? 4 : 2) : row)),
  });
  const cases = [...THREE_MIXED23.map((e) => asFlorid(e, 2)), ...THREE_MIXED24.map((e) => asFlorid(e, 2)), ...THREE_MIXED34.map((e) => asFlorid(e, 3))];
  const variety = new Set(['valueRun', 'monotonousRhythm']);
  it.each(cases.map((e) => [e.name, e] as const))('%s has no errors', (_, example) => {
    expect(checkExercise(duboisChorale(example), 'tonal').filter((v) => v.severity === 'error' && !variety.has(v.ruleId)).map((v) => v.ruleId)).toEqual([]);
  });
});

const OPEN_FOUR: Record<string, string[]> = {
  'C major, cantus firmus in the bass': ['tonalNonDiatonic'], // F sharp in the alto (towards G)
  'Combination, C major, syncopes on top, cantus firmus in the bass': ['tonalNonDiatonic'], // F sharp in the soprano (towards G)
};

describe('Dubois, all the species and mixtures, four voices (PDF 48-62)', () => {
  const findings = (example: DuboisChorale) => checkExercise(duboisChorale(example), 'tonal');
  const all = [...FOUR_SPECIES1, ...FOUR_SPECIES2, ...FOUR_SPECIES3, ...FOUR_SPECIES4, ...FOUR_MIXED, ...FOUR_SPECIES5];
  it.each(all.map((e) => [e.name, e] as const))('%s: only the errors of the open doubts', (name, example) => {
    const found = findings(example).filter((v) => v.severity === 'error').map((v) => v.ruleId).sort();
    expect(found).toEqual([...(OPEN_FOUR[name] ?? [])].sort());
  });
  it.each(all.map((e) => [e.name, e] as const))('%s passes, the notes of the modulation set aside', (_, example) => {
    const kept = findings(example).filter((v) => v.ruleId !== 'tonalNonDiatonic');
    expect(scoreExercise(duboisChorale(example), kept).passed).toBe(true);
  });
});

describe('Dubois, third species, four voices: the limits of its licences', () => {
  const example = (start: string) => FOUR_SPECIES3.find((e) => e.name.startsWith(start)) as DuboisChorale;
  const errors = (e: DuboisChorale) => checkExercise(duboisChorale(e), 'tonal').filter((v) => v.severity === 'error').map((v) => v.ruleId);

  it('V to ii 6 is free, V to IV under the leading tone is the false tritone relation', () => {
    const e = example('B flat major, crotchets in the soprano');
    expect(errors(e)).not.toContain('tritoneRelation');
    // bar 6: B flat for the two C, so that the chord over E flat is IV
    const four = { ...e, voices: [e.voices[0]!, 'F4 Bb4 F4 G4 F4 Bb4 C4 Bb3 C4 F4', 'F4 Eb4 C4 D4 C4 Bb3 G3 F3 A3 Bb3', e.voices[3]!] };
    expect(errors(four)).toContain('tritoneRelation');
  });

  it('fifths by contrary motion with crotchets between are free between soprano and tenor, not between the outer voices', () => {
    const e = example('B flat major, crotchets in the tenor');
    expect(errors(e)).not.toContain('separatedFifths');
    // without the bass the tenor is the lowest voice
    expect(errors({ ...e, voices: e.voices.slice(0, 3), species: [1, 1, 3] })).toContain('separatedFifths');
  });
});

describe('Dubois, fourth species, four voices: the limits of its licences', () => {
  const example = (start: string) => FOUR_SPECIES4.find((e) => e.name.startsWith(start)) as DuboisChorale;
  const errors = (e: DuboisChorale) => checkExercise(duboisChorale(e), 'tonal').filter((v) => v.severity === 'error');
  const withRow = (e: DuboisChorale, voice: number, row: string) => ({ ...e, voices: e.voices.map((old, i) => (i === voice ? row : old)) });

  it('after a consonant tie the last minim before the end may pass by step, not leap away', () => {
    const e = example('C minor');
    const leaping = withRow(e, 1, e.voices[1]!.replace('F4 Eb4!', 'F4 C4!'));
    expect(errors(leaping).map((v) => v.ruleId)).toContain('weakBeatDissonance');
  });

  it('in the middle the minim after a tie stays consonant', () => {
    const e = example('C minor');
    const passing = withRow(e, 1, 'R C5~ C5 Bb4~ Bb4 Ab4~ Ab4 G4~ G4 Ab4~ Ab4 Bb4 C5 B4 C5 G4~ G4 F4 Eb4!');
    expect(errors(passing).filter((v) => v.notes.some((n) => n.voiceIndex === 1 && n.eventIndex === 11)).map((v) => v.ruleId)).toContain('weakBeatDissonance');
  });

  it('where the syncopation is interrupted the second minim may be a passing note', () => {
    const e = example('C minor');
    // bar 7: D and C struck over G, the C passing (the notes around it are not judged here)
    const interrupted = withRow(e, 1, 'R C5~ C5 Bb4~ Bb4 Ab4~ Ab4 G4~ G4 Ab4~ Ab4 C5 D5 C5 B4 G4~ G4 F4 Eb4!');
    expect(errors(interrupted).filter((v) => v.notes.some((n) => n.voiceIndex === 1 && n.eventIndex === 13)).map((v) => v.ruleId)).toEqual([]);
    const leaping = withRow(e, 1, 'R C5~ C5 Bb4~ Bb4 Ab4~ Ab4 G4~ G4 Ab4~ Ab4 C5 D5 C5 Eb5 G4~ G4 F4 Eb4!');
    expect(errors(leaping).some((v) => v.notes.some((n) => n.voiceIndex === 1 && n.eventIndex === 13))).toBe(true);
  });

  it('two voices repeat their note only under the cadential six-four', () => {
    const e = example('G major');
    // the soprano without the six-four: bar 15 A held, then F sharp
    const plain = withRow(e, 0, e.voices[0]!.replace('A4~ A4 G4~ G4 F#4 G4!', 'A4~ A4 F#4~ F#4 A4 G4!'));
    expect(errors(plain).map((v) => v.ruleId)).toContain('doubleRepetition');
  });

  it('the same two notes with an octave leap in both voices are no second fifth, other notes are', () => {
    const e = example('D major, syncopes in the tenor');
    expect(errors(e)).toEqual([]);
    // bar 5: A over D instead of F sharp over B
    const moved = withRow(withRow(e, 0, 'A4 A5 C#5 F#5 A4 D5 D5 C#5 E5 F#5'), 3, 'D3 A2 E3 B2 D3 B2 D3 A2 C#3 D3');
    expect(errors(moved).map((v) => v.ruleId)).toContain('antiparallelPerfects');
  });
});

describe('Dubois, mixtures and fifth species, four voices: the limits of the licences', () => {
  const example = (start: string) => [...FOUR_MIXED, ...FOUR_SPECIES5].find((e) => e.name.startsWith(start)) as DuboisChorale;
  const errors = (e: DuboisChorale) => checkExercise(duboisChorale(e), 'tonal').filter((v) => v.severity === 'error').map((v) => v.ruleId);
  const change = (e: DuboisChorale, voice: number, from: string, to: string): DuboisChorale => {
    const row = e.voices[voice] as string;
    expect(row).toContain(from);
    return { ...e, voices: e.voices.map((old, i) => (i === voice ? row.replace(from, to) : old)) };
  };

  it('the bass may touch the fifth of the chord and come back to the root, not go on from it', () => {
    const e = example('One florid part, F major');
    expect(errors(change(e, 3, 'F3_2 C3_2 F3_4~', 'A3_2 C3_2 F3_4~'))).toContain('weakBeatDissonance');
  });

  it('two crotchets save the octaves, not when the second falls on a first beat', () => {
    // the bass against the alto: F over F, then C over C two crotchets later (bars 7-8)
    const e = example('One florid part, A major');
    expect(errors(e)).toEqual([]);
    const early = change(e, 0, 'F#5_4 D5_4~ | D5_4 C#5_2 B4_2', 'F#5_4 D5_4 | E5_4 C#5_2 B4_2');
    expect(errors(early).some((id) => ['parallelOctaves', 'separatedOctaves', 'parallelFifths', 'separatedFifths'].includes(id))).toBe(true);
  });

  it('a held fourth over the dominant needs its fall by step', () => {
    const e = example('One florid part, E flat major');
    expect(errors(change(e, 1, 'Eb4_2 D4_1 C4_1 D4_4', 'Eb4_2 G4_2 D4_4')).length).toBeGreaterThan(0);
  });

  it('a florid part may tie its semibreve, not hold two in a row', () => {
    const e = example('Two florid parts, G major');
    expect(errors(e)).toEqual([]);
    expect(errors(change(e, 0, 'D5_2 E5_2 F#5_2 G5_2 | E5_8~', 'D5_8 | E5_8~'))).toContain('species5Rhythm');
  });

  it('a part may rest through two bars only when two others have entered', () => {
    expect(errors(example('Three florid parts, G major'))).toEqual([]);
    const two = example('Two florid parts, F major');
    expect(errors(change(two, 0, 'R_8 | R_4 Bb4_4~ | Bb4_4 A4_2 G4_2', 'R_8 | R_8 | C5_4 A4_2 G4_2'))).toContain('species5Rhythm');
  });

  it('only the soprano keeps the suggestions about leaps', () => {
    const leaps = checkExercise(duboisChorale(example('Combination, C major')), 'tonal').filter((v) => ['leapNotRecovered', 'consecutiveLeaps', 'leapsInRow'].includes(v.ruleId));
    expect(leaps.some((v) => v.severity === 'remark')).toBe(true);
    expect(leaps.filter((v) => v.severity === 'suggestion').every((v) => v.notes.every((n) => n.voiceIndex === 0))).toBe(true);
  });
});

describe('Dubois, the reread of the written rules (2026-12-22)', () => {
  const errors = (e: DuboisChorale) => checkExercise(duboisChorale(e), 'tonal').filter((v) => v.severity === 'error').map((v) => v.ruleId);
  const change = (e: DuboisChorale, voice: number, from: string, to: string): DuboisChorale => {
    expect(e.voices[voice]).toContain(from);
    return { ...e, voices: e.voices.map((old, i) => (i === voice ? old.replace(from, to) : old)) };
  };

  it('the crotchets too begin on a unison, fifth or octave with the bass', () => {
    const e = THREE_SPECIES3.find((x) => x.name.startsWith('C minor 1')) as DuboisChorale;
    expect(errors(e)).not.toContain('speciesStart');
    const first = (e.voices[0] as string).split(' ')[1] as string;
    expect(errors(change(e, 0, `R ${first}`, 'R Eb5'))).toContain('speciesStart');
  });

  it('a third at the entry of the crotchets is a remark when the other part has syncopes', () => {
    const e = THREE_MIXED34.find((x) => x.name.startsWith('A flat major')) as DuboisChorale;
    expect(checkExercise(duboisChorale(e), 'tonal').filter((v) => v.ruleId === 'speciesStart').every((v) => v.severity === 'remark')).toBe(true);
  });

  it('two florid parts do not make four thirds in a row', () => {
    const third = (upper: string, lower: string) => ({ name: 'x', tonic: 'C', mode: 'major', cantus: 2, species: [5, 5, 1], voices: [upper, lower, 'C3 A2 D3 C3'] }) as DuboisChorale;
    const lines = (a: string, b: string) => third(`R_4 G4_4 | ${a} | D5_4 B4_4 | C5_8`, `R_4 E4_4 | ${b} | F4_4 D4_4 | C4_8`);
    expect(errors(lines('A4_2 B4_2 C5_2 B4_2', 'F4_2 G4_2 A4_2 G4_2'))).toContain('consecutiveImperfect');
    expect(errors(lines('A4_2 G4_2 C5_2 B4_2', 'F4_2 C4_2 F4_2 G4_2'))).not.toContain('consecutiveImperfect');
  });

  it('an octave leap in crotchets and back is a suggestion', () => {
    const e = FOUR_SPECIES3.find((x) => x.name.startsWith('C minor, crotchets in the soprano')) as DuboisChorale;
    expect(checkExercise(duboisChorale(e), 'tonal').filter((v) => v.ruleId === 'octaveReturn').map((v) => v.severity)).toEqual(['suggestion']);
  });
});
