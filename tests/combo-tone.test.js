import test from "node:test";
import assert from "node:assert/strict";
import { comboRow, tonedRow } from "../data/combos.js";
import { toneHint } from "../js/combo.js";

test("相同調號依子音類別顯示實際讀音", () => {
  for (const c of ["ม", "ย", "ช", "ซ"]) {
    assert.match(toneHint(tonedRow(c, "่")[0]), /低字音，加 ◌่ 念二聲 ˋ/);
    assert.match(toneHint(tonedRow(c, "้")[0]), /低字音，加 ◌้ 念三聲 ~/);
  }
  assert.match(toneHint(tonedRow("ส", "่")[0]), /高字音，加 ◌่ 念一聲 ˇ/);
  assert.match(toneHint(tonedRow("ก", "๋")[0]), /中字音，加 ◌๋ 念四聲 ˊ/);
});

test("無調號顯示當前練習範圍，遮拼音時不提示答案或口訣", () => {
  assert.match(toneHint(comboRow("ฐ")[0]), /高字音，還沒練加調號。無調號，活音找高，死音找低/);  // 2026-12-15 起低字音都能加調號
  assert.equal(toneHint(tonedRow("ซ", "่")[0], true), "ซ 是低字音，可練 ◌่ ◌้。");
  assert.equal(toneHint(comboRow("ก")[0], true), "ก 是中字音，可練 ◌่ ◌้ ◌๊ ◌๋。");
});
