import { describe, expect, it } from 'vitest';
import { cantusFirmus, counterpoint, exercise, key, parseEvents, parsePitchClass, type Exercise } from '../core';
import { analysisLine, checkHarmony, scoreHarmony } from './harmony';
import { classifyAfterbeat, hasOrnaments, readOrnaments, slotFrames, type AfterbeatType } from './harmonyOrnaments';
import { messageEn } from './messages.en';
import { messageIt } from './messages.it';
import type { RuleId, Violation } from './types';

/**
 * A 4/4 exercise of five slots (four beats and the final bar), key of C major or A minor, four voices from the soprano (the
 * given melody) to the bass. A token is a crotchet ("G4"), a quaver with "/" ("F4/"), tied to the next with "~"; the last
 * event is the whole final bar.
 */
function ornamented(voices: readonly [string, string, string, string], scale: 'major' | 'minor' = 'major'): Exercise {
  const line = (text: string) => {
    const tokens = text.split(' ');
    return parseEvents(
      tokens
        .map((token, index) => {
          const tied = token.endsWith('~');
          const bare = tied ? token.slice(0, -1) : token;
          const quaver = bare.endsWith('/');
          const name = quaver ? bare.slice(0, -1) : bare;
          return `${name}:${index === tokens.length - 1 ? '1' : quaver ? '1/8' : '1/4'}${tied ? '~' : ''}`;
        })
        .join(' '),
    );
  };
  return exercise({
    tonality: key(parsePitchClass(scale === 'major' ? 'C' : 'A'), scale),
    voices: [cantusFirmus(line(voices[0])), counterpoint(1, line(voices[1])), counterpoint(1, line(voices[2])), counterpoint(1, line(voices[3]))],
    source: { kind: 'generated', seed: 0 },
    metre: { beats: 4, upbeat: 0 },
  });
}

const ids = (violations: readonly Violation[]) => violations.map((v) => `${v.ruleId}/${v.severity}`);
const check = (ex: Exercise) => ids(checkHarmony(ex, { ornaments: true }));
const chords = (ex: Exercise) => analysisLine(ex, { ornaments: true });

/** What the second quaver of voice `voice` in slot `slot` is called. */
function kind(ex: Exercise, slot: number, voice: number): AfterbeatType | undefined {
  const read = readOrnaments(ex)!;
  return classifyAfterbeat(read.context, read.frames, read.readings, slot, voice)?.type;
}

// I I I V I with the soprano given
const S = 'E5 E5 E5 D5 C5';
const BASE_A = 'C5 C5 C5 B4 G4';
const BASE_B = 'C3 C3 C3 G3 C3';
const base = (tenor: string, alto = BASE_A, bass = BASE_B) => ornamented([S, alto, tenor, bass]);

