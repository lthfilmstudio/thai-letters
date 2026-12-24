import { allBoard, COMBO_CONSONANTS, COMBO_VOWELS, TONE_MARKS } from "../data/combos.js";
import { WORDS } from "../data/words.js";
import { CLASS_WORDS } from "../data/class-words.js";

export const BOARD = new Map(allBoard().map(x => [x.syl, x]));
export const labels = new Map([["", "平聲"], ...TONE_MARKS.map(t => [t.sign, t.label + " " + t.sign])]);
const consonants = new Map(COMBO_CONSONANTS.map(c => [c.c, c]));
const short = new Set(COMBO_VOWELS.filter(v => v.dead).map(v => v.v));

export function groupName(c) {
  const con = consonants.get(c);
  return con.low ? "低字音" : con.high ? "高字音" : "中字音";
}

export function mnemonic(mark) {
  if (!mark) return "無調號，活音找高，死音找低。";
  if (mark === "๊" || mark === "๋") return "中字音，三、四照號念。";
  return "有 ◌่、◌้，中高照號，低加一。";
}

// 只套用在教材純文字；泰文母音和聲調符號需連著字母或虛線圓顯示。
export function inlineThai(text) {
  return text.replace(/[◌ก-๎]+/g, '<span class="thai-inline" lang="th">$&</span>');
}

// 短母音沒有尾音才是死音節；加了清尾音就變活音節（2026-12-22 課）
export const isDead = b => short.has(b.v) && !b.final;

function rule(b) {
  const { c, v, mark, final } = b;
  const group = groupName(c);
  if (mark) return `${group}＋<span class="tone-symbol">◌${mark}</span>`;
  const type = final ? `${short.has(v) ? "短母音" : "長母音"}＋清尾音 <span lang="th">${final}</span>（活音節）`
    : isDead(b) ? "短母音（死音節）"
    : ["ไ◌", "ใ◌", "เ◌า", "◌ำ"].includes(v) ? "活音節" : "長母音（活音節）";
  return group + "＋" + type + "，無調號";
}

// 只用課本格或有整詞錄音的單音節字，不從多音節詞臆造音檔。
const clips = new Map([...BOARD.values()].filter(b => b.audio).map(b => [b.syl, b.audio]));
for (const w of WORDS) {
  if (w.syllables.length === 1 && w.th === w.syllables[0] && !clips.has(w.th))
    clips.set(w.th, w.audio || "aom/" + w.th + ".mp3");
}
for (const w of CLASS_WORDS) {
  if (w.syllables.length === 1 && BOARD.get(w.th).final && !clips.has(w.th)) clips.set(w.th, "aom/" + w.th + ".mp3");
}
const recorded = [...clips.keys()].map(s => BOARD.get(s));

const isShortLive = b => b.final && !b.mark && short.has(b.v);

export function comparison(b) {
  if (b.final && clips.has(b.syl)) {
    // 短母音沒有調號：拿掉尾音聲調就變，最值得對著聽；其他的換調號聽
    const bare = isShortLive(b) && recorded.find(x => !x.final && x.c === b.c && x.v === b.v && !x.mark);
    const other = bare || recorded.find(x => x.final === b.final && x.c === b.c && x.v === b.v && x.tone !== b.tone);
    if (other) return [b, other];
  }
  // 三、四調號只有中字音，固定聲母和母音改聽另一個調號。
  const changeMark = b.mark === "๊" || b.mark === "๋";
  const plain = b.final ? [] : recorded.filter(x => !x.final);
  const other = plain.find(x => x.v === b.v && x.tone !== b.tone &&
    (changeMark ? x.c === b.c && x.mark === (b.mark === "๊" ? "๋" : "๊")
      : x.mark === b.mark && consonants.get(x.c).roma === consonants.get(b.c).roma))
    || plain.find(x => !changeMark && x.v === b.v && x.tone !== b.tone && x.mark === b.mark);
  if (clips.has(b.syl) && other) return [b, other];
  // 缺錄音時，明確標示為另一組例子，保留本題的判調條件。
  const examples = { "่": ["ไก่", "ไข่", "ไม่"], "้": ["ป้า", "ผ้า", "ช้า"], "๊": ["ก๊า", "ก๋า"], "๋": ["ก๋า", "ก๊า"] };
  const row = examples[b.mark] || (isDead(b) ? ["กะ", "เหาะ", "นะ"] : ["กา", "ขา", "มา"]);
  const choices = row.map(s => BOARD.get(s));
  return [choices.find(x => groupName(x.c) === groupName(b.c)), choices.find(x => x.tone !== b.tone)];
}

