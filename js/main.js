import { CONSONANTS } from "../data/consonants.js";
import { VOWELS }     from "../data/vowels.js";
import { TONES }      from "../data/tones.js";
import { renderBrowse } from "./browse.js";
import { initModal }    from "./modal.js";
import { renderCombo }  from "./combo.js";
import { renderWords }  from "./words.js";
import { renderToday }  from "./today.js";
import { playFile, stopSpeaking } from "./audio.js";
import { openToneQuiz } from "./quick.js";

const CATEGORIES = [
  { id: "consonant", label: "子音",   count: CONSONANTS.length, data: CONSONANTS },
  { id: "vowel",     label: "母音",   count: VOWELS.length,     data: VOWELS     },
  { id: "tone",      label: "聲調符號", count: TONES.length,    data: TONES      }
];

const state = {
  mode: "today",
  category: "consonant",
  toneFilter: "all"
};

// 測驗／書寫／今日複習已移除，清掉它們留下的複習紀錄
try { localStorage.removeItem("thai-letters-v1"); } catch {}

initModal();

document.querySelectorAll("[data-quiz]").forEach(btn => {
  btn.onclick = () => openToneQuiz(btn.dataset.quiz);
});

// 單字、快讀與測驗共用同一組比較音。換音或離開時清除播放標示。
document.querySelector(".app").addEventListener("click", event => {
  const btn = event.target.closest("[data-tone-clip]");
  if (!btn) return;
  const status = btn.closest(".tone-step").querySelector('[role="status"]');
  status.textContent = "";
  const audio = playFile(btn.dataset.toneClip);
  audio.onplaying = () => btn.classList.add("playing");
  audio.onpause = audio.onended = () => btn.classList.remove("playing");
  audio.onerror = () => {
    btn.classList.remove("playing");
    status.textContent = "播放失敗，請確認網路或重新登入。";
  };
});

document.querySelectorAll(".mode-btn").forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll(".mode-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    state.mode = btn.dataset.mode;
    stopSpeaking();
    document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
    document.getElementById("view-" + state.mode).classList.add("active");

    if (state.mode === "today") renderToday();
    if (state.mode === "browse") renderBrowse(CATEGORIES, state);
    if (state.mode === "combo") renderCombo();
    if (state.mode === "words") renderWords();
  };
});

renderBrowse(CATEGORIES, state);
renderToday();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js");
}
