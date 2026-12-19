// Temporary probe for transcribing Dubois' three-voice fifth species (to be deleted).
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { checkExercise } from './check';
import { scoreExercise } from './score';
import { duboisChorale, type DuboisChorale } from './fixtures/dubois';

const CASES: DuboisChorale[] = [
  { name: 'P46 A', tonic: 'Ab', mode: 'major', cantus: 2, species: [5, 1, 1], voices: [
    'R_4 Ab4_4~ | Ab4_4 G4_4~ | G4_2 C4_2 F4_2 Eb4_2 | Db4_4 Db5_4~ | Db5_4 C5_2 Bb4_2 | Ab4_2 G4_2 F4_4~ | F4_4 G4_4 | Ab4_2 Eb4_2 Ab4_4~ | Ab4_4 G4_4 | Ab4_8',
    'Eb4 Db4 Ab4 Ab3 G3 Ab3 Bb3 Eb4 Db4 C4',
    'Ab3 Bb3 Ab3 F3 Eb3 F3 Db3 C3 Bb2 Ab2'] },
  { name: 'P46 B', tonic: 'Eb', mode: 'major', cantus: 2, species: [1, 5, 1], voices: [
    'Eb5 D5 Eb5 Eb4 Bb4 G4 Ab4 Bb4 Ab4 G4',
    'R_4 Bb4_4 | Ab4_4 G4_2 F4_2 | G4_2 Ab4_2 Bb4_4~ | Bb4_4 Ab4_4~ | Ab4_2 Bb4_2 G4_2 F4_2 | Eb4_4 G4_4~ | G4_4 F4_4~ | F4_2 Bb3_2 Eb4_4~ | Eb4_2 D4_1 C4_1 D4_4 | Eb4_8',
    'Eb4 F4 Eb4 C4 Bb3 C4 Ab3 G3 F3 Eb3'] },
  { name: 'P46 C', tonic: 'Ab', mode: 'major', cantus: 1, species: [1, 1, 5], voices: [
    'Ab5 Eb5 F5 C5 Eb5 Ab4 Db5 Ab4 Bb4 C5',
    'Ab4 Bb4 Ab4 F4 Eb4 F4 Db4 C4 Bb3 Ab3',
    'R_4 Ab2_4~ | Ab2_4 G2_4 | F2_4 F3_4~ | F3_4 G3_2 Ab3_2 | G3_2 F3_2 Eb3_4~ | Eb3_4 Db3_2 C3_2 | Bb2_2 C3_2 Db3_2 Eb3_2 | F3_4 Ab3_4~ | Ab3_4 G3_4 | Ab3_8'] },
  { name: 'P46 D', tonic: 'Eb', mode: 'major', cantus: 1, species: [5, 1, 1], voices: [
    'R_4 Bb4_4~ | Bb4_2 C5_2 Bb4_2 Ab4_2 | G4_4 Eb5_4~ | Eb5_4 F5_4~ | F5_2 G5_2 Eb5_2 D5_2 | Eb5_4 C5_4~ | C5_4 D5_4 | Eb5_4 Eb4_4 | F4_2 G4_2 Ab4_2 Bb4_2 | G4_8',
    'Eb4 F4 Eb4 C4 Bb3 C4 Ab3 G3 F3 Eb3',
    'Eb3 D3 Eb3 Ab3 G3 C3 F3 C3 D3 Eb3'] },
  { name: 'P46 E', tonic: 'Ab', mode: 'major', cantus: 0, species: [1, 5, 1], voices: [
    'Ab4 Bb4 Ab4 F4 Eb4 F4 Db4 C4 Bb3 Ab3',
    'R_4 Eb4_4~ | Eb4_4 F4_4 | Eb4_2 Db4_2 C4_4~ | C4_4 Bb3_4~ | Bb3_2 Db4_2 C4_2 Bb3_2 | Ab3_4 C4_4~ | C4_4 Bb3_4~ | Bb3_2 Eb3_2 Ab3_4~ | Ab3_2 G3_1 F3_1 G3_4 | Ab3_8',
    'Ab3 G3 Ab3 Db3 C3 F2 Bb2 C3 Eb3 Ab2'] },
  { name: 'P46 F', tonic: 'F', mode: 'major', cantus: 0, species: [1, 1, 5], voices: [
    'F5 G5 F5 D5 C5 D5 Bb4 A4 G4 F4',
    'F4 E4 F4 A4 E4 D4 G3 A3 Bb3 A3',
    'R_4 F4_4 | C4_4 Bb3_2 C4_2 | D4_4 F4_4~ | F4_4 F3_2 G3_2 | A3_2 Bb3_2 C4_4~ | C4_4 Bb3_4~ | Bb3_2 C4_2 D4_2 E4_2 | F4_4 F3_4~ | F3_4 E3_4 | F3_8'] },
  { name: 'P46 M2', tonic: 'B', mode: 'minor', cantus: 2, species: [5, 2, 1], voices: [
    'R_4 F#5_4~ | F#5_2 G5_2 F#5_2 E5_2 | D5_6 B4_2 | A4_4 G4_2 A4_2 | B4_2 C#5_2 D5_4~ | D5_4 C#5_2 D5_2 | E5_2 D5_2 E5_2 C#5_2 | F#5_8',
    'R R R F#4 B3 C#4 D4 E4 F#4 F#3 G#3 C#4 A#3 C#4 D4!',
    'B3 F#3 G3 F#3 D3 E3 C#3 B2'] },
  { name: 'P47 M2L', tonic: 'B', mode: 'minor', cantus: 1, species: [2, 1, 5], voices: [
    'R B4 C#5 D5 E5 E4 B4 C#5 D5 B4 C#5 B4 A#4 C#5 D5!',
    'B4 F#4 G4 F#4 D4 E4 C#4 B3',
    'R_8 | R_2 F#3_2 B3_2 A3_2 | G3_4 F#3_2 E3_2 | D3_2 C#3_2 B2_4~ | B2_4 B3_4 | E3_4 D3_2 E3_2 | F#3_4 F#2_4 | B2_8'] },
  { name: 'P47 M2R', tonic: 'C', mode: 'minor', cantus: 0, species: [1, 5, 2], voices: [
    'C5 G4 Ab4 G4 Eb4 F4 D4 C4',
    'R_4 C4_4~ | C4_4 Eb4_2 D4_2 | C4_6 Bb3_2 | C4_2 D4_2 Eb4_2 F4_2 | G4_4 G3_4 | C4_6 Bb3_2 | Ab3_4 G3_2 F3_2 | Eb3_8',
    'R R R C3 F2 F3 Eb3 D3 C3 Bb2 Ab2 G2 F2 G2 C3!'] },
  { name: 'P47 M3a', tonic: 'C', mode: 'major', cantus: 2, species: [5, 5, 1], voices: [
    'R_4 C5_4 | B4_6 C5_2 | D5_4 E5_2 F5_2 | G5_4 C5_4~ | C5_4 F5_4~ | F5_4 E5_2 D5_2 | C5_2 B4_2 A4_2 G4_2 | A4_4 B4_4 | C5_8',
    'R_8 | R_4 D4_4 | A3_6 A4_2 | G4_2 F4_2 E4_2 D4_2 | E4_4 D4_2 C4_2 | B3_4 G4_4~ | G4_4 C4_4 | F4_6 E4_1 D4_1 | E4_8',
    'C3 D3 F3 E3 A3 G3 E3 D3 C3'] },
  { name: 'P47 M3b', tonic: 'C', mode: 'major', cantus: 1, species: [5, 1, 5], voices: [
    'R_8 | R_4 G4_4 | C5_4 B4_2 A4_2 | G4_4 G5_4 | F5_2 E5_2 F5_2 D5_2 | G5_4 G4_4~ | G4_4 A4_4 | F4_6 G4_2 | E4_8',
    'C4 D4 F4 E4 A4 G4 E4 D4 C4',
    'R_4 C4_4~ | C4_4 B3_4 | A3_2 G3_2 A3_2 B3_2 | C4_2 D4_2 E4_4~ | E4_4 D4_4 | E4_6 D4_2 | C4_2 G3_2 C4_4~ | C4_2 B3_1 A3_1 B3_4 | C4_8'] },
  { name: 'P47 M3c', tonic: 'G', mode: 'major', cantus: 0, species: [1, 5, 5], voices: [
    'G4 A4 C5 B4 E5 D5 B4 A4 G4',
    'R_4 G4_4 | D4_2 C4_2 B3_2 A3_2 | G3_4 A3_4 | B3_4 R_2 G3_2 | C4_6 B3_2 | A3_4 D4_4 | G3_4 G4_4~ | G4_4 F#4_4 | G4_8',
    'R_8 | R_4 D3_4 | E3_6 F#3_2 | G3_2 A3_2 B3_4~ | B3_4 A3_2 G3_2 | F#3_2 E3_2 F#3_2 D3_2 | E3_6 D3_2 | C3_4 D3_4 | G3_8'] },
  { name: 'P47 M3d', tonic: 'Bb', mode: 'minor', cantus: 2, species: [5, 5, 1], voices: [
    'R_8 | R_4 F4_4~ | F4_4 Eb4_4 | Db4_4 Eb4_2 F4_2 | Gb4_2 Ab4_2 Bb4_4~ | Bb4_2 F4_2 Bb4_4~ | Bb4_4 A4_4 | Bb4_8',
    'R_4 Bb3_4 | F4_2 Eb4_2 Db4_2 C4_2 | Db4_6 C4_2 | Bb3_4 Gb3_4~ | Gb3_4 Gb4_4 | F4_6 Db4_2 | Eb4_6 F4_1 Eb4_1 | Db4_8',
    'Bb3 Ab3 F3 Gb3 Eb3 Db3 C3 Bb2'] },
  { name: 'P47 M3e', tonic: 'Bb', mode: 'minor', cantus: 1, species: [5, 1, 5], voices: [
    'R_4 F5_4~ | F5_2 Gb5_2 F5_2 Eb5_2 | Db5_2 C5_2 Bb4_4~ | Bb4_4 C5_2 Db5_2 | Eb5_4 C5_4 | Bb4_2 Ab4_2 Gb4_2 F4_2 | Eb4_4 F4_2 Eb4_2 | Db4_8',
    'Bb4 Ab4 F4 Gb4 Eb4 Db4 C4 Bb3',
    'R_8 | R_4 F3_4 | Bb3_6 Ab3_2 | Gb3_2 F3_2 Eb3_4~ | Eb3_2 Db3_2 Eb3_2 F3_2 | Gb3_4 Bb3_4~ | Bb3_4 A3_4 | Bb3_8'] },
  { name: 'P47 M3f', tonic: 'F', mode: 'minor', cantus: 0, species: [1, 5, 5], voices: [
    'F5 Eb5 C5 Db5 Bb4 Ab4 G4 F4',
    'R_2 F4_2 G4_2 Ab4_2 | G4_4 Bb4_4~ | Bb4_4 Ab4_2 G4_2 | F4_4 Db4_4 | Eb4_6 Db4_1 Eb4_1 | F4_2 C4_2 F4_4~ | F4_2 G4_2 E4_4 | F4_8',
    'R_8 | R_4 G3_4 | Ab3_2 Bb3_2 C4_4~ | C4_2 F3_2 Bb3_2 Ab3_2 | G3_2 F3_2 Eb3_4~ | Eb3_4 Db3_2 C3_2 | Bb2_4 C3_4 | F3_8'] },
  { name: 'P45 A', tonic: 'G', mode: 'major', cantus: 0, species: [1, 5, 1], voices: [
    'G4 A4 B4 G4 E4 F#4 G4 D5 B4 G4 A4 G4',
    'R_4 G4_4~ | G4_4 F#4_2 E4_2 | D4_2 E4_2 D4_4~ | D4_2 C4_2 B3_2 A3_2 | G3_2 E3_2 E4_4~ | E4_4 D#4_4 | E4_2 D4_2 C4_2 B3_2 | A3_4 A4_4~ | A4_4 G4_4 | R_2 B3_2 E4_4~ | E4_4 D4_2 C4_2 | B3_8',
    'G3 D3 G2 B2 C3 B2 E3 F#3 G3 G3 F#3 G3'] },
  { name: 'P45 B', tonic: 'D', mode: 'minor', cantus: 1, species: [2, 1, 5], voices: [
    'R R R D5 C5 A4 F4 G4 Bb4 C5 A4 D5~ D5 C#5 D5!',
    'D4 F4 E4 D4 G4 F4 E4 D4',
    'R_4 D4_4~ | D4_2 D3_2 F3_2 G3_2 | A3_2 Bb3_2 C4_4~ | C4_4 Bb3_2 A3_2 | G3_2 F3_2 E3_2 C3_2 | D3_2 E3_2 F3_2 G3_2 | A3_4 A2_4 | D3_8'] },
  { name: 'P45 C', tonic: 'F', mode: 'major', cantus: 2, species: [2, 5, 1], voices: [
    'R R R G5 F5 D5 E5 A4 F5 D5 G5 A5 G5 D5 C#5 E5 D5 Bb4 D5 G5 E5 C5 D5 E5 F5 C5 Bb4 G4 A4!',
    'R_4 C5_4~ | C5_2 D5_2 C5_2 G4_2 | A4_6 B4_2 | C5_2 D5_2 C5_2 Bb4_2 | A4_4 F4_4~ | F4_4 E4_4 | D4_2 E4_2 F4_2 G4_2 | A4_6 G4_2 | F4_2 E4_2 D4_2 C4_2 | Bb3_4 Bb4_4~ | Bb4_2 C5_2 A4_4~ | A4_4 G4_4 | C4_2 D4_1 E4_1 F4_4~ | F4_4 E4_4 | F4_8',
    'F4 E4 D4 C4 D4 C4 Bb3 A3 Bb3 G3 C4 Bb3 A3 G3 F3'] },
  { name: 'P45 D', tonic: 'A', mode: 'minor', cantus: 1, species: [5, 1, 5], voices: [
    'R_8 | R_2 E4_2 E5_4~ | E5_4 A4_4~ | A4_4 A5_4~ | A5_4 G5_2 F5_2 | E5_4 C5_4 | R_2 A4_2 B4_4~ | B4_2 E4_2 A4_4~ | A4_4 G#4_4 | A4_8',
    'A3 B3 C4 F4 D4 E4 D4 C4 B3 A3',
    'R_2 A2_2 A3_4~ | A3_4 G#3_4 | A3_2 G3_2 F3_2 E3_2 | D3_2 E3_2 D3_2 C3_2 | B2_4 B3_4 | C4_2 B3_2 A3_2 G3_2 | F3_4 D3_4 | E3_6 C3_1 D3_1 | E3_8 | A2_8'] },
];

