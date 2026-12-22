# SecondBrain • Part 12.1A · Accounts on macOS

**Update** — Follow [verified sign-in](account-checks.md) for migration 0015, password login and revised tests.

Start from clean develop 7a1da57 after PR #32. The installer checks Git, verifies the embedded ZIP, saves originals and a reverse patch on the Desktop, then verifies all changed files. It leaves migrations, secrets and publication to you. The separate ZIP is optional.

## 1. Check the code

Stop running Next dev and the API with Control-C in their terminals. Keep your existing root .env private.

```bash
cd ~/Desktop/SecondBrain &&
git switch develop &&
git pull --ff-only origin develop &&
bash ~/Downloads/apply-secondbrain-accounts.sh &&
git diff --check &&
git status --short &&
npm test &&
npm run typecheck &&
npm run lint --workspace=frontend &&
npm run build
```

No dependency changes. Use your working Node setup. If node_modules is absent, run npm ci before the npm checks. Save the printed backup path. With no configuration changes the original email login remains available and /signup redirects to /login.

## 2. Prepare a test installation

Use a separate local checkout or a disposable Supabase test project with migrations through 0013 and matching test credentials. Keep your private project restricted. Opening Supabase registration admits additional identities across the project, even when the app hides the form. Keep access limited to trusted testers and constrain registration at Supabase. Do not expose your local servers to the public.

1. Inspect the SQL using the command below. Paste the copied SQL into the test project's Supabase SQL Editor and run it once as owner. No backfill is necessary.

```bash
cd ~/Desktop/SecondBrain &&
cat database/migrations/0014_account_profile.sql &&
pbcopy < database/migrations/0014_account_profile.sql
```

2. In Supabase Auth enable Email, Confirm email and registration for the isolated test environment. Configure the password policy for at least 12 characters. Save copies of the original Confirm signup and Reset password email templates. Put the following in each respective email body. Use a 6–10 digit code. Test delivery to addresses you control. Check SMTP restrictions and project rate limits if mail is delayed.

```html
<p>Your SecondBrain confirmation code is <strong>{{ .Token }}</strong></p>
```

```html
<p>Your SecondBrain password reset code is <strong>{{ .Token }}</strong></p>
```

3. In the test checkout ensure the root .env uses the same test project's URL, anonymous key and backend service role key. The optional AUTH_ALLOWED_EMAIL restriction must be empty for account mode. Keep that restriction on any private installation. This command only adds a locally generated secret if absent and refuses to change an allowlisted setup. An existing non-empty value is preserved. Do not print or share the secret.

```bash
cd ~/Desktop/SecondBrain &&
git check-ignore -q .env &&
node <<'NODE'
const fs = require('node:fs')
const { parseEnv } = require('node:util')
const { randomBytes } = require('node:crypto')
const old = fs.readFileSync('.env', 'utf8')
const env = parseEnv(old)
if (env.AUTH_ALLOWED_EMAIL || process.env.AUTH_ALLOWED_EMAIL) throw Error('Private installation. Use a separate test environment.')
if (env.SB_ACCOUNT_SECRET && !/^[a-f0-9]{64}$/.test(env.SB_ACCOUNT_SECRET)) throw Error('Review the existing secret locally.')
if (!env.SB_ACCOUNT_SECRET) {
  const line = 'SB_ACCOUNT_SECRET=' + randomBytes(32).toString('hex')
  const content = old.replace(/^[ \t]*(?:export[ \t]+)?SB_ACCOUNT_SECRET[ \t]*=.*$/gm, '')
  fs.writeFileSync('.env', content + '\n' + line + '\n')
}
fs.chmodSync('.env', 0o600)
console.log('Account mode prepared. Restart both servers.')
NODE
```

## 3. Run on the Mac

Start Redis and Ollama as usual for the workspace. For sign-in alone only the API, Next and Supabase are needed. In separate terminals run the following.

```bash
cd ~/Desktop/SecondBrain && npm run dev:backend
```

```bash
cd ~/Desktop/SecondBrain && npm run dev:frontend
```

```bash
cd ~/Desktop/SecondBrain && npm run dev:worker
```

```bash
open http://localhost:3000/signup
```

## 4. Accept or stop

- In a signed-out browser open /search and follow Create account. Try a single name, mixed-case handle, mismatched passwords and a valid signup. Try a wrong code before the real one. After confirmation, sign in with your password and verify the return to Search. Test resend after the project's cooldown.
- Inspect the account menu. Sign out. Reject changed capitalization. Sign in using the exact username and password, then repeat by email. Expect the same library and profile. Reject wrong passwords and unknown usernames. Open /login?next=https://example.org while signed out. Login must lead to /library.
- Use a second browser profile and another verified mailbox. Claim the first handle in different case. Expect a retry screen. Choose a different name. Test Finish later and return through the account menu. An existing user should retain their original items and ID.
- Confirm the rows in SQL Editor using the query below. Owner SQL sees all rows. Separately check with two real authenticated clients that each can select only its own profile and cannot directly insert or update. Anonymous reads must fail.
- In A save a uniquely named note, file and chat. Verify B cannot read them through direct URLs, private Storage, item APIs, search, citations, chat or either map layer. Verify jobs write to the correct owner. Repeat in reverse. Stop rollout on any leakage.
- Test Forgot password while signed out. Reject an incorrect code. Reset with a fresh code and password, confirm the old password fails and the new one works. Confirm explicit sign-out, session renewal and reload. Review mobile and keyboard navigation in Dusk, Aurora and Ember.
- Before public access, complete the isolation checks and add production abuse controls. The local per-process attempt limit resets on restart and cannot protect direct Supabase endpoints. Keep Supabase rate limits enabled. Review timing differences in username resolution, mail delivery and recovery across devices. Social sign-in, avatar upload and profile editing remain pending.

```sql
select count(*) as profiles, count(distinct user_id) as owners,
       count(distinct lower(username)) as handles
from public.account_profile;
```

## 5. Rollback or publish

Disable registration in the test dashboard first. Restore saved email templates, remove SB_ACCOUNT_SECRET and restore any earlier allowlist. Restart both servers. Preserve profile rows. Code rollback before editing uses the printed git apply -R command. Do not drop the table or delete identities as a routine rollback.

After acceptance only, review the precise manifest before committing. Run in one terminal.

```bash
cd ~/Desktop/SecondBrain &&
backup=$(ls -td "$HOME"/Desktop/SecondBrain-Verified-Backup.* | head -n 1) &&
git fetch origin --prune &&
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

Check the staged diff and confirm .env is absent. Then run

```bash
git commit -m "feat: add optional verified registration, private profiles and username login" &&
git push origin develop &&
open https://github.com/Kavye2004/SecondBrain/compare/main...develop
```

Use Create a merge commit and keep develop. After merge run

```bash
cd ~/Desktop/SecondBrain &&
test -z "$(git status --porcelain)" &&
git fetch origin --prune &&
git switch main && git pull --ff-only origin main &&
git switch develop && git pull --ff-only origin develop &&
git merge-base --is-ancestor HEAD origin/main &&
git diff --exit-code origin/main origin/develop &&
git status -sb && git branch -vv
```

References • [Email templates](https://supabase.com/docs/guides/auth/auth-email-templates) · [Managing user data](https://supabase.com/docs/guides/auth/managing-user-data)
