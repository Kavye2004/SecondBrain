# Part 9.4 · Connected workspace pages

The supplied Mac log shows develop cb1303f merged into main 1eced60 through PR #28. This patch starts on a clean develop with that frontend. No new database migration, model, package or paid service is required.

## Install and verify on macOS

Stop the frontend with Control-C before installation and builds. Keep your existing environment. Use the standalone installer after verifying its supplied SHA-256 checksum. It contains the ZIP and accepts the downloaded ZIP as an optional first argument.

```bash
cd ~/Desktop/SecondBrain &&
git switch develop &&
git pull --ff-only origin develop &&
git status -sb &&
bash ~/Downloads/apply-secondbrain-part9-4.sh
```

The installer fetches both remote branches and checks ancestry, a clean working tree, baseline checksums and patch compatibility. Save its printed Desktop backup path. The reverse command it prints works before further edits. Keep the backup until you have verified the update.

```bash
cd ~/Desktop/SecondBrain &&
git diff --check &&
npm test &&
npm run typecheck &&
npm run lint --workspace=frontend &&
npm run build
```

With Redis and Ollama running, check the services and start each development process once in a separate terminal.

```bash
redis-cli ping
ollama list
cd ~/Desktop/SecondBrain && npm run dev:backend
```

```bash
cd ~/Desktop/SecondBrain && npm run dev:worker
```

```bash
cd ~/Desktop/SecondBrain && npm run dev:frontend
```

In a fourth tab run `open http://localhost:3000`.

## Verify with real accounts

| Path | Acceptance check |
| --- | --- |
| / | Follow the redirect to the library. Signed-out visitors see sign-in. |
| /login | Paste a saved item URL into a private window. Sign in as its owner and verify the same item opens. |
| /library | Save and rename a note. Verify link and file capture, tags, sorting and layout switches. |
| /library/[itemId] | Open a file with Command-K or Explorer. Copy the address, reload and use Back. In Grid or List, choose Open in Explorer in the preview. |
| /search | Submit a private question. Check that it stays out of the address. Expand a result and open its library link. Back should restore the search. |
| /chat | Start a new chat and submit two questions together. Wait for completion. |
| /chat/[sessionId] | Check the address, reload and confirm each turn appears once. Follow a citation, go Back, try a draft and reopen the same conversation. |
| /brain-map | Follow a conversation or a source. Verify the draft guard, Back and Forward. |
| /settings | Open the account menu and Settings. Try all three themes, both fonts and reduced motion. Check on mobile Safari. |

Use real URLs copied from the app in place of bracketed segments. In a separate browser profile signed into another account, open both copied URLs. The first account's item and messages must stay private. Sign out and try Back. Verify blocked access. Check an unknown UUID in both detail routes. Never publish personal URLs, tokens or real notes in a bug report.

Navigation keeps the shared workspace mounted. Search and chat can continue while hidden. A completed new chat replaces its initial URL. The Chat navigation link remembers the current conversation in that tab. Direct /chat starts a fresh conversation. A reload fetches saved messages again. Partial failures can remain on /chat for recovery. Review history before resending. The previous version used one generic draft slot. Finish any old unsent chat draft before upgrading.

## After live acceptance

Replace YOUR_SUFFIX with the printed backup suffix. Check the exact list and staged diff before committing.

```bash
cd ~/Desktop/SecondBrain
backup="$HOME/Desktop/SecondBrain-Routes-Backup.YOUR_SUFFIX"
cat "$backup/commit-files" &&
git add --pathspec-from-file="$backup/commit-files" &&
git diff --cached --check &&
git diff --cached --stat
```

```bash
git commit -m "feat: connect authenticated workspace pages and saved record links" &&
git push origin develop &&
open https://github.com/Kavye2004/SecondBrain/compare/main...develop
```

After merging with a merge commit, keep develop and synchronize.

```bash
cd ~/Desktop/SecondBrain &&
git fetch --prune origin &&
git switch main && git pull --ff-only origin main &&
git switch develop && git pull --ff-only origin develop &&
git merge-base --is-ancestor HEAD origin/main &&
git diff --stat origin/main origin/develop &&
git status -sb && git branch -r --contains HEAD
```
