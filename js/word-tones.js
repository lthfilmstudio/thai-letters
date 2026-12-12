import { allBoard, COMBO_CONSONANTS, COMBO_VOWELS, TONE_MARKS } from "../data/combos.js";

export const BOARD = new Map(allBoard().map(x => [x.syl, x]));
const labels = new Map(TONE_MARKS.map(t => [t.sign, t.label + " " + t.sign]));
labels.set("", "平聲");

function rule({ c, v, mark }) {
  const con = COMBO_CONSONANTS.find(x => x.c === c);
  const group = con.low ? "低字音" : con.high ? "高字音" : "中字音";
  if (mark) return `${group}＋<span lang="th">◌${mark}</span>`;
  const dead = COMBO_VOWELS.find(x => x.v === v).dead;
  const type = dead ? "短母音（死音節）"
    : ["ไ◌", "ใ◌", "เ◌า", "◌ำ"].includes(v) ? "活音節" : "長母音";
  return group + "＋" + type + "，無調號";
}

export function wordTones(syllables) {
  const parts = syllables.map(s => BOARD.get(s));
  const tones = parts.map(b => labels.get(b.tone));
  return `<details class="word-tones">
    <summary>聲調規則 <strong>${tones.join(" · ")}</strong></summary>
    ${parts.map((b, i) => `<div><span lang="th">${b.syl}</span> ${rule(b)} → <strong>${tones[i]}</strong></div>`).join("")}
  </details>`;
}
