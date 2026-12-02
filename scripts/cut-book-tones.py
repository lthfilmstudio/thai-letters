#!/usr/bin/env python3
"""Cut audio/book/tone/*.mp3 (mid or high consonant + tone mark) from the textbook CD 拼音練習 tracks.

2026-11-17 class (聲調), extended 2026-11-24: the tone tables of Lessons 1-7 read every row as five clips in tone
order 平 ่ ้ ๊ ๋. Only the four marked clips are kept; the plain board keeps its Aom clips.
The segment numbers below were matched against the textbook pages by pitch contour
(mid, low, falling, high, rising in each run of five). Not in git (copyright).
Usage: python3 scripts/cut-book-tones.py
"""
import re, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'audio' / '課本音檔', ROOT / 'audio' / 'book' / 'tone'
MARKS = '่้๊๋'  # ่ ้ ๊ ๋
# track: (expected segment count, [(first segment of the row, consonant, vowel template)])
ROWS = {
    '004': (33, [(3, 'ก', 'ไ◌'), (10, 'ก', '◌า')]),
    '006': (25, [(4, 'ต', 'เ◌า'), (9, 'ต', 'ไ◌'), (14, 'ก', 'เ◌า'), (20, 'ต', '◌า')]),
    '011': (85, [(27, 'จ', 'ไ◌'), (32, 'จ', 'เ◌า'), (40, 'จ', '◌า'), (45, 'จ', '◌ี'), (50, 'ต', '◌ี'), (55, 'ก', '◌ี')]),
    '014': (81, [(5, 'ป', '◌ำ'), (10, 'ป', 'ไ◌'), (15, 'ป', 'เ◌า'), (23, 'ป', '◌า'), (28, 'ป', '◌ี'),
                 (36, 'ก', '◌ำ'), (41, 'จ', '◌ำ'), (46, 'ต', '◌ำ')]),
    '018': (90, [(5, 'อ', 'ไ◌'), (10, 'อ', 'เ◌า'), (15, 'อ', '◌ำ'), (27, 'อ', '◌า'), (32, 'อ', '◌ี'),
                 (37, 'อ', '◌อ'), (42, 'จ', '◌อ'), (47, 'ก', '◌อ'), (52, 'ต', '◌อ'), (57, 'ป', '◌อ')]),
    # 2026-11-24 class: Lesson 6 บ (021), ด then เ◌ for ก อ บ ป ต จ (025), โ◌ for ก จ ด ต บ ป อ (036).
    # The book reads ใบ for บ and ได for ด; data/combos.js shares the ไ◌ / ใ◌ clip the same way.
    '021': (93, [(5, 'บ', 'ใ◌'), (10, 'บ', 'เ◌า'), (15, 'บ', '◌ำ'), (24, 'บ', '◌า'), (29, 'บ', '◌ี'), (34, 'บ', '◌อ')]),
    '025': (75, [(6, 'ด', 'ไ◌'), (11, 'ด', 'เ◌า'), (16, 'ด', '◌ำ'), (22, 'ด', 'เ◌'), (27, 'ด', '◌า'), (32, 'ด', '◌ี'),
                 (37, 'ด', '◌อ'), (45, 'ก', 'เ◌'), (50, 'อ', 'เ◌'), (55, 'บ', 'เ◌'), (60, 'ป', 'เ◌'), (65, 'ต', 'เ◌'),
                 (70, 'จ', 'เ◌')]),
    '036': (81, [(46, 'ก', 'โ◌'), (51, 'จ', 'โ◌'), (56, 'ด', 'โ◌'), (61, 'ต', 'โ◌'), (66, 'บ', 'โ◌'), (71, 'ป', 'โ◌'),
                 (76, 'อ', 'โ◌')]),
}
# 2026-12-01 class: high consonants take only ่ and ้. The rows below give the segment of the ่ clip; ้ is the next one.
# Lesson 9 ข (first half of 036) reads ่ ้ then plain; segments 5-8 are ขะ ขิ เขะ โขะ, 18 is a lone clip between the
# ไ เา ำ rows and the long-vowel rows (not a triplet; skipped). Lessons 10-13 (041 ฝ, 045 ถ, 049 ฉ, 052 ห) read
# table 1 (ไ ำ เา) as plain ่ ้, then table 2 rows as short-vowel, plain ่ ้ (row order as printed, matched by the
# 2026-12-01 class video of the pages and by pitch: rising, low, falling).
HIGH_ROWS = {
    '036': (81, [(9, 'ข', 'ไ◌'), (12, 'ข', 'เ◌า'), (15, 'ข', '◌ำ'), (19, 'ข', 'เ◌'), (22, 'ข', '◌า'), (25, 'ข', '◌ี'),
                 (28, 'ข', '◌อ'), (31, 'ข', 'โ◌')]),
    '041': (40, [(5, 'ฝ', 'ไ◌'), (8, 'ฝ', '◌ำ'), (11, 'ฝ', 'เ◌า'), (18, 'ฝ', '◌า'), (22, 'ฝ', '◌ี'), (26, 'ฝ', 'เ◌'),
                 (30, 'ฝ', 'แ◌'), (34, 'ฝ', '◌อ'), (38, 'ฝ', 'โ◌')]),
    '045': (44, [(5, 'ถ', 'ไ◌'), (8, 'ถ', '◌ำ'), (11, 'ถ', 'เ◌า'), (18, 'ถ', '◌า'), (22, 'ถ', '◌ี'), (26, 'ถ', 'เ◌'),
                 (30, 'ถ', 'แ◌'), (34, 'ถ', '◌อ'), (38, 'ถ', 'โ◌'), (42, 'ถ', '◌ู')]),
    '049': (114, [(5, 'ฉ', 'ไ◌'), (8, 'ฉ', '◌ำ'), (11, 'ฉ', 'เ◌า'), (18, 'ฉ', '◌า'), (22, 'ฉ', '◌ี'), (26, 'ฉ', 'เ◌'),
                  (30, 'ฉ', 'แ◌'), (34, 'ฉ', '◌อ'), (38, 'ฉ', 'โ◌'), (42, 'ฉ', '◌ู')]),
    '052': (43, [(5, 'ห', 'ไ◌'), (8, 'ห', '◌ำ'), (11, 'ห', 'เ◌า'), (17, 'ห', '◌า'), (21, 'ห', '◌ู'), (25, 'ห', 'เ◌'),
                 (29, 'ห', 'เ◌อ'), (33, 'ห', '◌อ'), (37, 'ห', 'แ◌'), (41, 'ห', 'โ◌')]),
}


