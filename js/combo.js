// 拼字盤：子音、母音、尾音、調號各選一個或「全部」。
// 一列選「全部」排成格子，兩列選「全部」排成一張表（直的 × 橫的）；點一格看為什麼念這一聲。
import { COMBO_CONSONANTS, COMBO_VOWELS, FINALS, TONE_MARKS, toneMarksFor, wordAudio } from "../data/combos.js";
import { playFile } from "./audio.js";
import { startQuick, stopQuick, stuckCount } from "./quick.js";
import { BOARD, groupName, inlineThai, labels, mnemonic, toneReason, tonePair, wordExamples } from "./word-tones.js";

export const ALL = "*";
const VALUES = {
  c: COMBO_CONSONANTS.map(x => x.c),
  v: COMBO_VOWELS.map(x => x.v),
  f: ["", ...FINALS.map(x => x.f)],
  m: ["", ...TONE_MARKS.map(x => x.m)]
};
const DEFAULTS = { c: "ก", v: "◌า", f: "", m: "" };
const GROUPS = ["中字音", "高字音", "低字音"];
// ไ◌ ใ◌ เ◌า ◌ำ 本身就帶了尾音，後面不能再加
const HAS_FINAL = ["ไ◌", "ใ◌", "เ◌า", "◌ำ"];
const CELLS = new Map([...BOARD.values()].map(b => [[b.c, b.v, b.final || "", b.mark || ""].join("|"), b]));

let sel = { c: "ก", v: ALL, f: "", m: "" };   // 預設＝一個子音配全部母音
let picking = "c";                              // 子音和母音的按鈕太多，一次只攤開一種；再點一次收起來
let hideRoma = false;

export const starred = s => ["c", "v", "f", "m"].filter(k => s[k] === ALL);

// 改一列的選擇。「全部」最多兩列，而且子音、母音不能同時（896 格，手機看不了）
export function pick(s, axis, value) {
  const next = { ...s, [axis]: value };
  if (value === ALL) {
    if (axis === "c" && next.v === ALL) next.v = DEFAULTS.v;
    if (axis === "v" && next.c === ALL) next.c = DEFAULTS.c;
    for (const k of ["m", "f"]) if (starred(next).length > 2 && k !== axis) next[k] = DEFAULTS[k];
  }
  // 單一子音不能用的調號（高、低字音沒有 ◌๊ ◌๋，有些子音還沒教調號）
  if (next.c !== ALL && next.m && next.m !== ALL && !toneMarksFor(next.c).some(t => t.m === next.m)) next.m = "";
  return next;
}

// 一格：拼得出來就是拼字盤那一格，拼不出來就說明原因
export function cellAt(c, v, f, m) {
  const cell = CELLS.get([c, v, f, m].join("|"));
  if (cell) return cell;
  const never = (f && HAS_FINAL.includes(v)) || ((m === "๊" || m === "๋") && groupName(c) !== "中字音");
  return { c, v, final: f, mark: m, blocked: never ? "不能加" : "還沒教" };
}

// 目前的選擇排成什麼樣子：{ rows, cols, cells }；cols 是 null 就是一般格子
export function layout(s) {
  const stars = starred(s);
  const cols = stars.length === 2 ? (s.m === ALL ? "m" : "f") : null;
  const rowAxis = stars.find(k => k !== cols) || "c";
  const at = (r, x) => {
    const p = { ...s, [rowAxis]: r, ...(cols && { [cols]: x }) };
    return cellAt(p.c, p.v, p.f, p.m);
  };
  const values = s[rowAxis] === ALL ? VALUES[rowAxis] : [s[rowAxis]];
  const rows = values
    .map(key => ({ key, group: rowAxis === "c" && s.c === ALL ? groupName(key) : "", cells: (cols ? VALUES[cols] : [null]).map(x => at(key, x)) }))
    .filter(r => r.cells.some(x => !x.blocked));   // 整排都還拼不出來就不列
  if (rowAxis === "c") rows.sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group));
  return { rowAxis, cols, rows };
}

export function quickCells({ rows }) {
  return rows.flatMap(row => row.cells).filter(cell => !cell.blocked);
}

export function toneHint({ c, mark, tone, final }, hidden) {
  const marks = toneMarksFor(c).map(t => "◌" + t.m);
  const group = `${c} 是${groupName(c)}`;
  const options = marks.length ? "可練 " + marks.join(" ") : "還沒練加調號";
  if (hidden) return `${group}，${options}。`;
  if (final && !mark) return `${group}，加清尾音 ${final} 念${labels.get(tone)}。短母音加清尾音，變活音。${mnemonic("")}`;
  const detail = mark ? `加 ◌${mark} 念${labels.get(tone)}` : options;
  return `${group}，${detail}。${mnemonic(mark || "")}`;
}

