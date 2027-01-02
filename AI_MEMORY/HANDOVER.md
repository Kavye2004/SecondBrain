## Part 18.2 · Editable flashcards

Start on the confirmed Part 18.1 develop baseline. Install the 18.2 patch, run the Supabase preflight, apply only 0030 if missing and confirm DONE. Check real devices before publishing. Keep the develop branch after merge. See the Part 18 roadmap. [Guide](../docs/part18-2.md)

## Part 18.1 · Source-linked quizzes

17.3 was merged in PR #57. Install 18.1 on develop, run quiz-test, verify the source jump and retry on-device, then use the 18.1 wrap command. Future work is in the Part 18 roadmap. [Guide](../docs/part18-1.md)

## Part 17.3 · Mobile controls and large libraries

Run the 17.3 installer on develop. Test both themes on the reporting phone. Verify file actions, mobile reading and Quick open beyond the first page. Confirm the actual develop and main Git state before starting the next release. [Guide](../docs/part17-3.md)

## Part 17.2 · Mobile sharing

PR #55 and the 17.1.1 Mac sample are confirmed. Run 17.2 install and share-test on develop. Test a supported installed Android PWA separately from the HTTP phone fixture. Wait for the user's wrap log before marking 17.2 published. [Guide](../docs/part17-2.md)

## Part 17.1 · Browser Clipper

Part 16.2 is synchronized on GitHub. Review the optional live Teach check and desktop extension on the Mac before wrapping 17.1. Read docs/SecondBrain-Part-17-Roadmap.md before proceeding. [Guide](../docs/part17-1.md)

## Part 16.2 · Answer modes and recall practice

