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
printf '%s\n' 'PORT=4182' 'SUPABASE_URL=http://127.0.0.1:4182' 'SUPABASE_ANON_KEY=fixture' > .env
env -i PATH="$PATH" HOME="$tmp" node "$repo/tests/phone/fixture.mjs" &
api=$!
start(){
  (cd frontend; exec env -i PATH="$PATH" HOME="$tmp" NEXT_TELEMETRY_DISABLED=1 "$@" ../node_modules/.bin/next start -H 127.0.0.1 -p 3182) &
  web=$!
  sleep 2
  kill -0 "$api" "$web"
}
start
if [ "$#" = 0 ]; then set -- chromium webkit; fi
python3 "$repo/tests/phone/browser.py" "$@"
python3 "$repo/tests/phone/chat-context.py" fixture "$@"
python3 "$repo/tests/phone/trash.py" fixture "$@"
python3 "$repo/tests/phone/duplicates.py" fixture "$@"
python3 "$repo/tests/phone/export.py" fixture "$@"
python3 "$repo/tests/phone/style.py" fixture "$@"
python3 "$repo/tests/phone/modes.py" fixture "$@"
kill "$web"; wait "$web" || true
web=''
start SB_ACCOUNT_SECRET="$(printf '%064d' 0)" SB_GOOGLE_CLIENT_ID=123-fixture.apps.googleusercontent.com
python3 "$repo/tests/phone/startup.py"
