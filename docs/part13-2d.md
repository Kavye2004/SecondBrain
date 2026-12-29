# SecondBrain 13.2D · Mac installation and acceptance

This release starts from the supplied GitHub archive. All 63 comparison paths matched the pre-13.2 manifest. Applying the supplied comparison in a disposable project produced all expected 13.2C hashes and passed a reverse check. This is source verification only. No personal data, Mac installation or upstream branch was inspected.

## 1. Preview and install

Open the downloaded HTML in a browser, or use the installer’s preview mode. The offline sample runs the workspace React components with local adapters, sample excerpts, simulated chat and literal search. It cannot access your account or upload files. Use Chat → Saved chats, try the two copies of Lecture 07 under Videos, and use Reset to start over. Only enter invented data. Theme and draft preferences may use browser storage.

Stop the running frontend, API and worker with Control-C. Use Node 24 and the existing Git checkout. Keep the installer outside the repository. In Terminal run the following.

```bash
cd "$HOME/Desktop/SecondBrain"
git status --short --branch
git branch -vv
git log -4 --oneline
S="$HOME/Downloads/SecondBrain-13.2D.sh"
bash "$S" preview
bash "$S" plan && bash "$S" apply && bash "$S" check
```

The current branch must be develop. If you're on main, first preserve any work and switch to your existing develop branch. Set SB_ROOT to the checkout path if it differs. The installer accepts recognized before, prepared and final hashes per file. It leaves unrelated edits alone during application. A staged index or unknown affected file stops the operation. For a partial intermediate version, compare the named files against the source ZIP. Keep any local changes. Share only sanitized source differences if reconciliation is needed. Never share environment files, credentials, cookies, user data or private recordings.

Default mode applies code only. It checks the compressed payload and Git patch, then backs up affected originals, including uncommitted prerequisite changes, with a timestamped manifest of original hashes and absent paths. Check mode uses npm ci only when node_modules is absent, runs focused tests, all workspace tests, type checks, lint and builds. Keep previous working dependencies and environment settings. Report the first failing command if a check fails.

## 2. Check your database before starting the new app

Use the existing private Supabase project. Confirm your database and private Storage recovery plan before changing schema or deleting test items. The installer backs up code only. It never executes SQL.

```bash
cd "$HOME/Desktop/SecondBrain"
pbcopy < docs/13.2d-preflight.sql
```

Paste the copied read-only query into SQL Editor. The installer’s sql mode also prints it. Confirm your installation is current through 0016 using your migration history. The profile privilege is only a clue. If any migration is partially present or functions or grants differ, review before proceeding. Do not rerun the series.

| Order | If missing | Expected result |
| --- | --- | --- |
| 0017 | Run database/migrations/0017_video.sql once, after 0016 | Video cues column and updated upload constraint |
| 0018 | Run database/migrations/0018_chat_actions.sql once | Pinned column and search_chat_sessions_v2(uuid,text,integer) |
| 0019 | Run database/migrations/0019_library_catalog.sql once | Both library_catalog_v1(uuid) and library_matches_v1(uuid,text) |

Copy only the missing SQL files, one at a time, and review each before running it.

```bash
pbcopy < database/migrations/0017_video.sql
# Run the copied migration before copying the next missing one.
pbcopy < database/migrations/0018_chat_actions.sql
# Run the copied migration before copying the next missing one.
pbcopy < database/migrations/0019_library_catalog.sql
```

For video, confirm the private secondbrain-videos bucket exists, with a limit of 16777216 bytes and video/mp4 and video/quicktime allowed. Create it only if absent. Repeat the preflight. Expect all three functions, service access true, browser and anonymous access false. Missing 0019 prevents the new catalog from loading. Keep the older history RPC in place.

## 3. Start locally and test the phone

Start the API and worker in separate Terminal tabs in the repository. Keep them open. Use the existing Redis and Ollama services for processing and local AI. Verify that the worker still points to the intended multilingual Whisper model. The API binds to 127.0.0.1. Confirm its /health endpoint on the configured port.

```bash
# Terminal 1
cd "$HOME/Desktop/SecondBrain" && npm run dev:backend
```

```bash
# Terminal 2
cd "$HOME/Desktop/SecondBrain" && npm run dev:worker
```

```bash
# Terminal 3, with other Next processes stopped
bash "$HOME/Downloads/SecondBrain-13.2D.sh" phone
```

Phone mode checks API health, builds Next and binds the web server to the detected private Wi-Fi address on port 3000. Read the printed URL on the Mac first, then use that same URL on the phone. Both must be on a trusted LAN. To select a different active private address, set SB_PHONE_IP for that invocation. If you have no disposable account, use the offline sample and test only the login screen over HTTP. Use registered HTTPS and exact provider callback origins for real credentials and OAuth. No public tunnel is created. Control-C stops the listener. For Mac-only development, use npm run dev --workspace=frontend -- --hostname 127.0.0.1. Optional dev-only SB_DEV_HOST accepts a single private IPv4 address.

