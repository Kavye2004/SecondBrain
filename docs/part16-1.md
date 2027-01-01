# SecondBrain 16.1 · Behaviour Engine · Reply style

## Install on the Mac

Use the existing Part 15.11 checkout on develop and Node 24. Stop the running servers with Control+C. Save the installer in Downloads. Keep the source ZIP separate from the checkout.

```bash
cd ~/Desktop/SecondBrain
S="$HOME/Downloads/SecondBrain-16.1.sh"
bash "$S" plan && bash "$S" install && bash "$S" preflight
```

Keep the printed code backup and rollback paths. If the installer stops on local changes, compare those files before continuing. The installer runs checks and copies SQL to the Mac clipboard. You run the SQL yourself.

Open the SecondBrain project in Supabase → SQL Editor → New query. Paste with Command+V and run. Read next_step.

| Result | Action |
| --- | --- |
| 0029 | Verify separate database and private Storage backups. Run `bash "$S" sql`, paste into a new query and run once. Run `bash "$S" preflight` again and paste into another new query to verify. |
| DONE | Skip migration and proceed to the connection check. |
| STOP or error | Pause. Check the project, 0028 prerequisites and any partial changes before retrying. |

```bash
bash "$S" style-test
```

This checks the response preferences for a random empty owner without changing any data. Restart both services in separate tabs using `npm run dev:backend` and `npm run dev:frontend`. Refresh old browser tabs.

## Try the controls

1. Open Chat → Reply style. The sample preview illustrates the layout. It does not send a message.
2. Choose Quick revision for brief points, Explain for detailed paragraphs or Study notes for detailed points. Adjust Detail and Format independently if needed.
3. Choose Save default. Open a new chat and verify that the label follows you. In another tab, reload a stale saved choice before saving again.
4. Choose Explain → Use once. Send a question about your library. The temporary choice covers the whole send, including a batch. The next send returns to your saved default. Use default cancels the override before sending.
5. With Study notes saved, try `/brief Memory kaise kaam karti hai?` and check for short points. Try `/brief /deep Explain memory` and remove one conflicting command before sending. See [all commands](behaviour-commands.md).
6. Check a linked chat and selected files. Follow the citations back to the source. A detail request cannot supply missing evidence. Try a question with no supporting sources.
7. Select Standard → Save default to reset both settings. Check a second account with its own defaults.

## Scope

Preferences affect future replies. No old answers are rewritten. The web composer sends its current settings with the question. Other clients can supply an explicit style or use slash commands. Omitting style keeps the previous API behaviour. The server checks the settings independently. The choice does not grant new access to files, projects or chats.

Chat loads preferences on entry and refreshes them on focus. If unavailable, use a one-time choice or continue with Standard. Check migration 0029 before trying to save. Workspace export includes saved preferences when available. Automatic profiling and topic inference remain outside this release.

## Tests and Git

Open the standalone HTML preview for sample conversations. It starts at Reply style and resets on reload. It uses simulated data and replies. Verify real model behaviour and physical phone interaction separately. The optional browser suite uses `bash tests/phone/run.sh chromium webkit` after building. The preference SQL tests in tests/behaviour/database.mjs use a disposable PGlite setup with pgvector and simulated Auth.

Stop the servers. Run `bash "$S" wrap` and review changes before typing PUBLISH. Create a develop → main PR, choose a merge commit, keep develop and run wrap again after merging. Repeat the setup lines in a new Terminal tab.
