import { speak, stopSpeaking, playFile } from "./audio.js";
import { LETTER_WORDS } from "../data/letter-words.js";
import { showStrokeSample, stopStrokeSample } from "./stroke-sample.js";

function toneLabel(t) {
  return ({ mid: "中音", high: "高音", low: "低音", none: "—" })[t] || "—";
}

function wireInlinePlay(id, c, kind) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.onclick = () => {
    btn.classList.add("playing");
    const audio = speak(c, kind);
    if (audio) {
      audio.onended = audio.onerror = () => btn.classList.remove("playing");
    } else {
      setTimeout(() => btn.classList.remove("playing"), 600);
    }
  };
}

// 從「一段話」（chuea）連過來時，每張字母卡最上面多一個連回去接著練的連結
let backLink = null;
export function linkBackToChuea() {
  backLink = document.createElement("a");
  backLink.className = "modal-back";
  document.querySelector(".modal-body").prepend(backLink);
}

export function openModal(item) {
  if (backLink) {
    backLink.href = "https://chuea.lthfilmstudio.com/#l/" + encodeURIComponent(item.c);
    backLink.innerHTML = `接著練有 <span lang="th">${item.c}</span> 的字`;
  }
  document.getElementById("m-char").textContent = item.c;
  const nameThai = item.rep ? item.rep.replace(/\s*[（(][^）)]*[）)]/, "").trim() : item.c;
  document.getElementById("m-name").textContent = nameThai;
  document.getElementById("m-roma").textContent = item.roma;

  const toneTag = document.getElementById("m-tone");
  toneTag.dataset.tone = item.tone;
  toneTag.textContent = toneLabel(item.tone);
  toneTag.style.display = item.tone === "none" ? "none" : "inline-block";

  const repRow = document.getElementById("m-rep-row");
  if (item.rep) {
    repRow.style.display = "";
    document.getElementById("m-rep-icon").textContent = item.repIcon || "•";
    document.getElementById("m-rep-thai").textContent = nameThai;
    document.getElementById("m-rep-zh").textContent = item.rep.slice(nameThai.length).trim();
  } else {
    repRow.style.display = "none";
  }

  const classRow = document.getElementById("m-class-row");
  if (item.tone && item.tone !== "none") {
    classRow.style.display = "";
    document.getElementById("m-class").textContent = toneLabel(item.tone) + " (" + item.tone + ")";
  } else {
    classRow.style.display = "none";
  }

  document.getElementById("m-font-noto").textContent = item.c;

  // Play buttons
  wireInlinePlay("m-play-name", item.c, 1);
  wireInlinePlay("m-play-rep", item.c, 1);

  const playBtn = document.getElementById("m-play");
  playBtn.onclick = () => {
    playBtn.classList.add("playing");
    const audio = speak(item.c);
    if (audio) {
      audio.onended = audio.onerror = () => playBtn.classList.remove("playing");
    } else {
      setTimeout(() => playBtn.classList.remove("playing"), 600);
    }
  };

  renderLetterWords(item.c);
  document.getElementById("modal-backdrop").classList.add("open");
  document.getElementById("modal").scrollTop = 0;
  showStrokeSample(item.c);
}

// 會話課裡含這個字母的詞：一次 6 個，短的先出，「換一批」往下翻
const PAGE = 6;
const MARKS = "\u0e31\u0e34-\u0e3a\u0e47-\u0e4e";   // 跟著子音寫在上下的母音、聲調符號

function highlight(th, letter) {
  return th.replace(new RegExp(`${letter}[${MARKS}]*`, "g"), m => `<b class="lw-hit">${m}</b>`);
}

function renderLetterWords(letter) {
  const box = document.getElementById("m-words");
  const words = LETTER_WORDS[letter] || [];
  box.hidden = !words.length;
  if (!words.length) { box.innerHTML = ""; return; }
  let page = 0;
  const pages = Math.ceil(words.length / PAGE);
  const draw = () => {
    const list = words.slice(page * PAGE, page * PAGE + PAGE);
    box.innerHTML = `
      <div class="lw-head"><span class="lw-title">會話課的字</span><span class="lw-count">${words.length} 個裡的第 ${page + 1} 批</span></div>
      <div class="lw-list">${list.map((w, i) => `
        <button class="lw-word" data-i="${i}">
          <span class="lw-th">${highlight(w.th, letter)}</span>
          <span class="lw-th-noto">${highlight(w.th, letter)}</span>
          <span class="lw-zh">${w.zh}</span>
          <span class="lw-lesson">${w.lesson}</span>
        </button>`).join("")}</div>
      ${pages > 1 ? `<button class="lw-more">換一批</button>` : ""}`;
    box.querySelectorAll(".lw-word").forEach(btn => {
      btn.onclick = () => {
        box.querySelectorAll(".lw-word.playing").forEach(b => b.classList.remove("playing"));
        btn.classList.add("playing");
        const audio = playFile(list[btn.dataset.i].audio);
        audio.onended = audio.onerror = () => btn.classList.remove("playing");
      };
    });
    const more = box.querySelector(".lw-more");
    if (more) more.onclick = () => { stopSpeaking(); page = (page + 1) % pages; draw(); };
  };
  draw();
}

export function closeModal() {
  stopStrokeSample();
  document.getElementById("modal-backdrop").classList.remove("open");
  stopSpeaking();
}

export function initModal() {
  document.getElementById("modal-close").onclick = closeModal;
  document.getElementById("modal-backdrop").onclick = (e) => {
    if (e.target.id === "modal-backdrop") closeModal();
  };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });
}
