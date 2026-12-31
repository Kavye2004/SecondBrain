# SecondBrain 15.9 · Library Trash

## Install on the Mac

Use the existing Part 15.8.1 checkout on develop and Node 24. Stop the running servers with Control+C. Save the installer in Downloads. Keep the source ZIP separate from the checkout.

```bash
cd ~/Desktop/SecondBrain
S="$HOME/Downloads/SecondBrain-15.9.sh"
bash "$S" plan && bash "$S" install && bash "$S" preflight
```

Keep the printed code backup and rollback paths. If the installer stops on local changes, compare those files before continuing. The installer runs checks and copies SQL to the Mac clipboard. You run the SQL yourself.

Open the SecondBrain project in Supabase → SQL Editor → New query. Paste with Command+V and run. Read next_step.

| Result | Action |
| --- | --- |
| 0026 | Verify separate database and private Storage backups. Run `bash "$S" sql`, paste into a new query and run once. Run `bash "$S" preflight` again and paste into another new query to verify. |
| DONE | Skip migration and proceed to the connection check. |
| STOP or error | Pause. Check the project, 0025 prerequisites and any partial changes before retrying. |

```bash
bash "$S" trash-test
```

This lists Trash for a random empty owner without changing any data. Restart both services in separate tabs using `npm run dev:backend` and `npm run dev:frontend`. Refresh old browser tabs. An old backend can still delete immediately.

## Try it safely

1. Create a disposable note in a project. Add a tag and summary, then drag the note into a collection. Wait for processing to finish.
2. Choose ⋯ → Move to Trash and confirm. Select Undo within 12 seconds. Check the note and its collection.
3. Move it again, reload, open Trash under Workspace and search by title. Restore it. Verify its content, metadata, project, collection, search and Brain Map.
4. Repeat with a disposable PDF. Open the restored original. Cancel Delete forever once, then test permanent deletion only with a throwaway file. Check the private object and Trash after refresh. Repeat on your phone and check that a second account cannot see it.

## Recovery rules

Trash covers notes, articles, PDFs, images, audio and video. It has no scheduled cleanup. Original uploads still consume private Storage. Items deleted before this upgrade cannot be recovered here. Saved chats have separate deletion rules, and past answers may keep excerpts.

A move saves a transactionally consistent copy outside the active Library. The server blocks moves during processing. Restore reuses the ID, text, tags, manual summary, timestamps, passage vectors and original file reference. A missing or trashed project returns the item to the unfiled Library. Surviving collection links are recreated. A missing underlying object cannot be reconstructed from its reference.

Delete forever requires a second confirmation inside Trash. Once the server begins permanent deletion, recovery is disabled for that item. If Storage or the network fails, refresh Trash and retry deletion. Restore and purge receipts are specific to one move. A previous Undo cannot affect a later move.

The code backup cannot undo database or Storage changes. Before reverting to an older app, restore any wanted entries. Leave migration 0026 intact until all recovery data has been accounted for.

## Verification and Git

The HTML preview uses disposable in-memory data. For optional local browser checks, run `bash tests/phone/run.sh chromium webkit` with Python Playwright and its browsers installed after a production build. The SQL test in tests/trash/database.mjs runs separately in disposable PGlite with its pgvector extension.

Stop local servers, run `bash "$S" wrap`, review the changes and type PUBLISH when ready. Open a develop → main PR, choose a merge commit and keep develop. Run the same wrap command after merging to synchronize. If you opened a new tab, repeat the first two setup lines.
