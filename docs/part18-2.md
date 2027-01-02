# Part 18.2 · Editable flashcards

## Install on macOS

Start from Part 18.1 on develop. Stop the local dev servers with Control+C. Save the installer in Downloads.

```bash
cd ~/Desktop/SecondBrain
S="$HOME/Downloads/SecondBrain-18.2.sh"
bash "$S" plan && bash "$S" install && bash "$S" preflight
```

The installer checks the source files, backs up affected originals under ~/Library/Application Support/SecondBrain/18.2 and prints the exact code rollback command. It runs checks and a production build. Keep the backup and any local edits. Installation never pushes or runs SQL. Code rollback leaves saved data in place.

## Enable private decks

1. The preflight command copies a read-only query on macOS. In your existing Supabase project open SQL Editor → New query, paste and Run.
2. If next_step is DONE, skip migration. If STOP, pause and check 0029 or any incomplete setup.
3. Only if next_step is 0030, run `bash "$S" sql`. Paste into a **new** SQL query in the same project and run once. Run `bash "$S" preflight` again, paste in a fresh query and confirm DONE.
4. Restart the usual SecondBrain backend and frontend. No model download, worker configuration or storage change is required.

## Practise

Open a ready file with extracted text or timestamped captions. Choose **Flashcards → New card**. Select a passage, then write both sides or use **Suggest a card** when suitable wording is available. You can also use **Study this source → Passages → + Card**. Save before leaving the editor. Closing the panel or switching views discards unsaved edits.

Each source can hold 100 private cards. A question can contain 320 UTF-16 units and an answer 1,200. Blank answers and equivalent questions are rejected. Click an existing card to edit, change its passage or delete it with confirmation. If another tab saved first, copy your draft and reload the deck.

Choose **Start review → Show answer**. Compare your answer against the separate source quotation. **Open** highlights the paragraph or selects the video cue. Reopen Flashcards in the same reader to resume. Mark **Again** or **Got it**, then retry the marked cards. Leaving the reader, editing the deck or reloading clears the round. Review history and due dates are deferred to [18.3](SecondBrain-Part-18-Roadmap.md).

## Privacy and recovery

The server checks the authenticated owner and the ready source. It verifies the selected passage, offset and timestamp. Cards whose evidence no longer matches stay out of review until you select a current passage and save. Personal writing is never substituted for the quotation. Suggestions use the current source locally. No Ollama, third-party model or external search is involved.

Migration 0030 adds a private table, a service-role function and two cleanup triggers. It does not rewrite earlier items. Trash hides the deck, restore brings it back, and permanently deleting the source removes the deck. Confirming deletion of a card removes it immediately. The existing workspace export and installer code backup do **not** include saved decks. Use a database backup if you need to recover them.

## Test and wrap

- `bash "$S" preview` opens a sample deck. Reloading resets the offline sample. Use the downloaded HTML in a browser without signing in.
- `bash "$S" phone-test` serves the compiled app with a temporary API. On trusted Wi-Fi open the printed address in a private tab. Use only the printed sample credentials and synthetic content. Open The water cycle → Flashcards. Stop with Control+C.
- `bash "$S" flash-test` exercises shared rules and the authenticated route. `bash "$S" check` runs broader regressions. With Python Playwright and its browsers installed, run `bash tests/flashcards/run.sh chromium webkit` after building, or `python3 tests/flashcards/browser.py ~/Downloads/SecondBrain-18.2.html chromium webkit`. The video fixture checks transcript selection without a real video stream. The optional tests/flashcards/database.mjs needs PGlite and pgvector in a disposable environment.
- Before publishing, check real saves after a reload and on a second device, a timestamp jump on a real video, concurrent edits, and Trash/restore using a disposable source.
- Stop servers, run `bash "$S" wrap`, review the changes and type PUBLISH when ready. Create a [develop → main PR](https://github.com/Kavye2004/SecondBrain/compare/main...develop), use a merge commit, keep develop and run wrap again after merging.
