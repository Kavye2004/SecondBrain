# SecondBrain 13.2D.1 · Daybreak

Use the new installer in place of the 13.2D download. Keep the live project at ~/Desktop/SecondBrain on develop. Leave the old scripts and source archives outside your checkout. Quit any running frontend, backend and worker with Control+C before installing. Use the same Terminal with Node 24 and Git.

## Install and check

```bash
bash "$HOME/Downloads/SecondBrain-13.2D.1.sh" install
```

This checks recognized paths, saves copies of affected originals in ~/Library/Application Support/SecondBrain/13.2D.1, applies the patch, runs the checks and production build, and copies guarded 0019 SQL to the Mac clipboard. There is no connection to your database in the migration helper. The installer does not publish. It uses npm ci only when node_modules is missing. If checks stop, keep the backup path printed in Terminal, stop any running server and inspect the first error. An unknown change or staged file stops the patch. Preserve those files and avoid resets. The source ZIP is for review only.

## Enable lightweight loading

The supplied status row showed OK, PRESENT, PRESENT, MISSING, PRIVATE, 0019. Leave 0017, 0018 and the private bucket alone. Confirm a database and Storage backup exists before changing the schema. Code backups cannot restore database rows or uploaded files.

1. After checks pass, open the existing SecondBrain project in the Supabase dashboard. Choose SQL Editor, then New query.
2. Press Command+V. Review the entire query. It verifies the migration order, creates the two catalog functions and restricts execution to the service role. It does not alter saved files or users. Run the full query once.
3. Check for DONE in next_step and PRESENT in m0019. Stop on REVIEW, an error or a different migration number. Do not rerun migrations based on a code version alone. This checks expected schema markers and grants. It cannot certify every earlier migration or a modified function body.

To restore a lost clipboard, use the relevant command below. The first copies only the read-only check. The second copies only the guarded migration and its status check. Neither requires a checkout or a successful install.

```bash
bash "$HOME/Downloads/SecondBrain-13.2D.1.sh" sql
bash "$HOME/Downloads/SecondBrain-13.2D.1.sh" 0019
```

## Phone test with sample data

```bash
bash "$HOME/Downloads/SecondBrain-13.2D.1.sh" phone-test
```

Keep Terminal open. Use a private browser tab on the same trusted Wi-Fi and visit the printed address on port 3182. Use reader@example.invalid and sample-only-42. Try opening a file, the Aa button, a three-dot menu and Saved chats. A private tab also avoids sharing cookies with an existing site on the same IP. Do not enter any real password or personal information over HTTP. Control+C stops the test. It also stops automatically after 15 minutes.

This runs a temporary copy of the production frontend with a local mock API on loopback port 4182. It uses only sample responses. It tests page delivery, the password form, session cookies, catalog and reader navigation on the device. It does not test real sign-in, cloud storage, full-text retrieval, the worker or AI inference. The separate HTML preview uses sample content, simulated chat and a literal search. Open the HTML directly or use preview mode.

## Normal startup

After migration 0019, open three separate Terminal tabs in ~/Desktop/SecondBrain. Start local dependencies as usual. Run npm run dev:backend in the first, npm run dev:worker in the second and npm run dev:frontend in the third. Open http://localhost:3000/library on the Mac. Check your own data without deleting it. Use test uploads for destructive checks.

For a live phone diagnostic on trusted Wi-Fi, leave the real backend running, stop the frontend and use phone mode only with a separate empty test account. This rebuilds and binds the real frontend on port 3000. Use registered HTTPS for real passwords and provider logins. Keep the database, backend, local models and queue private. If the test page opens while the live app stalls, record the failing stage, elapsed time and numeric status only. Never share environment files, browser cookies, unfiltered logs or tokens.

## Before GitHub

Use the same installer with plan for a dry run, apply for code only or check for repeat validation. To undo uncommitted code changes, run the exact rollback command printed beside the backup path. It verifies the saved files and refuses if the patched files have since changed. Rebuild afterwards. It does not revert 0019.

After cold and warm phone loads, two-user isolation, storage, chat, provider, video and worker checks pass, inspect git status and git diff. Use the current publisher only when ready to publish.

```bash
bash "$HOME/Downloads/SecondBrain-13.2D.1.sh" publish
```

This checks the remote and branch, verifies the release, repeats checks, stages the release paths, then asks for PUBLISH before committing and pushing develop. Cancelling at that point leaves the files staged. Open the printed comparison, merge with a merge commit, keep develop and run publish again to sync main. No publishing is part of installation.

## Verification notes

The initial 13.2D script recognized the original and prepared snapshots. It stopped on five intermediate files with a hover-only chat control, an inline Rename button and older loading markup. The revised package recognizes those exact copies individually. It preserves prior chat pin, rename, draft protection and delete behavior while moving actions to the shared dialog. The sample interaction suite exercises both duplicate titles, failed uploads, cancellation, browser history, mobile focus and text size.

Local regression checks used Chromium at 360, 390, 768, 844 and 1440 pixels across scenarios, plus the standalone preview. During a 390-pixel synthetic run, 33 rows produced 32,820 bytes of decoded initial HTML and no hidden mobile reader. The file list appeared at 599 ms on first navigation and 487 ms on repeat on loopback. These values do not predict Mac Wi-Fi performance. Blocked scripts, blocked Google loading, session expiry, offline API and delayed catalog were also exercised. Prior baseline measurements and further device tests are in [the original investigation](part13-2d.md). Continue with the planned study workspace only after device and data acceptance.
