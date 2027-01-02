#!/bin/bash
# Optional. Requires Python Playwright, local browser binaries and a finished Next build.
set -eu
umask 077
cd "$(dirname "$0")/../.."
repo="$PWD"
test -f frontend/.next/BUILD_ID || { echo "Build the frontend first"; exit 1; }
tmp=$(mktemp -d "${TMPDIR:-/tmp}/secondbrain-fixture.XXXXXXXX")
api=''
web=''
cleanup(){
  if [ -n "$web" ]; then kill "$web" 2>/dev/null || true; fi
  if [ -n "$api" ]; then kill "$api" 2>/dev/null || true; fi
  rm -rf "$tmp"
}
trap cleanup EXIT
mkdir "$tmp/frontend"
cp -R frontend/.next frontend/public frontend/package.json "$tmp/frontend/"
ln -s "$repo/node_modules" "$tmp/node_modules"
if [ -d frontend/node_modules ]; then ln -s "$repo/frontend/node_modules" "$tmp/frontend/node_modules"; fi
cd "$tmp"
printf '%s\n' 'PORT=4211' 'SUPABASE_URL=http://127.0.0.1:4211' 'SUPABASE_ANON_KEY=fixture' > .env
env -i PATH="$PATH" HOME="$tmp" PORT=4211 SB_QUIZ_SAMPLE=1 SB_FLASH_SAMPLE=1 node "$repo/tests/phone/fixture.mjs" &
api=$!
start(){
  (cd frontend; exec env -i PATH="$PATH" HOME="$tmp" NEXT_TELEMETRY_DISABLED=1 "$@" ../node_modules/.bin/next start -H 127.0.0.1 -p 3211) &
  web=$!
  sleep 2
  kill -0 "$api" "$web"
}
start
python3 "$repo/tests/flashcards/browser.py" server "$@"
