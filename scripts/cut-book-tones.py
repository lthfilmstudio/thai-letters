#!/usr/bin/env python3
"""Cut audio/book/tone/*.mp3 (mid or high consonant + tone mark) from the textbook CD 拼音練習 tracks.

2026-11-17 class (聲調), extended 2026-11-24, 2026-12-01 (high) and 2026-12-08 (ผ ส, low ม ย ช ซ): the tone tables of Lessons 1-7 read every row as five clips in tone
order 平 ่ ้ ๊ ๋. Only the four marked clips are kept; the plain board keeps its Aom clips.
The segment numbers below were matched against the textbook pages by pitch contour
(mid, low, falling, high, rising in each run of five). Not in git (copyright).
Usage: python3 scripts/cut-book-tones.py
"""
import array, re, subprocess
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
# 2026-12-08 class: ผ (057) and ส (061) as above; low consonants ม (071), ย (075) read table 1 as plain ่ ้ and table 2
# rows as short-vowel, plain ่ ้ (low: ่ falling, ้ high). ช ซ (080, Lesson 19) read each row as ช plain ่ ้ then ซ plain ่ ้.
# Same layout as HIGH_ROWS (segment of the ่ clip), but these tracks read faster: SILENCE gives a shorter silence for the
# split, and SPLIT lists segments that still hold two syllables (cut at the quietest point of their middle 40%).
# Checked by pitch (high: rising, low, falling; low: mid, falling, high) and, for 080, by matching each group's first
# fricative against the CD's ฉ (049) and ส (061) clips (ช ซ alternate from group 3 on; 26 of 28 groups agree).
CH_SO = ['ไ◌', 'เ◌า', '◌ำ', '◌า', '◌ี', 'เ◌ีย', '◌ือ', 'เ◌ือ', '◌ู', 'เ◌', 'แ◌', '◌อ', 'โ◌', 'เ◌อ']
TABLE2 = {
    'ผ': ['◌า', '◌ี', '◌ือ', '◌ู', 'เ◌', 'แ◌', '◌อ', 'โ◌'],
    'ส': ['◌า', '◌ี', '◌ือ', '◌ู', 'เ◌', 'เ◌อ', 'แ◌', 'โ◌'],
    'ม': ['◌า', '◌ี', '◌ือ', '◌ู', 'เ◌', 'แ◌', '◌อ', 'โ◌', 'เ◌ือ', 'เ◌อ'],
    'ย': ['◌า', '◌ี', 'เ◌ีย', '◌ือ', 'เ◌ือ', '◌ู', 'เ◌', 'แ◌', '◌อ', 'โ◌', 'เ◌อ'],
}
def table_rows(c):
    return [(5, c, 'ไ◌'), (8, c, '◌ำ'), (11, c, 'เ◌า')] + [(18 + 4 * i, c, v) for i, v in enumerate(TABLE2[c])]
HIGH_ROWS.update({
    '057': (48, table_rows('ผ')),
    '061': (48, table_rows('ส')),
    '071': (56, table_rows('ม')),
    '075': (60, table_rows('ย')),
    '080': (88, [(3 * g + 5, 'ชซ'[g % 2], CH_SO[g // 2]) for g in range(28)]),
})
SILENCE = {'061': 0.15, '075': 0.15, '080': 0.15}
SPLIT = {'061': [17, 20, 23, 26, 29], '080': [5]}


def toned(c, v, mark):
    """Same rule as data/combos.js toned(): the mark sits after the consonant and any vowel above/below it."""
    syl = v.replace('◌', c)
    i = syl.index(c) + 1
    while i < len(syl) and ('ั' == syl[i] or 'ิ' <= syl[i] <= 'ฺ'):
        i += 1
    return syl[:i] + mark + syl[i:]


def segments(path, d=0.3, split=()):
    err = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(path), '-af', f'silencedetect=noise=-35dB:d={d}',
                          '-f', 'null', '-'], capture_output=True, text=True).stderr
    starts = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', err)]
    ends = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', err)]
    h, m, s = re.search(r'Duration: (\d+):(\d+):([\d.]+)', err).groups()
    dur = int(h) * 3600 + int(m) * 60 + float(s)
    segs = [(a, b) for a, b in zip([0.0] + ends, starts + [dur]) if b - a > 0.12]
    for i in sorted(split, reverse=True):
        a, b = segs[i]
        t = quietest(path, a + 0.3 * (b - a), a + 0.7 * (b - a))
        segs[i:i + 1] = [(a, t), (t, b)]
    return segs


def quietest(path, a, b):
    """Time of the lowest 20 ms RMS between a and b (for syllables read with no pause between them)."""
    raw = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-ss', f'{a:.3f}', '-to', f'{b:.3f}', '-i', str(path),
                          '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True, check=True).stdout
    x = array.array('h', raw)
    n = 320
    rms = [sum(v * v for v in x[k:k + n]) for k in range(0, len(x) - n, n // 2)]
    return a + rms.index(min(rms)) * (n // 2) / 16000 + n / 32000


def cut(path, a, b, out, tight_a=False, tight_b=False):
    a, b = (a if tight_a else max(0, a - 0.06)), (b if tight_b else b + 0.12)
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
        split = SPLIT.get(track, [])
        segs = segments(SRC / f'{track}.mp3', SILENCE.get(track, 0.3), split)
        assert len(segs) == count, f'{track}: {len(segs)} segments, expected {count}'
        # segment indices (after splitting) whose start / end is a split point, so padding would bleed into the neighbour
        shifted = [i + k for k, i in enumerate(sorted(split))]
        for low, c, v in rows:
            for k, mark in enumerate('่้'):
                j = low + k
                a, b = segs[j]
                cut(SRC / f'{track}.mp3', a, b, OUT / f'{toned(c, v, mark)}.mp3',
                    tight_a=(j - 1) in shifted, tight_b=j in shifted)
                done.add(toned(c, v, mark))
    print(f'{len(done)} toned clips -> {OUT}')


if __name__ == '__main__':
    main()
