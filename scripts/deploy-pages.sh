#!/bin/bash
# Deploy to Cloudflare Pages (project thai-letters, behind Cloudflare Access).
# Copies only what the site serves into dist/; functions/ (the Access check) is picked up
# from the repo root by wrangler. audio/book comes from scripts/cut-book-audio.py (not in git).
set -euo pipefail
cd "$(dirname "$0")/.."
node scripts/test-speech.mjs
node scripts/test-strokes.mjs > /dev/null
node --test tests/*.test.js > /dev/null
rm -rf dist && mkdir -p dist/assets dist/audio
cp index.html manifest.json sw.js dist/
cp -R css js data dist/
cp -R assets/icons dist/assets/
cp -R audio/book audio/aom audio/class dist/audio/
npx -y wrangler@4 pages deploy dist --project-name thai-letters --branch main --commit-dirty=true
# The chuea site is built from this one's letters; refresh it too. A failure there never affects this deploy.
../one-passage/scripts/update.sh || echo "WARNING: chuea 沒有更新，線上維持原版；原因在上面。" >&2
