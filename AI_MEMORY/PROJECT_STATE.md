# SecondBrain · Phase 1 · Part 11

The Mac transcript confirms develop cb437a7 reached main 157759f via PR #30 with identical trees. Part 11 adds automatic related sources, topic groups and duplicate review. Mac checks passed for 195 tests, typecheck, frontend lint and build. The live map showed 14 indexed items and one 0.824 match at Broad and Balanced, zero at Strict. Confirm account isolation, indexing coverage, duplicate handling and Git publication separately. See [the runbook](../docs/part11.md).

Library, Semantic search, Chat and Brain map now use dedicated views. Explorer opens sources inline with an optional focused reader. Quick open searches loaded titles and tags. The workspace includes three browser-persistent themes, two reading fonts and a motion preference. Grid and list retain the original reader dialog. The local AI pipeline is unchanged. The latest nine-question sample missed the identifying sticker. Keep this regression open and evaluate other subjects too.

## Proposed roadmap

- Part 12 · Grounding and speed. Measure retrieval misses, false abstentions and response times separately across unseen subjects. Evaluate longer documents and calibrate similarity cutoffs.
- Part 12.1 · Accounts and onboarding. See the [pending work](#part-121--accounts-and-onboarding) below. Complete before expanding access beyond trusted testers.
- Part 13 · Expand document and media intake. Improve Whisper transcription. Add permitted uploads and accessible transcripts for videos, YouTube, Shorts and reels. Preserve timestamps and original URLs. Explain when a transcript or upload is needed.
- Part 14 · Study workspace. Turn each supported source into a summary, chapter notes, key concepts and examples. Open relevant passages or timestamps inside the workspace. Separate saved evidence, generated explanations and checked official documentation. Require a verified publisher URL before displaying an official reference. Make online lookup opt-in and keep private text local.
- Part 15 · Library management and reversible organization.
- Part 16 · Behaviour Engine expansion with user controls.
- Part 17 · Browser capture, mobile experience and UI refinement.
- Part 18 · Study tools including quizzes, flashcards and revision plans linked to evidence.
- Part 19 · Production readiness, performance, accessibility and recovery.

## Part 12.1 · Accounts and onboarding

Pending after the grounding milestone and before media expansion. Preserve existing user IDs, private libraries and sessions. No runtime change in this roadmap update.

### 1. Account access and profile data

- [ ] Audit the optional AUTH_ALLOWED_EMAIL restriction before enabling registration. Keep private installations private. Test two independent users against all owner-scoped routes, background jobs, storage, search, chat and both map layers before opening access.
- [ ] Keep Supabase Auth as the identity authority. Add a private owner-only profile keyed to auth.users.id with first name, optional last name, unique normalized username, optional avatar and timestamps. Preserve international names and support people with a single name. Keep email and password management in Auth. Never store password confirmation or credentials in profiles or logs.
- [ ] Enforce case-insensitive username uniqueness in PostgreSQL. Handle competing claims, expired registrations, missing provider fields and existing users without usernames. Make profile completion retryable without creating another account.

### 2. Sign in and create account

- [ ] Extend /login with Username or email, Password, show password, Forgot password, Sign in, an Or divider, provider buttons and a Create account link. Resolve usernames server-side without disclosing email addresses. Rate-limit attempts and use generic failure messages.
- [ ] Add /signup with first name, last name, email, username, password and confirmation. Provide inline feedback, password manager support, verification and resend, recovery and an existing-account link. Require no unrelated personal data.
- [ ] Preserve the existing safe return path, server-managed sessions, logout, mobile layout, keyboard support and Dusk, Aurora and Ember themes.

### 3. Provider access

- [ ] Enable the Google button and optional Google One Tap first. Retain manual sign-in when One Tap is absent or dismissed. Use the supported Supabase ID token flow with nonce verification.
- [ ] Add GitHub, Microsoft and LinkedIn using separate SecondBrain provider registrations, minimal permissions and explicit development and production callbacks. Only display configured providers. Keep secrets server-side.
- [ ] Evaluate Instagram separately for eligible accounts and login suitability before promising it. Keep media import consent separate from sign-in.
- [ ] Verify account linking behavior, same-email collisions, missing email, cancellation, invalid callbacks, expired sessions and explicit logout. Require verified identity before associating a provider with an existing private library. Never merge libraries by matching names.
- [ ] Update API and schema notes, the frontend book and the Mac setup guide with an owner-run migration, rollback plan and provider test matrix.

Reference guides — [Supabase social sign-in](https://supabase.com/docs/guides/auth/social-sign-in), [Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [user profiles](https://supabase.com/docs/guides/auth/managing-user-data).
