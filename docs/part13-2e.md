# SecondBrain 13.2E · Signature

This guide supersedes older installer and publishing instructions. The supplied Mac log reports successful 13.2D.1 checks. The latest database check shows prerequisites OK, 0017 through 0019 PRESENT, video bucket PRIVATE and next_step DONE. Skip all SQL. There are no new migrations in 13.2E. This is a UI update for that existing project.

## Install on your Mac

1. Download SecondBrain-13.2E.sh to Downloads. Leave the ZIP outside your checkout. Stop active project servers with Control+C in their Terminal tabs.
2. Keep the existing checkout at ~/Desktop/SecondBrain on develop. Use Terminal with Git and Node 24.
3. Run the following once.

```bash
bash "$HOME/Downloads/SecondBrain-13.2E.sh" install
```

The script checks recognized versions file by file, backs up affected originals under ~/Library/Application Support/SecondBrain/13.2E, applies the patch, then checks types, lint, regressions and builds. It installs dependencies with npm ci only when node_modules is absent. It leaves .env, local models and database contents alone. There is no GitHub push during install. The code backup does not cover Supabase or storage.

If a local edit differs, keep it and review the listed file with git status --short and git diff. Staged edits also block installation. The plan command checks compatibility without applying changes. Use check to repeat validation. If checks fail after patching, keep the printed backup path and first error. Before committing, you can run the exact rollback command printed by install. A different commit or edited patch target blocks rollback. Rebuild after restoring.

## Try the interface

Use preview instead of install in the command to open the bundled HTML in your browser. The preview uses local sample files, simulated answers and basic search. It never requests a password. It is separate from your live account.

On a wide screen choose Library and Explorer view. Drag any of the three vertical handles. The reader takes the space between Files and Connections. Double-click a handle to restore its default. Keyboard users can focus a handle, use arrows for 10 pixels, Shift with an arrow for 40, Home or End for limits and Enter to reset. The Resize panes button next to the theme switch opens sliders and Reset all widths. Brain map has its own inspector divider. Preferences are browser-local and contain only widths.

Below 1120 pixels Connections moves into the reading flow. At 960 pixels and below the navigation moves into a drawer. At 760 pixels and below use the bottom tabs and open one file at a time. Use Aa in the reader to switch between the signature thread, landscape and plain covers.

## Check a real phone

```bash
bash "$HOME/Downloads/SecondBrain-13.2E.sh" phone-test
```

1. Keep Terminal open and use the same trusted Wi-Fi on both devices.
2. Open a private tab on the phone. Enter the exact address printed by Terminal, including port 3182.
3. Use only the sample email reader@example.invalid and password sample-only-42. The test uses unencrypted HTTP and a temporary sample API. Never enter personal information.
4. Open a file, try its three dots, switch themes and open Saved chats. If loading stalls, record the page, elapsed time, browser and the last timing message. Stop with Control+C. The test also stops automatically after 15 minutes.

For the real app start your usual dependencies. In three Terminal tabs inside ~/Desktop/SecondBrain run npm run dev:backend, npm run dev:worker and npm run dev:frontend separately. Open http://localhost:3000/library on the Mac. Verify real providers, uploads, playback and two-user isolation using test accounts and sample material. Stop the servers before running wrap.

## Git wrap through 13.2E

```bash
bash "$HOME/Downloads/SecondBrain-13.2E.sh" wrap
```

This checks develop, origin, release contents and unrelated changes, fetches main and develop, and repeats project checks. Review the printed changes. Press Enter to cancel before staging. Type PUBLISH to stage only the release, commit and push develop. An interrupted push can be retried with wrap if the expected commit and remote still match. There is no force push.

Open [the pull request comparison](https://github.com/Kavye2004/SecondBrain/compare/main...develop). Review the actual diff. Suggested title and summary for a 13.1 baseline follow.

> Part 13.2–13.2E · Video, mobile Library, saved chats and adjustable workspace
>
> Adds video support and the lightweight Library catalog through migration 0019, shared actions for saved conversations and uploaded files, and the Signature login and workspace. Includes responsive split panes, direct Saved chats access, offline preview, and regression fixtures. Check account isolation, storage and device behavior before broader rollout.

Choose **Create a merge commit** and keep develop. Run the same wrap command again. It checks that the remote trees agree, fast-forwards local main and returns to develop. It never pushes main. If either branch has independent changes, stop and review them.

## Reproducible checks

After a production build, with Python Playwright and its browsers installed, run from the repository root.

```bash
node scripts/preview/build.mjs /tmp/SecondBrain-Signature.html
python3 tests/phone/panes.py /tmp/SecondBrain-Signature.html
bash tests/phone/run.sh chromium webkit
```

The browser suites cover simulated login, file actions, layouts, keyboard and pointer resizing, responsive navigation and failure handling. The optional browser runs use local sample data. They cannot confirm performance over your Wi-Fi or exercise live model inference. The detailed earlier investigation is in [13.2D](part13-2d.md).