## 4. Reproduction and results

The observed redirects ended at the login HTML. No successful phone login POST was demonstrated. A blocked dev HMR request does not identify the failed stage. Blocking all scripts reproduced the old Library fallback. A JavaScript timer could never dismiss it. This release supplies server-rendered titles, a reload link, an asset warning and a route error boundary. Turning off JavaScript still prevents editing. The Google SDK is optional. The password form remains available. Private IPv4 pages omit social providers.

The old workspace fetched full rows and serialized every extracted document and video cue at startup. The new catalog reads 200 metadata rows per database request. It aggregates the pages for existing sorting, quick open and navigation. A large collection can still cost time proportional to item count. A phone showing Files requests no hidden reader body. On desktop the active reader requests one body. A debounced server-side literal search finds later passages. Profile and identity reads run concurrently. Route handlers check the session again and never expose the API token.

| Synthetic production fixture, Chromium 390 × 844 | 13.2C | 13.2D |
| --- | ---: | ---: |
| 33 rows, decoded initial document | 7,066,897 bytes | 32,719 bytes |
| Same document after compression | 23,700 bytes | 5,873 bytes |
| First navigation to visible file button | 1,168 ms | 533 ms |
| Repeat navigation | 575 ms | 158 ms |
| Single short note, decoded document | 14,156 bytes | 15,355 bytes |

These are individual loopback observations during development with a warmed server. Repeated synthetic text compresses unusually well. Device speed, transfer, Supabase and model timings will differ. The smaller single-item case has some extra markup. A deliberately stalled catalog produced recovery controls after about 15 seconds. Blocked Google, denied web storage, expired access, unavailable API and missing scripts were exercised separately.

Node 24 checks passed for the frontend, backend and worker. The production Next UI ran against local mock Auth and API responses in Chromium and WebKit. Each browser covered login and logout, a direct item route, draft retention, duplicate rows, pinning and unpinning, title reset, rename, delete, cancel, first and last menus, appearance and focus at widths of 360, 390, 768, 844 and 1440 pixels across the scenarios. The separate offline preview was exercised at 390 and 1366 pixels. Temporary PostgreSQL-compatible fixtures tested 0017 through 0019 on minimal prerequisite tables, a late literal match, owner boundaries and RPC grants. Live Supabase, SMTP, OAuth, Storage, Redis, Qwen, Whisper on M4, physical Safari and network reachability remain unverified.

Repeat optional browser checks after the build with Python Playwright and locally installed browsers. Run bash tests/phone/run.sh chromium webkit. These use a temporary frontend copy and mock services on loopback ports 3182 and 4182. Rebuild the standalone sample with node scripts/preview/build.mjs /tmp/SecondBrain-Preview.html using the locked esbuild installation.

## 5. Acceptance before publishing

- Compare a cold load and reload on Mac localhost, Mac LAN, phone LAN and registered HTTPS if available. Record only device/browser, elapsed time, first failed asset status and MIME type, and which step failed. Check that scripts return JavaScript instead of HTML. If the Mac sees no request, inspect the Wi-Fi address, firewall, VPN and client isolation.
- In phone mode look for session presence flags, password exchange status, catalog header, profile, database and parsing durations, and byte counts. Browser marks sb-interactive and sb-workspace identify client startup. Check cookie presence after login without collecting values. Never send raw HARs. A failed session renewal or missing cookie needs a different fix from a stalled file request.
- With two authorized disposable accounts verify that neither can see, read, stream, rename, delete, pin, retrieve, cite or process the other's data. Check OAuth callbacks, verification, sign-out, back navigation, session expiry and re-entry.
- Verify a failed and ready upload sharing a title. Delete only a disposable duplicate. Check the reader closes, original storage removal, refreshed filters and counts, and retention of historical excerpts. Repeat for the last file and current chat. Check a video range request, transcript filtering, caption seeking, jobs, semantic retrieval and map links. Do not publish until satisfied.

## 6. Rollback and GitHub

Before committing, run the exact rollback command printed by apply. It checks the backup, branch, original commit and changed files before reversing the applied patch. This does not undo database changes or recover deleted content. Rebuild after rollback. Keep additive schema and buckets in place for compatibility. Removing the new RPCs would break 13.2D. Any schema reversal needs a separate reviewed database plan. For a published change use a reviewed revert PR.

After acceptance stop Next, review git status and git diff, then run the command below. Only publish mode can stage, commit and push. It rejects unrelated work, checks the repository identity, fetches and verifies develop, and runs checks before staging the release paths. Review the staged summary and type PUBLISH. Cancelling at that point leaves files staged for inspection.

```bash
bash "$HOME/Downloads/SecondBrain-13.2D.sh" publish
```

Open [main compared with develop](https://github.com/Kavye2004/SecondBrain/compare/main...develop), use a merge commit and keep develop. Run the same publish command after merging. It fast-forwards local main, returns to develop and compares the trees. A different merge hash is expected. Do not run an earlier publisher over this release.
