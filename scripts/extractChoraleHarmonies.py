"""Bach's own alto, tenor and bass for the chorale melodies of src/ear/chorales.ts, for the Armonia section ("Mostra soluzione").

Reads the same Humdrum files as extractChorales.py (data/bach-370-chorales/, not in the repository) and writes
src/app/assets/choraleHarmonies.json (loaded only when needed): for every chorale id the four voices from the soprano to the bass, bar by
bar, over the same bars as the melody. A note is PITCH:SIXTEENTHS, with "~" when it is tied to the next one; a rest is r:SIXTEENTHS.
Chorales with anything the notation cannot write (triplets, double accidentals, grace notes) are left out.
"""
import json
import re
import sys

DATA = 'data/bach-370-chorales'
SOURCE = 'src/ear/chorales.ts'
OUT = 'src/app/assets/choraleHarmonies.json'
WRITABLE = {1, 2, 3, 4, 6, 8, 12, 16}


def note(token):
    if ' ' in token or 'q' in token.lower():
        return None
    m = re.search(r'(\d+)(\.*)', token)
    name = re.search(r'([A-Ga-g])\1*|r', token)
    if not m or not name or m.group(1) == '0' or 16 % int(m.group(1)):
        return None
    units = 16 // int(m.group(1))
    if m.group(2):
        if len(m.group(2)) > 1 or units % 2:
            return None
        units = units * 3 // 2
    if units not in WRITABLE:
        return None
    if name.group(0) == 'r':
        return f'r:{units}'
    text = name.group(0)
    octave = 3 + len(text) if text.islower() else 4 - len(text)
    alter = token.count('#') - token.count('-')
    if abs(alter) > 1:
        return None
    return f"{text[0].upper()}{'#' if alter > 0 else 'b' if alter < 0 else ''}{octave}:{units}{'~' if '[' in token or '_' in token else ''}"


def voices_of(path, wanted):
    """The first `wanted` bars of the four voices, soprano first."""
    bars = [[[], [], [], []]]
    for line in open(path, encoding='utf-8', errors='replace').read().split('\n'):
        if not line or line[0] in '!*':
            if line.startswith(('*^', '*v')) or '\t*^' in line:
                return None  # a voice that splits
            continue
        cols = line.split('\t')
        if len(cols) < 4:
            continue
        if cols[0].startswith('='):
            if any(bars[-1]):
                if len(bars) == wanted:
                    return bars
                bars.append([[], [], [], []])
            continue
        for index in range(4):
            if cols[index] == '.':
                continue
            made = note(cols[index])
            if made is None:
                return None
            bars[-1][3 - index].append(made)
    return bars if len(bars) == wanted else None


def main():
    text = open(SOURCE, encoding='utf-8').read()
    entries = re.findall(r'id: "chorale-(\d+)",.*?bars: "([^"]+)"', text, re.S)
    out = {}
    for number, melody in entries:
        wanted = len(melody.split('|'))
        try:
            bars = voices_of(f'{DATA}/chor{number}.krn', wanted)
        except OSError as err:
            print('missing', err, file=sys.stderr)
            continue
        if bars:
            out[f'chorale-{number}'] = [' | '.join(' '.join(bar[voice]) for bar in bars) for voice in range(4)]
    with open(OUT, 'w', encoding='utf-8', newline='\n') as file:
        json.dump(out, file, separators=(',', ':'))
        file.write('\n')
    print(len(out), 'of', len(entries), 'chorales written')


main()
