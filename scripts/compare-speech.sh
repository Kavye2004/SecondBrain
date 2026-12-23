#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
models="$HOME/Library/Application Support/SecondBrain/models"
export AUDIO_WHISPER_PATH="$(command -v whisper-cli)"
export AUDIO_WHISPER_LANGUAGE="${2:-hi}"
clip="${1:-$HOME/Downloads/06-13 Part1 Hiring a Maid.wav}"
if [[ ! -f "$clip" ]]; then
  clip=$(osascript -e 'POSIX path of (choose file with prompt "Choose your Hindi WAV")')
fi
for size in small medium; do
  export AUDIO_WHISPER_MODEL="$models/ggml-$size.bin"
  [[ -r "$AUDIO_WHISPER_MODEL" ]] || { echo "Missing $size model"; exit 1; }
  echo "=== $size · $AUDIO_WHISPER_LANGUAGE ==="
  start=$SECONDS
  result=$(node worker/dist/transcribe-local.js --adaptive "$clip")
  echo "$result"
  dir=${result##*Local transcript and subtitles saved in }
  echo "Elapsed $((SECONDS-start)) seconds"
  cat "$dir/transcript.txt"
  cat "$dir/review.txt"
done
