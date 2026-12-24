import { COMBO_CONSONANTS, FINALS, FINAL_FORMS, TONE_MARKS, finalSyllable, toned } from "../data/combos.js";
import { BOARD, groupName, inlineThai, labels, tonePair, toneReason } from "./word-tones.js";

export function partsText({ c, v, final, mark }) {
  const vowel = final && FINAL_FORMS[v] ? `${v}→${FINAL_FORMS[v]}` : v;
  return [c, vowel, final, mark && "◌" + mark].filter(Boolean).join(" ＋ ");
}

// 只組完整字形，讓瀏覽器一起排上下母音和調號。
export function spellingSteps({ c, v, final, mark, syl }) {
  const bare = v.replace("◌", c);
  const base = final ? finalSyllable(c, v, "", final) : bare;
  const steps = [[c, v, bare]];
  if (final) steps.push([bare, final, base]);
  if (mark) steps.push([base, "◌" + mark, syl]);
  return steps;
}

export function spellingHint(b) {
  const { c, v, final } = b;
  const notes = [];
  if (!v.startsWith("◌")) notes.push(`母音寫在前面，先念 ${c}。`);
  if (final) notes.push(FINAL_FORMS[v]
    ? `加尾音 ${final}，${v} 改寫成 ${FINAL_FORMS[v]}，仍是短音。`
    : `加尾音 ${final}，母音 ${v} 的寫法不變。`);
  return `<div class="reading-steps">${spellingSteps(b).map(([left, right, result]) =>
    `<div lang="th">${left} <span>＋</span> ${right} <strong><span>→</span> ${result}</strong></div>`
  ).join("")}</div>
    ${notes.length ? `<div class="reading-note">${inlineThai(notes.join(" "))}</div>` : ""}
    <details class="word-tones reading-reason"><summary>怎麼判調</summary>
      <div class="tone-step">${toneReason(b)}</div>
    </details>`;
}

// 多音節先只顯示分段。重複的音節也能按位置分別選取。
export function showHint(answer, item) {
  const parts = item.word?.syllables || [item.syl];
  if (parts.length === 1) {
    answer.innerHTML = spellingHint(BOARD.get(parts[0]));
    return;
  }
  answer.innerHTML = `<span class="quick-hint">點想拆的音節</span>
    <div class="reading-parts">${parts.map(s =>
      `<button lang="th" aria-pressed="false">${s}</button>`).join("")}</div>
    <div class="reading-detail" aria-live="polite"></div>`;
  const buttons = answer.querySelectorAll(".reading-parts button");
  const detail = answer.querySelector(".reading-detail");
  buttons.forEach((button, i) => {
    button.onclick = () => {
      const open = button.getAttribute("aria-pressed") === "false";
      buttons.forEach(btn => btn.setAttribute("aria-pressed", String(open && btn === button)));
      detail.innerHTML = open ? spellingHint(BOARD.get(parts[i])) : "";
    };
  });
}

// 對照不進題庫。每排只變一個條件，並查回拼字盤，排除還沒教的寫法。
export function contrasts({ c, v, final, mark = "" }) {
  const lookup = (initial, end, sign) => BOARD.get(end
    ? finalSyllable(initial, v, sign, end) : toned(initial, v, sign));
  const roma = COMBO_CONSONANTS.find(x => x.c === c).roma;
  const twin = COMBO_CONSONANTS.find(x => x.roma === roma && groupName(x.c) !== groupName(c));
  const rows = [
    ["換調號", ["", ...TONE_MARKS.map(t => t.m)].map(m => lookup(c, final, m))],
    ["加尾音", ["", ...FINALS.map(x => x.f)].map(f => lookup(c, f, mark))]
  ];
  if (twin) rows.push(["換同音子音", [c, twin.c].map(x => lookup(x, final, mark))]);
  return rows.map(([title, cells]) => ({ title, cells: cells.filter(Boolean) }))
    .filter(row => row.cells.length > 1);
}

function contrastCell(cell, current, showClass) {
  const text = `<span lang="th">${cell.syl}</span>${showClass ? groupName(cell.c) + " · " : ""}${labels.get(cell.tone)}`;
  const active = cell === current ? ' aria-current="true"' : "";
  return cell.audio
    ? `<button data-tone-clip="${cell.audio}"${active}>${text}</button>`
    : `<div${active}>${text}</div>`;
}

function reviewStep(b) {
  const rows = contrasts(b);
  const canListen = rows.some(({ cells }) => new Set(cells.filter(x => x.audio).map(x => x.tone)).size > 1);
  // 格子仍只播課本音檔。錄音不足時沿用原有例音，另外列出，避免誤當成格子的讀音。
  const extra = canListen ? '<span role="status"></span>' : `<details class="reading-extra"${rows.length ? "" : " open"}>
    <summary>補充聽辨・課本或單字錄音</summary>${tonePair(b)}</details>`;
  return `<section class="tone-step">${toneReason(b)}
    ${rows.map(({ title, cells }) =>
      `<div class="tone-listen">${title}</div><div class="reading-compare">${cells.map(x =>
        contrastCell(x, b, cells[0].c !== cells[1].c)).join("")}</div>`
    ).join("")}
    ${extra}</section>`;
}

export function readingReview(syllables) {
  return syllables.map(s => {
    const b = BOARD.get(s);
    const target = syllables.length > 1 ? `<span lang="th">${s}</span> · ` : "";
    return `<details class="word-tones reading-review">
      <summary>${target}判調與對照 <strong>${labels.get(b.tone)}</strong></summary>
      ${reviewStep(b)}</details>`;
  }).join("");
}