describe('slotFrames', () => {
  it('maps the events of every voice to the beats, with the onset, the afterbeat and ties', () => {
    const frames = slotFrames(base('E4 E4/ F4/ G4~ G4 E4'))!;
    expect(frames).toHaveLength(5);
    const tenor = frames[1]!.voices[2]!;
    expect(tenor.onset).toBe(64);
    expect(tenor.afterbeat).toEqual({ midi: 65, event: 2 });
    expect(tenor.last).toBe(65);
    const held = frames[3]!.voices[2]!;
    expect(held.struck).toBe(false);
    expect(held.onsetEvent).toBe(4);
    expect(held.since).toBe(4);
    expect(frames[0]!.position?.beat).toBe(1);
    expect(frames[4]!.position?.final).toBe(true);
  });

  it('refuses an event that crosses a beat, a rest, a final bar that is cut, and the wrong number of voices', () => {
    // a minim over beats 1-2 of the tenor
    const line = (text: string) => parseEvents(text);
    const crossing = exercise({
      tonality: key(parsePitchClass('C'), 'major'),
      voices: [
        cantusFirmus(line('E5:1/4 E5:1/4 E5:1/4 D5:1/4 C5:1')),
        counterpoint(1, line('C5:1/4 C5:1/4 C5:1/4 B4:1/4 G4:1')),
        counterpoint(1, line('E4:1/2 G4:1/4 G4:1/4 E4:1')),
        counterpoint(1, line('C3:1/4 C3:1/4 C3:1/4 G3:1/4 C3:1')),
      ],
      source: { kind: 'generated', seed: 0 },
      metre: { beats: 4, upbeat: 0 },
    });
    expect(slotFrames(crossing)).toBeUndefined();
    const rest = exercise({
      tonality: key(parsePitchClass('C'), 'major'),
      voices: [
        cantusFirmus(line('E5:1/4 E5:1/4 E5:1/4 D5:1/4 C5:1')),
        counterpoint(1, line('C5:1/4 C5:1/4 C5:1/4 B4:1/4 G4:1')),
        counterpoint(1, line('R:1/4 E4:1/4 G4:1/4 G4:1/4 E4:1')),
        counterpoint(1, line('C3:1/4 C3:1/4 C3:1/4 G3:1/4 C3:1')),
      ],
      source: { kind: 'generated', seed: 0 },
      metre: { beats: 4, upbeat: 0 },
    });
    expect(slotFrames(rest)).toBeUndefined();
    expect(checkHarmony(rest, { ornaments: true })).toEqual([]);
    // the final bar in two minims
    const cut = exercise({
      tonality: key(parsePitchClass('C'), 'major'),
      voices: [
        cantusFirmus(line('E5:1/4 E5:1/4 E5:1/4 D5:1/4 C5:1')),
        counterpoint(1, line('C5:1/4 C5:1/4 C5:1/4 B4:1/4 G4:1')),
        counterpoint(1, line('E4:1/4 E4:1/4 G4:1/4 G4:1/4 E4:1/2 E4:1/2')),
        counterpoint(1, line('C3:1/4 C3:1/4 C3:1/4 G3:1/4 C3:1')),
      ],
      source: { kind: 'generated', seed: 0 },
      metre: { beats: 4, upbeat: 0 },
    });
    expect(slotFrames(cut)).toBeUndefined();
  });
});

describe('the chord of a beat', () => {
  it('reads plain beats as before, and a cadential six-four stays I6/4', () => {
    const plain = ornamented(['E5 E5 E5 D5 C5', 'C5 C5 C5 B4 G4', 'E4 E4 G4 G4 E4', 'C3 C3 G3 G3 C3']);
    expect(chords(plain)).toBe(analysisLine(plain));
    expect(chords(plain)).toBe('I – I – I6/4 – V – I');
  });

  it('reads a 4-3 suspension over the dominant as the dominant, with the note it resolves to', () => {
    const ex = ornamented([S, 'C5 C5 C5~ C5/ B4/ G4', 'E4 E4 G4 G4 E4', BASE_B]);
    expect(chords(ex)).toBe('I – I – I – V – I');
    const read = readOrnaments(ex)!;
    expect(read.readings[3]!.replacements.map((r) => [r.voice, r.kind, r.resolution, r.at])).toEqual([[1, 'suspension', 71, 'afterbeat']]);
    expect(read.readings[3]!.skeleton).toEqual([74, 71, 67, 55]);
  });

  it('reads a retardation (the leading tone rising to the tonic) over the tonic', () => {
    const ex = ornamented(['E5 E5 D5 E5 C5', 'C5 C5 B4~ B4/ C5/ G4', 'E4 E4 G4 G4 E4', 'C3 C3 G3 C3 C3']);
    expect(check(ex)).toContain('retardation/remark');
    expect(readOrnaments(ex)!.readings[3]!.replacements[0]?.kind).toBe('retardation');
  });

  it('reads an appoggiatura and an accented passing tone as the note they resolve to', () => {
    const appoggiatura = ornamented([S, 'C5 C5 D5/ C5/ B4 G4', 'E4 E4 G4 G4 E4', BASE_B]);
    expect(chords(appoggiatura)).toBe('I – I – I – V – I');
    expect(check(appoggiatura)).toContain('appoggiatura/remark');
    const passing = ornamented([S, BASE_A, 'E4 G4 F4/ E4/ G4 E4', BASE_B]);
    expect(chords(passing)).toBe('I – I – I – V – I');
    expect(check(passing).filter((id) => /appoggiatura|unexplained|clashing/.test(id))).toEqual([]);
    const read = readOrnaments(passing)!;
    expect(read.readings[2]!.replacements.map((r) => r.kind)).toEqual(['accented']);
  });

  it('prefers the reading with fewest replacements and says unknown chord when no reading fits', () => {
    // the alto holds a note that fits no chord and does not resolve by a step: no reading, an unknown chord
    const ex = ornamented([S, 'C5 C5 F5 B4 G4', 'E4 E4 G4 G4 E4', BASE_B]);
    expect(check(ex)).toContain('unknownChord/error');
  });
});

