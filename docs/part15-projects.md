## Part 15 · Projects and subprojects

The original plan below is retained for context. Steps 15.1–15.4 now cover persistence, browsing, retrieval and project-level recovery. The UI uses keyboard-accessible destination controls. [15.5](part15-5.md) adds many-to-many collections. [The remaining roadmap](SecondBrain-Part-15-Roadmap.md) schedules collection drag-and-drop for 15.7 and combined chat context for 15.8. Duplicate review and general file recovery remain open. [Guide](../docs/part15.md)

# Part 15 · Projects and subprojects

A project behaves like a folder that can hold files and other projects. A student can have GATE CSE / Algorithms / Graph theory / Shortest paths and GATE CSE / Operating systems. Another top-level project might be Study methods. A path is a display label. Stable IDs keep files, links and saved citations attached when a project moves.

## Implemented foundation in 14.2

The shared project-tree module builds an owner-specific tree in memory. It supports unlimited logical nesting, direct-child creation, moves to a new parent or the top level, breadcrumb paths, and selection of either the current node or its entire subtree. It rejects missing or foreign parents, duplicate IDs, self-parenting and cycles. The offline preview exercises these operations. Its sample items and projects do not touch Supabase. No production project storage is enabled yet.

## Planned rollout

1. **15.1 · Persist the hierarchy.** Introduce a project table with owner, stable ID, name and nullable parent ID. Require parent and child to have the same owner. Use a composite owner and parent foreign key. Enforce ownership on the server and through database policies. Serialize conflicting moves per owner and validate ancestors inside the transaction. Add an index for listing children. Validate existing nullable item.project_id values before adding constraints. Keep existing unassigned items in the Library. Use additive migrations with preflight, rollback instructions and a restore test.
2. **15.2 · Browse and organize.** Add an expandable project tree, breadcrumbs and New subproject within any project. Support create, rename, move and move-to-root, with an accessible destination picker on mobile. Offer the same operation through a menu and keyboard, with drag and drop as an optional shortcut. Preserve the subtree when its parent moves. Provide locations where titles repeat. Keep files and saved chats reachable through their existing paths.
3. **15.3 · Scope retrieval.** Let the user choose This project only or Include subprojects. Resolve the authorized descendants and item IDs on the backend before search or RAG. Never silently truncate a project to five items. Separate project retrieval from the explicit per-document comparison limit. Show the scope with the answer. Revalidate project membership on every question after moves, ownership changes or deletion.
4. **15.4 · Recover and organize.** Show affected counts before archive, trash or move. Preserve hierarchy for restoration and let users choose a replacement parent if the old parent is missing. No automatic permanent cascade. Keep collections, duplicate review, bulk actions and export in the Part 15 backlog.

## Acceptance

Test a four-level tree and identical names under different parents. Move a populated branch and verify breadcrumbs, direct and recursive counts and citations. Reject unauthorized reads and moves, including concurrent moves that would create a cycle. Test restoration to a missing parent and verify root-level items remain visible. Check desktop and mobile layouts.
