#!/bin/bash
# Private Wi-Fi test with the real compiled frontend and a temporary fake API.
set -eu
umask 077
cd "$(dirname "$0")/../.."
root="$PWD"
host="$1"
node -e 'let ip=process.argv[1];if(!require("node:net").isIPv4(ip)||!/^(127\.0\.0\.1$|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip))process.exit(1)' "$host"
test -f frontend/.next/BUILD_ID || { echo 'Run the installer check first.'; exit 1; }
tmp=$(mktemp -d "/tmp/secondbrain-phone.XXXXXXXX")
api=''
web=''
cleanup(){
  if [ -n "$web" ]; then kill "$web" 2>/dev/null || true; fi
  if [ -n "$api" ]; then kill "$api" 2>/dev/null || true; fi
  rm -rf "$tmp"
}
trap cleanup EXIT
trap 'exit 0' INT TERM HUP
mkdir "$tmp/frontend"
cp -R frontend/.next frontend/public frontend/package.json "$tmp/frontend/"
ln -s "$root/node_modules" "$tmp/node_modules"
if [ -d frontend/node_modules ]; then ln -s "$root/frontend/node_modules" "$tmp/frontend/node_modules"; fi
cd "$tmp"
printf '%s\n' PORT=4182 SUPABASE_URL=http://127.0.0.1:4182 SUPABASE_ANON_KEY=fixture > .env
env -i PATH="$PATH" HOME="$tmp" SB_QUIZ_SAMPLE=1 node "$root/tests/phone/fixture.mjs" &
api=$!
sleep 1
kill -0 "$api" || { echo 'Port 4182 unavailable. Stop the other test first.'; exit 1; }
(cd frontend; exec env -i PATH="$PATH" HOME="$tmp" NEXT_TELEMETRY_DISABLED=1 SB_STARTUP_TIMING=1 ../node_modules/.bin/next start -H "$host" -p 3182) &
web=$!
sleep 2
kill -0 "$api" "$web"
echo "On your phone, use a private browser tab on this trusted Wi-Fi."
echo "Open http://$host:3182/library"
echo "Test email   reader@example.invalid"
echo "Test password   sample-only-42"
echo "Sample data only. Never enter a real password or private information."
echo "Open The water cycle and choose Flashcards or Take quiz."
echo "Try New item → Share to Library. Sample entries reset when you stop. File bytes are discarded."
echo "Press Control+C to stop. Automatic stop in 15 minutes."
for ((i=0; i<900; i++)); do
  kill -0 "$api" "$web" 2>/dev/null || exit 1
  sleep 1
done
