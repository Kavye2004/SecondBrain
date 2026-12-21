# Part 7 · Brain map and grounding checks

For the current interactive 3D and 2D views see [Part 10](part10.md). The original four-link diagram below is historical.

## Install on development

Stop the development processes before installing. Keep the ZIP beside the script. The installer compares the relevant Part 6 files, including pending changes from earlier milestones, and creates a source backup. It never changes your database. If a checksum differs, compare your edits first. Do not reset the working tree.

Check the development project in the Supabase SQL editor.

```sql
select to_regprocedure('public.search_chat_sessions(uuid,text,integer)') as history,
       to_regprocedure('public.citation_graph(uuid,integer)') as graph;
```

If history is missing, check 0008 and apply 0009_chat_history.sql once. When history exists and graph is missing, run the following from your Mac and paste into the development SQL editor. Review and run once.

```bash
cd ~/Desktop/SecondBrain
pbcopy < database/migrations/0010_citation_graph.sql
```

Repeat the SQL check. Both functions should resolve. Verify the following returns false, false, true.

```sql
select has_function_privilege('anon','public.citation_graph(uuid,integer)','execute'),
       has_function_privilege('authenticated','public.citation_graph(uuid,integer)','execute'),
       has_function_privilege('service_role','public.citation_graph(uuid,integer)','execute');
```

## Mac checks

Use the project's existing Node 24 environment. No additional packages or keys are needed. With local Redis and Ollama running, run from the repository root.

```bash
cd ~/Desktop/SecondBrain
git status --short
git diff --check
redis-cli ping
ollama list
npm test && npm run typecheck && npm run lint --workspace=frontend && npm run build
npm run eval:grounding --workspace=backend -- 9694
npm run eval:grounding --workspace=backend -- 6842
npm run eval:grounding --workspace=backend
```

Record all three scores and inspect answers and citations. The first two seeds previously scored 7/8. The unsupported species question should abstain while valid counts should still pass. Fresh seeds vary numbers. Also try unfamiliar topics with and without the requested attribute. For example, save a note about how many instruments a studio owns. Ask about the manufacturer before adding a separate note naming it. Check the cited text both times.

Restart each service in a separate terminal.

```bash
cd ~/Desktop/SecondBrain && npm run dev:backend
```
```bash
cd ~/Desktop/SecondBrain && npm run dev:worker
```
```bash
cd ~/Desktop/SecondBrain && npm run dev:frontend
```

1. Open http://localhost:3000 and sign in. Switch modes with Tab and Space. Check the dark selection, tick, separate borders and focus ring, including on a narrow screen.
2. Ask about a unique saved fact in two separate new chats. Confirm both cite the same item. Get another answer citing that item in one chat.
3. Open Brain map. Locate the source by title. Its links should show two answers in one chat and one in the other. Read the source and open each chat. Check an unsent draft prevents switching.
4. Rename a chat and revisit the map. Load older chats when available. Refresh map restarts at the latest 50 chats. The directory searches only loaded titles. The diagram previews four links and the list shows every loaded neighbour. A source must also be in the current library snapshot. Reload the workspace after changing items in another tab.
5. Check a conversation with no citations and a separate authorized account. No other owner's titles or sources should appear. The map shows historical references. A citation alone cannot prove an answer correct.

## Git and recovery

Before editing, the installer's printed reverse-patch command removes only this source update. The SQL function is additive and remains after source rollback. Keep the backup. Review the printed commit-files manifest, including earlier uncommitted milestones. Use the printed staging command only after review, then inspect the staged diff. You control commits, pushes and the PR from develop to main.

After merging with a merge commit and with a clean working tree, synchronize locally.

```bash
cd ~/Desktop/SecondBrain &&
test -z "$(git status --porcelain)" &&
git fetch --prune origin &&
git switch main && git pull --ff-only origin main &&
git switch develop && git pull --ff-only origin develop &&
git merge-base --is-ancestor origin/develop origin/main &&
git status --short --branch
```

If the ancestry check fails, inspect the PR and merge method before drawing conclusions.

## Part 11 update

The earlier citation rules apply to solid lines. Dashed links now represent suggested source similarity. Layout distance alone conveys no relationship. The Related layer excludes chats. Topic groups use suggested links only. See [setup and verification](part11.md).
