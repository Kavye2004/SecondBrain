# Part 9.3 · Workspace themes

## Install on macOS

Start with Part 9.2 applied on develop, with Parts 9 through 9.2 still unstaged or already tracked. Stop the frontend with Control-C. Use the installer checksum supplied alongside the download. The standalone script contains its own ZIP. It fetches both remote refs, checks branch and source compatibility, checks the payload, backs up affected originals on the Desktop, applies the patch and verifies the output. No schema, model, dependency or environment changes are required.

```bash
cd ~/Desktop/SecondBrain &&
bash ~/Downloads/apply-secondbrain-themes.sh &&
git diff --check &&
npm test &&
npm run typecheck &&
npm run lint --workspace=frontend &&
npm run build
```

Keep the printed backup path. Before further edits, the printed reverse patch command undoes only Part 9.3. Do not reset the working tree, which can still contain earlier milestones.

## Live checks

Use the existing local Redis and Ollama services and configured development environment. Confirm Redis responds and the configured models are available.

```bash
cd ~/Desktop/SecondBrain
redis-cli ping
ollama list
```

Start each process in its own Terminal tab if it is not already running.

```bash
cd ~/Desktop/SecondBrain && npm run dev:backend
```
```bash
cd ~/Desktop/SecondBrain && npm run dev:worker
```
```bash
cd ~/Desktop/SecondBrain && npm run dev:frontend
```

Open http://localhost:3000 in two tabs of one browser profile.

1. On sign-in choose Aurora. After login, open Appearance using the moon button. Switch to Ember and then Dusk. Check both tabs, the reader, graph labels, sign-in, chat citations, search results, menus and New item.
2. Change the theme while writing a draft. Check that text, focus and current selection survive. Check contrast, keyboard navigation, narrow screens and reduced motion on Safari.
3. Quit and reopen the browser with normal storage enabled. Confirm the selected theme survives. Sign out and check that private content disappears. Theme choice is shared on this browser origin, even across accounts. A different browser or device starts independently.
4. Repeat the [Part 9.2 workflow checks](part9-2.md) with real library data before publishing. The offline HTML uses synthetic records and simulated services.

Only the theme name is added to persistent storage. The old session-only sky choice is retired. Select your preferred theme once. Reading font and motion stay session scoped. If storage fails, switching still works for the current document.

## Proposed multipage migration

Today the workspace renders at / and changes views in React. The upload endpoint handles requests. Part 9.3 leaves URLs unchanged.

1. Keep the global theme in the root layout. Extract login to /login. Redirect / to /library or /login based on the verified session. Extend frontend/proxy.ts beyond / and /upload for direct visits and update revalidatePath calls.
2. Share navigation, account controls, quick open, capture and transient state in frontend/app/(workspace)/layout.tsx. Move the existing components to /library, /search, /chat and /brain-map. Use Next Link and derive selection from the pathname. Keep drafts and search text scoped to the account and tab. A URL should take priority over a previously selected view.
3. Add /library/[itemId] and /chat/[sessionId]. Open a citation or graph node via its URL. Resolve each ID against the signed-in owner on the server and API. Handle missing and unauthorized records without revealing another user's data. Keep private questions out of URLs.
4. Test pasted links, expired sessions, Back and Forward, refresh without duplicate submissions, unsaved drafts, account switches and mobile navigation. Preserve the separate interactive 3D map milestone.

## Git review

Use the Part 9.3 backup path instead of the earlier Dusk path. Review the combined file list before staging. Substitute the actual suffix printed during installation.

```bash
cd ~/Desktop/SecondBrain
backup="$HOME/Desktop/SecondBrain-Themes-Backup.YOUR_SUFFIX"
cat "$backup/commit-files"
git status --short
```

After live acceptance and review, use the following commands in stages.

```bash
git add --pathspec-from-file="$backup/commit-files" &&
git diff --cached --check &&
git diff --cached --stat
```

```bash
git commit -m "feat: redesign workspace with Explorer and persistent themes" &&
git push origin develop &&
open https://github.com/Kavye2004/SecondBrain/compare/main...develop
```

After your merge commit, keep develop and synchronize.

```bash
cd ~/Desktop/SecondBrain &&
git fetch --prune origin &&
git switch main && git pull --ff-only origin main &&
git switch develop && git pull --ff-only origin develop &&
git merge-base --is-ancestor HEAD origin/main &&
git status -sb && git branch -r --contains HEAD
```