function hintText({ rows, cols }) {
  const cells = rows.flatMap(r => r.cells);
  if (!cells.length) return ["這組沒有可練的音節，請換個選擇。"];
  const lines = [];
  if (starred(sel).join() === "v") lines.push(toneHint(cells[0], hideRoma));
  else if (!starred(sel).length) lines.push("把其中一列改成 ALL，就會排成一張表。");
  else if (!hideRoma) lines.push(sel.m === ALL ? mnemonic("") + mnemonic("่") : mnemonic(sel.m));
  if (hideRoma) lines.push("先自己念，點一格看答案。");
  if (cells.some(x => x.blocked === "不能加")) lines.push("「不能加」是泰文沒有這種拼法。");
  if (cells.some(x => x.blocked === "還沒教")) lines.push("「還沒教」等老師教到再開。");
  if (cells.some(x => x.audio)) lines.push("有圓點的格子點了會播課本錄音。");
  return lines;
}

const name = { c: "子音", v: "母音", f: "尾音", m: "調號" };
const labelOf = (axis, value) => value === ALL ? "ALL" : value === "" ? "不加" : axis === "m" ? "◌" + value : value;

function button(className, text, onclick) {
  const btn = document.createElement("button");
  btn.className = className;
  btn.textContent = text;
  btn.onclick = onclick;
  return btn;
}

function renderPickers(hint) {
  const choose = (axis, value) => () => { sel = pick(sel, axis, value); renderCombo(); };

  const tabs = document.getElementById("combo-pick");
  tabs.innerHTML = "";
  for (const axis of ["c", "v"]) {
    const tab = button("combo-pick-btn" + (picking === axis ? " active" : ""), "", () => { picking = picking === axis ? "" : axis; renderCombo(); });
    tab.innerHTML = `<span>${name[axis]}</span> <span class="combo-choice" lang="${sel[axis] === ALL ? "en" : "th"}">${labelOf(axis, sel[axis])}</span>`;
    tab.setAttribute("aria-expanded", picking === axis);
    tabs.appendChild(tab);
  }
  const picker = document.getElementById("combo-consonants");
  picker.innerHTML = "";
  picker.hidden = !picking;
  for (const value of picking ? [ALL, ...VALUES[picking]] : []) {
    const btn = button("combo-con" + (value === ALL ? " words-all" : picking === "v" ? " combo-con-v" : "") + (sel[picking] === value ? " active" : ""),
      labelOf(picking, value), choose(picking, value));
    btn.lang = value === ALL ? "en" : "th";
    picker.appendChild(btn);
  }

  for (const [axis, id] of [["f", "combo-finals"], ["m", "combo-tones"]]) {
    const row = document.getElementById(id);
    row.innerHTML = `<span class="words-hide-label">${name[axis]}</span>`;
    for (const value of [...VALUES[axis], ALL]) {
      const btn = button("words-hide-btn tone-btn" + (sel[axis] === value ? " active" : ""), labelOf(axis, value), choose(axis, value));
      if (value) btn.lang = value === ALL ? "en" : "th";
      if (axis === "m" && sel.c !== ALL && value) {
        const marks = toneMarksFor(sel.c);
        btn.disabled = value === ALL ? !marks.length : !marks.some(t => t.m === value);
      }
      row.appendChild(btn);
    }
    if (axis === "m") {
      const span = document.createElement("span");
      span.className = "tone-hint";
      span.innerHTML = hint.map(inlineThai).join("<br>");
      row.appendChild(span);
    }
  }
}

function syllable(item) {
  return item.final ? `${item.syl.slice(0, -1)}<span class="combo-final">${item.final}</span>` : item.syl;
}

function cellButton(item, column) {
  const cell = document.createElement("button");
  cell.className = "combo-cell" + (item.audio ? " has-audio" : "");
  // 窄螢幕會把同一列分行排，讓調號或尾音跟著各格走。
  const heading = column ? `<span class="combo-axis">${inlineThai(column)}</span>` : "";
  if (item.blocked) {
    cell.classList.add("blocked");
    cell.disabled = true;
    cell.innerHTML = heading + item.blocked;
    return cell;
  }
  // 只看尾音那一排時，上排放還沒加尾音的樣子，對著看聲調怎麼變（有調號時聲調不變，就不放）
  const base = !column && starred(sel).join() !== "f" && item.final && !item.mark && CELLS.get([item.c, item.v, "", ""].join("|"));
  const before = base ? `<span class="combo-before">${base.syl} <span class="combo-roma">${base.roma}</span></span>` : "";
  const tone = column ? `<span class="combo-roma combo-tone">${labels.get(item.tone).split(" ")[0]}</span>` : "";
  cell.innerHTML = `${heading}${before}<span class="combo-syl" lang="th">${syllable(item)}</span><span class="combo-roma">${item.roma}</span>${tone}`;
  cell.onclick = () => open(cell, item);
  return cell;
}

