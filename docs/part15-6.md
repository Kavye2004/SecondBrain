# Part 15.6 · Manual summaries and tags

The Part 15.5 Mac log confirms PR #46 and the read-only collection connectivity check. This update uses one new database migration. Use Node 24 and Git on the existing develop checkout. Leave the ZIP outside it. Stop local servers with Control+C.

## Install and check

```bash
cd ~/Desktop/SecondBrain
S="$HOME/Downloads/SecondBrain-15.6.sh"
bash "$S" plan && bash "$S" install && bash "$S" preflight
```

Keep the backup path and code rollback command. The installer checks file hashes and preserves affected originals under ~/Library/Application Support/SecondBrain/15.6. Preserve any conflicting edits. A build failure after applying can be rechecked with the check command.

## Supabase

The preflight command copies a read-only query to your Mac clipboard. Select the correct SecondBrain project, open SQL Editor, choose New query, paste with Command+V and click Run. Check next_step.

- DONE means skip migration.
- STOP or an error means pause and inspect the result. Keep existing tables, data and IDs.
- Only for 0022, verify your database backup first. Run the command below, paste into a new query and run once.

```bash
bash ~/Downloads/SecondBrain-15.6.sh sql
```

Repeat preflight in a fresh query. Expect DONE. The installer never applies SQL. Code rollback leaves database objects and saved entries intact. Allow the REST schema cache to refresh, then check connectivity with a random empty owner. The check makes no writes.

```bash
bash ~/Downloads/SecondBrain-15.6.sh metadata-test
```

## Check the editor

Start the app as usual. Use separate Terminal tabs in the repository for `npm run dev:backend`, `npm run dev:frontend` and, for processing new uploads, `npm run dev:worker`. Use a test account with sample items.

1. In Library open a note or uploaded file. Choose ⋯ → Edit metadata. The reader also has Edit summary & tags.
2. Change only tags. Enter `#Revision, revision, Memory` and save. Reopen to verify two tags and an unchanged summary. Tags support 24 entries with up to 48 characters each. Summary edits allow 4,000 UTF-16 units.
3. Save an edited summary longer than 480 characters and reload. Reopen it and check the end. The compact catalog still uses an excerpt. Check the reader for Your summary.
4. Clear just one field and save to keep it blank. Restore auto previews the latest saved suggestion or the pre-edit value. If neither exists, it previews a blank. Save to accept it and allow future automatic updates. No AI call is triggered by saving or restoring.
5. Open the same item in two tabs. Save in one, then try saving an older draft in the other. Copy the draft before choosing Discard draft and reload. Escape, the cross or clicking outside also discards unsaved edits.
6. Verify the project, collection links, source text, original file and chat references are unchanged. The new controls are for sources only. Manually entered metadata becomes part of ordinary item metadata. Existing AI jobs still follow their configured skip rules.

The read-only metadata-test verifies RPC reachability with random IDs. It cannot certify edits to real records. Keep database backups separate from the code backup. Never paste service keys or tokens into chat. On phone use a test account with throwaway credentials and synthetic data if testing on unencrypted HTTP.

The HTML demo opens with sample data and resets on reload. Production browser tests use a local fixture server. Optional browser checks require Python Playwright and installed Chromium and WebKit.

```bash
python3 tests/phone/edit-metadata.py ~/Downloads/SecondBrain-15.6.html
bash tests/phone/run.sh chromium webkit
```

The disposable database test in tests/metadata/database.mjs uses PGlite and its pgvector extension in an isolated test environment. It does not connect to a live project.

## Publish after verification

Stop local servers. Run the following and review the status before typing PUBLISH.

```bash
bash ~/Downloads/SecondBrain-15.6.sh wrap
```

Open the printed GitHub comparison. Merge develop into main using Create a merge commit and keep develop. Run the same wrap command again after merging to synchronize both local branches.
