import test from "node:test";
import assert from "node:assert/strict";
import { WORDS } from "../data/words.js";
import { BOARD, groupName, comparison, toneExplanation } from "../js/word-tones.js";

test("每個音節的例音先示範相同子音類別、調號與聲調，再換一個聲調", () => {
  for (const syl of new Set(WORDS.flatMap(w => w.syllables))) {
    const b = BOARD.get(syl);
    const [first, other] = comparison(b);
    assert.equal(groupName(first.c), groupName(b.c), syl);
    assert.equal(first.mark, b.mark, syl);
    assert.equal(first.tone, b.tone, syl);
    assert.notEqual(other.tone, b.tone, syl);
    if (first === b) assert.equal(first.v, other.v, syl);
    const html = toneExplanation(b);
    assert.equal(html.includes("同規則例音"), first !== b, syl);
    assert.doesNotMatch(html, /undefined|null/);
    const clips = [...html.matchAll(/data-tone-clip="([^"]+\.mp3)"/g)].map(m => m[1]);
    assert.equal(new Set(clips).size, 2, syl);
  }
});

test("優先配同聲母讀音與母音的例字，三四調號保留相同子音", () => {
  for (const [a, b] of [["สี่", "ซี่"], ["ซี่", "สี่"], ["ช้า", "ฉ้า"], ["ก๊า", "ก๋า"]])
    assert.deepEqual(comparison(BOARD.get(a)).map(x => x.syl), [a, b]);
  assert.match(toneExplanation(BOARD.get("ไป")), /活音節/);
  assert.match(toneExplanation(BOARD.get("เถาะ")), /短母音（死音節）/);
});