it('probe', () => {
  const lines: string[] = [];
  const console = { log: (s: string) => lines.push(s) };
  run(console);
  writeFileSync('C:/Users/VGLPTR88T/AppData/Local/Temp/claude/s/629555979499/scratchpad/probe.txt', lines.join('\n'));
});

function run(console: { log: (s: string) => void }) {
  for (const c of CASES) {
    const ex = duboisChorale(c);
    const vs = checkExercise(ex, 'tonal');
    const sc = scoreExercise(ex, vs);
    const where = (n: { voiceIndex: number; eventIndex: number }) => {
      let t = 0;
      const evs = ex.voices[n.voiceIndex]!.events;
      for (let i = 0; i < n.eventIndex; i++) t += evs[i]!.duration.numerator / evs[i]!.duration.denominator;
      return `v${n.voiceIndex}@${Math.floor(t) + 1}.${Math.round((t % 1) * 8)}`;
    };
    console.log(`== ${c.name}: score ${sc.score} ${sc.passed ? 'pass' : 'FAIL'} ${JSON.stringify(sc.breakdown)}`);
    for (const v of vs) console.log(`  ${v.severity[0]} ${v.ruleId} ${v.notes.map(where).join(' ')} ${JSON.stringify(v.params ?? {})}`);
  }
}
