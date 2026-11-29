#!/usr/bin/env python3
"""Cut audio/book/word/*.mp3 (單字 tab) from the textbook CD 例字 tracks of 《泰文字母聽說寫》.

2026-11-29: Nalin photographed the 例字 pages; the words the 拼字盤 can spell and that were not in data/words.js yet
are cut here. Every 例字 track opens with a two-reading header, then reads each word three times.
The reading numbers below were matched against the pages by hand (syllable count vs. reading length,
long sentences as anchors); the middle of the three readings is kept. Not in git (copyright).
ใต้ and เป๋า are not here: the board already plays them from the book's tone tables.
Usage: python3 scripts/cut-book-words.py
"""
import re, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'audio' / '課本音檔', ROOT / 'audio' / 'book' / 'word'
# (track, expected reading count, reading index, word)
CLIPS = [
    ('012', 51, 36, 'ติ'), ('012', 51, 43, 'ไก่ตีเต่า'),
    ('015', 29, 18, 'กี่ปี'),
    ('022', 54, 27, 'ตีเบาเบา'), ('022', 54, 46, 'ใต้เก้าอี้'),
    ('028', 129, 31, 'อาดีใจ'), ('028', 129, 49, 'เอาได้'), ('028', 129, 124, 'เตะ'),
    ('047', 120, 9, 'ถู'), ('047', 120, 22, 'ปู่'),
    ('054', 101, 12, 'เจอ'), ('054', 101, 25, 'ไปหาเขา'), ('054', 101, 96, 'เถอะ'),
    ('063', 147, 3, 'เสือ'),
    ('073', 121, 3, 'มา'), ('073', 121, 6, 'ตามา'), ('073', 121, 31, 'มี'), ('073', 121, 37, 'มือ'),
    ('077', 194, 24, 'ยา'), ('077', 194, 85, 'เสียใจ'),
]


def readings(path):
    """Speech runs between silences; breaks shorter than 0.4 s (inside one word) are joined."""
    err = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(path), '-af', 'silencedetect=noise=-40dB:d=0.2',
                          '-f', 'null', '-'], capture_output=True, text=True).stderr
    starts = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', err)]
    ends = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', err)]
    h, m, s = re.search(r'Duration: (\d+):(\d+):([\d.]+)', err).groups()
    dur = int(h) * 3600 + int(m) * 60 + float(s)
    out = []
    for a, b in zip([0.0] + ends, starts + [dur]):
        if b - a <= 0.12:
            continue
        if out and a - out[-1][1] < 0.4:
            out[-1][1] = b
        else:
            out.append([a, b])
    return out


def cut(path, a, b, out):
    a, b = max(0, a - 0.06), b + 0.12
    subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-ss', f'{a:.3f}', '-to', f'{b:.3f}', '-i', str(path),
                    '-af', f'afade=t=in:d=0.01,afade=t=out:st={b - a - 0.03:.3f}:d=0.03', '-ac', '1', '-b:a', '96k', str(out)], check=True)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    cache = {}
    for track, count, i, word in CLIPS:
        if track not in cache:
            cache[track] = readings(SRC / f'{track}.mp3')
            assert len(cache[track]) == count, f'{track}: {len(cache[track])} readings, expected {count}'
        a, b = cache[track][i]
        cut(SRC / f'{track}.mp3', a, b, OUT / f'{word}.mp3')
    print(f'{len(CLIPS)} word clips -> {OUT}')


if __name__ == '__main__':
    main()
