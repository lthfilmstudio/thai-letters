import test from "node:test";
import assert from "node:assert/strict";
import { ALL, cellAt, layout, pick, quickCells, starred } from "../js/combo.js";
import { BOARD, groupName, isDead, tonePair, toneReason, wordExamples } from "../js/word-tones.js";
import { WORDS } from "../data/words.js";
import { CLASS_WORDS } from "../data/class-words.js";
import { COMBO_CONSONANTS, COMBO_VOWELS, comboRow, finalRow, tonedRow } from "../data/combos.js";

const START = { c: "ก", v: ALL, f: "", m: "" };
const syls = s => layout(s).rows.flatMap(r => r.cells).map(x => x.syl);

test("只有母音選全部時，內容跟原本的拼字盤一樣", () => {
  assert.deepEqual(syls(START), comboRow("ก").map(x => x.syl));
  assert.deepEqual(syls({ ...START, m: "๋" }), tonedRow("ก", "๋").map(x => x.syl));
  assert.deepEqual(syls({ ...START, c: "ข", f: "น", m: "่" }), finalRow("ข", "น", "่").map(x => x.syl));
});

test("這張表快讀保留調號、尾音與畫面順序", () => {
  const practice = s => quickCells(layout(s)).map(x => x.syl);
  const marked = practice({ ...START, m: "่" });
  assert.equal(marked.length, 16);
  assert.equal(marked[0], "ก่า");
  assert.deepEqual(marked, tonedRow("ก", "่").map(x => x.syl));
  assert.deepEqual(practice({ ...START, f: "น", m: "่" }), finalRow("ก", "น", "่").map(x => x.syl));
  assert.deepEqual(practice({ ...START, v: "◌ิ", f: ALL }), ["กิ", "กิน"]);
  assert.deepEqual(practice({ c: "ป", v: "◌ะ", f: "น", m: ALL }), ["ปัน", "ปั่น", "ปั้น", "ปั๊น", "ปั๋น"]);
});

test("單格快讀使用原本的音節資料，空表不出題", () => {
  assert.deepEqual(quickCells(layout({ c: "ป", v: "◌ะ", f: "น", m: "่" })), [BOARD.get("ปั่น")]);
  assert.deepEqual(quickCells(layout({ ...START, v: "ไ◌", f: "น" })), []);
});

test("怎麼點都不會超過兩列全部，子音母音不會同時全部，剛點的一定算數", () => {
  const values = { c: [ALL, "ก", "ข", "ฐ", "ม"], v: [ALL, "◌ิ", "ไ◌"], f: [ALL, "", "น"], m: [ALL, "", "่", "๊"] };
  let s = START, n = 0;
  const seen = new Set(), todo = [START];
  while (todo.length) {
    s = todo.pop();
    const key = JSON.stringify(s);
    if (seen.has(key)) continue;
    seen.add(key);
    assert.ok(starred(s).length <= 2 && !(s.c === ALL && s.v === ALL), key);
    const { rows } = layout(s);
    for (const cell of rows.flatMap(r => r.cells)) {
      n++;
      assert.ok(cell.blocked || BOARD.get(cell.syl) === cell, key);
    }
    for (const axis in values) for (const value of values[axis]) {
      const next = pick(s, axis, value);
      if (axis !== "m") assert.equal(next[axis], value);
      todo.push(next);
    }
  }
  assert.ok(seen.size > 100 && n > 1000);
});

test("兩列全部：尾音 × 調號、子音 × 調號", () => {
  const a = layout({ c: "ต", v: "◌ิ", f: ALL, m: ALL });
  assert.deepEqual(a.rows.map(r => r.cells.map(x => x.syl || x.blocked)), [
    ["ติ", "還沒教", "還沒教", "還沒教", "還沒教"], ["ติน", "ติ่น", "ติ้น", "ติ๊น", "ติ๋น"]]);
  assert.deepEqual(quickCells(a).map(x => x.syl), ["ติ", "ติน", "ติ่น", "ติ้น", "ติ๊น", "ติ๋น"]);
  const b = layout({ c: ALL, v: "◌า", f: "", m: ALL });
  assert.deepEqual(quickCells(b).filter(x => x.c === "ข").map(x => x.syl), ["ขา", "ข่า", "ข้า"]);
  assert.equal(b.rows.length, COMBO_CONSONANTS.length);
  assert.deepEqual([...new Set(b.rows.map(r => r.group))], ["中字音", "高字音", "低字音"]);
  const tones = c => b.rows.find(r => r.key === c).cells.map(x => x.blocked || x.tone);
  assert.deepEqual(tones("ก"), ["", "ˇ", "ˋ", "~", "ˊ"]);
  assert.deepEqual(tones("ข"), ["ˊ", "ˇ", "ˋ", "不能加", "不能加"]);
  assert.deepEqual(tones("ม"), ["", "ˋ", "~", "不能加", "不能加"]);
});

test("空格分清楚：不能加、還沒教", () => {
  assert.equal(cellAt("ก", "ไ◌", "น", "").blocked, "不能加");
  assert.equal(cellAt("ข", "◌า", "", "๊").blocked, "不能加");
  assert.equal(cellAt("ฐ", "◌า", "", "่").blocked, "還沒教");
  assert.equal(cellAt("ก", "◌ัว", "น", "").blocked, "還沒教");
  assert.equal(layout({ c: "ก", v: ALL, f: ALL, m: "" }).rows.length, COMBO_VOWELS.length);
});

test("整個拼字盤每一格都講得出理由和對照", () => {
  for (const b of BOARD.values()) assert.doesNotMatch(toneReason(b) + tonePair(b), /undefined|null/, b.syl);
});

test("單字範例都是學過的字：有用到這個音節就列它，沒有才列同規則、同聲調的", () => {
  const learned = new Set([...WORDS, ...CLASS_WORDS].map(w => w.th));
  const used = new Set([...WORDS, ...CLASS_WORDS].flatMap(w => w.syllables));
  for (const b of BOARD.values()) {
    const { same, items } = wordExamples(b);
    assert.equal(same, used.has(b.syl), b.syl);
    assert.ok(items.length <= 3 && new Set(items.map(i => i.word.th)).size === items.length, b.syl);
    for (const { word, syl } of items) {
      const x = BOARD.get(syl);
      assert.ok(learned.has(word.th) && word.syllables.includes(syl), word.th);
      if (same) assert.equal(syl, b.syl);
      else assert.deepEqual([groupName(x.c), x.mark, x.final, x.tone, b.mark ? 0 : isDead(x)], [groupName(b.c), b.mark, b.final, b.tone, b.mark ? 0 : isDead(b)], b.syl + " ~ " + syl);
    }
  }
});
