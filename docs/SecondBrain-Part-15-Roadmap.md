# SecondBrain · Remaining Part 15 roadmap

Updated 1 January 2027. PR #51 confirms Part 15.10. Part 15.11 is ready for Mac verification.

| Milestone | Goal |
| --- | --- |
| [15.6](part15-6.md) | Edit tags and summaries independently and protect changes during AI updates. |
| [15.7](part15-7.md) | Drag saved chats, files and saved items into existing or new collections. |
| [15.8](part15-8.md) | Bring earlier chat context into another chat or a new chat and suggest a title covering the combined discussion. |
| [15.8.1](part15-8-1.md) | Drop a chat into the composer for a single message. |
| [15.9](part15-9.md) | Recover Library items using Trash, Undo and Restore. |
| [15.10](part15-10.md) | Compare duplicates, keep both or move a single item to Trash. |
| [15.11](part15-11.md) | Export and data portability. |

## 15.7 · Drag into Collections

1. Pick up a chat from Recent or chat search, or a saved item from the Library. Support notes, links and every uploaded file type. Show the title and type while dragging.
2. Pause over the collapsed sidebar to expand it temporarily. Hover over Collections to reveal a list of active collections and a visible New collection button. Keep the current page, reader position and chat draft in place.
3. Highlight the target and scroll long lists near their edges. Dropping on a collection adds a reference. Keep the original project and other memberships. If already included, show “Already in collection” without creating a duplicate.
4. Hover over **New collection** to reveal the creation panel with the dragged item attached. Dropping opens the name field. Create the collection and its first membership together only after the user confirms. Cancelling leaves no empty collection.
5. Show the saved location and offer Undo for the newly added membership. Escape, dropping outside, or cancelling returns the sidebar to its previous state. Hover alone never writes data.

Migration 0023 wraps the Part 15.5 membership commands so Undo only affects the link created by that drop. Validate ownership at save time and reject expired, deleted or archived targets. Keep the existing three-dot picker, keyboard controls and a touch alternative for devices without hover.

## 15.8 · Combine chat context

- **New and existing chats.** Open the destination first. Drop onto the message box to insert an editable @title with no popup. Continue writing and press Ask. The reference expires after this message. Keep direct drops into Collections independent.
- **Persistent links.** Only the manual Chat context editor saves ongoing links or suggests a combined name. A title drop leaves custom titles untouched.
- **Example.** Combine “Dijkstra’s algorithm” and “Priority queues” into “Shortest paths with priority queues”. Follow-up questions should use both discussions.
- **Keep evidence traceable.** Retain links to the original turns, distinguish prior responses from verified sources and respect project boundaries. Show which context will be included before confirming. For long histories, summarize and retrieve relevant turns within the model budget and disclose any limits. Avoid duplicate attachments, self-links and cycles. Recheck access before reuse.

## Acceptance checks

- Test collapsed and expanded sidebars, rapid hover changes, auto-scroll, cancellation, keyboard access and touch on a phone.
- Try an existing collection, a new collection, a duplicate membership, a failed save, an archived target and a second account. Verify no unintended writes.
- Combine chats on different topics. Check the proposed title, a manually named destination, a long history, project restrictions, citations, removal and reload. Verify the source conversation stays unchanged.
- Check that opening a new chat preserves other drafts and that a failed AI request leaves the original chats available.

## 15.9 · Library Trash

Check restoration with a disposable file, project, collection and search. Test cancelled deletion and retry on interrupted storage removal.

## 15.10 · Duplicate review

Review exact and semantic matches independently. Preserve both items unless the owner confirms one specific move to Trash. Test recovery, stale decisions and multi-account isolation.

## 15.11 · Export and portability

Verify original files, extracted text, embeddings, conversations and relationships in JSON and Markdown ZIPs. Check omissions and independent ZIP parts.

Next milestone after verification is Part 16, Behaviour Engine.