describe('suspensions', () => {
  const suspension = (alto: string, tenor = 'E4 E4 G4 G4 E4', bass = BASE_B, soprano = S) => ornamented([soprano, alto, tenor, bass]);

  it('accepts a prepared 4-3 resolved by step down over the same chord', () => {
    // on beat 3 (strong) resolving on beat 4; on beat 4, resolved inside the beat, a strong beat would be better (Dubois, paragraph 112)
    expect(check(ornamented(['E5 E5 D5 D5 C5', 'C5 C5~ C5 B4 C5', 'E4 E4 G4 G4 E4', 'C3 C3 G3 G3 C3'])).filter((id) => /suspension|unexplained/.test(id))).toEqual([]);
    expect(check(suspension('C5 C5 C5~ C5/ B4/ G4')).filter((id) => /suspension|unexplained/.test(id))).toEqual(['suspensionWeakBeat/suggestion']);
  });

  it('accepts a suspension resolved on the next beat when the chord stays', () => {
    // I I V V I: C5 tied from the tonic chord into the dominant, resolving on the next beat
    const ex = ornamented(['E5 E5 D5 D5 C5', 'C5 C5~ C5 B4 G4', 'E4 E4 G4 G4 E4', 'C3 C3 G3 G3 C3']);
    expect(chords(ex)).toBe('I – I – V – V – I');
    expect(check(ex).filter((id) => /suspension|unexplained/.test(id))).toEqual([]);
    expect(readOrnaments(ex)!.readings[2]!.replacements[0]).toMatchObject({ at: 'next', kind: 'suspension', faults: [] });
  });

  it('accepts a resolution on the next beat over another chord that has the note (Dubois, paragraph 112, fifth rule)', () => {
    // V then iii: the chord changes while the note resolves
    const ex = ornamented(['E5 E5 D5 E5 C5', 'C5 C5~ C5 B4 G4', 'E4 E4 G4 G4 E4', 'C3 C3 G3 E3 C3']);
    expect(check(ex).filter((id) => /suspension|unexplained/.test(id))).toEqual([]);
  });

  it('refuses a suspension on a weak beat that resolves on the next one', () => {
    // V on beats 2 and 3: the C5 is held over beat 2
    const ex = ornamented(['E5 D5 D5 D5 C5', 'C5~ C5 B4 B4 C5', 'E4 G4 G4 G4 E4', 'C3 G3 G3 G3 C3']);
    expect(check(ex)).toContain('suspensionWeakBeat/error');
  });

  it('refuses a suspension that is not prepared by a tone of the chord', () => {
    // the C5 is first sounded at the second quaver of a dominant chord, where it is not a chord tone
    const ex = ornamented(['E5 E5 D5 D5 C5', 'C5 C5 G4/ C5/~ C5/ B4/ G4', 'E4 E4 G4 G4 E4', 'C3 C3 G3 G3 C3']);
    expect(check(ex)).toContain('suspensionPreparation/error');
  });

  it('refuses a suspension that resolves upward or by a leap', () => {
    const up = suspension('C5 C5 C5~ C5/ D5/ G4');
    expect(check(up)).toContain('suspensionResolution/error');
    const leap = suspension('C5 C5 C5~ C5/ G4/ G4');
    expect(check(leap)).toContain('suspensionResolution/error');
  });

  it('refuses a resolution note that sounds in another voice, except a ninth over the bass', () => {
    // the tenor sings the B the alto resolves to
    const doubled = suspension('C5 C5 C5~ C5/ B4/ G4', 'E4 E4 G4 B3 E4');
    expect(check(doubled)).toContain('suspensionDoubledResolution/error');
    // 9-8: D5 over the bass C3, held from a dominant chord into the tonic and resolving to C5 (the bass has the C)
    const ninth = ornamented(['E5 D5 E5 E5 C5', 'B4 D5~ D5/ C5/ B4 G4', 'G4 G4 G4 G4 E4', 'G3 G3 C3 C3 C3']);
    expect(check(ninth).filter((id) => /suspension|unexplained/.test(id))).toEqual([]);
  });

  it('refuses a preparation that is too short when a quaver prepares a dissonance of a crotchet', () => {
    // the C5 begins as a quaver (a tone of the tonic chord) and is held over the dominant beat that follows
    const short = ornamented(['E5 E5 D5 D5 C5', 'C5 G4/ C5/~ C5 B4 G4', 'E4 E4 G4 G4 E4', 'C3 C3 G3 G3 C3']);
    expect(check(short)).toContain('suspensionShortPreparation/error');
    expect(check(short)).not.toContain('suspensionPreparation/error');
    // a whole crotchet of preparation is enough
    const long = ornamented(['E5 E5 D5 D5 C5', 'C5 C5~ C5 B4 G4', 'E4 E4 G4 G4 E4', 'C3 C3 G3 G3 C3']);
    expect(check(long)).not.toContain('suspensionShortPreparation/error');
  });

  it('reads a suspension in the bass', () => {
    // the bass keeps the C of the tonic chord over the dominant and resolves to the B (a 4-3 in the bass): the chord is V6
    const ex = ornamented(['E5 E5 E5 D5 C5', 'C5 C5 G4 G4 G4', 'E4 E4 C4 D4 E4', 'C3 C3 C3~ C3/ B2/ C3']);
    expect(chords(ex)).toBe('I – I – I – V6 – I');
    expect(check(ex).filter((id) => /suspension|unexplained/.test(id))).toEqual(['suspensionWeakBeat/suggestion']);
    expect(readOrnaments(ex)!.readings[3]!.replacements[0]).toMatchObject({ voice: 3, kind: 'suspension' });
  });
});

