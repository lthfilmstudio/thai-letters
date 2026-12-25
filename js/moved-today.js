// 2026-12-25 起，每天的練習搬到新站 chuea，「今天」只留一顆按鈕。
// 原本的畫面還在 today.js；要復原，把 main.js 的 import 改回 "./today.js" 就好。
export function renderToday() {
  document.getElementById("today").innerHTML = `
    <div class="today-card today-moved">
      <p class="today-status">今天的練習搬家了</p>
      <p class="quick-note">會話課和字母課現在一起練，一天一段話。</p>
      <a class="quick-main" href="https://chuea.lthfilmstudio.com/">開始今天的練習</a>
      <p class="quick-note">字母卡、筆順、拼字盤和單字，還是在這裡。</p>
    </div>`;
}
