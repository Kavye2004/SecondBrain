# Part 11 · Related sources

The starting point is PR #30, develop cb437a7 and main 157759f. This release adds automatic links between saved sources even when no chat has cited them. All ranking uses your existing index. No external AI service or new dependency is required.

## Install and verify

Stop the local dev processes before building. Verify the download against the supplied SHA-256 first. The installer includes the ZIP, checks both remote branches and the files it depends on, backs up the originals on Desktop, then verifies the patch. Keep the printed backup path.

```bash
cd ~/Desktop/SecondBrain &&
git switch develop &&
git pull --ff-only origin develop &&
git status -sb &&
bash ~/Downloads/apply-secondbrain-part11.sh &&
git diff --check &&
npm test &&
npm run typecheck &&
npm run lint --workspace=frontend &&
npm run build &&
pbcopy < database/migrations/0012_source_relationships.sql
```

On the correct Supabase project with 0001–0011 installed, paste the clipboard into SQL Editor, review and run once. The migration creates a function and sets privileges. No rows are updated. Verify the grants separately.

```sql
select has_function_privilege('anon','public.source_relationships(uuid)','execute') as anon_access,
       has_function_privilege('authenticated','public.source_relationships(uuid)','execute') as client_access,
       has_function_privilege('service_role','public.source_relationships(uuid)','execute') as backend_access;
```

Expect false, false, true. To check real pgvector output in the SQL Editor, replace the placeholder with your own Auth user UUID.

```sql
select r->'indexed' as indexed, r->'limited' as limited, jsonb_array_length(r->'links') as pairs
from (select public.source_relationships('YOUR_SUPABASE_USER_UUID'::uuid) as r) s;
```

## Start on macOS

```bash
cd ~/Desktop/SecondBrain
redis-cli ping
ollama list
grep '^SEMANTIC_SEARCH_ENABLED=' .env
```

Expect PONG, embeddinggemma:300m and SEMANTIC_SEARCH_ENABLED=1. Keep existing credentials private. Start each service in its own terminal.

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
open http://localhost:3000/brain-map
```

If old ready items lack embeddings, first check the worker logs. An optional rebuild for your own account after the build can take time. Replace the placeholder before running.

```bash
cd ~/Desktop/SecondBrain && npm run backfill:search --workspace=worker -- "YOUR_SUPABASE_USER_UUID"
```

## Live checks

1. Save two notes with identical body text and different titles. Use a new subject such as a potter's glaze recipe. Add a related PDF and an unrelated travel note. Wait for processing and indexing, refresh the library and reopen Brain map.
2. In Related, check for the matching pair under Review duplicates. Open each original. Inspect the other scores manually. The PDF may fall below the threshold. Record missed matches and unrelated links for later calibration.
3. Switch Broad 0.65 → Balanced 0.75 → Strict 0.85. Counts should stay level or fall. Hide a link, restore it, and inspect Topic groups. Hidden links reset when you leave the map.
4. In All, compare dashed suggestions against solid citations. In Citations, check the original counts and open a saved chat. Try 2D, 3D, keyboard, full screen and Safari. Load older chats and confirm suggestions remain stable.
5. Sign in separately with another account. Confirm the first account's sources and relationships never appear. A user with no indexed sources should see zero suggestions. If the lookup fails, citations should remain usable.
6. Measure refresh latency with a larger library. The latest 200 eligible sources participate. The 3D viewport still draws at most 80 nodes. Use the directory to select other sources.

## How the map works

The worker embeds up to 3,500 UTF-16 code units of trimmed extracted text. The database excludes stale hashes and compares at most 19,900 distinct pairs on demand. Each endpoint must rank the other among its top four candidates at 0.65 or higher. Matching hashes get priority, followed by cosine similarity and an ID tie-break. Results can omit a real connection, especially for documents that share only a later chapter.

A score of 0.95 or higher triggers review. Same extracted text requires full text equality. Even then two files may differ in formatting or images. Nothing is automatically merged or deleted. Topic groups follow connected suggestions and use a shared tag or a central title. The map never adds evidence to chat.

The offline HTML uses synthetic matches. The automated database fixture used a substitute cosine operator. Verify native pgvector, timing and ranking on your data before publication.

## Rollback before editing

Use the installer’s printed reverse command for the source patch. To remove only the new database function, run the following separately in the SQL Editor if no client still needs suggestions.

```sql
drop function if exists public.source_relationships(uuid);
```

## Git after live review

Use your actual installer backup suffix. Review the file list before staging and the staged diff before publishing.

```bash
cd ~/Desktop/SecondBrain
backup="$HOME/Desktop/SecondBrain-Related-Backup.YOUR_SUFFIX"
cat "$backup/commit-files"
shasum -a 256 -c "$backup/after" &&
git add --pathspec-from-file="$backup/commit-files" &&
git diff --cached --check &&
git diff --cached --stat
```

```bash
git commit -m "feat: connect related sources and review duplicates in Brain Map" &&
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