describe('unaccented non-chord tones', () => {
  it('knows a passing tone, and refuses one that is left by a leap or the wrong way', () => {
    expect(kind(base('E4 E4/ F4/ G4 G4 E4'), 1, 2)).toBe('passing');
    // left by leap: neither passing nor anything else (a sixth up)
    expect(kind(base('E4 E4/ F4/ C5 G4 E4'), 1, 2)).toBe('unexplained');
    expect(check(base('E4 E4/ F4/ C5 G4 E4'))).toContain('unexplainedNote/error');
  });

  it('knows a neighbour tone, and refuses a note that does not return', () => {
    expect(kind(base('E4 E4/ F4/ E4 G4 E4'), 1, 2)).toBe('neighbour');
    expect(kind(base('E4 E4/ D4/ C5 G4 E4'), 1, 2)).toBe('unexplained');
  });

  it('knows an anticipation, by step or (a suggestion) by leap', () => {
    // the alto leaves the tonic chord with B4 on the second quaver of beat 3, which is the dominant chord's note on beat 4
    expect(kind(base('E4 E4 G4 G4 E4', 'C5 C5 C5/ B4/ B4 G4'), 2, 1)).toBe('anticipation');
    const byLeap = base('E4 E4 G4 G4 E4', 'C5 C5 G4/ B4/ B4 G4');
    expect(kind(byLeap, 2, 1)).toBe('anticipation');
    expect(check(byLeap)).toContain('anticipationByLeap/suggestion');
  });

  it('knows an escape tone: a step away and a leap of a third or fourth back', () => {
    expect(kind(base('E4 E4/ F4/ C4 G4 E4'), 1, 2)).toBe('escape');
    expect(kind(base('E4 E4/ F4/ G3 G4 E4'), 1, 2)).toBe('unexplained');
  });

  it('knows an unaccented appoggiatura (a leap in, a step back), as a suggestion', () => {
    const ex = base('E4 E4/ A4/ G4 G4 E4');
    expect(kind(ex, 1, 2)).toBe('unaccentedAppoggiatura');
    expect(check(ex)).toContain('unaccentedAppoggiatura/suggestion');
  });

  it('refuses a chromatic non-chord tone', () => {
    const ex = base('E4 E4/ F♯4/ G4 G4 E4'.replace('♯', '#'));
    expect(kind(ex, 1, 2)).toBe('unexplained');
    expect(check(ex)).toContain('unexplainedNote/error');
  });

  it('says nothing about a quaver that is a tone of the chord', () => {
    expect(kind(base('E4 E4/ G4/ G4 G4 E4'), 1, 2)).toBe('chordTone');
    expect(check(base('E4 E4/ G4/ G4 G4 E4')).filter((id) => /unexplained|passing|neighbour/.test(id))).toEqual([]);
  });

  it('in minor suggests the raised sixth and seventh when rising and the natural ones when falling', () => {
    // A minor, over the sixth degree chord F A C: the alto rises F-G-A through the natural seventh (the raised one would be G#)
    const rising = ornamented(['C5 C5 C5 C5 A4', 'A4 A4 F4/ G4/ A4 E4', 'E4 E4 A3 E4 C4', 'A2 A2 F2 A2 A2'], 'minor');
    expect(chords(rising)).toBe('i – i – VI – i – i');
    expect(kind(rising, 2, 1)).toBe('passing');
    expect(check(rising)).toContain('minorPassingSpelling/suggestion');
    // falling A-G-F through the natural seventh over the tonic and subdominant chords is the right form
    const falling = ornamented(['C5 C5 C5 A4 A4', 'A4 A4 A4/ G4/ F4 E4', 'E4 E4 E4 D4 C4', 'A2 A2 A2 D3 A2'], 'minor');
    expect(chords(falling)).toBe('i – i – i – iv – i');
    expect(kind(falling, 2, 1)).toBe('passing');
    expect(check(falling)).not.toContain('minorPassingSpelling/suggestion');
  });
});

