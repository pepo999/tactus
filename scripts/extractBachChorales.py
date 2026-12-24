"""The four-part chorales of J. S. Bach, whole, with the roman numerals of the "When in Rome" corpus, for the section "Corali di Bach".

Notes: data/bach-370-chorales/ (Humdrum files edited by C. S. Sapp, CC BY-NC-SA 4.0). Numerals: data/when-in-rome-chorales/ (RomanText files,
analyses by D. Tymoczko and others, from github.com/MarkGotham/When-in-Rome). Neither folder is in the repository.
Writes src/app/assets/bachChorales.json, loaded only when the section is opened. Times are counted in thirty-second notes. Per chorale:
  n, title, bwv; key ("G", "a", "d:dor": a capital is major); sig (sharps, or minus the flats); metre "4/4"
  bars: "NUMBER.LENGTH" for each bar line (no number: the second part of a bar cut by a repeat); "|:" before and ":|" after a repeated part,
        "3/4!" before the bar where the time signature changes
  voices: soprano first; PITCH.LENGTH, "~" tied to the next note, "^" fermata; a rest is r.LENGTH
  chords: "TIME=[KEY:]NUMERAL"; a chord with a second reading in the new key has "&KEY:NUMERAL" after it
"""
import html
import json
import re
import sys
from fractions import Fraction as F

from choraleNames import BWV, TITLES

KERN = 'data/bach-370-chorales/chor%03d.krn'
ROMAN = 'data/when-in-rome-chorales/%03d.txt'
OUT = 'src/app/assets/bachChorales.json'
UNITS = 32

# Where the bars of an analysis are, for the chorales whose bars are counted in another way (a repeat written out, a change of metre, half
# bars): (first bar, last bar, beat of the first one, beats from one to the next). Bars given twice are written twice.
PLACES = {
    87: [(1, 9, 0, 4), (7, 13, 36, 4)],
    121: [(1, 4, 0, 4), (1, 12, 16, 4)],
    179: [(1, 16, 0, 2), (17, 27, 30, 2), (28, 36, 50, 2)],
    197: [(0, 20, -3, 4), (21, 29, 82, 4)],
    253: [(0, 5, -3, 4), (1, 12, 21, 4)],
    272: [(0, 4, -3, 4), (1, 12, 17, 4)],
    280: [(1, 9, 0, 4), (10, 24, 36, 3)],
    333: [(0, 6, -3, 4), (7, 17, 29, 4)],
    359: [(0, 7, -3, 4), (8, 12, 29, 4), (13, 20, 47, 4)],
}
# Beats of an analysis that are half as long as ours.
HALVED = {179}
# Endings the analyses only mention in a note: (beat, key and numeral).
ADDED = {333: [(25, 'D:I'), (28, 'b:vii°6')]}


def length(token):
    m = re.search(r'(\d+)(\.*)', token)
    base = F(2) if m[1] == '0' else F(1, int(m[1]))
    units = base * (2 - F(1, 2 ** len(m[2]))) * UNITS
    assert units.denominator == 1, token
    return int(units)


def note(token):
    units = length(token)
    if 'r' in token:
        return units, f'r.{units}'
    name = re.search(r'([A-Ga-g])\1*', token)[0]
    octave = 3 + len(name) if name.islower() else 4 - len(name)
    alter = token.count('#') - token.count('-')
    sign = '#' * alter if alter > 0 else 'b' * -alter
    tied = '~' if '[' in token or '_' in token else ''
    return units, f"{name[0].upper()}{sign}{octave}.{units}{tied}{'^' if ';' in token else ''}"


def chorale(number):
    out = {'n': number}
    voices = [[], [], [], []]
    ends = [0] * 4
    bars, start, label, opens, change = [], 0, None, False, ''
    starts = {}  # where each numbered bar begins
    lines = html.unescape(text_of(KERN % number)).splitlines()
    for line in lines:
        for field, tag in (('title', '!!!OTL@@DE:'), ('bwv', '!!!SCT:')):
            if line.startswith(tag) and field not in out:
                out[field] = line[len(tag):].replace('BWV', '').strip()
        if not line or line[0] == '!':
            continue
        cols = line.split('\t')
        if line[0] == '*':
            for pattern, field in ((r'\*([A-Ga-g][#-]?:\w*)$', 'key'), (r'\*k\[(.*)\]$', 'sig'), (r'\*M(\d+/\d+)$', 'metre')):
                m = re.match(pattern, cols[0])
                if not m:
                    continue
                value = m[1]
                if field == 'sig':
                    value = value.count('#') - value.count('-')
                if field == 'key':
                    value = value.replace('-', 'b').rstrip(':')
                if field in out and out[field] != value:
                    print(number, 'changes', field, out[field], value, file=sys.stderr)
                if field == 'metre' and out.get(field, value) != value:
                    change = f'{value}!'
                out.setdefault(field, value)
            continue
        if line[0] == '=':
            assert min(ends) == max(ends), (number, line)
            now, bar = ends[0], cols[0]
            if now > start:
                bars.append(f"{change}{'|:' if opens else ''}{'' if label is None else label}.{now - start}{':|' if ':|' in bar else ''}")
                start, label, opens, change = now, None, False, ''
            opens = opens or '|:' in bar
            m = re.match(r'=(\d+)', bar)
            if m:
                label = int(m[1])
                starts.setdefault(label, now)
            continue
        for index, token in enumerate(cols[:4]):
            if token != '.':
                units, text = note(token)
                voices[3 - index].append(text)
                ends[index] += units
    assert ends[0] == start, number
    out['bars'] = ' '.join(bars)
    out['voices'] = [' '.join(voice) for voice in voices]
    return out, starts, ends[0], voices


