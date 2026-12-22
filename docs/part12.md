# Part 12 · Passage retrieval and grounded follow-ups

The supplied Mac log confirms PR #31 merged develop 4669fde into main c4f911f. The package expects a clean develop checkout matching the reviewed Part 11 tree, including the account roadmap. Stop local services first. Use Node 24 and the existing installed dependencies. The standalone installer checks the embedded ZIP, local files and both remote branches. Save its printed Desktop backup path.

## Install on Mac

Verify the installer checksum from the delivery message, then run the following commands.

```bash
cd ~/Desktop/SecondBrain &&
git switch develop &&
git pull --ff-only origin develop &&
bash ~/Downloads/apply-secondbrain-part12.sh &&
git diff --check &&
npm test &&
npm run typecheck &&
npm run lint --workspace=frontend &&
npm run build &&
pbcopy < database/migrations/0013_passage_search.sql
```

In your SecondBrain Supabase SQL Editor with migrations through 0012, review and execute the copied migration once. It adds a private passage index and two service-role functions. Keep credentials out of chat. The new backend requires this migration. Existing citations and the Brain Map retain their original item IDs.

## Measure before backfill

```bash
cd ~/Desktop/SecondBrain
redis-cli ping
ollama list
grep '^SEMANTIC_SEARCH_ENABLED=' .env
pbcopy < database/audit-search.sql
```

Expect PONG, embeddinggemma:300m, qwen3:4b and SEMANTIC_SEARCH_ENABLED=1. In a fresh SQL Editor tab replace both YOUR_SUPABASE_USER_UUID placeholders with your own ID from Authentication → Users. Run each read-only statement separately. Record the grouped counts before and after backfill. Processing, failed and empty records cannot be fixed by embedding them. Inspect their extraction logs separately. The second query may have no rows until a document has an indexed passage starting after character 3,500.

## Populate existing sources once

```bash
cd ~/Desktop/SecondBrain &&
printf 'Supabase user UUID: ' &&
read -r sb_owner &&
npm run backfill:search --workspace=worker -- "$sb_owner"
```

Use only your own account. The command makes local embedding calls and writes derived vectors to Supabase. It may take minutes on a large library. It skips current indexes, continues past individual failures and reports a nonzero exit code if any failed. Retry after correcting errors. Keep the worker stopped during the initial rebuild to reduce contention. Run the audit again. A self-match should give a similarity close to 1. Repeated identical passages can tie.

## Run locally

Start each command in a separate terminal.

