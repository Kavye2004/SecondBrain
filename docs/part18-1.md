# SecondBrain 18.1 · Source-linked quizzes

## Install on macOS

Use the existing 17.3 develop checkout with Git and Node 24. Stop running dev servers first.

```bash
cd ~/Desktop/SecondBrain
S="$HOME/Downloads/SecondBrain-18.1.sh"
bash "$S" plan && bash "$S" install
```

The installer checks local versions and stops on conflicting edits. It backs up affected originals in ~/Library/Application Support/SecondBrain/18.1 and prints the rollback command. Installation includes the quiz tests, regression checks and production build. No migration, model change or push is required. If needed, use the printed rollback command on the same checkout before committing.

## Try a round

Run `bash "$S" preview` for an offline sample. The preview opens The water cycle. Choose three questions and Start quiz. Pick an option or type the original words. Try Skip, then Open source. The reader highlights the supporting sentence. Resume quiz to continue. When the round ends, expand individual answers and use Retry missed to practise mistakes and skips.

For the phone fixture, run `bash "$S" phone-test` after installation. Use only the displayed test login and sample data on trusted private Wi-Fi. Open the printed address on your phone in a private tab, open The water cycle and tap Take quiz. The temporary server is accessible on that network. Stop it with Control+C.

For your own materials, start the usual frontend, backend and worker in separate terminals. Open a processed source with text or transcript cues, choose Take quiz or Study this source → Quiz, then select a length and mode. The source must contain enough usable text. Try a video with real timestamps to check seeking and playback on your device.

## How it works

The question bank uses the open source’s extracted text or video captions. It samples up to 512 passages and retains up to 100 questions. Blanks prefer defined subjects and meaningful terms. Choices come from the same source. A question with fewer than two suitable alternatives falls back to typing. Round lengths are 3, 5 or 10 when available, with shorter options for small sources.

Typed checks ignore capitalization, Unicode composition differences and extra spaces. Synonyms, alternative spellings and paraphrases may score as missed. OCR and transcript mistakes remain in the source text. Review the linked evidence when the wording looks wrong. Saved paragraph numbers and existing video times are used. No PDF page numbers are inferred.

Closing the study dialog preserves the current round and checked answers in this reader. Unsubmitted drafts can be lost. Switching files, reloading, signing out or leaving the reader can clear the round. New quiz replaces the current round. Retry missed starts a separate round with missed and skipped questions only. No scores or answer history are persisted. The quiz needs no Ollama or cloud AI calls.

## Verify and publish

Run `bash "$S" quiz-test` for the isolated quiz rules. Use `bash "$S" check` for full validation. Optional browser tests require Python Playwright with Chromium and WebKit installed. After the production build, run `bash tests/quiz/run.sh chromium webkit` to test the compiled reader against disposable local services. Test the downloaded demo with `python3 tests/quiz/preview.py ~/Downloads/SecondBrain-18.1.html`.

Once satisfied, stop servers and run `bash "$S" wrap`. Review the changes before typing PUBLISH. Open a develop → main PR, choose a merge commit, keep develop and run wrap again after merging. See the [Part 18 roadmap](SecondBrain-Part-18-Roadmap.md).
