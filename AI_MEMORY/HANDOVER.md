## Part 12.1D · Profile editing

Apply 0016 and run the [profile checks](../docs/profile-edit.md). LinkedIn is paused. Complete live isolation checks before broader access.

# Part 12.1C.2 · Microsoft

Run the [Microsoft checks](../docs/microsoft-signin.md) with the owner before publication. Check the Azure claims, isolation and earlier login methods. LinkedIn follows.

# Part 12.1C.1 · GitHub

Run the [GitHub checks](../docs/github-signin.md) before publishing. Test provider cancellation, matching and distinct accounts, isolation and existing password and Google sign-in. Owner manages secrets and Git. Microsoft is next.

# Part 12.1B · Google sign-in

Follow the [Google runbook](../docs/google-signin.md) on an isolated project after checking 0014 and 0015. Keep private mode restricted. The owner verifies the real provider, same-account UUID, cross-user isolation, email recovery and logout before publication. Other providers remain pending.

## Part 12.1D.1 · Password sign-in

Password login now shares the provider loading screen and welcome card. Workspace sibling keys are unique. Run the [login checks](../docs/profile-edit.md) before publishing with profile editing.
