# SecondBrain · Parts 7.1–7.3

## 7.1 · Mac development server

Stop the frontend, backend and worker with Control+C. Keep the ZIP beside the installer. Run the verified installer on develop. It fetches main and develop, compares the reviewed Part 7 files including pending earlier changes, backs them up, and prints a reverse-patch command and a staging manifest. An incomplete working tree, staged files or unrelated edits can stop preflight. Preserve those edits and investigate. Do not reset the repository.

The previous log showed a memory threshold restart followed by a truncated React server manifest. Turbopack now resolves the repository root from the frontend directory. Keep your home lockfile. The symptom may have other causes. To start fresh with the dev server stopped, archive the generated files outside the repository.

```bash
cd ~/Desktop/SecondBrain &&
cache_backup=$(mktemp -d "$HOME/Desktop/SecondBrain-cache.XXXXXXXX") &&
if [ -d frontend/.next ]; then
  mv frontend/.next "$cache_backup/next"
fi
```

The installer excludes old frontend/.next-backup-* cache folders from its staging manifest. Avoid git add . if those folders exist.

## 7.3 · Database preflight

Check these in the development Supabase SQL editor.

```sql
select to_regprocedure('public.search_chat_sessions(uuid,text,integer)') as history,
       to_regprocedure('public.citation_graph(uuid,integer)') as graph,
       exists(select 1 from information_schema.columns where table_schema='public'
         and table_name='item' and column_name='custom_title') as item_titles;
```

If history or graph is missing, review 0009 and 0010 in order before continuing. If item_titles is false, copy the migration and run it once in development. Repeat the check. Existing rows should have a null custom title until renamed.

```bash
cd ~/Desktop/SecondBrain
pbcopy < database/migrations/0011_item_titles.sql
```

## Verification

Use the existing Node 24 and local configuration. No dependency or model change is required.

```bash
cd ~/Desktop/SecondBrain
git status --short --branch
git diff --check
redis-cli ping
ollama list
npm test && npm run typecheck && npm run lint --workspace=frontend && npm run build
npm run eval:grounding --workspace=backend -- 9694
npm run eval:grounding --workspace=backend -- 6842
npm run eval:grounding --workspace=backend
```

Those evaluations exercise single answers. Use the browser for the sequence checks below. Run each service in a separate terminal.

```bash
cd ~/Desktop/SecondBrain && npm run dev:backend
```
```bash
cd ~/Desktop/SecondBrain && npm run dev:worker
```
```bash
cd ~/Desktop/SecondBrain && npm run dev:frontend
```

Open http://localhost:3000. Verify the home lockfile warning is gone. Reload during normal use. If the manifest crash returns, record the first error, elapsed time and memory in Activity Monitor. Stop the frontend and compare with the following command. Keep private environment values and tokens out of logs.

```bash
cd ~/Desktop/SecondBrain && npm run dev --workspace=frontend -- --webpack
```

## 7.2 · Chat acceptance

1. Reuse the six test notes. Give a new chat an optional name and submit the two questions in a single message.

   Who was in charge of the Dorvian archaeological dig? What distinguishing feature would help me identify the container holding my backup keys?

   Expect separate turns for Professor Adrian Cole and the golden sticker or purple box. Inspect the different citations. Reload and reopen the named conversation.
2. In another new chat send the following as one message.

   1. Who discovered Velmora? 2. When did she discover it? 3. How many moons does it have? 4. What are their names? 5. What is its surface temperature?

   Expect Elena Moris, 2041, three, Aris/Belon/Cyra and an abstention. Check each turn individually. An unsupported answer should allow the next independent question to proceed.
3. Try fresh subjects, a single comparison, an ambiguous reference and six questions. Six should be rejected before sending. Repeat a numbered list with Shift+Enter. Stop the backend during a batch and inspect completed turns and remaining draft. Check saved history before retrying an uncertain network response.
4. Test two authorized users separately. No conversation, draft or renamed item should appear in a different account.

The web composer recognizes explicit question marks separated by whitespace and numbered lines. It sends one ordinary API request at a time, up to five within the 1,000-character composer limit. Keep the page open. Closing or reloading interrupts unsent work. The server does not run a background batch. One compound sentence or comparison remains one retrieval. No guarantee of complete citations for such comparisons is implied.

## 7.3 · Title acceptance

Save a note, link and supported file with distinct titles. Wait for processing and reload. Expand a library item, choose Rename item and then Use original title. Check Filter, results of a relevant semantic query, a chat citation and Brain map. Repeat with empty optional titles. A file title can be entered after choosing the file. On a new conversation leave its name empty to test the automatic title. Rename still works after saving.

Capture and naming are separate writes. If naming fails, use Rename item on the saved row. Do not submit the content again. The display name does not change stored filenames, embeddings, original citation snapshots or extraction. Semantic search still ranks source content.

## Review and Git

Keep the installer backup. The printed reverse command is for unedited source and leaves the additive column intact. Review the printed commit-files list, which includes recognized earlier pending work. If ready, run the printed git add command yourself and inspect the staged changes.

```bash
cd ~/Desktop/SecondBrain
git diff --cached --stat
git diff --cached --check
git diff --cached
```

After your commit, push and PR merge, synchronize from a clean tree.

```bash
cd ~/Desktop/SecondBrain &&
test -z "$(git status --porcelain)" &&
git fetch --prune origin &&
git switch main && git pull --ff-only origin main &&
git switch develop && git pull --ff-only origin develop &&
git branch -r --contains HEAD &&
git status --short --branch
```

Check the PR separately for squash or rebase merges.
