# Part 15.7 · Drag into Collections

The Part 15.6 Mac log confirms PR #47 and the read-only metadata connectivity check. This update uses one new database migration. Use Node 24 and Git on the existing develop checkout. Leave the ZIP outside it. Stop local servers with Control+C.

## Install and check

```bash
cd ~/Desktop/SecondBrain
S="$HOME/Downloads/SecondBrain-15.7.sh"
bash "$S" plan && bash "$S" install && bash "$S" preflight
```

Keep the backup path and code rollback command. The installer checks file hashes and preserves affected originals under ~/Library/Application Support/SecondBrain/15.7. Preserve any conflicting edits. A build failure after applying can be rechecked with the check command.

## Supabase

The preflight command copies a read-only query to your Mac clipboard. Select the correct SecondBrain project, open SQL Editor, choose New query, paste with Command+V and click Run. Check next_step.

- DONE means skip migration.
- STOP or an error means pause and inspect the result. Keep existing tables, data and IDs.
- Only for 0023, verify your database backup first. Run the command below, paste into a new query and run once.

```bash
bash ~/Downloads/SecondBrain-15.7.sh sql
```

Repeat preflight in a fresh query. Expect DONE. The installer never applies SQL. Code rollback leaves database objects and saved entries intact. Allow the REST schema cache to refresh, then check connectivity with a random empty owner. The check makes no writes.

```bash
bash ~/Downloads/SecondBrain-15.7.sh drop-test
```

## Check drag and drop

Start the app as usual. Run `npm run dev:backend` and `npm run dev:frontend` in separate Terminal tabs in the repository. For new uploads run `npm run dev:worker` as well. Use a sample account.

1. At desktop width above 960 CSS pixels, start dragging a saved file, the open reader title, a Recent chat, a chat search result or an open saved chat title using the mouse or trackpad. Project and collection rows, Library cards, related files and saved semantic search results also work.
2. Hover on a collapsed sidebar for about a third of a second to expand it. Pause on Collections to see active destinations. Keep holding the pointer and move to a collection, then release. Hover near the top or bottom edge of long lists to scroll.
3. Try New collection. Hover shows the attached item. Release, type a name and press Create to commit both steps. Press Escape, click outside or use the cross to cancel. Hover alone never creates a collection.
4. Check the success message and use Undo within 12 seconds. This removes only that membership. A newly created collection stays available. A duplicate offers no Undo. Try a second drop, then check after reloading that there is only one link.
5. Drop outside or press Escape mid-drag. Verify the scroll position, sidebar preference, active page and unsent chat text are preserved. Check an archived destination is absent. On touch devices use ⋯ → Collections. Keyboard users can focus a source button and use Option+Enter on Mac or Alt+Enter elsewhere.
6. Check a saved chat and file together in one collection and confirm their existing projects remain intact. This release does not combine conversations. See the [15.8 plan](SecondBrain-Part-15-Roadmap.md).

The read-only drop-test checks the new function with a random owner. It does not verify writes on a live project. Verify actual saves on a test account. If a network error leaves the result uncertain, check Collections before retrying. The shell installer backs up code only.

The HTML demo opens with sample data and resets on reload. Production browser tests use a local fixture server. Optional browser checks require Python Playwright and installed Chromium and WebKit.

```bash
python3 tests/phone/collection-drop.py ~/Downloads/SecondBrain-15.7.html
bash tests/phone/run.sh chromium webkit
```

The disposable database test in tests/collections/database.mjs uses PGlite and its pgvector extension in an isolated test environment. It does not connect to a live project.

## Publish after verification

Stop local servers. Run the following and review the status before typing PUBLISH.

```bash
bash ~/Downloads/SecondBrain-15.7.sh wrap
```

Open the printed GitHub comparison. Merge develop into main using Create a merge commit and keep develop. Run the same wrap command again after merging to synchronize both local branches.
