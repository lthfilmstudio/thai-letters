import { COMBO_CONSONANTS, comboRow, FINALS, finalRow, TONE_MARKS, toneMarksFor, tonedRow } from "../data/combos.js";
import { playFile } from "./audio.js";
import { startQuick, stopQuick, stuckCount } from "./quick.js";
import { BOARD, groupName, labels, mnemonic } from "./word-tones.js";

let current = COMBO_CONSONANTS[0].c;
let hideRoma = false;
let mark = "";   // "" = 不加聲調符號（原本的拼字盤）
let final = "";  // "" = 不加尾音

export function toneHint({ c, mark, tone, final }, hidden) {
  const marks = toneMarksFor(c).map(t => "◌" + t.m);
  const group = `${c} 是${groupName(c)}`;
  const options = marks.length ? "可練 " + marks.join(" ") : "還沒練加調號";
  if (hidden) return `${group}，${options}。`;
  if (final && !mark) return `${group}，加清尾音 ${final} 念${labels.get(tone)}。短母音加清尾音，變活音。${mnemonic("")}`;
  const detail = mark ? `加 ◌${mark} 念${labels.get(tone)}` : options;
  return `${group}，${detail}。${mnemonic(mark || "")}`;
}

export function renderCombo() {
  stopQuick();

  const picker = document.getElementById("combo-consonants");
  picker.innerHTML = "";
  COMBO_CONSONANTS.forEach(({ c }) => {
    const btn = document.createElement("button");
    btn.className = "combo-con" + (c === current ? " active" : "");
    btn.textContent = c;
    btn.onclick = () => { current = c; renderCombo(); };
    picker.appendChild(btn);
  });

  document.querySelectorAll(".roma-btn").forEach(btn => {
    btn.classList.toggle("active", (btn.dataset.roma === "hide") === hideRoma);
    btn.onclick = () => { hideRoma = btn.dataset.roma === "hide"; renderCombo(); };
  });
  document.querySelectorAll(".quick-btn").forEach(btn => {
    btn.onclick = () => startQuick(btn.dataset.quick, current, renderCombo, final, mark);
    if (btn.dataset.quick.startsWith("row")) btn.textContent = `這排${final ? "＋" + final : ""}${btn.dataset.quick === "row" ? "照順序" : "打亂"}`;
    if (btn.dataset.quick === "stuck") {
      const n = stuckCount("combo");
      btn.hidden = !n;
      btn.textContent = `上次卡住的（${n}）`;
    }
  });

  const marks = toneMarksFor(current).map(t => t.m);
  if (!marks.includes(mark)) mark = "";
  const row = final ? finalRow(current, final, mark) : mark ? tonedRow(current, mark) : comboRow(current);
  const tones = document.getElementById("combo-tones");
  tones.innerHTML = '<span class="words-hide-label">調號</span>';
  [{ m: "", label: "不加" }, ...TONE_MARKS.map(t => ({ m: t.m, label: "◌" + t.m }))].forEach(({ m, label }) => {
    const btn = document.createElement("button");
    btn.className = "words-hide-btn tone-btn" + (m === mark ? " active" : "");
    btn.textContent = label;
    btn.disabled = m !== "" && !marks.includes(m);
    btn.onclick = () => { mark = m; renderCombo(); };
    tones.appendChild(btn);
  });
  const finals = document.getElementById("combo-finals");
  finals.innerHTML = '<span class="words-hide-label">尾音</span>';
  [{ f: "", label: "不加" }, ...FINALS.map(({ f }) => ({ f, label: f }))].forEach(({ f, label }) => {
    const btn = document.createElement("button");
    btn.className = "words-hide-btn tone-btn" + (f === final ? " active" : "");
    btn.textContent = label;
    btn.onclick = () => { final = f; renderCombo(); };
    finals.appendChild(btn);
  });
  const hint = document.createElement("span");
  hint.className = "tone-hint";
  hint.textContent = toneHint(row[0], hideRoma);
  if (final) {
    const loud = row.filter(x => x.audio).map(x => x.syl).join(" ");
    hint.append(document.createElement("br"), loud ? `課本有音檔：${loud}，其他點了不出聲。` : "這排課本沒有音檔，點了不出聲。");
  }
  const silent = !final && mark && row.filter(x => !x.audio).map(x => x.v).join(" ");
  if (silent) hint.append(document.createElement("br"), silent + " 課本沒有音檔，點了不出聲。");
  tones.appendChild(hint);
  document.querySelectorAll(".tone-guide [data-mark]").forEach(el => {
    el.textContent = mnemonic(el.dataset.mark);
  });
  document.querySelectorAll(".tone-ex").forEach(btn => { btn.onclick = () => playFile(btn.dataset.audio); });

  const word = document.getElementById("combo-word");
  word.classList.remove("show");

  const grid = document.getElementById("combo-grid");
  grid.classList.toggle("hide-roma", hideRoma);
  grid.innerHTML = "";
  row.forEach(item => {
    const cell = document.createElement("button");
    cell.className = "combo-cell";
    // 尾音：上排是還沒加尾音的樣子，對著看聲調怎麼變（有調號時照調號念、聲調不變，就不放）
    const base = final && !mark && [...BOARD.values()].find(x => !x.final && !x.mark && x.c === item.c && x.v === item.v);
    const before = base ? `<span class="combo-before">${base.syl} <span class="combo-roma">${base.roma}</span></span>` : "";
    const syl = final ? `${item.syl.slice(0, -1)}<span class="combo-final">${final}</span>` : item.syl;
    cell.innerHTML = `${before}<span class="combo-syl">${syl}</span><span class="combo-roma">${item.roma}</span>`;
    cell.onclick = () => {
      grid.querySelectorAll(".combo-cell").forEach(b => b.classList.remove("playing"));
      if (item.audio) {
        cell.classList.add("playing");
        const audio = playFile(item.audio);
        audio.onended = audio.onerror = () => cell.classList.remove("playing");
      }
      if (item.carrier) {
        word.innerHTML = `<span class="combo-word-thai">${item.carrier.word}</span><span class="combo-word-zh">${item.carrier.zh}</span>`;
        word.classList.add("show");
      } else if (item.zh) {
        word.innerHTML = `<span class="combo-word-thai">${item.syl}</span><span class="combo-word-zh">${item.zh}</span>`;
        word.classList.add("show");
      } else {
        word.classList.remove("show");
      }
    };
    grid.appendChild(cell);
  });
}
