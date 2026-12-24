"""
Extracts the first two phrases (or the first, if the two do not fit) of the soprano of each Bach chorale of data/bach-370-chorales (Humdrum **kern files, C. S. Sapp's
digital edition, CC BY-NC-SA 4.0) into src/ear/chorales.ts, as data for the melodic dictation. Run from the project root:
    python -I scripts/extractChorales.py
Only the notes of the tune are written (Bach's melodies are public domain); the .krn files are not part of the app.
"""
import glob, html, json, re, sys

from choraleNames import BWV, TITLES

DATA = 'data/bach-370-chorales'
OUT = 'src/ear/chorales.ts'
LETTERS = 'CDEFGAB'
SEMITONES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
SHARPS = 'FCGDAEB'
FLATS = 'BEADGCF'
MODES = ['ionian', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian']
MAJOR = [0, 2, 4, 5, 7, 9, 11]
ALLOWED = {1, 2, 3, 4, 6, 8, 12, 16}


def key_info(sig, key):
    """(mode, tonic letter index, tonic alter) or None."""
    m = re.fullmatch(r'\*([A-Ga-g])([#\-]?):', key)
    if not m:
        return None
    letter = m.group(1).upper()
    alter = {'#': 1, '-': -1, '': 0}[m.group(2)]
    names = re.findall(r'[a-g][#\-]', sig)
    n = sum(1 if x[1] == '#' else -1 for x in names)
    sig_alter = {}
    for i, x in enumerate(names):
        sig_alter[x[0].upper()] = 1 if x[1] == '#' else -1
    if sig_alter.get(letter, 0) != alter:
        return None
    ionian = (7 * n) % 12
    t = (SEMITONES[letter] + alter) % 12
    rel = (t - ionian) % 12
    if rel not in MAJOR[:6] and rel not in MAJOR:
        return None
    degree = MAJOR.index(rel) if rel in MAJOR else None
    if degree is None or degree > 5:
        return None
    return MODES[degree], LETTERS.index(letter), alter


def parse_note(token):
    m = re.fullmatch(r'(\[?)(\d+)(\.*)([A-Ga-gr]+)([#\-n]*)([\]_]?)[^\w]*(?:[LJKkyQq]*)', token.replace(';', '').replace('(', '').replace(')', '').replace('\\', '').replace('/', ''))
    if not m:
        return None
    tie_start, num, dots, name, acc, tie_end = m.groups()
    if 'r' in name:
        return ('rest', None, None)
    if num == '0':
        return None
    units = 16 // int(num) if 16 % int(num) == 0 else None
    if units is None:
        return None
    if dots:
        units = units * 3 // 2
    letter = name[0]
    octave = 3 + len(name) if letter.islower() else 4 - len(name)
    alter = acc.count('#') - acc.count('-')
    return ('note', f"{letter.upper()}{'#' if alter > 0 else 'b' if alter < 0 else ''}{octave}", units, bool(tie_start), tie_end in ('_', ']'), tie_end == '_')


def build(bars, count, full):
    """The notes up to the count-th fermata as (notes, bar texts), or None when they do not fit the dictation."""
    phrase = []
    seen = 0
    done = False
    for bi, toks in enumerate(bars):
        for tok in toks:
            phrase.append((bi, tok))
            if ';' in tok:
                seen += 1
                if seen == count:
                    done = True
                    break
        if done:
            break
    if not done:
        return None
    notes = []  # [bar index, pitch, units]
    pending = None
    for bi, tok in phrase:
        p = parse_note(tok)
        if p is None or p[0] == 'rest':
            return None
        _, pitch, units, tie_start, tie_end, _mid = p
        if pending is not None:
            if pending[0] != bi or pending[1] != pitch:
                return None  # a tie over a barline
            pending[2] += units
            if not tie_start:
                notes.append(pending)
                pending = None
            continue
        if tie_start:
            pending = [bi, pitch, units]
        else:
            notes.append([bi, pitch, units])
    if pending is not None or any(n[2] not in ALLOWED for n in notes):
        return None
    last_bar = notes[-1][0]
    if last_bar < 2 or len(notes) < 8 or last_bar - notes[0][0] > 9:
        return None
    totals = [sum(n[2] for n in notes if n[0] == bi) for bi in range(notes[0][0], last_bar + 1)]
    if any(t != full for t in totals[1:-1]) or totals[-1] > full or totals[0] > full:
        return None
    text = [' '.join(f'{n[1]}:{n[2]}' for n in notes if n[0] == bi) for bi in range(notes[0][0], last_bar + 1)]
    return notes, text


def extract(path):
    lines = open(path, encoding='utf-8', errors='replace').read().split('\n')
    meta = {}
    sig = key = meter = None
    bars = [[]]
    bar_numbers = [0]
    meters = 0
    for line in lines:
        if line.startswith('!!!'):
            k, _, v = line[3:].partition(':')
            meta[k] = v.strip()
            continue
        if not line or line.startswith('!'):
            continue
        cols = line.split('\t')
        if len(cols) < 4:
            continue
        tok = cols[3]
        if line.startswith('*'):
            if tok.startswith('*k['):
                sig = tok
            elif re.fullmatch(r'\*[A-Ga-g][#\-]?:', tok):
                key = tok
            elif tok.startswith('*M') and re.fullmatch(r'\*M\d+/\d+', tok):
                meters += 1
                meter = tok
            continue
        if tok.startswith('='):
            m = re.match(r'=(\d+)', tok)
            if m and bars[-1]:
                bars.append([])
                bar_numbers.append(int(m.group(1)))
            elif m and not bars[-1]:
                bar_numbers[-1] = int(m.group(1)) if len(bars) > 1 else 0
            continue
        if tok == '.':
            continue
        bars[-1].append(tok)
    info = key_info(sig or '*k[]', key or '')
    if info is None or meters != 1 or meter is None:
        return None
    num, den = map(int, meter[2:].split('/'))
    full = 16 * num // den
    # the first two phrases (up to the second fermata), or only the first if that does not fit
    for count in (2, 1):
        result = build(bars, count, full)
        if result:
            break
    else:
        return None
    notes, text = result
    last_bar = notes[-1][0]
    mode, letter, alter = info
    number = int(re.search(r'chor(\d+)', path).group(1))
    title = TITLES.get(number) or html.unescape(meta.get('OTL@@DE') or meta.get('OTL') or path)
    bwv = f'BWV {BWV[number]}' if number in BWV else meta.get('SCT', '').strip()
    first_number = bar_numbers[notes[0][0]] if bar_numbers[notes[0][0]] else 1
    end_number = bar_numbers[last_bar] if last_bar < len(bar_numbers) else last_bar
    return {
        'id': 'chorale-' + re.search(r'chor(\d+)', path).group(1),
        'title': f'{title} ({bwv})'.replace(' ()', ''),
        'mode': mode,
        'tonic': [letter_index(letter), alter],
        'bars': ' | '.join(text),
        'excerpt': f'batt. {max(first_number, 1)}-{max(end_number, 1)}',
        'origin': f"Bach chorales (C. S. Sapp's digital edition), {path.split('/')[-1]}, soprano, first two phrases",
    }


def letter_index(i):
    # our Step: 0 = C ... 6 = B
    return i


def main():
    entries = []
    for path in sorted(glob.glob(f'{DATA}/chor*.krn')):
        try:
            e = extract(path.replace('\\', '/'))
        except Exception as err:  # keep going, report
            print('error', path, err, file=sys.stderr)
            e = None
        if e:
            entries.append(e)
    out = ['/** Generated by scripts/extractChorales.py: the first phrase of the soprano of Bach chorales. Do not edit by hand. */',
           "import type { FamousMelody } from './famous';", '',
           'export const CHORALE_MELODIES: readonly FamousMelody[] = [']
    for e in entries:
        out.append('  {')
        out.append(f"    id: {json.dumps(e['id'])},")
        out.append(f"    title: {json.dumps(e['title'], ensure_ascii=False)},")
        out.append("    composer: 'Johann Sebastian Bach',")
        out.append(f"    mode: '{e['mode']}',")
        out.append(f"    tonic: {{ step: {e['tonic'][0]}, alter: {e['tonic'][1]} }},")
        out.append(f"    bars: {json.dumps(e['bars'])},")
        out.append(f"    excerpt: {json.dumps(e['excerpt'])},")
        out.append(f"    origin: {json.dumps(e['origin'])},")
        out.append('  },')
    out.append('];')
    open(OUT, 'w', encoding='utf-8').write('\n'.join(out) + '\n')
    print(len(entries), 'chorales written')


main()
