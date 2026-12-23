> See [Part 13.1](part13-1.md) for the current language settings and duration limits. The original setup follows.

# Audio upload and local transcription

Authenticated `POST /items/audio` accepts one multipart field named `file`. Use a `.wav` file with 16 kHz mono 16-bit PCM, at most 30 seconds and 1 MiB. The API validates the RIFF chunks and calculates duration from the sample bytes. For direct M4A capture, use the [M4A setup and smoke test](m4a-upload-transcription.md).

The API captures the original in the private `secondbrain-audio` bucket at `<user-id>/<item-id>.wav` and queues it on the existing Redis worker. A `201` confirms capture. The item reaches `ready` after the worker saves the transcript in `extracted_text`. A failed transcription leaves the original available for a retry. Audio inference runs locally with `whisper.cpp`. The existing optional LLM enrichment can send extracted text to its configured provider. Start the worker with `LLM_API_KEY=` for the local-only smoke test.

## 1. Set up the development services

1. Apply [migration 0004](../database/migrations/0004_audio_upload.sql) in the **development** Supabase project after migrations 0001–0003.
2. Create a **private** Supabase Storage bucket named `secondbrain-audio`. Set its file size limit to 1,048,576 bytes and its permitted MIME type to `audio/wav`. The existing backend and worker service role handles object access.
3. Install [whisper.cpp](https://formulae.brew.sh/formula/whisper.cpp) and download the English base model outside the Git checkout.

```bash
brew install whisper.cpp
audio_model_dir="$HOME/Library/Application Support/SecondBrain/models"
mkdir -p "$audio_model_dir"
curl -fL --retry 2 \
  https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin \
  -o "$audio_model_dir/ggml-base.en.bin"
(
  cd "$audio_model_dir" &&
  printf '%s  %s\n' a03779c86df3323075f5e796cb2ce5029f00ec8869eee3fdfb897afe36c6d002 ggml-base.en.bin |
    shasum -a 256 -c
)
```

Continue once the model check prints `ggml-base.en.bin: OK`.

## 2. Build and restart

From `~/Desktop/SecondBrain`, run `npm test && npm run typecheck && npm run build`. Stop the old API and any old worker consuming the same Redis queue. Keep the existing development Redis connection running.

In one terminal, from the repo, start the updated worker:

```bash
AUDIO_WHISPER_MODEL="$HOME/Library/Application Support/SecondBrain/models/ggml-base.en.bin" \
AUDIO_WHISPER_PATH="$(command -v whisper-cli)" \
LLM_API_KEY= npm run start --workspace=worker
```

In a second terminal, from the repo, start the API:

```bash
npm run start --workspace=backend
```

## 3. Upload one clip and verify persisted text

Run the next block in Bash. Use the same development login as the image OCR smoke test. The silent prompt keeps the access token out of shell history, and the header is passed through a file descriptor rather than a curl argument.

```bash
read -r -s -p "Development access token: " SB_ACCESS_TOKEN
printf '\n'
audio_sample="$HOME/Downloads/SecondBrain-Audio-Transcription/samples/audio-smoke.wav"
audio_capture=$(mktemp)
curl -fsS \
  -H @<(printf 'Authorization: Bearer %s\n' "$SB_ACCESS_TOKEN") \
  -F "file=@$audio_sample;type=audio/wav" \
  -o "$audio_capture" -w 'HTTP %{http_code}\n' \
  http://127.0.0.1:4000/items/audio
audio_id=$(node -p 'JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8")).id' "$audio_capture")
printf 'Captured item %s\n' "$audio_id"
rm -f "$audio_capture"
```

Expect HTTP `201` and an item UUID. After the worker reports the item processed, run:

```bash
curl -fsS \
  -H @<(printf 'Authorization: Bearer %s\n' "$SB_ACCESS_TOKEN") \
  http://127.0.0.1:4000/items |
  node -e '
    const id = process.argv[1];
    const items = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
    const item = items.find(candidate => candidate.id === id);
    if (!item) { console.error("Captured item missing from GET /items"); process.exit(1); }
    const { source_type, status, extracted_text } = item;
    console.log(JSON.stringify({ id, source_type, status, extracted_text }, null, 2));
    const text = (extracted_text || "").toLowerCase().replace(/[^a-z]/g, "");
    if (source_type !== "audio" || status !== "ready" ||
        !text.includes("bluenotebook") || !text.includes("kitchentable")) process.exitCode = 1;
  ' "$audio_id"
```

The supplied clip says **“The blue notebook is on the kitchen table.”** The check passes with `source_type: "audio"`, `status: "ready"`, and the expected words in `extracted_text`. To verify the database separately, select the same row in the development Supabase Table Editor and compare its `extracted_text`. Then run `unset SB_ACCESS_TOKEN`.

If the item is still `processing`, check the worker logs and repeat the GET. After correcting a model, worker, or Redis setup issue, reuse the saved clip with `npm run requeue:audio --workspace=backend -- "$audio_id"`.

To try a Voice Memos clip after the smoke test, use a short English recording and convert it with FFmpeg:

```bash
ffmpeg -i recording.m4a -t 30 -vn -ac 1 -ar 16000 -c:a pcm_s16le recording.wav
```
