# Part 6 · Saved conversations

## Setup

Apply database/migrations/0009_chat_history.sql once in the Supabase development SQL editor after 0008. It adds a nullable custom_title column, grants service_role update access to that column and adds a service-role-only search function. Existing conversations and turns keep their IDs. No reindexing, model download or new credentials are required. The server depends on the new column, so apply the migration before starting Part 6.

Check that the development project has the function and column.

```sql
select to_regprocedure('public.search_chat_sessions(uuid,text,integer)') as history_function,
       exists(select 1 from information_schema.columns where table_schema='public'
              and table_name='chat_session' and column_name='custom_title') as has_title;
```

From the repository root run npm test, npm run typecheck, npm run lint --workspace=frontend and npm run build. Restart backend, worker and frontend in separate terminals. Keep Redis and Ollama running.

## Live acceptance

1. Open an existing chat. Verify the heading comes from the first question. Empty chats use “New conversation”. New chat allocates a database row only when you submit.
2. Rename the chat, reload and verify the custom title persists. Use “Use automatic title” to clear the override. A custom title cannot be blank or exceed 80 characters.
3. Open Saved chats. Search using a phrase only in an older answer, then using part of a renamed title. Clear search. Check that the latest conversation is first and the active one is marked. The query is literal and case-insensitive, including punctuation. It searches stored custom titles, questions and answer text. Automatic titles come from the question. It excludes citation metadata and attachment contents.
4. Open a matching result and verify the right conversation and citations. The list loads 50 sessions at a time. Pagination uses offsets, so refresh the list if other tabs changed it. The message viewer retains Part 5 pagination.
5. Use a separate authorized account and confirm the other user's unique title and conversation are absent. Do not disable account restrictions to run this check.

## Check grounding separately

Run the following with Ollama running. No Supabase user, access token or paid provider is needed.

```bash
npm run eval:grounding --workspace=backend
npm run eval:grounding --workspace=backend -- 6842
```

The first invocation generates a four-digit seed. The second uses a fixed seed. The runner creates synthetic passages in memory, calls local embeddinggemma and qwen3, and uses the production answer and citation checks. It simulates similarity ranking in memory. It does not measure database recall or document extraction. The automatic score checks expected facts, citations and abstentions. Review the printed responses too, since an answer can mention the right number and add unsupported details. REVIEW or a nonzero exit requires investigation. Never replace a failed case with an easier one.

Before changing prompts, keep separate evaluation topics and question forms out of the implementation. Compare the same seeds before and after changes. Add new unseen topics, spelling variants, distractors and unanswerable questions. A random number in a familiar template alone cannot establish broad generalization. Record retrieval misses separately from wrong answers given sufficient evidence.

## Recovery

The installer prints the backup path and reverse-patch command for source rollback before editing. Source rollback leaves the additive database migration intact. Do not drop the custom title column when it contains titles you want to keep.
