// Every letter, vowel and tone mark has audio for both play buttons, every combo-board syllable
// has its clip, and nothing extra ships.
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
const { allCombos, COMBO_WORDS, allTonedCombos, allBoard, wordAudio } = await load('data/combos.js');
const combos = allCombos();
assert.equal(new Set(combos.map(x => x.syl)).size, 672, '24 consonants x 28 vowels, all distinct');
for (const { syl, audio } of combos) { assert.ok(!syl.includes('◌'), syl + ' is fully built'); if (audio) needed.add(audio); }
assert.deepEqual(combos.filter(x => !x.audio).map(x => x.syl), ['โขะ', 'หะ', 'หี', 'โหะ'], 'only these combos are muted');
for (const w of Object.keys(COMBO_WORDS)) assert.ok(combos.some(x => x.syl === w), w + ' is on the board');
// 聲調（2026-11-17、11-24 課）：ก จ ด ต บ ป อ × 15 個母音 × 4 個符號；課本 CD 有的 9 個母音有音檔，其他 6 個不出聲
const toned = allTonedCombos();
assert.equal(new Set(toned.map(x => x.syl)).size, 420, '7 consonants x 15 vowels x 4 tone marks, all distinct');
const silentVowels = ['◌ู', 'แ◌', '◌ือ', 'เ◌อ', 'เ◌ือ', 'เ◌ีย'];
for (const { syl, v, audio } of toned) {
  if (silentVowels.includes(v)) { assert.equal(audio, null, syl + ' has no book clip'); continue; }
  assert.match(audio, /^book\/tone\/.+\.mp3$/, syl + ' book clip');
  needed.add(audio);
}
assert.equal(toned.filter(x => x.audio).length, 252, '7 x 9 x 4 toned cells have a book clip');
const board = allBoard();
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
  if (w.syllables.length > 1) needed.add('aom/' + w.th + '.mp3');
  else assert.ok(board.find(x => x.syl === w.th).audio, w.th + ' has its board clip');
}
assert.equal(new Set(CLASS_WORDS.map(w => w.th)).size, CLASS_WORDS.length, 'no duplicate class words');
for (const dir of ['book', 'book/tone', 'book/word', 'aom']) {
  const files = new Set((await readdir(new URL(`audio/${dir}/`, root), { withFileTypes: true })).filter(f => f.isFile()).map(f => `${dir}/${f.name}`));
  for (const f of needed) if (f.slice(0, f.lastIndexOf('/')) === dir) assert.ok(files.has(f), 'missing audio/' + f);
  for (const f of files) assert.ok(needed.has(f), 'unused audio/' + f);
}
console.log(`PASS: ${items.length} entries + ${combos.length} combos + ${toned.length} toned; ${needed.size} clips present (book + Aom), none unused.`);