```bash
cd ~/Desktop/SecondBrain && SB_CHAT_TIMING=1 npm run dev:backend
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

Use a fourth terminal for existing local model evaluations. Run them separately from interactive chat to avoid contention.

```bash
cd ~/Desktop/SecondBrain
npm run eval:evidence --workspace=backend
npm run eval:grounding --workspace=backend -- 6842
npm run eval:grounding --workspace=backend
```

## Acceptance checks

1. Save a long article or PDF with unrelated opening pages. Choose an unmistakable fact beyond character 3,500 of the extracted text. Ask a paraphrased question in Semantic search and in a new chat. Open the citation and check that its passage contains the fact. Ask about an absent attribute. Expect abstention. Repeat on an unrelated subject.
2. Save a short note such as “My archive slides are in the travel case on the third rack. The case bears a striped emblem.” Ask where the slides are, which rack it is on, how to identify it and when it was insured. Expect the third rack, the marking and no invented date. Repeat with a different object and a conflicting or absent marker.
3. Use a second account with a different answer. Check isolation and sign-out. Recheck PDF contents, multi-question order, saved chat reload, citation links and the map.
4. Compare three warm runs with the same model and questions. Timing logs are elapsed milliseconds from the beginning of each answer. Compare retrieval, generation and review separately. Count missing answers, unsupported claims and incorrect citations. No measured Mac speedup is claimed.

## Limits and recovery

Passages cover extracted text, including OCR and transcripts, subject to upstream extraction limits. Long sources use up to 256 nonblank windows of at most 1,200 UTF-16 units with approximately 180 units of overlap. A larger document retains its item vector and reports an indexing error. Only one winning passage per source reaches the answer pipeline. Cross-chapter synthesis remains open. Search previews show the first 280 units of the winning passage. Ranking scans eligible vectors and needs measurement on larger libraries. The Brain Map still compares item openings. A failed model or incomplete transcription can still cause misses.

Before editing, stop services and use the reverse command printed by the installer to undo code changes. Rebuild the old code. The additional table can remain inert. Removing it would discard derived data, so no destructive rollback runs automatically.

## Git after live review

Use your actual installer backup suffix. Review the file list before staging and the staged diff before publishing.

```bash
cd ~/Desktop/SecondBrain
backup="$HOME/Desktop/SecondBrain-Passages-Backup.YOUR_SUFFIX"
cat "$backup/commit-files"
shasum -a 256 -c "$backup/after" &&
git add --pathspec-from-file="$backup/commit-files" &&
git diff --cached --check &&
git diff --cached --stat
```

```bash
git commit -m "feat: index document passages and ground contextual follow-ups" &&
git push origin develop &&
open https://github.com/Kavye2004/SecondBrain/compare/main...develop
```

Keep develop after your merge commit.

```bash
cd ~/Desktop/SecondBrain &&
git fetch --prune origin &&
git switch main && git pull --ff-only origin main &&
git switch develop && git pull --ff-only origin develop &&
git merge-base --is-ancestor HEAD origin/main &&
git diff --stat origin/main origin/develop &&
git status -sb && git branch -r --contains HEAD
```

## Maintenance addendum · Live note recovery

Apply the standalone apply-secondbrain-part12-fix.sh on the unstaged Part 12 installation. Skip the original installer, migration and backfill. Use the **new** SecondBrain-NoteFix-Backup directory for future staging. It contains the complete combined Part 12 manifest. Its reverse patch removes only the maintenance update.

Run the following after stopping the local servers.

```bash
cd ~/Desktop/SecondBrain &&
bash ~/Downloads/apply-secondbrain-part12-fix.sh &&
git diff --check &&
npm test && npm run typecheck && npm run lint --workspace=frontend && npm run build &&
pbcopy < database/check-note.sql
```

In Supabase SQL Editor, replace the UUID with your own Auth user ID and run the read-only diagnostic. Zero rows means there is no matching text note under that account and phrase. Verify the spelling in Library. Save the sample exactly once if absent. Let processing finish. No extra embedding step is required for a qualifying exact fact.

Restart services as above. In separate new chats repeat the original keys sequence, the archive slides sequence and an unrelated example. Check that missing dates still receive no answer. Watch for explicit-note-fact, multiple-note-matches or note-lookup-unavailable with SB_CHAT_TIMING=1. A location lookup reads at most 51 ready text rows for this owner and defers to normal retrieval if more than 50 are present. Follow-ups reload the cited ID. Only simple, unambiguous English phrasing in a complete note up to 600 UTF-16 units can use the shortcut. Other cases retain ordinary retrieval and review.

After live verification, substitute the new backup suffix in the earlier Git section. Verify the combined manifest and stage only the listed paths. Keep the original Part 12 backup too.

## Follow-up replay addendum

Use apply-secondbrain-part12-replay.sh once on the unstaged maintenance checkout. No schema, backfill or model changes. Keep the printed SecondBrain-Replay-Backup directory for the combined Git manifest. Its reverse patch undoes only this last change.

The local replay uses the existing backend configuration to read up to ten recent turns for the specified owner and chat. It checks the deterministic lookup against current notes. It does not run Qwen, change history, or send output to an external service. Older answers stay unchanged. Use a recent chat containing the whole sequence. Copy its /chat/UUID URL from the address bar.

```bash
cd ~/Desktop/SecondBrain
printf 'Supabase Auth user UUID: '
read -r sb_owner
printf 'Saved chat URL: '
read -r sb_chat
SB_DIAG_OWNER="$sb_owner" SB_DIAG_CHAT="$sb_chat" node --import tsx backend/src/replay-notes.ts
unset sb_owner sb_chat
```

The output is chronological. For the identification turn, anchored means a prior citation was resolved. Fact means the current direct lookup found explicit evidence. No direct answer means ordinary retrieval or review would be needed. That is expected for the colour question and unsupported dates. A historical unanswered response can coexist with a successful replay. Start a new chat to verify the running backend.

Use the verification and Git commands from the earlier sections, substituting the new backup path. Check all 26 paths before committing. Keep Part 12.1 for the following milestone.
