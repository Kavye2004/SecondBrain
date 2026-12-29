# Part 13.2B · Saved chat actions

After 0017 run database/migrations/0018_chat_actions.sql in Supabase SQL Editor.
The backend uses search_chat_sessions_v2. Keep the old function for older clients.

1. Restart backend and frontend. Under Chat → Saved chats, focus a row or look to the right to
   find the always-visible ⋯. Touch users can tap directly. Press Escape or click outside to dismiss.
2. Rename a disposable chat without opening it. Pin and refresh, then unpin.
   Pinned matches sort first before pagination. Updating the list returns to page one.
3. Cancel deletion, then confirm on a disposable chat. Its messages are permanently
   deleted through the existing foreign key. Library files stay. Check a second
   account cannot change this chat. Check video and library changes from 13.2 and A.
4. Stop dev servers. Run bash ~/Downloads/secondbrain-13-2b.sh publish for checks,
   commit and push. Merge develop into main using a merge commit, keep develop,
   then repeat publish to synchronize. The check mode only runs validation.
