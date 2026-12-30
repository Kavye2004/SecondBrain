# Part 15.5 · Collections

The Part 15.0.1 Mac log confirms PR #45 and the read-only project connectivity check. This update uses one new database migration. Use Node 24 and Git on the existing develop checkout. Leave the ZIP outside it. Stop local servers with Control+C.

## Install and check

```bash
cd ~/Desktop/SecondBrain
S="$HOME/Downloads/SecondBrain-15.5.sh"
bash "$S" plan && bash "$S" install && bash "$S" preflight
```

Keep the backup path and code rollback command. The installer checks file hashes and preserves affected originals under ~/Library/Application Support/SecondBrain/15.5. Preserve any conflicting edits. A build failure after applying can be rechecked with the check command.

## Supabase

The preflight command copies a read-only query to your Mac clipboard. Select the correct SecondBrain project, open SQL Editor, choose New query, paste with Command+V and click Run. Check next_step.

- DONE means skip migration.
- STOP or an error means pause and inspect the result. Keep existing tables, data and IDs.
- Only for 0021, verify your database backup first. Run the command below, paste into a new query and run once.

```bash
bash ~/Downloads/SecondBrain-15.5.sh sql
```

Repeat preflight in a fresh query. Expect DONE. The installer never applies SQL. Code rollback leaves database objects and saved entries intact. Allow the REST schema cache to refresh, then check connectivity with a random empty owner. The check makes no writes.

```bash
bash ~/Downloads/SecondBrain-15.5.sh collection-test
```

## Try Collections

Open the sidebar, choose Collections and create a list. Add up to 100 files and chats together. Try a file in two collections using the three-dot menu from Library. Recent has the same action for chats. Membership changes from those menus save immediately. The cross beside a collection entry unlinks it from that list. Undo restores that link. Archiving a list keeps the links and reserves the name. Go to Archived to restore it. No automatic purge runs.

Filters search titles and file tags, type and original creation date. Sort by title or date. Collections do not change the primary project, saved chat evidence, AI scope, source text, model files or embeddings. The original Delete actions in Library and Recent remain permanent. Deleting the original removes its links even from archived collections.

The HTML demo opens with sample data and resets on reload. Production browser tests use a local fixture server. Optional browser checks require Python Playwright and installed Chromium and WebKit.

```bash
python3 tests/phone/collection-ui.py ~/Downloads/SecondBrain-15.5.html
bash tests/phone/run.sh chromium webkit
```

The disposable database test in tests/collections/database.mjs uses PGlite and its pgvector extension in an isolated test environment. It does not connect to a live project.

## Publish after verification

Stop local servers. Run the following and review the status before typing PUBLISH.

```bash
bash ~/Downloads/SecondBrain-15.5.sh wrap
```

Open the printed GitHub comparison. Merge develop into main using Create a merge commit and keep develop. Run the same wrap command again after merging to synchronize both local branches.
