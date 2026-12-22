# Part 12.1A follow-up · Verified password sign-in

Apply to the uncommitted Accounts and Login Checks installers on develop 7a1da57. This update supersedes the sign-in instructions in accounts.md. No extra API key, mail provider or npm dependency is required. Keep the existing SB_ACCOUNT_SECRET and use the same Supabase test project. Keep private projects restricted.

## Install on your Mac

Stop the API, Next and worker with Control-C. Download the standalone script. It checks the current branch, staged state, prior files and embedded ZIP. It backs up the previous installation, applies the patch and checks the result. The backup manifest includes all three account patches. A separate ZIP is optional.

```bash
cd ~/Desktop/SecondBrain &&
bash ~/Downloads/apply-secondbrain-verified.sh &&
git diff --check &&
git status --short &&
npm test &&
npm run typecheck &&
npm run lint --workspace=frontend &&
npm run build
```

## Supabase setup

1. Confirm migration 0014 is present. Inspect and copy 0015 below, then run the copied SQL once in the SQL Editor as owner. It preserves all existing account IDs. It requires permission to reference the Supabase Auth sessions primary key. If SQL fails, stop before restarting your API and save the error.

```bash
cd ~/Desktop/SecondBrain &&
cat database/migrations/0015_account_checks.sql &&
pbcopy < database/migrations/0015_account_checks.sql
```

2. Previously lowercased usernames cannot be reconstructed automatically. Restore the spelling of your own row with this optional statement. Replace both strings and the placeholder UUID with the values you verified in account_profile. This statement only permits changing capitalization.

```sql
update public.account_profile
set username = 'DesiredCase'
where user_id = '<your-auth-uuid>'::uuid
  and username = 'desiredcase'
  and lower(username collate "C") = lower('DesiredCase' collate "C")
returning username;
```

3. Keep Email, Confirm email, Brevo, Confirm signup and Reset password configured. The app no longer uses the Magic Link template. Previously applied migrations 0014 and 0015 stay in place. Skip the SQL steps if already applied. No new database or environment changes are needed for this follow-up.

## Start and test

Use a different Terminal window per command.

```bash
cd ~/Desktop/SecondBrain && npm run dev:backend
```

```bash
cd ~/Desktop/SecondBrain && npm run dev:frontend
```

```bash
cd ~/Desktop/SecondBrain && npm run dev:worker
```

Open http://localhost:3000/login in a private window. Sign out to test the new flow. For a live test use a real verified email address you control. The old synthetic test account may have no working mailbox.

- Sign in twice, signing out between attempts. Use the exact username first, then email. Expect direct access after password verification and no login email in Brevo. Wrong password, incorrect username case and unconfirmed accounts must be rejected.
- Verify /login-code now returns a signed-out visitor to the login page. Try an existing account with no profile and confirm it can complete setup.
- Register a fresh account. Its registration code verifies the mailbox and returns to login. After signing in, check the profile and the empty library. Confirm two accounts cannot claim handles differing only by case. A conflict leads to profile completion after login.
- For Forgot password, use an address you control that is absent from Authentication → Users. The same neutral form appears. There should be no recovery mail in Brevo transactional logs and no new Auth user. Try a fake code. No password should change. Repeat with a confirmed password user. Use the latest reset code, then sign in separately with the new password. Check the old password fails.
- If you previously received a real reset email for an unexpected address, check Authentication → Users, Auth logs and Brevo logs in the same project. An older Auth identity may lack an account_profile row. Keep the event time and error details private. Do not delete the account to test.
- Verify isolation with two browsers across the library, file access, search, chat and map. Do not publish until verified.

## Scope and rollback

The confirmation screen deliberately hides account existence. Recovery requests run after the HTTP response. Only an eligible confirmed password identity proceeds to the Supabase recovery endpoint. No matching profile is required for existing Auth users.

Verified accounts now use a single password factor. The Next server checks the Supabase password response, and Fastify validates the user and password authentication method before registering the session in web_login. Only approved sessions receive browser cookies in account mode. Signup and recovery codes remain short-lived, single-use requests. A Fastify restart cancels those pending requests. Keep a strong unique password, especially on legacy accounts. Public deployment still needs an independent review of direct Supabase access and abuse controls.

To revert this follow-up before editing, stop the servers and use the printed reverse command. That restores the prior login-code requirement. For publication after acceptance follow the Git section of docs/accounts.md with the new Verified backup.
