import test from "node:test";
import assert from "node:assert/strict";
import { allFinalCombos, finalRow } from "../data/combos.js";
import { BOARD, comparison, toneExplanation } from "../js/word-tones.js";
import { toneHint } from "../js/combo.js";
import { WORDS } from "../data/words.js";
import { CLASS_WORDS } from "../data/class-words.js";
import { emptyState, buildRound } from "../js/today-logic.js";

// 老師 12/22 投影片三張規則表：清尾音時，每種子音類別＋調號念哪一聲（長短母音同一列）
const RULES = {
  mid: { "": "", "่": "ˇ", "้": "ˋ", "๊": "~", "๋": "ˊ" },
  high: { "": "ˊ", "่": "ˇ", "้": "ˋ" },
  low: { "": "", "่": "ˋ", "้": "~" }
};
const HIGH = "ขฉฐถผฝสศษห", LOW = "งชซทนพฟมยรลวค";

test("每一格尾音的聲調都照老師的規則表", () => {
  for (const x of allFinalCombos()) {
    const rule = RULES[HIGH.includes(x.c) ? "high" : LOW.includes(x.c) ? "low" : "mid"];
    assert.ok((x.mark || "") in rule, x.syl);
    assert.equal(x.tone, rule[x.mark || ""], x.syl);
    assert.ok(x.roma.endsWith("n" + x.tone), x.syl + " " + x.roma);
  }
});

test("課本與投影片上的例字：拼法、拼音", () => {
  for (const [syl, roma] of [["กัน", "gan"], ["ดั้น", "ḍanˋ"], ["จั่น", "janˇ"], ["ติ้น", "dinˋ"], ["กิน", "gin"], ["จาน", "jān"],
    ["ปั่น", "banˇ"], ["ตุ๋น", "dunˊ"], ["ปีน", "bīn"], ["แขน", "kɛ̄nˊ"], ["เพื่อน", "pɯ̄anˋ"], ["ร้อน", "rɔ̄n~"]]) {
    assert.equal(BOARD.get(syl)?.roma, roma, syl);
  }
});

test("短母音加清尾音變活音節，聲調跟著變", () => {
  assert.deepEqual([BOARD.get("ติ").tone, BOARD.get("ติน").tone], ["ˇ", ""]);
  assert.deepEqual([BOARD.get("ขะ").tone, BOARD.get("ขัน").tone], ["ˇ", "ˊ"]);
  assert.deepEqual([BOARD.get("นะ").tone, BOARD.get("นัน").tone], ["~", ""]);
  assert.deepEqual(comparison(BOARD.get("กัน")).map(x => x.syl), ["กัน", "กะ"]);
  assert.match(toneExplanation(BOARD.get("กัน")), /短母音＋清尾音 <span lang="th">น<\/span>（活音節）.*平聲[\s\S]*拿掉尾音聽聽/);
  assert.match(toneExplanation(BOARD.get("จาน")), /長母音＋清尾音 <span lang="th">น<\/span>（活音節）/);
  assert.match(toneHint(finalRow("ข", "น")[0]), /高字音，加清尾音 น 念四聲 ˊ/);
});

test("每個有尾音的字都有規則說明和兩個不同聲調的例音", () => {
  for (const syl of new Set([...WORDS, ...CLASS_WORDS].flatMap(w => w.syllables).filter(s => BOARD.get(s).final))) {
    const [a, b] = comparison(BOARD.get(syl));
    assert.equal(a.tone, BOARD.get(syl).tone, syl);
    assert.notEqual(a.tone, b.tone, syl);
    assert.doesNotMatch(toneExplanation(BOARD.get(syl)), /undefined|null/, syl);
  }
});

test("聽單字選字換子音時，尾音留著", () => {
  let n = 0;
  for (let i = 0; i < 400; i++) {
    for (const q of buildRound(emptyState(), "2026-12-22").filter(q => q.type === "pick")) {
      const word = WORDS.find(w => w.th === q.item.syl);
      if (q.kind !== "c" || !word.syllables.some(s => BOARD.get(s).final)) continue;
      n++;
      for (const o of q.options.filter(o => o !== q.item)) {
        const diff = [...o.syl].filter((ch, i) => ch !== q.item.syl[i]).length;
        assert.ok(o.syl.length === q.item.syl.length && diff === 1, q.item.syl + " → " + o.syl);
      }
    }
  }
  assert.ok(n > 0, "有出到帶尾音的單字");
});