def text_of(path):
    raw = open(path, 'rb').read()
    for encoding in ('utf-16',) if raw[:2] in (b'\xff\xfe', b'\xfe\xff') else ('utf-8-sig', 'cp1252'):
        try:
            return raw.decode(encoding)
        except UnicodeDecodeError:
            pass
    raise ValueError(path)


def tidy(label):
    """The signs of RomanText in the app's own way: o -> °, /o -> ø, 64 -> 6/4."""
    label = re.sub(r'\[.*?\]', '', label)
    label = label.replace('/o', 'ø')
    label = re.sub(r'(?<=[iv])o', '°', label)
    label = re.sub(r'64\b', '6/4', label)
    return re.sub(r'^b(?=[IVN])', '♭', label)


def onsets(voices):
    times = set()
    for voice in voices:
        now = 0
        for token in voice:
            if token[0] != 'r':
                times.add(now)
            now += int(re.search(r'\.(\d+)', token)[1])
    return sorted(times)


def chords(number, metre, starts, total, voices):
    beats, unit = map(int, metre.split('/'))
    beat = UNITS // unit
    text = text_of(ROMAN % number)
    title = re.search(r'BWV:?[ \t]*(\S.*)', text)
    first = min(starts.values())
    if 0 not in starts and first > 0:
        starts = {**starts, 0: first - beats * beat}
    times = onsets(voices)
    found, key = {}, None
    for line in text.splitlines():
        m = re.match(r'\s*m(\d+)\s+(.*)', line)  # "m6var1", another reading of the bar, is left out
        if not m:
            continue
        if number in PLACES:
            bars = [(from_beat + (int(m[1]) - low) * step) * beat for low, high, from_beat, step in PLACES[number] if low <= int(m[1]) <= high]
        elif int(m[1]) in starts:
            bars = [starts[int(m[1])]]
        else:
            print(number, 'no bar', m[1], file=sys.stderr)
            continue
        at = 1.0
        for word in m[2].split():
            if re.fullmatch(r'b\d[\d.]*', word):
                at = float(word[1:])
            elif re.fullmatch(r'[A-Ga-g][#b]*:', word):
                key = word
            elif word[0] not in '|:' and re.match(r'b?(?:[ivIV]+|N|It|Fr|Ger)', word):
                for bar in bars:
                    time = bar + round((at - 1) * beat / (2 if number in HALVED else 1))
                    near = min(times, key=lambda t: abs(t - time))
                    if near != time and abs(near - time) < beat / 3 and round(at * 4) != at * 4:
                        time = near  # "b2.66": no chorale has triplets
                    if not 0 <= time < total:
                        print(number, 'outside', line, file=sys.stderr)
                        continue
                    found.setdefault(time, []).append((key, tidy(word)))
            elif word[0] not in '|:':
                print(number, 'word', word, file=sys.stderr)
    for at, text_added in ADDED.get(number, []):
        added_key, numeral = text_added.split(':')
        found[at * beat] = [(added_key + ':', numeral)]
    written, key = [], None
    for time in sorted(found):
        names = []
        for home, numeral in list(dict.fromkeys(found[time]))[-2:]:
            names.append((home if home != key else '') + numeral)
            key = home
        written.append(f"{time}={'&'.join(names)}")
    return ' '.join(written), title and title[1].replace('BWV', '').strip()


def main():
    result = []
    for number in range(1, 372):
        try:
            made, starts, total, voices = chorale(number)
        except (OSError, TypeError, ValueError, KeyError, AssertionError) as error:
            print(number, 'left out:', repr(error), file=sys.stderr)
            continue
        if not any(voices):
            print(number, 'is empty', file=sys.stderr)
            continue
        made['chords'], bwv = chords(number, made['metre'], starts, total, voices)
        made['bwv'] = BWV.get(number) or made.get('bwv') or bwv or ''
        made['title'] = TITLES.get(number, made['title'])
        result.append(made)
    with open(OUT, 'w', encoding='utf-8', newline='\n') as file:
        file.write('[\n' + ',\n'.join(json.dumps(item, ensure_ascii=False, separators=(',', ':')) for item in result) + '\n]\n')
    print(len(result), 'chorales written')


main()
