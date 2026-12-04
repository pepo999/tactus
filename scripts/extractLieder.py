"""
Extracts the opening of the vocal line of songs of the OpenScore Lieder corpus (MuseScore files, licence CC0 1.0,
github.com/OpenScore/Lieder) into src/ear/lieder.ts, as data for the melodic dictation. Run from the project root:
    python -I scripts/extractLieder.py
The files are read from the network and not kept. Only the notes of the tune are written.
The excerpt starts at the first sung note and goes on for at most 8 bars, up to the first rest, tuplet, grace note, change
of metre or key, or a tie over a barline; it is kept when it has at least 3 bars, 8 notes and fits the range G3-C6.
"""
import json, re, sys, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor

REPO = 'OpenScore/Lieder'
COMPOSERS = ['Brahms,_Johannes', 'Schubert,_Franz', 'Schumann,_Robert', 'Hensel,_Fanny']
OUT = 'src/ear/lieder.ts'
UNITS = {'whole': 16, 'half': 8, 'quarter': 4, 'eighth': 2, '16th': 1}
SEMITONES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
LETTERS = 'CDEFGAB'
MODES = ['ionian', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian']
MAJOR = [0, 2, 4, 5, 7, 9, 11]
ALLOWED = {1, 2, 3, 4, 6, 8, 12, 16}
MAX_BARS = 8


def spell(tpc, midi):
    k = tpc - 14 + 1
    letter = 'FCGDAEB'[k % 7]
    alter = k // 7
    octave = (midi - (SEMITONES[letter] + alter)) // 12 - 1
    return letter, alter, octave


def fetch(path):
    url = f'https://raw.githubusercontent.com/{REPO}/main/' + urllib.parse.quote(path)
    return urllib.request.urlopen(url, timeout=60).read()


def read_voice(root):
    """Measures of the first staff: [(is_pickup, full_len, events)], events = ('note', letter, alter, octave, units, tie) or ('rest', units)."""
    score = root.find('Score')
    staff = next(s for s in score.findall('Staff') if s.get('id') == '1' and s.find('Measure') is not None)
    measures = []
    sig = None
    key = 0
    for m in staff.findall('Measure'):
        for ts in m.iter('TimeSig'):
            sig = (int(ts.findtext('sigN')), int(ts.findtext('sigD')))
        for ks in m.iter('KeySig'):
            key = int(ks.findtext('accidental', '0'))
        full = 16 * sig[0] // sig[1]
        length = m.get('len')
        actual = 16 * int(length.split('/')[0]) // int(length.split('/')[1]) if length else full
        events = []
        bad = False
        first_voice = m.find('voice')
        if True:
            for el in (first_voice if first_voice is not None else m):
                if el.tag == 'Tuplet':
                    bad = True
                elif el.tag == 'Chord':
                    if any(c.tag.startswith(('grace', 'acciaccatura', 'appoggiatura')) for c in el) or el.find('Tuplet') is not None:
                        bad = True
                        continue
                    dt = el.findtext('durationType')
                    if dt not in UNITS:
                        bad = True
                        continue
                    units = UNITS[dt]
                    dots = int(el.findtext('dots', '0'))
                    if dots > 1:
                        bad = True
                    units = units * 3 // 2 if dots else units
                    note = el.find('Note')
                    letter, alter, octave = spell(int(note.findtext('tpc')), int(note.findtext('pitch')))
                    events.append(('note', letter, alter, octave, units, note.find('Spanner') is not None and note.find('Spanner').get('type') == 'Tie' or note.find('Tie') is not None))
                elif el.tag == 'Rest':
                    dt = el.findtext('durationType')
                    if dt == 'measure':
                        d = el.find('duration')
                        if d is not None and d.get('z'):
                            events.append(('rest', 16 * int(d.get('z')) // int(d.get('n'))))
                        elif d is not None and d.text and '/' in d.text:
                            top, bottom = d.text.strip().split('/')
                            events.append(('rest', 16 * int(top) // int(bottom)))
                        else:
                            events.append(('rest', actual))
                    elif dt in UNITS:
                        events.append(('rest', UNITS[dt] * (3 if el.findtext('dots') else 2) // 2))
                    else:
                        bad = True
        measures.append({'full': full, 'actual': actual, 'events': events, 'bad': bad, 'key': key, 'sig': sig})
    return measures


def mode_and_tonic(measures, key):
    """ionian/aeolian from the key signature and the last note of the vocal line."""
    last = None
    for m in measures:
        for e in m['events']:
            if e[0] == 'note':
                last = e
    if last is None:
        return None
    major = (7 * key) % 12
    cands = {'ionian': major, 'aeolian': (major + 9) % 12}
    pc = (SEMITONES[last[1]] + last[2]) % 12
    for mode, t in cands.items():
        if t == pc:
            # spell the tonic from the key signature
            for letter in LETTERS:
                names = 'FCGDAEB'
                sig_alter = 0
                idx = names.index(letter)
                if key > 0 and idx < key:
                    sig_alter = 1
                if key < 0 and idx >= 7 + key:
                    sig_alter = -1
                if (SEMITONES[letter] + sig_alter) % 12 == t:
                    return mode, LETTERS.index(letter), sig_alter
    return None


def excerpt(measures):
    # start at the first sounding bar
    start = next((i for i, m in enumerate(measures) if any(e[0] == 'note' for e in m['events'])), None)
    if start is None:
        return None
    first = measures[start]
    bars = []
    notes = []  # per bar list of (pitchname, units)
    for i in range(start, min(len(measures), start + MAX_BARS)):
        m = measures[i]
        if m['bad'] or m['sig'] != first['sig'] or m['key'] != first['key']:
            break
        row = []
        stopped = False
        pending = False
        for e in m['events']:
            if e[0] == 'rest':
                if row or i > start:
                    stopped = True
                    break
                continue  # leading rest of the first bar
            _, letter, alter, octave, units, tie = e
            name = f"{letter}{'#' if alter > 0 else 'b' if alter < 0 else ''}{octave}"
            if pending:
                if pending[0] != name:
                    stopped = True
                    break
                units += pending[1]
                pending = None
            if tie:
                pending = (name, units)
                continue
            row.append((name, units))
        if pending:
            stopped = True  # a tie over a barline: the bar is not kept
            row = []
        total = sum(u for _, u in row)
        full = m['full']
        if stopped:
            # a rest or tie ends the excerpt; keep the bar only if what came before it is whole notes of a full bar part
            if row and i > start:
                bars.append(row)
            break
        if any(u not in ALLOWED for _, u in row):
            break
        if i > start and total != full:
            break
        if i == start and total > full:
            break
        bars.append(row)
    if len(bars) < 3 or sum(len(b) for b in bars) < 8:
        return None
    return start, bars


def build(path):
    parts = path.split('/')
    composer, set_name, song = parts[1], parts[2], parts[3]
    root = ET.fromstring(fetch(path))
    measures = read_voice(root)
    first_key = next(m['key'] for m in measures)
    result = excerpt(measures)
    if not result:
        return None
    start, bars = result
    mt = mode_and_tonic(measures, measures[start]['key'])
    if not mt or measures[-1]['key'] != measures[start]['key']:
        return None
    flat = [n for b in bars for n, _ in b]
    midi = []
    for n in flat:
        m = re.fullmatch(r'([A-G])([#b]?)(\d)', n)
        midi.append(12 * (int(m.group(3)) + 1) + SEMITONES[m.group(1)] + {'#': 1, 'b': -1, '': 0}[m.group(2)])
    if min(midi) < 55 or max(midi) > 84:
        return None
    pickup = measures[0]['actual'] < measures[0]['full']
    number = start + (0 if pickup else 1)
    end = number + len(bars) - 1
    name = lambda s: re.sub(r'^\d+[a-z]?_', '', s).replace('_', ' ')
    last_first = composer.split(',_')
    author = ' '.join(reversed(composer.split(',_'))).replace('_', ' ')
    set_title = '' if set_name == '_' else re.sub(r'Op\.(\d)', lambda mm: 'Op. ' + mm.group(1), set_name.replace(',_', ', ').replace('_', ' '))
    title = name(song) + (f' ({set_title})' if set_title else '')
    return {
        'id': 'lied-' + re.sub(r'[\W_]+', '-', f'{composer}-{set_name}-{song}'.lower()).strip('-'),
        'title': title,
        'composer': author,
        'mode': mt[0],
        'tonic': [mt[1], mt[2]],
        'bars': ' | '.join(' '.join(f'{n}:{u}' for n, u in b) for b in bars),
        'excerpt': f'batt. {max(number, 1)}-{max(end, 1)}',
        'origin': f"OpenScore Lieder corpus (CC0), {path}, vocal line, bars {max(number, 1)}-{max(end, 1)}",
    }


def main():
    tree = json.load(urllib.request.urlopen(f'https://api.github.com/repos/{REPO}/git/trees/main?recursive=1', timeout=60))
    paths = [t['path'] for t in tree['tree'] if t['path'].endswith('.mscx') and any(t['path'].startswith(f'scores/{c}/') for c in COMPOSERS)]
    if len(sys.argv) > 1:
        paths = [p for p in paths if sys.argv[1] in p]
    print(len(paths), 'files', file=sys.stderr)

    def job(p):
        try:
            return build(p)
        except Exception as err:
            print('skip', p, type(err).__name__, err, file=sys.stderr)
            return None

    with ThreadPoolExecutor(8) as pool:
        entries = [e for e in pool.map(job, paths) if e]
    entries.sort(key=lambda e: e['id'])
    out = ['/** Generated by scripts/extractLieder.py: openings of vocal lines of songs of the OpenScore Lieder corpus (CC0). Do not edit by hand. */',
           "import type { FamousMelody } from './famous';", '', 'export const LIEDER_MELODIES: readonly FamousMelody[] = [']
    for e in entries:
        out += ['  {', f"    id: {json.dumps(e['id'])},", f"    title: {json.dumps(e['title'], ensure_ascii=False)},",
                f"    composer: {json.dumps(e['composer'], ensure_ascii=False)},", f"    mode: '{e['mode']}',",
                f"    tonic: {{ step: {e['tonic'][0]}, alter: {e['tonic'][1]} }},", f"    bars: {json.dumps(e['bars'])},",
                f"    excerpt: {json.dumps(e['excerpt'])},", f"    origin: {json.dumps(e['origin'], ensure_ascii=False)},", '  },']
    out.append('];')
    open(OUT, 'w', encoding='utf-8').write('\n'.join(out) + '\n')
    print(len(entries), 'songs written')


main()
