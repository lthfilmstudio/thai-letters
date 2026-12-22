import test from "node:test";
import assert from "node:assert/strict";
import { WORDS } from "../data/words.js";
import { BOARD, labels } from "../js/word-tones.js";
import { CLASS_WORDS } from "../data/class-words.js";
import { allBoard } from "../data/combos.js";
import { FINAL_PAIRS, toneRound, startToneQuiz } from "../js/tone-quiz.js";

test("十個相異單音節單字，每聲兩題，混合有無調號", () => {
  const known = [...WORDS, ...CLASS_WORDS];
  for (let i = 0; i < 50; i++) {
    const words = toneRound();
    assert.equal(words.length, 10);
    assert.equal(new Set(words.map(w => w.th)).size, 10);
    assert.ok(words.every(w => (known.includes(w) || allBoard().some(b => b.syl === w.th && b.final && b.audio)) && w.syllables.length === 1));
    const parts = words.map(w => BOARD.get(w.th));
    for (const tone of ["", "ˇ", "ˋ", "~", "ˊ"]) {
      assert.equal(parts.filter(b => b.tone === tone).length, 2);
    }
    assert.equal(parts.filter(b => b.mark).length, 5);
    // 每輪有一組連著出的尾音對照題
    assert.ok(words.some((w, i) => i && FINAL_PAIRS.some(p => p.includes(w) && p.includes(words[i - 1]))));
  }
});

test("尾音對照題：只差一個清尾音，聲調不同", () => {
  assert.ok(FINAL_PAIRS.length >= 3);
  for (const [bare, live] of FINAL_PAIRS) {
    const [a, b] = [bare, live].map(w => BOARD.get(w.th));
    assert.deepEqual([a.c, a.v, a.mark, a.final], [b.c, b.v, b.mark, undefined], bare.th);
    assert.equal(b.final, "น");
    assert.notEqual(a.tone, b.tone, bare.th + live.th);
  }
});

// 只模擬題目與按鈕，直接走 UI 的作答、重練、離開事件。
function element() {
  const children = new Map();
  return {
    set innerHTML(html) { children.clear(); this.html = html; },
    querySelector(selector) {
      if (!children.has(selector)) children.set(selector, element());
      return children.get(selector);
    },
    querySelectorAll() {
      this.options = [...this.html.matchAll(/data-tone="([^"]*)"/g)].map(m => ({dataset: {tone: m[1]}}));
      return this.options;
    }
  };
}

test("揭曉後才有解釋與播放，錯題獨立重練，能再一輪與離開", () => {
  const panel = element();
  let exited = false;
  startToneQuiz(panel, () => { exited = true; });
  function respond(correct) {
    assert.doesNotMatch(panel.html, /word-tones|quick-roma|聽題目發音|undefined/);
    assert.equal(panel.options.length, 5);
    const th = panel.html.match(/lang="th">([^<]+)/)[1];
    const b = BOARD.get(th);
    panel.options.find(btn => (btn.dataset.tone === b.tone) === correct).onclick();
    const result = panel.querySelector(".tone-response").html;
    assert.ok(result.includes("word-tones") && result.includes(labels.get(b.tone)));
    assert.ok(result.includes(correct ? "答對了" : "正解是"));
    const actions = panel.querySelector(".tone-options");
    assert.match(actions.html, /聽題目發音/);
    actions.querySelector(".quick-main").onclick();
    return th;
  }
  const missed = respond(false);
  for (let i = 1; i < 10; i++) respond(true);
  assert.match(panel.html, /9 \/ 10/);
  panel.querySelector(".quick-main").onclick();
  assert.equal(respond(true), missed);
  assert.match(panel.html, /全部答對/);
  assert.doesNotMatch(panel.html, /重練錯題/);
  panel.querySelector(".quick-sub").onclick();
  assert.match(panel.html, /1 \/ 10/);
  panel.querySelector(".quick-exit").onclick();
  assert.ok(exited);
});