function open(cell, item) {
  const grid = document.getElementById("combo-grid");
  grid.querySelectorAll(".combo-cell").forEach(b => b.classList.remove("playing", "picked"));
  cell.classList.add("picked", "revealed");
  if (item.audio) {
    cell.classList.add("playing");
    const audio = playFile(item.audio);
    audio.onended = audio.onerror = () => cell.classList.remove("playing");
  }
  const { same, items } = wordExamples(item);
  const zh = items.some(i => i.word.th === item.syl) ? "" : item.zh || "";   // 下面單字有寫意思就不重複
  const word = document.getElementById("combo-word");
  word.innerHTML = `<div class="combo-word-head"><span class="combo-word-thai">${item.syl}</span><span class="quick-roma">${item.roma}</span><span class="combo-word-zh">${zh}</span><button class="quick-exit">關閉</button></div>
    <div class="word-tones tone-step">${toneReason(item)}<details><summary>聽對照</summary>${tonePair(item)}</details></div>`;
  if (items.length) {
    const list = document.createElement("div");
    list.className = "combo-examples";
    list.innerHTML = `<span class="words-hide-label">${same ? "學過的字" : "同樣規則的字"}</span>`;
    for (const { word: w, syl } of items) {
      const i = w.syllables.indexOf(syl);
      const btn = button("combo-example", "", () => playFile(wordAudio(w)));
      btn.innerHTML = `<span lang="th">${w.syllables.map((s, n) => n === i ? `<b>${s}</b>` : s).join("")}</span> ${w.zh}`;
      list.appendChild(btn);
    }
    word.querySelector("details").before(list);
  }
  word.querySelector(".quick-exit").onclick = () => { word.classList.remove("show"); cell.classList.remove("picked"); };
  word.classList.add("show");
  word.scrollTop = 0;
}

function renderBoard({ rowAxis, cols, rows }) {
  const grid = document.getElementById("combo-grid");
  grid.classList.toggle("hide-roma", hideRoma);
  grid.classList.toggle("combo-table", !!cols);
  grid.innerHTML = "";
  grid.classList.toggle("combo-five", cols === "m");
  const add = (className, text) => {
    const el = document.createElement("div");
    el.className = className;
    el.innerHTML = inlineThai(text);
    grid.appendChild(el);
  };
  if (cols) {
    add("combo-col", "");
    VALUES[cols].forEach(v => add("combo-col", labelOf(cols, v)));
  }
  let group = "";
  for (const row of rows) {
    if (row.group !== group) add("combo-group", group = row.group);
    if (cols) add("combo-rowhead", name[rowAxis] + " " + labelOf(rowAxis, row.key));
    row.cells.forEach((item, i) => grid.appendChild(cellButton(item, cols && labelOf(cols, VALUES[cols][i]))));
  }
}

export function renderCombo() {
  stopQuick();
  const board = layout(sel);
  renderPickers(hintText(board));

  document.querySelectorAll(".roma-btn").forEach(btn => {
    btn.classList.toggle("active", (btn.dataset.roma === "hide") === hideRoma);
    btn.onclick = () => { hideRoma = btn.dataset.roma === "hide"; renderCombo(); };
  });
  const cells = quickCells(board);
  document.querySelectorAll(".quick-btn").forEach(btn => {
    if (btn.dataset.quick.startsWith("row")) {
      const shuffle = btn.dataset.quick === "row-shuffle";
      btn.hidden = !cells.length || (shuffle && cells.length === 1);
      btn.textContent = cells.length === 1 ? "練這一格" : `這張表${shuffle ? "打亂" : "照順序"} ${cells.length} 題`;
    }
    if (btn.dataset.quick === "stuck") {
      const n = stuckCount("combo");
      btn.hidden = !n;
      btn.textContent = `上次卡住的（${n}）`;
    }
    btn.onclick = btn.hidden ? null : () => startQuick(btn.dataset.quick, sel.c, renderCombo, cells);
  });
  document.querySelectorAll(".tone-guide [data-mark]").forEach(el => {
    el.innerHTML = inlineThai(mnemonic(el.dataset.mark));
  });
  document.querySelectorAll(".tone-ex").forEach(btn => { btn.onclick = () => playFile(btn.dataset.audio); });

  document.getElementById("combo-word").classList.remove("show");
  renderBoard(board);
}
