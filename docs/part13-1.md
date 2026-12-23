# Part 13.1 · Local speech and subtitles

Use a short recording you have permission to process. The local command reads a file on this computer. It does not call Supabase, queue enrichment, register an item or send media to a provider. The web upload path still uses private storage and the existing enrichment settings.

| Entry point | Formats | Limit |
|---|---|---|
| New item → File | PCM WAV, mono 16 kHz 16-bit | 30 seconds, 1 MiB |
| New item → File | M4A with one AAC or ALAC track | 120 seconds, 1 MiB |
| Local command | WAV, M4A, MP4 or MOV | 120 seconds of decoded audio, 256 MiB input |

Video preview uses the first audio track, ignores images and does not interpret slides. The decoder accepts up to four streams. Captions are relative to the decoded audio, so initial offsets and edits can affect sync. Leave a little headroom for codec padding. Overlong audio is rejected rather than saved as an incomplete transcript.

## Mac setup

From the repository root, check the worker terminal for ffmpeg, ffprobe and whisper-cli. If missing, see the [original setup](audio-upload-transcription.md) and [M4A instructions](m4a-upload-transcription.md). Reuse the original model if present. The example below assumes the English model from the original setup. Use your actual absolute path if different.

```bash
export AUDIO_WHISPER_MODEL="$HOME/Library/Application Support/SecondBrain/models/ggml-base.en.bin"
export AUDIO_WHISPER_LANGUAGE=en
command -v whisper-cli && command -v ffmpeg && command -v ffprobe && test -r "$AUDIO_WHISPER_MODEL"
npm run build --workspace=worker
```

For Hindi or mixed-language recordings use a multilingual whisper.cpp model such as ggml-small.bin. Set AUDIO_WHISPER_MODEL to its absolute path and AUDIO_WHISPER_LANGUAGE to hi for primarily Hindi or auto for detection. The default remains en. Detection can choose the wrong language on short clips, and mixed speech needs manual review. No automatic model download. Set these values in the worker shell or edit existing entries in the private root .env, with full paths and no shell variables. Restart the worker after changes.

## Verify locally

```bash
clip=$(osascript -e 'POSIX path of (choose file with prompt "Choose a short spoken recording")') &&
npm run transcribe:local --workspace=worker -- "$clip"
```

Open the newly created SecondBrain-Transcript- folder beside the input. It holds transcript.txt and captions.srt. Check the first and last spoken sentences, names, numbers and timestamps. Each run writes a fresh directory. Avoid synced folders if local-only storage matters. No raw transcript is printed by the command. Both files are private local exports. Remove them when finished.

## Verify the app

Restart the frontend and worker. Keep the API and Redis running. For a local-only enrichment test run LLM_API_KEY= npm run dev:worker in the same configured shell. Upload a clear 40–60 second M4A under 1 MiB. Refresh after processing, read the last sentence, then try semantic search. Verify an existing WAV still works. A silent clip should fail, and a rejected file must not replace existing transcripts. The digital-silence check cannot detect every case of noise, music or hallucination. Existing items are unchanged. In-app video uploads and saved timestamp navigation are deferred to 13.2.

## Recovery

Before editing, use the installer's printed reverse-patch command to undo the source changes. Rebuild and restart the worker and frontend. No database or bucket changes are needed. Preserve existing uploads and local exports separately.

[Whisper CLI reference](https://github.com/ggml-org/whisper.cpp/blob/master/examples/cli/README.md)

## Part 13.1A · Adaptive preview

Run npm run build --workspace=worker, then bash scripts/compare-speech.sh for the original Hindi recording, or pass an absolute clip path and language code. The command runs Small and Medium sequentially. It prints private transcript text to your terminal. Both models must be present under the original models directory. For one model, use npm run transcribe:local --workspace=worker -- --adaptive "/absolute/path/file.wav" with the model and language set in your shell.

The experimental preview estimates audible intervals from 20 ms peak levels. It groups up to three intervals with overlapping quiet margins and retries suspect groups one section at a time. Lines and activity intervals can disagree even when words are correct. Repeated lines are flagged because repetitions can be intentional. Check review.txt and captions.srt, especially times and numbers, against the source. Activity timing is approximate. Dense or highly fragmented recordings revert to the original pass. Jobs and normal previews still use whole-file recognition. No new database changes.

Test an unseen recording too before adopting a model. Optional Mac cleanup after testing: stop running workers, check any separate launch scripts and run bash scripts/trash-base-en.sh only if no other tools need that English model. This checks the current shell and root .env, not other processes. It moves only the base English file to Trash. Disk space is recovered when that file is removed from Trash.

## Part 13.1B · Retry checks

The adaptive preview preserves grouped numeric cues when pauses outnumber lines. It checks repeated phrases inside individual lines and records rejected alternatives for review. A retained number can still be wrong. Check the audio before using times or counts.

Optional Mac configuration from the repository root uses node scripts/use-small.mjs to select the verified multilingual Small model with auto detection. It backs up an edited .env in a private settings-backup directory under ~/Library/Application Support/SecondBrain and prints the directory. To undo, restore that .env before making any other configuration edits. Restart the worker in a fresh shell. The regular worker remains in whole-file mode. The comparison script forces Hindi by default.
