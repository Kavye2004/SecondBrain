# Part 12.1C.2 · Microsoft sign-in

## 1. Finish GitHub first

Skip the commit and PR if Part 12.1C.1 is already merged. Otherwise use the GitHub installer backup. Check the path if you have multiple backups. Stop if any checksum fails or unexpected changes appear. Keep .env private.

```bash
cd ~/Desktop/SecondBrain &&
git fetch origin --prune &&
backup=$(ls -td "$HOME"/Desktop/SecondBrain-GitHub-Backup.* | head -n 1) &&
test "$(git branch --show-current)" = develop &&
test "$(git rev-parse HEAD)" = "$(cat "$backup/base")" &&
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/develop)" &&
git diff --cached --quiet &&
shasum -a 256 -c "$backup/after" &&
git add --pathspec-from-file="$backup/commit-files" &&
git diff --cached --check &&
git diff --cached --stat &&
git status --short
```

Expect the 23 GitHub milestone files, including .env.example. After reviewing the diff run

```bash
git commit -m "feat: add GitHub sign-in and verified profile onboarding" &&
git push origin develop
```

[Open the PR](https://github.com/Kavye2004/SecondBrain/compare/main...develop) from develop to main. Create a merge commit and keep develop.

## 2. Synchronize and install

Stop the dev servers first. Use the standalone installer after the GitHub merge. No database migration or new dependency is needed.

```bash
cd ~/Desktop/SecondBrain &&
git fetch origin --prune &&
git switch main && git pull --ff-only origin main &&
git switch develop && git pull --ff-only origin develop &&
git merge-base --is-ancestor HEAD origin/main &&
git diff --exit-code origin/main origin/develop &&
git status --short --branch &&
bash ~/Downloads/apply-secondbrain-microsoft.sh &&
npm run typecheck &&
npm run lint --workspace=frontend &&
npm run build &&
npm test
```

The installer validates the previous release and keeps a SecondBrain-Microsoft-Backup folder on the Desktop. It leaves the Microsoft changes unstaged. To undo the update before further edits, use the reverse command printed by the installer.

## 3. Configure Microsoft Entra and Supabase

Use an isolated test project with the existing account setup, migrations 0014 and 0015 and SB_ACCOUNT_SECRET. Keep private installations restricted. No new secret goes into the app's .env.

1. Open the Supabase project → Authentication → Sign In / Providers → Azure (Microsoft). Copy the provider callback, typically https://PROJECT-REF.supabase.co/auth/v1/callback for a hosted project.
2. In [Microsoft Entra](https://entra.microsoft.com/) go to App registrations → New registration. Use SecondBrain Local as the name. To support both personal and work or school accounts, choose accounts in any organizational directory and personal Microsoft accounts. If your organization restricts registration, ask its administrator. For a single-tenant installation, use the matching tenant URL described in the Supabase guide.
3. Select Web as the redirect platform and paste the exact Supabase callback. Register and copy the Application (client) ID. In Certificates & secrets → Client secrets create a secret. Save its **Value** securely and record its expiry. The secret ID is a separate identifier.
4. Before enabling the provider, configure the optional email verification claims. Under Manifest merge the following entries into optionalClaims, preserving other fields and existing claims. Avoid duplicates. Save and review the [Supabase Azure verification guidance](https://supabase.com/docs/guides/auth/social-sign-in/auth-azure#guarding-against-unverified-email-domains).

```json
{
  "optionalClaims": {
    "idToken": [
      {"name":"xms_edov","source":null,"essential":false,"additionalProperties":[]},
      {"name":"email","source":null,"essential":false,"additionalProperties":[]}
    ],
    "accessToken": [
      {"name":"xms_edov","source":null,"essential":false,"additionalProperties":[]}
    ]
  }
}
```

5. Enable Azure in Supabase with the application ID and client secret value. For the combined audience use the default common tenant. The app requests openid, profile and email. It does not request mailbox, calendar or file access.
6. In Supabase → Authentication → URL Configuration → Redirect URLs add **http://localhost:3000/auth/microsoft**. This is the return to SecondBrain. Keep the existing Google and GitHub URLs.
7. In ~/Desktop/SecondBrain/.env set the following once. Keep the existing provider settings. Use localhost consistently, with no trailing slash.

```dotenv
SB_MICROSOFT_ORIGIN=http://localhost:3000
```

Restart npm run dev:backend and npm run dev:frontend from the repository root in separate terminals. Visit http://localhost:3000/login and /signup. For deployment use a separate registration and the exact HTTPS origin and return URL.

## 4. Verify before committing Microsoft

- Check that the button appears when configured. Try a verified personal account and an organizational test account if available. New users can edit their suggested name and choose a username. Microsoft-only accounts use initials. No photo permission is required.
- Record the UUID and item/chat counts of a disposable existing account. For a matching address confirm that the same UUID and history are preserved. Stop if a different library opens. Supabase may link identities during OAuth before SecondBrain applies its session checks. No app code copies or merges libraries.
- A missing email, missing verified Azure identity or mismatched Microsoft subject prevents login. Review the optional claims and provider settings. Keep the checks enabled. Retry with a verified address or use an existing login method.
- In a second browser profile test an unrelated user and verify both directions of isolation across files, chats, search, map and deep links. Check cancellation, Back, retry, logout, password recovery, Google and GitHub. The loading screen and one-time welcome should work as before.
- Keep callback codes, raw request logs, cookies, credentials and tokens private. Share only sanitized errors. Before public rollout verify tenant policy, callback log redaction, throttling and isolation. The single-process flow store expires after ten minutes and clears on restart.
- Clear SB_MICROSOFT_ORIGIN and restart both services to hide the button and disable the bridge. First ensure users have another way to sign in. Provider settings in Supabase are managed separately.

[Supabase Azure](https://supabase.com/docs/guides/auth/social-sign-in/auth-azure) · [Microsoft UserInfo](https://learn.microsoft.com/en-us/entra/identity-platform/userinfo)