// 為什麼念這一聲：子音類別＋母音長短＋尾音＋調號 → 聲調，再加口訣
export function toneReason(b) {
  return `<div><span lang="th">${b.syl}</span>　${rule(b)} → <strong>${labels.get(b.tone)}</strong></div>
    <p>${inlineThai(mnemonic(b.mark))}${consonants.get(b.c).low && b.mark ? "加一指聲調編號。" : ""}${isShortLive(b) ? "短母音加清尾音，變活音。" : ""}</p>`;
}

export function toneExplanation(b) {
  return `<section class="word-tones tone-step">
    ${toneReason(b)}
    ${tonePair(b)}
  </section>`;
}

export function tonePair(b) {
  const pair = comparison(b);
  const title = pair[0] !== b ? "同規則例音" : b.final && !pair[1].final ? "拿掉尾音聽聽" : pair[0].mark !== pair[1].mark ? "換調號聽聽" : "換子音聽聽";
  return `<div class="tone-listen">${title}</div>
    <div class="tone-pair">${pair.map(x => `<button type="button" data-tone-clip="${clips.get(x.syl)}">
      <span lang="th">${x.syl}</span><span>${groupName(x.c)} · ${labels.get(x.tone)}</span>
    </button>`).join("")}</div>
    <span role="status"></span>`;
}

// 學過的單字（單字頁＋會話課）：音節 → 用到它的字，短的先出
const LEARNED = [...new Map([...CLASS_WORDS, ...WORDS].map(w => [w.th, w])).values()].sort((a, b) => a.syllables.length - b.syllables.length);
const USES = new Map();
for (const w of LEARNED) for (const s of new Set(w.syllables)) USES.set(s, [...(USES.get(s) || []), w]);
const ruleKey = b => [groupName(b.c), b.mark || (isDead(b) ? "死" : "活"), b.final || ""].join("|");

// 這一格的單字範例；沒有學過的字用到這個音節，就找判調規則一樣的（同母音優先）
export function wordExamples(b, max = 3) {
  const exact = USES.get(b.syl);
  if (exact) return { same: true, items: exact.slice(0, max).map(word => ({ word, syl: b.syl })) };
  const like = [...USES.keys()].map(s => BOARD.get(s)).filter(x => ruleKey(x) === ruleKey(b));
  const items = [];
  for (const x of [...like.filter(x => x.v === b.v), ...like.filter(x => x.v !== b.v)]) {
    const word = USES.get(x.syl)[0];
    if (items.length < max && !items.some(i => i.word === word)) items.push({ word, syl: x.syl });
  }
  return { same: false, items };
}

export function wordTones(syllables) {
  const parts = syllables.map(s => BOARD.get(s));
  const tones = parts.map(b => labels.get(b.tone));
  const details = document.createElement("details");
  details.className = "word-tones";
  details.innerHTML = `<summary>聲調規則 <strong>${tones.join(" · ")}</strong></summary>`;
  // 400 張卡只在首次展開時建立比較按鈕。
  details.ontoggle = () => {
    if (!details.open) return;
    details.insertAdjacentHTML("beforeend", parts.map(toneExplanation).join(""));
    details.ontoggle = null;
  };
  return details;
}
