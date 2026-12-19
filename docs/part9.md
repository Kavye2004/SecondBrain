# Part 9 · A quieter workspace

Part 9 changes the frontend, project notes and learning guide. It keeps the Part 8.2 answer pipeline, local models, permissions and schema through 0011. No new secrets, packages or migration are required.

## 1. Finish Part 8 first

Keep the downloads together in ~/Downloads. Keep the ZIP compressed. Verify the two script hashes against the delivery message. Stop any running Next dev server with Control-C before building.

```bash
cd ~/Downloads
shasum -a 256 publish-secondbrain-part8.sh apply-secondbrain-part9.sh
cd ~/Desktop/SecondBrain
git status --short
git diff --stat
```

If the Part 8 changes still need publishing, run the following once after review.

```bash
bash ~/Downloads/publish-secondbrain-part8.sh
```

This command publishes code. It checks the GitHub origin, the known develop base e65663c and all 22 Part 8 file hashes. It stops for unrelated changes or a nonempty index. It commits, pushes develop and uses an authenticated GitHub CLI to open or reuse a PR and request a merge commit. It respects branch protections. Without authenticated gh, follow the printed comparison link, merge develop into main using Create a merge commit, keep develop and rerun the helper to sync. Wait for required checks or reviews if GitHub blocks the merge. If you already handled publication and sync, skip the helper. Never force-push to work around a failed check.

## 2. Install locally

```bash
cd ~/Desktop/SecondBrain &&
git fetch origin &&
git switch develop &&
git pull --ff-only origin develop &&
git status -sb &&
git branch -r --contains HEAD &&
bash ~/Downloads/apply-secondbrain-part9.sh
```

Use a clean develop checkout. The installer checks both branches, the ZIP digest and baseline hashes. It writes a backup outside the repo, applies the patch, checks output hashes and prints rollback and staging commands. Keep the backup path. If the files differ, inspect the discrepancy and keep local edits intact.

## 3. Verify the build

Use the existing Node 24 environment and installed workspace dependencies.

```bash
cd ~/Desktop/SecondBrain &&
git diff --check &&
npm test &&
npm run typecheck &&
npm run lint --workspace=frontend &&
npm run build
```

## 4. Check the running app

Keep the existing local environment and configured Supabase project. Confirm Redis and Ollama are running.

```bash
cd ~/Desktop/SecondBrain
redis-cli ping
ollama list
```

Expect PONG and the configured chat and embedding models. If needed, start Redis with redis-server and Ollama with open -a Ollama. Start each service in a separate terminal.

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

1. Sign in. Confirm your account, item count and saved sources. Compare grid and list, change sort order and reload. Choose a type and a tag. Clear filters.
2. Open New item, type a draft, press Escape and reopen it. Save a titled note. Try a link and a small PDF. Wait for processing. Open the item, rename it, check the original and follow a tag.
3. Search by meaning. Expand a result, switch to Chat, return and reload. Check the search restores without resubmitting a chat question.
4. Ask two questions together about a saved item and one about an absent fact. Inspect the actual excerpts. Reopen a saved conversation, check the Brain map connection and return to Chat.
5. At phone width use the bottom bar and the plus button. Check keyboard focus, dialog scrolling, long titles and the profile menu. Sign out, then check another account cannot see prior drafts.
6. Record false abstentions separately. The known recognition follow-up can still miss an identifying detail. This milestone changes presentation only.

## 5. Roll back or publish after review

Use the exact backup path printed by the installer. Before editing or staging, the printed git apply -R command restores the prior source. Keep backups outside the project. For publication, replace the example suffix below with the actual backup suffix.

```bash
cd ~/Desktop/SecondBrain
backup="$HOME/Desktop/SecondBrain-Part9-Backup.REPLACE_ME"
cat "$backup/commit-files" &&
git add --pathspec-from-file="$backup/commit-files" &&
git diff --cached --check &&
git diff --cached --stat
```

After reviewing the staged diff, publish the separate Part 9 PR.

```bash
git commit -m "feat: redesign the responsive SecondBrain workspace" &&
git push origin develop &&
open https://github.com/Kavye2004/SecondBrain/compare/main...develop
```

Merge with a merge commit and retain develop. Then synchronize both branches.

```bash
cd ~/Desktop/SecondBrain &&
git fetch --prune origin &&
git switch main && git pull --ff-only origin main &&
git switch develop && git pull --ff-only origin develop &&
git merge-base --is-ancestor HEAD origin/main &&
git status -sb && git branch -r --contains HEAD
```
