# SecondBrain · Remaining Part 15 roadmap

Updated 31 December 2026. The Mac log confirms PR #46 merged and synchronized, with develop at `b472142` and main at `48f4950`. The read-only Collections check passed. Part 15.6 is packaged for verification. Parts 15.7 and 15.8 remain planned.

| Milestone | Goal |
| --- | --- |
| [15.6](part15-6.md) | Edit tags and summaries independently and protect changes during AI updates. |
| 15.7 | Drag saved chats, files and saved items into existing or new collections. |
| 15.8 | Bring earlier chat context into another chat or a new chat and suggest a title covering the combined discussion. |

## 15.7 · Drag into Collections

1. Pick up a chat from Recent or chat search, or a saved item from the Library. Support notes, links and every uploaded file type. Show the title and type while dragging.
2. Pause over the collapsed sidebar to expand it temporarily. Hover over Collections to reveal a list of active collections and a visible New collection button. Keep the current page, reader position and chat draft in place.
3. Highlight the target and scroll long lists near their edges. Dropping on a collection adds a reference. Keep the original project and other memberships. If already included, show “Already in collection” without creating a duplicate.
4. Hover over **New collection** to reveal the creation panel with the dragged item attached. Dropping opens the name field. Create the collection and its first membership together only after the user confirms. Cancelling leaves no empty collection.
5. Show the saved location and offer Undo for the newly added membership. Escape, dropping outside, or cancelling returns the sidebar to its previous state. Hover alone never writes data.

Reuse the Part 15.5 membership commands. Validate ownership at save time and reject expired, deleted or archived targets. Keep the existing three-dot picker, keyboard controls and a touch alternative for devices without hover.

## 15.8 · Combine chat context

- **Drop onto an existing chat.** Preview the source and destination, then confirm adding the source as context for future replies. Keep both original histories, timestamps, citations and drafts intact. Make the attached context visible and removable.
- **Drop onto New chat.** Start a fresh draft with the selected conversation attached. Allow more chats to be added before sending. Preserve any existing unsent draft and avoid creating empty saved conversations on hover or cancellation.
- **Suggest a combined title.** Use the topics discussed across all included conversations, including later turns. Let the user review or edit the suggestion. Preserve custom titles unless the user explicitly accepts a change. Never rename the source chat automatically.
- **Example.** Combine “Dijkstra’s algorithm” and “Priority queues” into “Shortest paths with priority queues”. Follow-up questions should use both discussions.
- **Keep evidence traceable.** Retain links to the original turns, distinguish prior responses from verified sources and respect project boundaries. Show which context will be included before confirming. For long histories, summarize and retrieve relevant turns within the model budget and disclose any limits. Avoid duplicate attachments, self-links and cycles. Recheck access before reuse.

## Acceptance checks

- Test collapsed and expanded sidebars, rapid hover changes, auto-scroll, cancellation, keyboard access and touch on a phone.
- Try an existing collection, a new collection, a duplicate membership, a failed save, an archived target and a second account. Verify no unintended writes.
- Combine chats on different topics. Check the proposed title, a manually named destination, a long history, project restrictions, citations, removal and reload. Verify the source conversation stays unchanged.
- Check that opening a new chat preserves other drafts and that a failed AI request leaves the original chats available.

Remaining Part 15 backlog includes file recovery, duplicate review and export. Part 16 remains the Behaviour Engine milestone.
