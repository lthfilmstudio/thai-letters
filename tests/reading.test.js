import test from "node:test";
import assert from "node:assert/strict";
import { BOARD, labels } from "../js/word-tones.js";
import { WORDS } from "../data/words.js";
import { partsText, spellingSteps, spellingHint, contrasts, readingReview, showHint } from "../js/reading.js";
import { startQuick } from "../js/quick.js";
import { quickCells, layout } from "../js/combo.js";

test("拆字保留前置、上下母音和調號，尾音先變形再加調號", () => {
  assert.deepEqual(spellingSteps(BOARD.get("แฟ")), [["ฟ", "แ◌", "แฟ"]]);
  assert.deepEqual(spellingSteps(BOARD.get("ปั่น")), [
    ["ป", "◌ะ", "ปะ"], ["ปะ", "น", "ปัน"], ["ปัน", "◌่", "ปั่น"]
  ]);
  const visibleText = html => html.replace(/<[^>]*>/g, "");
  const marked = spellingHint(BOARD.get("ปั่น"));
  assert.match(visibleText(marked), /◌ะ 改寫成 ◌ั，仍是短音/);
  assert.match(visibleText(spellingHint(BOARD.get("กิน"))), /◌ิ 的寫法不變/);
  for (const s of ["น", "◌ะ", "◌ั", "◌่", "◌้"]) {
    assert.ok(marked.includes(`<span class="thai-inline" lang="th">${s}</span>`));
  }
  assert.equal(partsText(BOARD.get("ก่า")), "ก ＋ ◌า ＋ ◌่");
  for (const b of BOARD.values()) {
    const steps = spellingSteps(b);
    assert.equal(steps.at(-1)[2], b.syl);
    assert.equal(steps.length, 1 + Number(!!b.final) + Number(!!b.mark));
    assert.doesNotMatch(spellingHint(b), /data-tone-clip|undefined|quick-roma|quick-zh/);
    if (b.mark) assert.ok(partsText(b).endsWith("◌" + b.mark));
  }
});

