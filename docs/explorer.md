# Part 9.1 · Explorer

Stop Next dev before running the build. Run the standalone installer on develop with the original Part 9 files already installed. It checks their hashes, accepts pending Part 9 changes and creates a backup. Keep its printed reverse-patch command to return to Part 9 before editing.

```bash
cd ~/Desktop/SecondBrain &&
bash ~/Downloads/apply-secondbrain-explorer.sh &&
git diff --check &&
npm test &&
npm run typecheck &&
npm run lint --workspace=frontend &&
npm run build
```

Keep the configured Redis and Ollama services running. Start each missing service in its own terminal.

```bash
cd ~/Desktop/SecondBrain && npm run dev:backend
cd ~/Desktop/SecondBrain && npm run dev:worker
cd ~/Desktop/SecondBrain && npm run dev:frontend
```

Open http://localhost:3000. Use the first layout button for Explorer. Check keyboard navigation, a long note, rename, a tag filter, related sources, the Files button at phone width, draft recovery, semantic search, chat and citations. Switch back to grid or list to verify the previous interface. The connections panel shows only related items within the current filters. It moves below the document on narrow screens.

Use the staging command printed by the Explorer installer after reviewing its commit-files list. This covers pending Part 9 files and the Explorer changes together. Follow section 5 of [the original guide](part9.md) for publication and synchronization.
