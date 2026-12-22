// Every letter, vowel and tone mark has audio for both play buttons, every word has its clip,
// the plain combo board is silent, and nothing extra ships.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const load = async file => import('data:text/javascript;base64,' + Buffer.from(await readFile(new URL(file, root), 'utf8')).toString('base64'));
const { SPEECH } = await load('data/speech.js');
const items = [...(await load('data/consonants.js')).CONSONANTS, ...(await load('data/vowels.js')).VOWELS, ...(await load('data/tones.js')).TONES];
const needed = new Set();
for (const { c } of items) {
  assert.equal(SPEECH[c]?.length, 2, c + ' has letter and name audio');
  for (const src of SPEECH[c]) { assert.match(src, /^(book|aom)\/[฀-๿_]+\.mp3$/, c + ' audio path'); needed.add(src); }
}
assert.equal(Object.keys(SPEECH).length, items.length, 'no audio for unknown items');
const { allCombos, COMBO_WORDS, allTonedCombos, allFinalCombos, allBoard, wordAudio } = await load('data/combos.js');
const combos = allCombos();
assert.equal(new Set(combos.map(x => x.syl)).size, 32 * 28, '32 consonants x 28 vowels, all distinct (2026-12-22 ร ท)');
for (const { syl, audio } of combos) { assert.ok(!syl.includes('◌'), syl + ' is fully built'); if (audio) needed.add(audio); }
assert.ok(combos.every(x => !x.audio), 'plain board is silent (2026-12-10)');
for (const w of Object.keys(COMBO_WORDS)) assert.ok(combos.some(x => x.syl === w), w + ' is on the board');
// 聲調（2026-11-17、11-24 課）：ก จ ด ต บ ป อ × 16 個母音 × 4 個符號；課本 CD 有的 9 個母音有音檔，其他不出聲
// 2026-12-01 課：高字音 ข ฉ ถ ฝ ห × 16 個母音 × ◌่ ◌้；◌ัว 加入聲調母音（課本沒有，不出聲）
// 2026-12-08 課：高字音 ผ ส、低字音 ม ย ช ซ × 16 個母音 × ◌่ ◌้（低字音 ◌่ 念 ˋ、◌้ 念 ~）
// 2026-12-15 課：低字音 ง ล พ ฟ น ว ค × 16 個母音 × ◌่ ◌้
// 2026-12-22 課：低字音 ร ท × 16 個母音 × ◌่ ◌้
const toned = allTonedCombos();
assert.equal(new Set(toned.map(x => x.syl)).size, 7 * 16 * 4 + 20 * 16 * 2, 'mid x4 marks + high/low x2 marks, all distinct');
for (const x of toned.filter(x => 'ขฉถฝหผสมยชซงลพฟนวครท'.includes(x.c))) assert.ok('่้'.includes(x.mark), x.syl + ': high and low consonants take only ่ ้');
for (const x of toned.filter(x => 'มยชซงลพฟนวครท'.includes(x.c))) assert.ok(x.roma.endsWith(x.mark === '่' ? 'ˋ' : '~'), x.syl + ': low ่ is ˋ, ้ is ~');
const midSilent = ['◌ู', 'แ◌', '◌ือ', 'เ◌อ', 'เ◌ือ', 'เ◌ีย', '◌ัว'];
const highBook = { ข: 9, ฝ: 10, ถ: 11, ฉ: 11, ห: 11, ผ: 12, ส: 12, ม: 14, ย: 15, ช: 15, ซ: 15, ง: 15, ล: 15, พ: 15, ฟ: 15, น: 4, ว: 11, ค: 13, ร: 14, ท: 14 };
for (const { syl, c, v, audio } of toned) {
  if (!(c in highBook) && midSilent.includes(v)) { assert.equal(audio, null, syl + ' has no book clip'); continue; }
  if (!audio) continue;
  assert.match(audio, /^book\/tone\/.+\.mp3$/, syl + ' book clip');
  needed.add(audio);
}
assert.equal(toned.filter(x => !(x.c in highBook) && x.audio).length, 252, '7 x 9 x 4 mid toned cells have a book clip');
for (const [c, n] of Object.entries(highBook)) assert.equal(toned.filter(x => x.c === c && x.audio).length, n * 2, c + ' book clips');
// 尾音（2026-12-22 課）：32 個子音 × 11 個母音 × 清尾音 น × 能用的調號（中字音 4 個、高低字音 2 個、還沒教調號的不加）
const finals = allFinalCombos();
const marked = new Map(toned.map(x => [x.c, new Set(toned.filter(y => y.c === x.c).map(y => y.mark)).size]));
assert.equal(new Set(finals.map(x => x.syl)).size, [...new Set(combos.map(x => x.c))].reduce((n, c) => n + 11 * (1 + (marked.get(c) || 0)), 0), 'final cells all distinct');
assert.ok(finals.every(x => x.syl.endsWith('น') && !/[◌ะ]/.test(x.syl)), '◌ะ is written ◌ั before a final');
assert.equal(finals.filter(x => x.audio).length, 40, 'Lesson 3 and 4 tables: 8 rows x 5 tones have a book clip');
for (const { audio } of finals) if (audio) { assert.match(audio, /^book\/final\/.+น\.mp3$/); needed.add(audio); }
const board = allBoard();
assert.equal(new Set(board.map(x => x.syl)).size, board.length, 'no spelling appears twice on the board');
const { WORDS } = await load('data/words.js');
for (const w of WORDS) {
  assert.equal(w.syllables.join(''), w.th, w.th + ' syllables spell the word');
  for (const s of w.syllables) assert.ok(board.some(x => x.syl === s), w.th + ': ' + s + ' is on the board');
  needed.add(wordAudio(w));
}
assert.equal(new Set(WORDS.map(w => w.th)).size, WORDS.length, 'no duplicate words');
const { CLASS_WORDS } = await load('data/class-words.js');
for (const w of CLASS_WORDS) {
  assert.equal(w.syllables.join(''), w.th, w.th + ' syllables spell the class word');
  for (const s of w.syllables) assert.ok(board.some(x => x.syl === s), w.th + ': ' + s + ' is on the board');
  needed.add(wordAudio(w));
}
assert.equal(new Set(CLASS_WORDS.map(w => w.th)).size, CLASS_WORDS.length, 'no duplicate class words');
for (const dir of ['book', 'book/tone', 'book/final', 'book/word', 'aom']) {
  const files = new Set((await readdir(new URL(`audio/${dir}/`, root), { withFileTypes: true })).filter(f => f.isFile()).map(f => `${dir}/${f.name}`));
  for (const f of needed) if (f.slice(0, f.lastIndexOf('/')) === dir) assert.ok(files.has(f), 'missing audio/' + f);
  for (const f of files) assert.ok(needed.has(f), 'unused audio/' + f);
}
console.log(`PASS: ${items.length} entries + ${combos.length} combos + ${toned.length} toned + ${finals.length} finals; ${needed.size} clips present (book + Aom), none unused.`);
