> For the updated sidebar and installer, use the [15.0.1 guide](part15-0-1.md). The original 15 release is documented below.

# Part 15 · Nested projects

Your Part 14.4 log confirms merge #44, develop c2d3553 and main 60f5c16. It records successful Crossref, comparison and chapter tests. Install this update on the existing develop checkout with Node 24 and Git. Leave the backup ZIP outside the repository.

## 1. Check and install

Stop the running SecondBrain processes with Control+C. Run the following in Terminal.

```bash
cd ~/Desktop/SecondBrain
S="$HOME/Downloads/SecondBrain-15.sh"
bash "$S" plan && bash "$S" install
```

Keep the printed backup path and rollback command. The installer checks file versions, saves affected originals and a reverse patch under ~/Library/Application Support/SecondBrain/15, applies the update and runs project tests and builds. Staged changes or conflicting release files stop the patch. Preserve local edits. If a build fails after patching, run check after fixing the reported issue. Installation leaves the database and GitHub untouched.

## 2. Enable Projects on Supabase

Confirm the selected project is the one used by your current SecondBrain checkout. Check your database backup before migrating. Use the [Supabase dashboard](https://supabase.com/dashboard) → your project → SQL Editor → New query. The commands below copy text to the Mac clipboard. In the SQL Editor, paste with Command+V and click Run.

```bash
bash ~/Downloads/SecondBrain-15.sh preflight
```

Read next_step. DONE means the migration is already present. STOP or any error means pause and review the exact result. Preserve existing project IDs. Only when next_step is 0020, run the command below and paste the result into a fresh query, then Run once.

```bash
bash ~/Downloads/SecondBrain-15.sh sql
```

Run preflight again in a fresh query. Expect DONE. No need to rerun earlier migrations. The new transaction requires PostgreSQL 15 or newer and existing migrations through 0019. The script does not receive your database password. A lock timeout or any SQL error rolls back the transaction. If needed, issue ROLLBACK in that SQL session before checking again.

```bash
bash ~/Downloads/SecondBrain-15.sh project-test
```

This optional live check uses the existing server credentials with random, nonexistent owner and project IDs. It checks empty results without writing records. Allow time for the Supabase REST schema cache to refresh. Never paste keys into chat.

## 3. Try Projects

Start SecondBrain as usual. Open Projects in the sidebar or mobile navigation. The offline HTML loads sample data that resets on reload. The temporary phone-test server uses a synthetic API on trusted Wi-Fi. Use its printed credentials only. Both previews simulate data. For project AI in the installed app start Ollama with the existing embedding and Qwen models, and enable semantic search and RAG chat.

1. Create GATE CSE. Inside it create Algorithms, then Graph theory, then Shortest paths. Expand or collapse on desktop. Use the location selector on mobile.
2. Use Add files or Add chats. You can also open the three-dot menu beside a Library item or saved chat and choose Move to project. Each item or chat has one primary location. Moving it preserves its ID and original content. Select up to 100 entries of the same kind to move together. Unassigned removes a location.
3. Compare direct results with Include subprojects. Filter by title, tag, file type or creation date. These filters control the displayed rows. The question box uses the selected project and nesting switch. The magnifier performs semantic search. Ask starts a saved chat. The app ranks eligible indexed files across the full scope and supplies up to five best matches to Qwen. Pending, failed, unindexed and stale files cannot provide answers. The ready count can exceed indexed coverage. A scope label follows each saved project answer. Each follow-up re-ranks the current files. Restate the topic for short follow-ups. Use all switches to Library explicitly.
4. Use the project actions menu to rename or move a branch. Verify its location and descendants. Move a cited file elsewhere and repeat the question. Existing answers remain historical snapshots. Moving a chat changes its filing location only.
5. Send a test branch to Project trash, review the counts, then use Undo or Restore. Choose another parent or Top level if the original parent is unavailable. A separately trashed subtree stays in Trash. Trash reserves sibling names. There is no scheduled purge. Project trash hides the branch from project search. Files stay in Library, library-wide search and chats stay in Recent. The existing file and chat Delete commands still permanently delete those records.

## 4. Tests, rollback and publishing

The standalone installer includes preview, phone-test, check, model-test, study-test and wrap. Browser tests require Python Playwright with the target browsers installed. After a frontend build, use the following.

```bash
python3 tests/phone/projects.py ~/Downloads/SecondBrain-15.html chromium webkit
bash tests/phone/run.sh chromium webkit
```

The disposable database suite in tests/projects/database.mjs uses PGlite and its pgvector extension. To keep dependencies separate, create a temporary directory, install @electric-sql/pglite and @electric-sql/pglite-pgvector there, copy database.mjs into it, and run the copy with the repository root as the working directory. It creates an isolated test schema with sample owners. No Supabase keys are used.

For code rollback before committing, use the exact printed command. It refuses to overwrite changed files. The database uses forward-only migrations. Leave 0020 in place on a code rollback to retain assignments. A code rollback cannot restore permanently deleted records. The source ZIP is a code snapshot only.

After acceptance, stop development servers and run the following.

```bash
bash ~/Downloads/SecondBrain-15.sh wrap
```

Review the file list and checks. Enter cancels. Type PUBLISH to commit and push develop. [Compare develop with main](https://github.com/Kavye2004/SecondBrain/compare/main...develop), use Create a merge commit, keep develop and run wrap again after merging. The installer never force pushes or automatically merges.
