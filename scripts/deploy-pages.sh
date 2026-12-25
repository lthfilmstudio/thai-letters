#!/bin/bash
# Deploy to Cloudflare Pages (project thai-letters, behind Cloudflare Access).
# functions/ (redirect + Access check) is picked up from the repo root by wrangler.
# 復原整個網站：git revert 關站那個 commit（或看標記 before-close-20261225），再跑一次這支。
set -euo pipefail
cd "$(dirname "$0")/.."
node scripts/test-speech.mjs
node scripts/test-strokes.mjs > /dev/null
node --test tests/*.test.js > /dev/null
# 網站已搬到 chuea（2026-12-25），這裡只剩轉址和清除舊快取的 sw.js；教材仍在這個資料夾改。
mkdir -p dist/moved
cp sw.js dist/moved/
npx -y wrangler@4 pages deploy dist/moved --project-name thai-letters --branch main --commit-dirty=true
# The chuea site is built from this one's letters; refresh it too. A failure there never affects this deploy.
../one-passage/scripts/update.sh || echo "WARNING: chuea 沒有更新，線上維持原版；原因在上面。" >&2