describe('several non-chord tones', () => {
  it('suggests a calmer beat when all three written voices have a quaver, and flags two clashing non-chord tones', () => {
    const busy = ornamented([S, 'C5 C5/ D5/ C5 B4 G4', 'E4 E4/ F4/ E4 G4 E4', 'C3 C3/ D3/ C3 G3 C3']);
    expect(check(busy)).toContain('busyBeat/suggestion');
    // alto D5 with tenor F4 (a sixth) and bass D3 (an octave): the neighbour tones are consonant with each other
    expect(check(busy)).not.toContain('clashingOrnaments/suggestion');
    // alto B4 against tenor F4 is a tritone
    const clash = ornamented([S, 'C5 C5/ B4/ C5 B4 G4', 'E4 E4/ F4/ E4 G4 E4', BASE_B]);
    expect(check(clash)).toContain('clashingOrnaments/suggestion');
    expect(check(clash)).not.toContain('busyBeat/suggestion');
  });
});

describe('parallels and leaps on the surface', () => {
  it('reports parallel fifths made by decorations between a beat and its afterbeat', () => {
    // tenor G3 and bass C3 are a fifth; both go up a step on the second quaver and the fifth is still there
    const ex = ornamented([S, BASE_A, 'G3 G3/ A3/ G3 G3 E4', 'C3 C3/ D3/ C3 G3 C3']);
    const found = checkHarmony(ex, { ornaments: true }).filter((v) => v.ruleId === 'harmonyParallel');
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((v) => v.severity === 'error' && v.params.surface === 1)).toBe(true);
    expect(found[0]?.notes.map((n) => n.voiceIndex)).toEqual([2, 3]);
    // the same notes without the decoration have no parallels
    const plain = ornamented([S, BASE_A, 'G3 G3 G3 G3 E4', BASE_B]);
    expect(check(plain)).not.toContain('harmonyParallel/error');
  });

  it('reports an unsingable leap between two quavers', () => {
    const ex = base('E4 E4/ G#3/ G4 G4 E4'.replace('G#3', 'B2'));
    expect(check(ex)).toContain('harmonyLeap/error');
  });
});

