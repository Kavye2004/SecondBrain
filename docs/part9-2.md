# Part 9.2 · Dusk workspace

## Where this fits

Install over Parts 9 and 9.1 on develop. The Mac transcript showed develop f78ef36 merged into main 503f6f9 before Part 9. The installer fetches current refs and checks the files again. This update keeps the existing session, upload, search and chat services, migrations through 0011, local model configuration and npm dependencies.

The separate SecondBrain-Preview.html is an offline sample. Open it in your browser. Try the moon button, Quick open, the file tree, Saved chats and Brain map. Use sample data only. This file simulates search with keyword matches and has example conversations. Uploads and AI requests are disabled. Reload to discard changes.

## Install on the Mac

1. Stop Next dev with Control-C. Keep existing uncommitted Part 9 and 9.1 work intact. Leave the Git index unstaged.
2. Download apply-secondbrain-dusk.sh to ~/Downloads. It embeds the ZIP. Compare the installer hash with the delivery message before running it.

```bash
cd ~/Downloads
shasum -a 256 apply-secondbrain-dusk.sh
cd ~/Desktop/SecondBrain
git status -sb
git branch -vv
bash ~/Downloads/apply-secondbrain-dusk.sh
```

Expect a Desktop backup directory and a Part 9.2 verification message. Save that path. On a baseline mismatch stop and inspect the listed files. Keep edits intact. The installer prints a reverse-patch command that returns just the new changes to the Part 9.1 state before any further edits.

3. From the repository root with the existing Node 24 environment and dependencies run the following.

```bash
cd ~/Desktop/SecondBrain &&
git diff --check &&
npm test &&
npm run typecheck &&
npm run lint --workspace=frontend &&
npm run build
```

Expect zero failures. Do not run dev and build concurrently.

4. Confirm Redis and the configured local models are available.

```bash
redis-cli ping
ollama list
```

Expect PONG and your configured embedding and chat models. Keep existing services running. Start missing processes in separate terminal windows.

```bash
cd ~/Desktop/SecondBrain && npm run dev:backend
```

```bash
cd ~/Desktop/SecondBrain && npm run dev:worker
```

```bash
cd ~/Desktop/SecondBrain && npm run dev:frontend
```

```bash
open http://localhost:3000
```

## Acceptance checks

- Sign in and compare the library count with your account. Open a long note. Move the pointer over the cover. Check focus mode, Escape, rename, copy and the summary disclosure.
- Press Command-K on Mac or Ctrl-K on Windows or Linux. Search by title or tag, move with arrows and press Enter. Only the chosen item should open. Try the button on a phone. The palette clears conflicting filters and switches to Explorer. It does not read private files outside the authenticated library.
- Open the moon menu. Change sky, font and motion. Verify preferences after reload in the same tab. The device's reduced-motion preference takes priority. In focus mode the cover and side panels disappear.
- Check a solid file point, a hollow tag point and the related list. Use Brain map to inspect citations separately. Try a unique tag. No fake peer should appear.
- Switch grid and list, filter by top tag and clear. Save a title, note and link. Check a small PDF from upload progress through processing. Confirm a text draft survives closing and reopening New item.
- In Semantic search choose a topic then submit. Check excerpts. Ask two questions, open cited text, reopen history, and navigate to the chat through Brain map. A UI pass says nothing about answer quality. Continue tracking missed identification details.
- Check the mobile Files control, bottom navigation, keyboard focus, narrow dialogs, sign-out and second-account isolation. Private drafts must not appear across accounts.

## Review, publication and synchronization

Only after live acceptance, use the exact backup path printed by this installer in place of YOUR_SUFFIX. Inspect the file list first. The path list includes pending earlier frontend work.

```bash
cd ~/Desktop/SecondBrain
backup="$HOME/Desktop/SecondBrain-Dusk-Backup.YOUR_SUFFIX"
cat "$backup/commit-files" &&
git add --pathspec-from-file="$backup/commit-files" &&
git diff --cached --check &&
git diff --cached --stat
```

Review the staged changes before running these commands.

```bash
git commit -m "feat: redesign the SecondBrain workspace with Explorer and focused reading" &&
git push origin develop &&
open https://github.com/Kavye2004/SecondBrain/compare/main...develop
```

Use a merge commit and keep develop. After the merge, update the two branches and verify both remote branches contain HEAD.

```bash
cd ~/Desktop/SecondBrain &&
git fetch --prune origin &&
git switch main && git pull --ff-only origin main &&
git switch develop && git pull --ff-only origin develop &&
git merge-base --is-ancestor HEAD origin/main &&
git status -sb && git branch -r --contains HEAD
```
