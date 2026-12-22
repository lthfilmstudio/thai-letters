import { WORDS } from "../data/words.js";
import { CLASS_WORDS } from "../data/class-words.js";
import { wordAudio } from "../data/combos.js";
import { playFile, stopSpeaking } from "./audio.js";
import { BOARD, isDead, labels, toneExplanation } from "./word-tones.js";

const tones = [...labels.keys()];

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// 尾音對照題：同子音同短母音，差一個清尾音，聲調就不一樣（กะ／กัน）。兩個都要有音檔；
// 課本念的音節（จัน ปัน）不一定是常用字，沒有中文就標明只練念法。
export const FINAL_PAIRS = WORDS.filter(w => w.syllables.length === 1 && !BOARD.get(w.th).mark && isDead(BOARD.get(w.th)))
  .flatMap(bare => {
    const b = BOARD.get(bare.th);
    return [...BOARD.values()].filter(x => x.final && !x.mark && x.c === b.c && x.v === b.v).map(x =>
      WORDS.find(w => w.th === x.syl) || CLASS_WORDS.find(w => w.th === x.syl) ||
      (x.audio && { th: x.syl, syllables: [x.syl], zh: "（只練念法）" }))
      .filter(Boolean).map(live => [bare, live]);
  });

// 每聲兩題，能搭配時各出一題有調號、一題無調號；其中兩題是連著出的尾音對照題。
export function toneRound() {
  const pool = shuffle(WORDS.filter(w => w.syllables.length === 1));
  const pair = shuffle(shuffle(FINAL_PAIRS)[0]);
  const rest = shuffle(tones.flatMap(tone => {
    const fixed = pair.find(w => BOARD.get(w.th).tone === tone);
    const words = pool.filter(w => BOARD.get(w.th).tone === tone && !pair.includes(w));
    if (fixed) return [words.find(w => BOARD.get(w.th).mark) || words[0]];
    const first = words[0];
    const other = words.find(w => !!BOARD.get(w.th).mark !== !!BOARD.get(first.th).mark);
    return [first, other || words[1]];
  }));
  rest.splice(Math.floor(Math.random() * (rest.length + 1)), 0, ...pair);
  return rest;
}

export function startToneQuiz(panel, onExit) {
  function begin(words) {
    let index = 0;
    const mistakes = [];

    function question() {
      const word = words[index];
      panel.innerHTML = `
        <div class="quick-head">
          <span class="quick-title tone-quiz-title">看字猜聲調</span>
          <span class="quick-count">${index + 1} / ${words.length}</span>
          <button class="quick-exit">結束</button>
        </div>
        <div class="quick-card">
          <div class="quick-syl quick-word" lang="th">${word.th}</div>
          <div class="tone-response" aria-live="polite">先念一次，再選聲調</div>
        </div>
        <div class="tone-options">
          ${tones.map(t => `<button class="quick-rate" data-tone="${t}">${labels.get(t)}</button>`).join("")}
        </div>`;
      panel.querySelector(".quick-exit").onclick = exit;
      panel.querySelectorAll("[data-tone]").forEach(btn => {
        btn.onclick = () => answer(word, btn.dataset.tone);
      });
    }

    function answer(word, choice) {
      const b = BOARD.get(word.th);
      const correct = choice === b.tone;
      if (!correct) mistakes.push(word);
      panel.querySelector(".tone-response").innerHTML = `
        <strong class="${correct ? "tone-right" : "tone-wrong"}">${correct ? "答對了" : "你選了" + labels.get(choice) + "，正解是" + labels.get(b.tone)}</strong>
        <div><span class="quick-roma">${b.roma}</span>　${word.zh}</div>
        ${toneExplanation(b)}`;
      const actions = panel.querySelector(".tone-options");
      actions.innerHTML = `
        <button class="quick-sub">聽題目發音</button>
        <button class="quick-main">${index + 1 === words.length ? "看結果" : "下一題"}</button>
        <p class="quick-error" role="alert" hidden>音檔播不出來，請再試一次</p>`;
      const error = actions.querySelector(".quick-error");
      actions.querySelector(".quick-sub").onclick = () => {
        error.hidden = true;
        playFile(wordAudio(word)).onerror = () => { error.hidden = false; };
      };
      actions.querySelector(".quick-main").onclick = () => {
        stopSpeaking();
        if (++index < words.length) question();
        else summary();
      };
    }

    function summary() {
      panel.innerHTML = `
        <div class="quick-card">
          <div class="quick-title tone-quiz-title">看字猜聲調・完成</div>
          <div class="quick-summary"><span class="quick-stat-num">${words.length - mistakes.length} / ${words.length}</span></div>
          ${mistakes.length ? `再練一次 <span class="quick-stuck" lang="th">${mistakes.map(w => w.th).join("　")}</span>` : "全部答對！"}
        </div>
        <div class="quick-actions">
          ${mistakes.length ? '<button class="quick-main">重練錯題</button>' : ""}
          <button class="quick-sub">再一輪</button>
          <button class="quick-exit">結束</button>
        </div>`;
      if (mistakes.length) panel.querySelector(".quick-main").onclick = () => begin(shuffle(mistakes));
      panel.querySelector(".quick-sub").onclick = () => begin(toneRound());
      panel.querySelector(".quick-exit").onclick = exit;
    }
    question();
  }

  function exit() {
    stopSpeaking();
    onExit();
  }

  begin(toneRound());
}