describe('the plain answer', () => {
  it('is judged as at the plain level, and is told from a decorated one', () => {
    const plain = ornamented(['E5 E5 E5 D5 C5', 'C5 C5 C5 B4 G4', 'E4 E4 G4 G4 E4', 'C3 C3 G3 G3 C3']);
    expect(checkHarmony(plain, { ornaments: true })).toHaveLength(checkHarmony(plain).length);
    expect(hasOrnaments(plain)).toBe(false);
    const decorated = base('E4 E4/ F4/ G4 G4 E4');
    expect(hasOrnaments(decorated)).toBe(true);
  });

  it('a held suspension makes an answer decorated; a struck wrong note and a held chord note do not', () => {
    // over the V of beat 3 the soprano-side voices are chord notes; the alto keeps C (4-3) or strikes it again
    const others = ['E5 E5 D5 D5 C5', 'E4 E4 D4 D4 E4', 'C3 C3 G3 G3 C3'] as const;
    const answer = (alto: string) => ornamented([others[0], alto, others[1], others[2]]);
    const held = answer('G4 C5~ C5 B4 G4');
    expect(hasOrnaments(held)).toBe(true);
    expect(checkHarmony(held, { ornaments: true }).filter((v) => v.ruleId === 'unknownChord')).toEqual([]);
    expect(hasOrnaments(answer('G4 C5 C5 B4 G4'))).toBe(false);
    expect(hasOrnaments(answer('G4~ G4 B4 B4 G4'))).toBe(false);
  });

  it('leaves the score where the plain exercise has it', () => {
    const plain = ornamented(['E5 E5 E5 D5 C5', 'C5 C5 C5 B4 G4', 'E4 E4 G4 G4 E4', 'C3 C3 G3 G3 C3']);
    const plainScore = scoreHarmony(plain, checkHarmony(plain));
    const ornamentScore = scoreHarmony(plain, checkHarmony(plain, { ornaments: true }), { ornaments: true });
    expect(ornamentScore.score).toBe(plainScore.score);
    expect(ornamentScore.passed).toBe(plainScore.passed);
    expect(ornamentScore.breakdown).toEqual(plainScore.breakdown);
  });

  it('scores decorated exercises on their skeleton', () => {
    const decorated = base('E4 E4/ F4/ G4 G4 E4');
    const score = scoreHarmony(decorated, checkHarmony(decorated, { ornaments: true }), { ornaments: true });
    expect(score.breakdown.contraryShare).toBeGreaterThanOrEqual(0);
  });
});

describe('the leading tone with decorations', () => {
  it('leaves a leading tone that moves to another tone of its chord to another voice, with a remark', () => {
    const ex = ornamented([S, 'C5 C5 C5 B4/ G4/ G4', 'E4 E4 G4 G4 E4', BASE_B]);
    const found = check(ex);
    expect(found).toContain('leadingToneTransferred/remark');
    expect(found).not.toContain('leadingToneResolution/error');
    // without the decoration the inner voice goes straight to the fifth: an error for Dubois (it always rises when the next chord has the tonic)
    const plain = ornamented([S, 'C5 C5 C5 B4 G4', 'E4 E4 G4 G4 E4', BASE_B]);
    expect(check(plain)).toContain('leadingToneResolution/error');
    expect(check(plain)).not.toContain('leadingToneTransferred/remark');
  });
});

describe('messages of the decorations', () => {
  const NEW_IDS: RuleId[] = [
    'unexplainedNote',
    'suspensionPreparation',
    'suspensionResolution',
    'suspensionDoubledResolution',
    'suspensionShortPreparation',
    'accentedDoubledResolution',
    'retardation',
    'appoggiatura',
    'anticipationByLeap',
    'unaccentedAppoggiatura',
    'minorPassingSpelling',
    'clashingOrnaments',
    'busyBeat',
    'leadingToneTransferred',
  ];

  it('every new rule has a message in both languages', () => {
    for (const ruleId of NEW_IDS) {
      const violation: Violation = { ruleId, severity: 'suggestion', notes: [], params: { bar: 2, beat: 3, half: 2, voice: 1, voice2: 2 } };
      expect(messageIt(violation).length, ruleId).toBeGreaterThan(10);
      expect(messageEn(violation).length, ruleId).toBeGreaterThan(10);
      expect(messageIt(violation)).not.toBe(messageEn(violation));
    }
  });

  it('has two explanations of an unexplained note, with the article joined to the voice', () => {
    const base: Violation = { ruleId: 'unexplainedNote', severity: 'error', notes: [], params: { bar: 2, beat: 3, half: 2, voice: 2 } };
    expect(messageIt(base)).toContain('del tenore');
    for (const reason of ['chromatic', 'none']) {
      expect(messageIt({ ...base, params: { ...base.params, reason } })).not.toBe(messageIt({ ...base, params: { ...base.params, reason: reason === 'none' ? 'chromatic' : 'none' } }));
    }
  });
});
