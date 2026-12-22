# Part 12.1C.1 · GitHub sign-in

## 1. Apply on the Mac

Stop the dev servers. Start with the merged 12.1B.1 checkout on develop. The standalone installer includes its patch, checks the remote merge, verifies the source files and writes a Desktop backup. Keep the path it prints. No migration, npm install, staging or automatic publication is needed.

```bash
cd ~/Desktop/SecondBrain &&
git switch develop &&
git pull --ff-only origin develop &&
bash ~/Downloads/apply-secondbrain-github.sh &&
npm run typecheck &&
npm run lint --workspace=frontend &&
npm run build &&
npm test
```

## 2. Configure the two redirects

Use an isolated Supabase test project with the same existing account setup as Google (0014 and 0015 applied, SB_ACCOUNT_SECRET configured). Keep private deployments restricted. Use localhost consistently.

1. Open Supabase → Authentication → Sign In / Providers → GitHub. Copy the exact provider callback URL. For hosted projects it typically looks like https://PROJECT-REF.supabase.co/auth/v1/callback.
2. In [GitHub OAuth Apps](https://github.com/settings/developers) choose New OAuth App. Set Application name to SecondBrain Local, Homepage URL to http://localhost:3000 and Authorization callback URL to the provider callback you copied. Leave Device Flow off. Register and generate a client secret.
3. In Supabase's GitHub provider panel enter the client ID and secret, enable and save. Keep the secret out of chat, your repository and frontend. No personal access token is needed.
4. In Supabase → Authentication → URL Configuration → Redirect URLs add exactly http://localhost:3000/auth/github and save. Keep the other provider URLs. This sends the browser back to SecondBrain after Supabase handles GitHub.
5. In ~/Desktop/SecondBrain/.env add or update this single line, with no trailing slash. Preserve the Google configuration.

```dotenv
SB_GITHUB_ORIGIN=http://localhost:3000
```

The flag controls the button on login and signup. It expects an enabled Supabase provider. When the flag is missing or AUTH_ALLOWED_EMAIL restricts private access, the button and internal bridge stay disabled. Use a separate OAuth app and exact HTTPS URLs for production. Do not use wildcards.

## 3. Run and verify

Run npm run dev:backend and npm run dev:frontend in separate terminals at the repository root. Use npm run dev:worker for background jobs. Open http://localhost:3000/login.

- Use a disposable GitHub account with a verified primary email. Approve the email permission. The app checks the primary email even if it is private on the GitHub profile. It requests no repository access. Complete a unique username and check the welcome card. Sign out, sign in again and check the same UUID and library.
- On a test account where the verified primary email equals the existing password or Google email, record the Supabase UUID and item/chat counts before testing. Supabase may link identities automatically. Confirm the same owner after sign-in. If you see unexpected onboarding, missing history or a different UUID, stop and inspect Authentication → Users. Never manually transfer data on the basis of matching names or email alone.
- Use separate browser profiles for two distinct users. Check that neither can see the other's items, chats, search results, map or storage, including by pasted deep link. Verify a signed-out /search deep link returns there after login.
- Cancel on GitHub, try Back, test an expired attempt, reload and sign out. Check password and Google still work. Never share callback URLs containing codes, browser cookies, raw request logs or tokens.
- If a callback lands on the home page, check the Supabase redirect allow list. If sign-in fails, check that the GitHub primary email is verified and matches Supabase, that the backend stayed running and that both origins match. Retry from the same browser with a single tab.

## 4. Operation and rollback

Fastify keeps each PKCE verifier in its own SDK client for up to ten minutes. Each attempt can finish once. Restarting the backend drops pending attempts. Use one local process. Before public use review throttling, shared flow storage, callback query redaction and user isolation. A blocked attempt can still create or link a Supabase Auth identity before the application's additional checks. No GitHub token is included in the app's session response.

To disable the integration clear SB_GITHUB_ORIGIN and restart both servers. Ensure affected accounts have a working alternate login before removing provider access. The installer prints a reverse command for use before editing. The backup includes base, after, changes.patch and commit-files for the usual publication process.

[Supabase GitHub](https://supabase.com/docs/guides/auth/social-sign-in/auth-github) · [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow) · [GitHub email permissions](https://docs.github.com/en/rest/users/emails)
