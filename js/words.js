import { COMBO_CONSONANTS, FINAL_FORMS, wordAudio } from "../data/combos.js";
import { BOARD, wordTones } from "./word-tones.js";
import { WORDS } from "../data/words.js";
import { playFile } from "./audio.js";
import { startQuick, stopQuick, stuckCount } from "./quick.js";

let current = "all";
let hide = "none"; // none | zh | th

export function renderWords() {
  stopQuick();

  const picker = document.getElementById("words-consonants");
  picker.innerHTML = "";
  [{ c: "all", label: "ALL" }, ...COMBO_CONSONANTS.map(({ c }) => ({ c, label: c }))]
    .filter(({ c }) => c === "all" || WORDS.some(w => w.syllables.some(s => BOARD.get(s).c === c)))
    .forEach(({ c, label }) => {
      const btn = document.createElement("button");
      btn.className = "combo-con" + (c === "all" ? " words-all" : "") + (c === current ? " active" : "");
      btn.textContent = label;
      btn.lang = c === "all" ? "en" : "th";
      btn.onclick = () => { current = c; renderWords(); };
      picker.appendChild(btn);
    });

  document.querySelectorAll(".words-hide-btn[data-hide]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.hide === hide);
    btn.onclick = () => { hide = btn.dataset.hide; renderWords(); };
  });

  const pool = WORDS.filter(w => current === "all" || w.syllables.some(s => BOARD.get(s).c === current)).length;
  document.querySelectorAll(".wquick-btn").forEach(btn => {
    btn.onclick = () => startQuick(btn.dataset.quick, current, renderWords);
    if (btn.dataset.quick === "words") btn.textContent = `單字 ${Math.min(12, pool)} 題`;
    else {
      const n = stuckCount("word");
      btn.hidden = !n;
      btn.textContent = `上次卡住的（${n}）`;
    }
  });

  const list = document.getElementById("words-list");
  list.innerHTML = "";
  WORDS.filter(w => current === "all" || w.syllables.some(s => BOARD.get(s).c === current))
    .forEach(w => list.appendChild(card(w)));
}

function card(w) {
  const el = document.createElement("div");
  el.className = "word-card";

  const th = document.createElement("button");
  th.className = "word-th" + (hide === "th" ? " covered" : "");
  th.textContent = w.th;
  th.onclick = () => {
    if (th.classList.contains("covered")) { th.classList.remove("covered"); parts.classList.remove("covered"); return; }
    const audio = playFile(wordAudio(w));
    el.classList.add("playing");
    audio.onended = audio.onerror = () => el.classList.remove("playing");
  };

  const zh = document.createElement("button");
  zh.className = "word-zh" + (hide === "zh" ? " covered" : "");
  zh.textContent = w.zh;
  zh.onclick = () => zh.classList.remove("covered");

  const head = document.createElement("div");
  head.className = "word-head";
  head.append(th);
  const practice = document.createElement("button");
  practice.className = "quick-sub";
  practice.textContent = "拆字練習";
  practice.onclick = () => {
    const top = window.scrollY;
    startQuick("words", current, () => {
      renderWords();
      window.scrollTo(0, top);
    }, [w]);
  };
  head.append(practice);

  // 拆字：每個音節 = 子音 + 母音（+ 尾音），只有課本 CD 有念的格子點了會出聲；遮泰文時一起遮，翻開泰文才出現
  const parts = document.createElement("div");
  parts.className = "word-parts" + (hide === "th" ? " covered" : "");
  w.syllables.forEach(s => {
    const b = BOARD.get(s);
    const chip = document.createElement("button");
    chip.className = "word-part";
    const mark = b.mark ? `<span class="wp-plus">+</span><span class="wp-mark">◌${b.mark}</span>` : "";
    const vowel = b.final && FINAL_FORMS[b.v] ? `${b.v}→${FINAL_FORMS[b.v]}` : b.v;
    const final = b.final ? `<span class="wp-plus">+</span><span class="wp-f">${b.final}</span>` : "";
    chip.innerHTML = `<span class="wp-letters"><span class="wp-c">${b.c}</span><span class="wp-plus">+</span><span class="wp-v">${vowel}</span>${final}${mark}</span><span class="wp-roma">${b.roma}</span>`;
    if (b.audio) chip.onclick = () => playFile(b.audio);
    else chip.disabled = true;
    parts.appendChild(chip);
  });

  parts.appendChild(wordTones(w.syllables));
  el.append(head, zh, parts);
  return el;
}
