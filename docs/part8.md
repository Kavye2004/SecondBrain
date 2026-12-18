# Part 8 · Evidence checks for library chat

## Finish the previous milestone first

Use the Part 7 maintenance backup printed on your Mac. In the supplied log its suffix was 8jiLXMQK. If you have since installed again, use the new path. Review the manifest and check that develop is current. Never stage cache backups, private environment files or unrelated work.

```bash
cd ~/Desktop/SecondBrain
git fetch origin
git status --short --branch
git branch -vv
manifest="$HOME/Desktop/SecondBrain-Part7-Maintenance-Backup.8jiLXMQK/commit-files"
cat "$manifest"
```

If those files are still pending and correct, stage only those files.

```bash
git add --pathspec-from-file="$manifest" &&
git diff --cached --check &&
git diff --cached --stat &&
git diff --cached
```

After reviewing the staged work, commit and push once.

```bash
git commit -m "feat: add saved chat, citation map, multi-question chat and custom titles" &&
git push origin develop
```

Create a PR from develop into main. Use a merge commit to retain ancestry and keep develop. After merging, run from a clean tree.

```bash
cd ~/Desktop/SecondBrain &&
test -z "$(git status --porcelain)" &&
git fetch --prune origin &&
git switch main &&
git pull --ff-only origin main &&
git switch develop &&
git pull --ff-only origin develop &&
git branch -vv &&
git branch -r --contains HEAD
```

If using squash or rebase, check the PR and compare trees separately. Do not force push or reset to make the history look identical. If an old frontend/.next-backup-* folder remains, move that generated folder outside the repository first.

## Install and verify

Stop the development processes. Keep the installer and ZIP together. The installer fetches refs, reports ancestry, checks source checksums and protects existing edits. It prints backup, reversal and staging commands. No schema or credential change is required. Keep the existing 0011 schema.

```bash
cd ~/Desktop/SecondBrain
git diff --check
redis-cli ping
ollama list
npm test && npm run typecheck && npm run lint --workspace=frontend && npm run build
npm run eval:grounding --workspace=backend -- 9694
npm run eval:grounding --workspace=backend -- 6842
npm run eval:grounding --workspace=backend -- 9414
npm run eval:evidence --workspace=backend
```

The original suite ranks synthetic documents using local embeddings. The new ten-case suite provides selected passages directly to isolate answer verification. Inspect each conclusion, especially comparisons. A keyword hit can still include an incorrect claim. Record failures and runtimes. Reusing the same seeds is regression testing. For generalization, write separate new cases before seeing their answers.

Start each command in its own terminal.

```bash
cd ~/Desktop/SecondBrain && npm run dev:backend
```
```bash
cd ~/Desktop/SecondBrain && npm run dev:worker
```
```bash
cd ~/Desktop/SecondBrain && npm run dev:frontend
```

Open http://localhost:3000. Use fresh chats so existing stored answers are not mistaken for new runs.

1. Repeat the five house-key questions. The missing purchase date should get an abstention. Check that supported colour, location and sticker answers survive.
2. Ask for the NEXORA manufacturer, then ask for bandwidth. Expect an abstention followed by 2.5 Gbps.
3. Ask which discovery happened earlier, Dorvian or Velmora. Check for Dorvian and evidence for both 1987 and 2041. Inspect the two citations and the resulting map. Repeat with a pair of subjects for which one date is missing.
4. Test fresh topics, including a case where one source supports both subjects. Try an authorized second account and check that the first user's evidence never appears.
5. Log incorrect answers, unnecessary abstentions, citation omissions and elapsed time separately. A verification service outage is a failed request and should be retried after Ollama recovers.

## Limits and rollback

A second local Qwen call reviews proposed answers, including the span fallback. It increases latency and can share the generator's mistakes. Verbatim quote matching proves phrase presence only. Direct definition and PDF index paths keep their original deterministic extraction. Comparison subject recognition targets two explicit capitalized names in English. The fallback scan checks up to six pages of twelve ready items, with a time budget between pages. It can miss a distant fact, a different spelling or a better passage. It sends no question text as a Supabase filter.

Use the installer's reverse-patch command before editing to undo Part 8. There is no database rollback. Review the printed Part 8 manifest separately when ready. Repeat the synchronization block after the next merge.
