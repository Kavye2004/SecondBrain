> See [Part 13.1](part13-1.md) for the current language settings and duration limits. The original setup follows.

# Direct M4A upload and transcription

The existing authenticated `POST /items/audio` route accepts `.m4a` with `audio/mp4`, `audio/x-m4a`, or `audio/m4a`. It saves the original with the canonical media type `audio/mp4` in the private `secondbrain-audio` bucket. Each upload can be up to 1 MiB. This release supports a single AAC or Apple Lossless audio track and up to 120 seconds of decoded audio.

The API checks the extension, media type and container header before accepting an upload. The worker checks the stream, enforces the duration limit and converts the audio to temporary PCM for local Whisper. HTTP `201` confirms that the original was captured. Check `GET /items` for the final state. An unsupported stream or an overlong recording can reach `failed` after capture. If a tool was missing, install it and run `npm run requeue:audio --workspace=backend -- "<item-id>"` to retry the stored original.

## Development setup

1. Apply [migration 0005](../database/migrations/0005_m4a_upload.sql) to the **development** Supabase project after migration 0004.
2. Edit the existing private `secondbrain-audio` bucket. The allowed MIME types should include **both** `audio/wav` and `audio/mp4`. The limit remains 1 MiB.
3. On the machine running the worker, run `brew install ffmpeg` on macOS. Confirm both `ffmpeg -version` and `ffprobe -version` work in the worker terminal. Use the Whisper executable and model from the [WAV setup](audio-upload-transcription.md).
4. From the repo root, run `npm test && npm run typecheck && npm run build`. Stop old API and worker processes before starting the new build. Run the existing development Redis service.

In the worker terminal, from the repository:

```bash
AUDIO_WHISPER_MODEL="$HOME/Library/Application Support/SecondBrain/models/ggml-base.en.bin" \
AUDIO_WHISPER_PATH="$(command -v whisper-cli)" \
LLM_API_KEY= npm run start --workspace=worker
```

In the backend terminal, from the repository:

```bash
npm run start --workspace=backend
```

## Mac smoke test

With the backend and worker running, run the bundled script from your repository root. Pass your development test user's email. Enter its password at the hidden prompt. The script signs in to the development project configured in `.env`, uploads the M4A to the local API, and polls `GET /items` for the matching UUID. It prints the transcript and does not print the access token.

```bash
cd "$HOME/Desktop/SecondBrain"
/bin/bash "$HOME/Downloads/SecondBrain-M4A-Upload/smoke-m4a.sh" test_user@gmail.com
```

The supplied AAC fixture says **“The blue notebook is on the kitchen table.”** The check allows capitalization, punctuation and spacing differences. After that passes, drag a short recording from Voice Memos into Finder and pass its exported file as the second argument:

```bash
/bin/bash "$HOME/Downloads/SecondBrain-M4A-Upload/smoke-m4a.sh" \
  test_user@gmail.com "$HOME/Desktop/my-voice-memo.m4a"
```

Expect `ready` and a nonempty transcript for the recording. Use the item UUID to compare the same row in the development Supabase Table Editor if needed.
