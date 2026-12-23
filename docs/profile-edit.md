# Part 12.1D · Profile editing

LinkedIn registration is deferred. Keep its installer backup outside the repository. The profile installer starts from the Microsoft merge and checks for a clean checkout or the exact uncommitted LinkedIn installation. It preserves a copy of the latter before reversing it. Leave LinkedIn disabled.

Apply database/migrations/0016_profile_edit.sql in the Supabase SQL Editor after 0015. Restart the backend and frontend. Open Settings → Profile. Use two disposable profiles before changing a real username.

1. Edit names, clear the last name, save and refresh. Verify the account menu and existing items. Try Cancel.
2. Check a case-only correction and sign in using the exact spelling. Changing the handle releases its former spelling for registration when the lowercase value changes.
3. Try another tester’s username with mixed case. The save must fail. Confirm each tester sees only their own profile, files, search results, chats and graph. Test an old settings tab after switching accounts.
4. Check email sign-in and the configured Google, GitHub and Microsoft buttons. Keep public signup restricted pending live isolation checks.

Before staging, undo the code using git apply -R on the backup changes.patch if files are unchanged. To remove only the new database grant, run the following if these permissions were absent before 0016.

```sql
revoke update (first_name, last_name, username) on public.account_profile from service_role;
```

Rollback keeps saved names. Restore a previous name through Settings before rollback if desired.

## Part 12.1D.1 · Password sign-in

The login form reuses the provider progress screen after 350 ms. Successful password login adds a one-use, session-scoped browser hint for the greeting. It expires after 15 minutes and carries no credentials. The welcome card and library have separate React keys so session changes reset both independently.

Run node --import tsx tests/password-arrival.mjs from the root. Then test username and email sign-in separately, including a wrong password, a slow sign-in, a deep link and refresh. Verify the card appears once on workspace entry, and that account switching, profile completion and the OAuth flows still work.