def toned(c, v, mark):
    """Same rule as data/combos.js toned(): the mark sits after the consonant and any vowel above/below it."""
    syl = v.replace('◌', c)
    i = syl.index(c) + 1
    while i < len(syl) and ('ั' == syl[i] or 'ิ' <= syl[i] <= 'ฺ'):
        i += 1
    return syl[:i] + mark + syl[i:]


def segments(path):
    err = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(path), '-af', 'silencedetect=noise=-35dB:d=0.3',
                          '-f', 'null', '-'], capture_output=True, text=True).stderr
    starts = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', err)]
    ends = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', err)]
    h, m, s = re.search(r'Duration: (\d+):(\d+):([\d.]+)', err).groups()
    dur = int(h) * 3600 + int(m) * 60 + float(s)
    return [(a, b) for a, b in zip([0.0] + ends, starts + [dur]) if b - a > 0.12]


def cut(path, a, b, out):
    a, b = max(0, a - 0.06), b + 0.12
    subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-ss', f'{a:.3f}', '-to', f'{b:.3f}', '-i', str(path),
                    '-af', f'afade=t=in:d=0.01,afade=t=out:st={b - a - 0.03:.3f}:d=0.03', '-ac', '1', '-b:a', '96k', str(out)], check=True)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    done = set()
    for track, (count, rows) in ROWS.items():
        segs = segments(SRC / f'{track}.mp3')
        assert len(segs) == count, f'{track}: {len(segs)} segments, expected {count}'
        for first, c, v in rows:
            for k, mark in enumerate(MARKS, start=1):
                a, b = segs[first + k]
                cut(SRC / f'{track}.mp3', a, b, OUT / f'{toned(c, v, mark)}.mp3')
                done.add(toned(c, v, mark))
    for track, (count, rows) in HIGH_ROWS.items():
        segs = segments(SRC / f'{track}.mp3')
        assert len(segs) == count, f'{track}: {len(segs)} segments, expected {count}'
        for low, c, v in rows:
            for k, mark in enumerate('่้'):
                a, b = segs[low + k]
                cut(SRC / f'{track}.mp3', a, b, OUT / f'{toned(c, v, mark)}.mp3')
                done.add(toned(c, v, mark))
    print(f'{len(done)} toned clips -> {OUT}')


if __name__ == '__main__':
    main()
