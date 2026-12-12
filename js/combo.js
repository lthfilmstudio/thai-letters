import { COMBO_CONSONANTS, comboRow, TONE_MARKS, toneMarksFor, tonedRow } from "../data/combos.js";
import { playFile } from "./audio.js";
import { startQuick, stopQuick, stuckCount } from "./quick.js";
import { groupName, labels, mnemonic } from "./word-tones.js";

let current = COMBO_CONSONANTS[0].c;
let hideRoma = false;
let mark = "";   // "" = 不加聲調符號（原本的拼字盤）

export function toneHint({ c, mark, tone }, hidden) {
  const marks = toneMarksFor(c).map(t => "◌" + t.m);
  const group = `${c} 是${groupName(c)}`;
  const options = marks.length ? "可練 " + marks.join(" ") : "還沒練加調號";
  if (hidden) return `${group}，${options}。`;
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
    btn.onclick = () => startQuick(btn.dataset.quick, current, renderCombo);
    if (btn.dataset.quick === "stuck") {
      const n = stuckCount("combo");
      btn.hidden = !n;
      btn.textContent = `上次卡住的（${n}）`;
    }
  });

  const marks = toneMarksFor(current).map(t => t.m);
  if (!marks.includes(mark)) mark = "";
  const row = mark ? tonedRow(current, mark) : comboRow(current);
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
  const hint = document.createElement("span");
  hint.className = "tone-hint";
  hint.textContent = toneHint(row[0], hideRoma);
  const silent = mark && row.filter(x => !x.audio).map(x => x.v).join(" ");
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
    cell.innerHTML = `<span class="combo-syl">${item.syl}</span><span class="combo-roma">${item.roma}</span>`;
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
