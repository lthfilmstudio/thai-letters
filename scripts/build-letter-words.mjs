// 字母詳細頁的「會話課的字」：每個學過的子音，從清心安神（thai-review）會話課字卡挑出含這個字母的詞。
// 收錄條件：詞裡每個子音都是拼字盤上學過的（尾音、聲調、還沒上拼字盤的母音都不管）——字母掛在已經會講的詞上。
// 老師教了新字母、combos.js 擴充後重跑一次：
//   node scripts/build-letter-words.mjs <thai-review 的資料夾>
// 資料夾裡要有 data.json 與 out/site-preview/audio-manifest.json；音檔複製到 audio/class/，找不到音檔的詞不收。
import { readFile, writeFile, copyFile, mkdir, access } from 'node:fs/promises';
import { join } from 'node:path';
import { allBoard } from '../data/combos.js';

const PER_LETTER = 30;   // 每個字母最多收幾個詞（短的、早教的優先）
const MAX_LEN = 14;      // 太長的句子不收，字母頁是看字不是讀課文

const src = process.argv[2];
if (!src) { console.error('用法：node scripts/build-letter-words.mjs <thai-review 的資料夾>'); process.exit(1); }
const root = new URL('../', import.meta.url);
const exists = p => access(p).then(() => true, () => false);

const CONSONANT = /[ก-ฮ]/g;
const learned = [...new Set(allBoard().map(x => x.syl).join('').match(CONSONANT))];
const clean = t => (t || '').split('/')[0].replace(/[\s?!.,]/g, '');   // 男女變體取第一個，去空白標點

const data = JSON.parse(await readFile(join(src, 'data.json'), 'utf8'));
const manifest = JSON.parse(await readFile(join(src, 'out/site-preview/audio-manifest.json'), 'utf8'));
const clips = new Map();
for (const [key, x] of Object.entries(manifest.items)) {
  const th = clean(x.thai);
  if (!clips.has(th)) clips.set(th, { key, path: join(src, 'out/site-preview', x.path) });
}

const pool = [], seen = new Set();
let order = 0;
for (const lesson of data.lessons) {
  if (lesson.title.startsWith('R')) continue;   // 字母班的分頁不是會話課
  for (const card of lesson.cards) {
    const th = clean(card.thai);
    order++;
    if (!th || seen.has(th) || th.length > MAX_LEN || !/^[ก-๛]+$/.test(th) || /[๐-๙]/.test(th)) continue;
    const cons = th.match(CONSONANT) || [];
    if (!cons.length || cons.some(c => !learned.includes(c))) continue;
    if (!clips.has(th)) continue;
    seen.add(th);
    pool.push({ th, zh: card.zh, lesson: lesson.title, order, cons: new Set(cons), clip: clips.get(th) });
  }
}
pool.sort((a, b) => a.th.length - b.th.length || a.order - b.order);

await mkdir(new URL('audio/class/', root), { recursive: true });
const out = {}, used = new Map();
let copied = 0;
for (const letter of learned) {
  const picks = pool.filter(w => w.cons.has(letter)).slice(0, PER_LETTER);
  if (!picks.length) continue;
  out[letter] = picks.map(w => ({ th: w.th, zh: w.zh, lesson: w.lesson, audio: `class/${w.clip.key}.mp3` }));
  for (const w of picks) used.set(w.clip.key, w.clip.path);
}
for (const [key, path] of used) {
  const target = new URL(`audio/class/${key}.mp3`, root);
  if (await exists(target)) continue;
  await copyFile(path, target);
  copied++;
}

const body = Object.entries(out).map(([l, ws]) => `  "${l}": [\n${ws.map(w => '    ' + JSON.stringify(w)).join(',\n')}\n  ]`).join(',\n');
await writeFile(new URL('data/letter-words.js', root),
  `// 每個學過的子音，會話課（清心安神）裡含這個字母、而且其他子音也都學過的詞。\n// 由 scripts/build-letter-words.mjs 產生，不要手改；老師教了新字母後重跑。\nexport const LETTER_WORDS = {\n${body}\n};\n`);
console.log(`學過的子音 ${learned.length} 個、可用的詞 ${pool.length} 個、收進字母頁 ${used.size} 個（新複製音檔 ${copied} 個）`);
console.log(Object.entries(out).map(([l, ws]) => `${l}${ws.length}`).join(' '));