Continue from confirmed 16.1 (PR #53). Run modes-test and check modes-live with the local model. Do not repeat migration 0029. See docs/SecondBrain-Part-16-Roadmap.md. [Guide](../docs/part16-2.md)

## Part 16.1 · Behaviour Engine · Reply style

Start from Part 15.11 (PR #52). After 0029, run style-test and check real model replies, account switching and mobile interaction on the Mac setup. Publish only after review. See docs/SecondBrain-Part-16-Roadmap.md. [Guide](../docs/part16-1.md)

## Part 15.11 · Data export and portability

15.10 merged via PR #51. Run the 15.11 installer and read-only preflight. Copy 0028 only if indicated. Run export-test and inspect the generated archive with a private test account before wrapping. [Guide](../docs/part15-11.md)

## Part 15.10 · Duplicate review

PR #50 merged and the Part 15.9 branches synchronized. Verify 0027 and disposable comparisons before wrapping 15.10. Confirm the real account, large Library response time, mobile UX and Storage recovery on the Mac. [Guide](../docs/part15-10.md)

## Part 15.9 · Library Trash

15.8.1 passed context-test and PR #49 merged. Apply 15.9, check 0026, run trash-test, test a disposable upload and then wrap. Keep backups of database and Storage separate from code. [Guide](../docs/part15-9.md)

## Part 15.8.1 · Drop a chat into a message

Use only the 15.8.1 installer. Check the new preflight. The sql command provides 0024 then 0025, while sql25 supplies only the latter. For DONE skip both. Verify context-test and try a one-message reference before wrap. [Guide](../docs/part15-8-1.md)

## Part 15.8 · Combine chats

Start with the 15.7 release. Keep local edits. Use the 15.8 preflight before applying 0024, run context-test, then verify with two disposable chats. Keep the code backup and verify a separate Supabase backup. [Guide](../docs/part15-8.md)

## Part 15.7 · Drag into Collections

Start from confirmed 15.6. Run the 15.7 preflight, apply 0023 only when requested and check drop-test. Verify a file and chat, cancelled creation, duplicates and Undo on a sample account before wrap. Next is 15.8 for bringing chat context into a new or existing conversation. [Guide](../docs/part15-7.md)

## Part 15.6 · Manual summaries and tags

Run 15.6 on the Part 15.5 develop branch. Check preflight, apply 0022 only if needed, run metadata-test and verify a long summary and an intentionally blank field across reloads. Test on the Mac before wrap. Keep the established three-dot picker when adding drag interactions. [Guide](../docs/part15-6.md)

## Part 15.5 wrap and next milestones

Start from confirmed Part 15.5, merge #46. Keep 15.6 metadata editing next. Reuse the 15.7 sidebar drag interactions in 15.8 for combining chat context. Preserve original chats, citations, custom titles and drafts. [Roadmap](../docs/SecondBrain-Part-15-Roadmap.md)

## Part 15.5 · Collections

Start from #45 develop with SecondBrain-15.5.sh. Check SQL first, apply only missing 0021, run collection-test, then verify cross-project links and restore. Keep project retrieval separate. The next proposed step is safe manual metadata editing. [Guide](../docs/part15-5.md)

## Part 15.0.1 · Sidebar Files and project explorer

Use SecondBrain-15.0.1.sh on develop. Either 14.4 or Part 15 sources can be present, including uncommitted installer output. Run preflight if uncertain about 0020, test and use the latest wrap. Keep edits on a mismatch. Wait for the user before the next feature milestone. [Guide](../docs/part15-0-1.md)

## Part 15 · Projects and subprojects

Use the Part 15 installer on 14.4 develop. Plan, install, copy preflight, apply SQL only for next_step 0020, rerun preflight, run project-test, then verify real accounts and a phone before wrap. Do not clear legacy project IDs or rerun old migrations. [Guide](../docs/part15.md)

## Part 14.4 · References and comparison evidence

Install from 14.3 on develop. No SQL or new credentials. The HTML demo is offline. The explicit reference-test command contacts Crossref for a public sample. Retain approval per query and the separation between source text, AI lessons and metadata. Keep publisher verification and full-text claim review separate. [Guide](../docs/part14-4.md)

## Part 14.3 · Chapter notes and deeper explanations

Install on the existing 14.2.1 develop checkout. Retest the earlier review-quote-mismatch with model-test and the chapter sample with study-test. Keep refusal checks enabled. No SQL. The sample HTML uses prepared answers. Review actual files and both local checks before wrap. [Guide](../docs/part14-3.md)

## Part 14.2.1 · Chat and workspace controls

Apply the cumulative patch on develop. It recognizes 13.2E, 14.1 and 14.2 files including an uncommitted installation. Never reset local edits. Repeat the Ollama model check and keep the first rejection code for diagnosis. Physical phone and real account checks remain local. [Guide](../docs/part14-2-1.md)

## Part 14.2 · Selected-source chat

Use the integrated 14.2 installer on 13.2E or 14.1. Confirm the complete selection reaches the ranking RPC. Recheck live account isolation, model behavior and stale sources before publishing. The preview is synthetic. Part 15 includes subprojects inside projects. [Mac guide](../docs/part14-2.md) · [Part 15 hierarchy](../docs/part15-projects.md)

## Part 14.1 · Study one saved source

Use the incremental SecondBrain-14.1.sh installer for the merged 13.2E baseline. Reuse the existing Ollama model only on request. The offline preview simulates explanations. Use model-test on the Mac for a synthetic check. Earlier release commands below are historical. [Guide](../docs/part14-1.md)

## Part 13.2E · Signature

Use the 13.2E installer and wrap command. Earlier commands below are historical. The installer accepts known 13.2D.1 files and stops on unknown edits. The latest preflight shows DONE so skip SQL. Keep the project on develop and preserve local changes. [Current guide](../docs/part13-2e.md)

## Part 13.2D.1 · Daybreak

Use only the integrated 13.2D.1 installer and publisher. The five provided file variants are recognized independently. Unknown changes stop safely. The sql and 0019 clipboard modes work even before installation. [Mac guide](../docs/daybreak.md)

## Part 13.2D · Mobile startup and workspace actions

The 13.2D installer recognizes the supplied baseline and prepared hashes file by file. It stops on unknown edited paths. Do not use older installers. Check the first failing asset, cookie presence and catalog timing before diagnosing a real phone. The fixture reductions cannot prove the reason for the owner’s phone delay. [Installation and acceptance](../docs/part13-2d.md)

## Part 13.1 · Local transcription

Run the [Mac speech checks](../docs/part13-1.md). Verify actual Whisper recognition and subtitle alignment before publishing. Keep multi-user access restricted pending isolation tests.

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

## Part 13.1A · Adaptive transcription preview

Local pause grouping, bounded retries, repetition review and timestamped output are opt-in. Compare Small and Medium on real speech before changing worker defaults. See [instructions](../docs/part13-1.md).

## Part 13.1B · Retry checks

Preserve grouped numeric cues and reject looping alternatives in adaptive preview. Optional Small setup is documented in [Part 13.1](../docs/part13-1.md). Verify live speech before publication.

## Part 13.2 · Video uploads

Follow docs/part13-2.md before publishing. Check a real MP4 and MOV and owner isolation. The installer leaves Whisper settings untouched.

## Part 13.2A · Library deletion and scrolling

Owner-scoped DELETE /items/:id, confirmation in both readers and independent Explorer panes. See [checks and recovery](../docs/part13-2a.md).

## Part 13.2B · Saved chats

Apply 0018 for persistent pins and owner-scoped chat deletion. PATCH /chat/sessions/:id/pin and DELETE /chat/sessions/:id use the verified account. See [release checks](../docs/part13-2b.md).
