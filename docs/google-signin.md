# Part 12.1B · Google Sign-In and optional One Tap

Start with an isolated Supabase project. Keep private installations restricted. Use the [account checks](account-checks.md) first, including migrations 0014 and 0015, working email, a configured SB_ACCOUNT_SECRET and two separate test users. This patch adds no SQL. A verified user can continue using username or email and password without an email code. Registration and password recovery still use their own codes.

## 1. Install on the Mac

Stop the dev processes. Confirm the 12.1A.2 changes were committed, pushed to develop and merged into main with a merge commit. The installer checks for a clean develop checkout, matching remote develop, identical content in main and the previous account files. If it stops, preserve local changes and inspect git status before continuing.

```bash
cd ~/Desktop/SecondBrain &&
git switch develop &&
git pull --ff-only origin develop &&
bash ~/Downloads/apply-secondbrain-google.sh &&
npm run typecheck &&
npm run lint --workspace=frontend &&
npm run build &&
npm test
```

The installer embeds its ZIP. Keep the printed Desktop backup path. It never edits .env or stages files. To undo immediately before further edits, use the reverse command printed by the installer.

## 2. Configure a test project

1. In [Google Cloud](https://console.cloud.google.com/auth/overview), select a dedicated project. Under Google Auth Platform configure Branding, support email, Audience and test users. For external testing use Testing and add your own Gmail and a second test account. Request basic openid, email and profile only.
2. In Clients create a Web application OAuth client. Under Authorized JavaScript origins add http://localhost and http://localhost:3000 separately. For deployment also add the exact HTTPS origin. Origins have no path. Use localhost consistently.
3. Open Supabase Authentication → Sign In / Providers → Google. Copy the callback URL from this project into Google's Authorized redirect URIs. It typically ends with /auth/v1/callback. The embedded Google button uses a JavaScript callback. The Supabase URL is for redirect flows.
4. Enable Google in Supabase with that web client ID and client secret. Keep Skip nonce checks disabled. Keep email confirmation enabled and registration restricted to your test setup. Never paste the client secret into a frontend file or send it in chat.
5. Only in the isolated multi-user installation, keep AUTH_ALLOWED_EMAIL empty and the existing SB_ACCOUNT_SECRET configured. Set these two values once in the root .env, replacing the example client ID. Keep all existing keys.

```dotenv
SB_GOOGLE_CLIENT_ID=123-example.apps.googleusercontent.com
SB_GOOGLE_ONE_TAP=0
```

6. Restart backend and frontend in separate terminals from ~/Desktop/SecondBrain using npm run dev:backend and npm run dev:frontend. Start the worker as usual for ingestion. Visit http://localhost:3000/login. Test the button first. Enable SB_GOOGLE_ONE_TAP=1 on an authorized HTTPS origin and restart. One Tap is optional and may be suppressed by the browser or Google. Explicit logout suppresses the prompt for 24 hours. The button remains available.

## 3. Live checks before publication

- Use a verified Gmail or Google Workspace address. This implementation declines third-party addresses without a hosted domain. Use email and password for those accounts. If the script is blocked, check the password form still works. After five minutes reload for a fresh challenge. Use one sign-in tab at a time.
- On a disposable verified password account record the UUID, saved items and chats. Use Google with the same email. Supabase may link identities automatically. Check the exact same UUID, history and username. Stop if any differ. Never transfer data based on an email match.
- In a separate browser profile try a new Google identity. Complete the editable name and unique username. Verify that it starts with its own library. Try the first account's item and chat links. Confirm no content leaks through direct URLs, search, graph, uploads or storage. Check both directions.
- Check sign-out, refresh, saved deep links, prompt dismissal, recovery and password sign-in. Confirm no new login code for verified password users and no sign-in from a used or expired code. Check the avatar fallback with remote images blocked. The optional Google photo loads from Google's image service and reveals the viewer's network address to that service.
- Clear SB_GOOGLE_CLIENT_ID and restart both services to disable the integration. This does not unlink existing accounts. Arrange another working login method for Google users before disabling access.

The local checks use a simulated Auth service. They cannot validate real provider credentials, browser prompts, automatic linking or live database isolation. Use a single Fastify instance for the in-memory challenge store. Before public rollout add shared challenge storage and request throttling, review Google consent and privacy settings, and complete the live checks.

## 4. Commit after verification

Check the backup path printed during installation. Review all staged paths and changes, especially any existing staged files. Keep .env and credentials out of Git.

```bash
cd ~/Desktop/SecondBrain &&
backup=$(ls -td "$HOME"/Desktop/SecondBrain-Google-Backup.* | head -n 1) &&
test "$(git branch --show-current)" = develop &&
test "$(git rev-parse HEAD)" = "$(cat "$backup/base")" &&
git diff --cached --quiet &&
shasum -a 256 -c "$backup/after" &&
git add --pathspec-from-file="$backup/commit-files" &&
git diff --cached --check &&
git diff --cached --stat &&
git status --short
```

```bash
git commit -m "feat: add Google sign-in, optional One Tap and profile onboarding" &&
git push origin develop
```

[Open the PR](https://github.com/Kavye2004/SecondBrain/compare/main...develop). Create a merge commit and keep develop. Then synchronize.

```bash
cd ~/Desktop/SecondBrain &&
git fetch origin --prune &&
git switch main && git pull --ff-only origin main &&
git switch develop && git pull --ff-only origin develop &&
git status && git branch -vv &&
test -z "$(git status --porcelain)" &&
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/develop)" &&
git merge-base --is-ancestor HEAD origin/main &&
git diff --exit-code origin/main origin/develop &&
echo "Part 12.1B synchronized"
```

[Supabase Google authentication](https://supabase.com/docs/guides/auth/social-login/auth-google) · [Identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking) · [Google setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid) · [Google token checks](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)

## 12.1B.1 · Sign-in feedback

While the Google script starts, an inline indicator keeps the password form available. After Google returns a credential, a full-screen progress dialog appears if verification or navigation takes over 350 ms. A reload option appears after 12 seconds. Failed requests return to the existing retry screen.

On success the current tab remembers a one-use greeting for up to 15 minutes, keyed to the authenticated workspace session. This marker stores no credentials, name or email. The workspace reads the display name from the loaded profile. Blocked tab storage skips the greeting. Sign-in and access checks work independently of the marker.

Test a slow login, a failed retry, onboarding, Continue, Escape, refresh and a saved deep link. Check that signing in with a password or switching users never replays a previous Google greeting. For publication use the latest SecondBrain-Welcome-Backup folder in section 4. Its manifest includes the entire uncommitted Google update. Reverse its patch only to remove the feedback update.
