# Part 10 · Interactive citation map

## Install on the Mac

The baseline is the Part 9.4 source from PR #29, develop 1fb3fcd, merged at 7915008. Use the existing database through migration 0011. The installer includes the ZIP. It checks the payload, remote ancestry, branch contents, working tree and original files before applying. It creates a Desktop backup and verifies the changed files. Keep the printed backup path and reversal command.

Stop the frontend before building. Verify the script checksum supplied with the download first.

```bash
cd ~/Desktop/SecondBrain &&
git switch develop &&
git pull --ff-only origin develop &&
git status -sb &&
bash ~/Downloads/apply-secondbrain-part10.sh &&
git diff --check &&
npm test &&
npm run typecheck &&
npm run lint --workspace=frontend &&
npm run build
```

Run the following in separate Terminal tabs. Skip processes already running.

```bash
cd ~/Desktop/SecondBrain
redis-cli ping
ollama list
npm run dev:backend
```

```bash
cd ~/Desktop/SecondBrain && npm run dev:worker
```

```bash
cd ~/Desktop/SecondBrain && npm run dev:frontend
```

In another tab run `open http://localhost:3000/brain-map`.

## Explore

1. Drag empty space to orbit. Use Pan or Shift-drag to move. Drag a node to rearrange it on screen. Positions are temporary. Click the graph before using the wheel. Plus and minus zoom. Home or the reset button restores the view.
2. Select a chat and inspect its sources. Select a source to find the loaded conversations that cited it. Open in library and Open chat use the existing authenticated routes. Unfinished chat work still blocks a graph jump.
3. Focus limits 3D to the selected record and its neighbours. Use 2D for a flat view of up to 12 neighbours. It starts automatically at widths of 760 pixels or less. Use Browse nodes and the connection list for keyboard access to records. Arrow keys rotate or pan when the graph has focus.
4. Search loaded titles or filter by type. Matching nodes stay highlighted. Select a directory entry to inspect it even when it was outside the view. Use Load older chats for more history. Refresh map starts again at the latest 50 chats. Refresh the workspace to pick up external library edits.
5. Full screen expands the map inside the browser tab. Escape exits. Try all themes and the Still motion preference.

## Acceptance checks

- Use a note cited in two different chats. Ask a second question in one of them. Count distinct answered turns citing the note. A repeated source within one answer counts once. Compare the inspector against saved messages.
- A fresh uncited note must be searchable without fabricated links. With no chats, browse items and confirm zero citation links. Check unknown items never become nodes via stale links.
- Preserve an unsent draft while visiting the map. Check the warning, return to Chat and finish the draft. Open a chat and a source, then use Back.
- Test narrow Safari, keyboard navigation, reduced motion, a second signed-in profile and sign-out. The second account must show only its own records. Check the real Supabase data, including older pages and retries.
- The preview uses sample records. It does not authenticate or call the API.

## Boundaries

The 3D projection uses an in-browser force layout with at most 80 nodes. The initial view prioritizes connected records. The directory covers the loaded library and conversations. A group of disconnected items may appear without edges. Layout proximity has no semantic meaning. The only links are recorded citations. Map positions, camera, search and focus reset on remount. No AI work or new data storage is needed.

## Git after live review

Use your actual installer backup suffix. Review the file list before staging and the staged diff before publishing.

```bash
cd ~/Desktop/SecondBrain
backup="$HOME/Desktop/SecondBrain-Map-Backup.YOUR_SUFFIX"
cat "$backup/commit-files"
shasum -a 256 -c "$backup/after" &&
git add --pathspec-from-file="$backup/commit-files" &&
git diff --cached --check &&
git diff --cached --stat
```

```bash
git commit -m "feat: add interactive 3D and 2D citation maps" &&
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