test("揭答對照每次只換一項，沒有課本音檔的格子不出現播放鍵", () => {
  const rows = s => contrasts(BOARD.get(s)).map(r => r.cells.map(x => x.syl));
  assert.deepEqual(rows("ปั่น"), [["ปัน", "ปั่น", "ปั้น", "ปั๊น", "ปั๋น"]]);
  assert.deepEqual(rows("กิ"), [["กิ", "กิน"]]);
  assert.deepEqual(rows("กะ"), [["กะ", "กัน"]]);
  assert.deepEqual(rows("ฝ้า").at(-1), ["ฝ้า", "ฟ้า"]);
  assert.deepEqual(rows("ฝ้า").at(-1).map(s => labels.get(BOARD.get(s).tone)), ["二聲 ˋ", "三聲 ~"]);
  for (const b of BOARD.values()) {
    const rows = contrasts(b);
    for (const { cells } of rows) {
      assert.ok(cells.includes(b));
      assert.equal(new Set(cells).size, cells.length);
      for (const cell of cells) {
        assert.equal(cell.v, b.v);
        assert.equal(["c", "final", "mark"].filter(k => cell[k] !== b[k]).length, cell === b ? 0 : 1);
      }
    }
    const review = readingReview([b.syl]);
    const grid = review.split('class="reading-extra"')[0];
    const clips = [...grid.matchAll(/data-tone-clip="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(clips, rows.flatMap(r => r.cells.map(x => x.audio).filter(Boolean)));
    assert.ok((review.match(/data-tone-clip=/g) || []).length >= 2);
    assert.doesNotMatch(review, /undefined/);
  }
  assert.match(readingReview(["เหาะ"]), /補充聽辨.*[\s\S]*เหาะ[\s\S]*เงาะ/);
  assert.doesNotMatch(readingReview(["ปั่น"]), /補充聽辨/);
  assert.equal(readingReview(["กา", "แฟ", "ปั่น"]).match(/判調與對照/g).length, 3);
});

// 小型畫面替身，只記錄快讀建立的內容、按鈕事件及副作用。
function element() {
  const children = new Map();
  return {
    style: { setProperty() {} }, focus() {}, getBoundingClientRect: () => ({ top: 0 }),
    set innerHTML(html) { this.html = html; children.clear(); },
    insertAdjacentHTML(_, html) { this.html += html; },
    querySelector(key) {
      if (!children.has(key)) children.set(key, element());
      return children.get(key);
    },
    querySelectorAll(key) {
      if (!children.has(key)) children.set(key, [...this.html.matchAll(/aria-pressed="false"|data-rate="(\w+)"/g)]
        .map(m => ({ dataset: { rate: m[1] }, pressed: "false", getAttribute() { return this.pressed; },
          setAttribute(_, value) { this.pressed = value; } })));
      return children.get(key);
    }
  };
}

test("所有詞按教材分段，切換或收起時只拆指定的一段", () => {
  for (const word of WORDS) {
    assert.equal(word.syllables.join(""), word.th);
    const answer = element();
    showHint(answer, { word });
    if (word.syllables.length === 1) continue;
    assert.doesNotMatch(answer.html, /tone-step|quick-roma|quick-zh|data-tone-clip/);
    const buttons = answer.querySelectorAll(".reading-parts button");
    const detail = answer.querySelector(".reading-detail");
    assert.equal(buttons.length, word.syllables.length);
    buttons.forEach((btn, i) => {
      btn.onclick();
      assert.equal(detail.html, spellingHint(BOARD.get(word.syllables[i])));
      assert.equal(buttons.filter(x => x.pressed === "true").length, 1);
    });
    buttons.at(-1).onclick();
    assert.equal(detail.html, "");
  }
});

test("進出提示不播放、不記分、不換題，整詞揭答只播整詞", t => {
  const doc = element(), audio = [], writes = [];
  globalThis.document = { getElementById: id => doc.querySelector(id) };
  globalThis.Audio = class {
    constructor(src) { audio.push(src); }
    play() { return Promise.resolve(); }
    pause() {}
  };
  globalThis.localStorage = { getItem: () => null, setItem: (_, v) => writes.push(v) };
  t.after(() => { delete globalThis.document; delete globalThis.Audio; delete globalThis.localStorage; });
  const row = quickCells(layout({ c: "ก", v: "*", f: "", m: "่" }));
  startQuick("row", "ก", () => {}, row);
  const panel = doc.querySelector("quick");
  assert.match(panel.html, /1 \/ 16.*\n.*\n.*ก่า/);
  const actions = panel.querySelector(".quick-actions");
  const answer = panel.querySelector(".quick-answer");
  actions.querySelector(".quick-sub").onclick();
  assert.match(answer.html, /◌่/);
  actions.querySelector(".quick-sub").onclick();
  assert.doesNotMatch(answer.html, /◌่|tone-step|quick-roma/);
  const word = WORDS.find(w => w.th === "กาแฟปั่น");
  startQuick("words", "all", () => {}, [word]);
  const words = doc.querySelector("quick-words");
  const buttons = words.querySelector(".quick-actions");
  const result = words.querySelector(".quick-answer");
  assert.match(words.html, /กาแฟปั่น/);
  assert.doesNotMatch(words.html + result.html, /咖啡|quick-roma|reading-parts/);
  buttons.querySelector(".quick-sub").onclick();
  assert.match(result.html, /กา.*แฟ.*ปั่น/);
  buttons.querySelector(".quick-sub").onclick();
  assert.doesNotMatch(result.html, /reading-parts|咖啡/);
  assert.deepEqual(audio, []);
  assert.deepEqual(writes, []);
  buttons.querySelector(".quick-main").onclick();
  assert.match(result.html, /咖啡冰沙/);
  assert.equal(audio.length, 1);
  assert.match(audio[0], /กาแฟปั่น\.mp3/);
  buttons.querySelectorAll(".quick-rate")[1].onclick();
  assert.ok(JSON.parse(writes[0]).word[word.th]);
  assert.match(words.html, /完成/);
});

test("照順序和打亂都只考有效格，無錄音直接看答案，換題清除提示", t => {
  const doc = element(), panel = doc.querySelector("quick");
  globalThis.document = { getElementById: id => doc.querySelector(id) };
  globalThis.Audio = class {
    play() { return Promise.resolve(); }
    pause() {}
  };
  t.after(() => { delete globalThis.document; delete globalThis.Audio; });
  for (const [kind, selection] of [
    ["row", { c: "ก", v: "◌ิ", f: "*", m: "" }],
    ["row-shuffle", { c: "ป", v: "◌ะ", f: "น", m: "*" }],
    ["row-shuffle", { c: "ก", v: "*", f: "น", m: "่" }]
  ]) {
    const row = quickCells(layout(selection));
    startQuick(kind, selection.c, () => {}, row);
    const seen = [];
    for (let i = 0; i < row.length; i++) {
      const syl = panel.html.match(/class="quick-syl">([^<]+)/)[1];
      seen.push(syl);
      const actions = panel.querySelector(".quick-actions");
      const answer = panel.querySelector(".quick-answer");
      assert.ok(panel.html.includes(`${i + 1} / ${row.length}`));
      assert.doesNotMatch(answer.html, /reading-steps|quick-roma|tone-step/);
      assert.ok(actions.html.includes(BOARD.get(syl).audio ? "聽答案" : "看答案"));
      actions.querySelector(".quick-sub").onclick();
      actions.querySelector(".quick-main").onclick();
      assert.ok(answer.html.includes(partsText(BOARD.get(syl))));
      actions.querySelectorAll(".quick-rate")[0].onclick();
    }
    const expected = row.map(x => x.syl);
    assert.deepEqual(kind === "row" ? seen : seen.sort(), kind === "row" ? expected : expected.sort());
    assert.match(panel.html, /完成/);
  }
});
