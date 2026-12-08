import { openModal } from "./modal.js";

export function renderCatTabs(containerId, categories, state, onChange) {
  const el = document.getElementById(containerId);
  el.innerHTML = "";
  categories.forEach(cat => {
    const btn = document.createElement("button");
    btn.className = "cat-tab" + (cat.id === state.category ? " active" : "");
    btn.innerHTML = `${cat.label}<span class="count">${cat.count}</span>`;
    btn.onclick = () => { state.category = cat.id; onChange(); };
    el.appendChild(btn);
  });
}

// 長母音（แ◌ะ、เ◌อะ）大字＋小字會超出卡片：量實際寬度，超過就整組等比縮小
function fitChars(el) {
  el.style.setProperty("--fit", 1);
  const avail = el.clientWidth;
  if (!avail) return; // 分頁沒顯示時量不到，等 ResizeObserver 再叫
  const kids = [...el.children].map(c => c.getBoundingClientRect());
  const used = Math.max(...kids.map(r => r.right)) - Math.min(...kids.map(r => r.left));
  if (used > avail) el.style.setProperty("--fit", (avail / used * 0.95).toFixed(3));
}
const fitObserver = new ResizeObserver(entries => entries.forEach(e => fitChars(e.target)));
document.fonts.ready.then(() => document.querySelectorAll(".letter-chars").forEach(fitChars));

export function renderBrowse(categories, state) {
  renderCatTabs("cat-tabs", categories, state, () => {
    state.toneFilter = "all";
    renderBrowse(categories, state);
  });

  const tf = document.getElementById("tone-filter");
  tf.classList.toggle("visible", state.category === "consonant");
  tf.querySelectorAll(".tone-pill").forEach(pill => {
    pill.classList.toggle("active", pill.dataset.tone === state.toneFilter);
    pill.onclick = () => {
      state.toneFilter = pill.dataset.tone;
      renderBrowse(categories, state);
    };
  });

  const catData = categories.find(c => c.id === state.category).data;
  let data = catData;
  if (state.category === "consonant" && state.toneFilter !== "all") {
    data = data.filter(d => d.tone === state.toneFilter);
  }

  const grid = document.getElementById("grid");
  grid.innerHTML = "";

  if (data.length === 0) {
    grid.innerHTML = '<div class="empty-state">這個分類下沒有項目</div>';
  } else {
    data.forEach(item => {
      const card = document.createElement("div");
      card.className = "letter-card";
      card.dataset.tone = item.tone;
      card.innerHTML = `
        <div class="letter-chars">
          <span class="letter-char-sarabun">${item.c}</span>
          <span class="letter-char-noto">${item.c}</span>
        </div>
        <div class="letter-meta">
          <div class="letter-romanization">${item.roma}</div>
        </div>
      `;
      card.onclick = () => openModal(item);
      grid.appendChild(card);
      fitObserver.observe(card.querySelector(".letter-chars"));
    });
  }

  document.getElementById("stat-total").textContent = catData.length;
  document.getElementById("stat-current").textContent = data.length;
}
