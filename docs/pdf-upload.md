# PDF upload, Part 1

The Fastify API accepts authenticated PDF uploads up to 6 MiB. It saves the original filename as the item title, records the byte count and private object path, and queues the item for the existing worker. A PDF is `ready` once capture processing has finished. Its extracted text and summary are null and its tags are empty. For worker extraction behavior after upgrading, see [PDF text extraction, Part 2](pdf-text-extraction.md).

## Set up the development environment

1. Use Node.js 24. Run `npm ci` from the project root. Use the existing Supabase and Redis settings in the root `.env`. The repository includes `.env.example` for setup.
2. Check the target Supabase project for `public.item` and verify its migration history. Project records disagree about whether migration 0001 was applied. Apply it only if needed and after reviewing the target. Apply [migration 0002](../database/migrations/0002_pdf_upload.sql) to a development project first. It adds the size and path constraints and makes the item table accessible through the server role. Any custom clients that access the table directly under the Supabase anonymous or authenticated roles will need to use the Fastify API.
3. In Supabase Storage, create a **private** bucket named `secondbrain-pdfs`. Set its maximum to 6,291,456 bytes and allow only `application/pdf`. Check that the project's global Storage limit allows that size and that existing Storage policies give browser clients no access to this bucket. Use the service-role key only on the backend and worker. The API checks that the bucket is private before storing bytes.
4. Start Redis, then run `npm run dev:worker` and `npm run dev:backend` in separate terminals. The API defaults to port 4000. For a no-key smoke test, leave `LLM_API_KEY` empty in the local environment.

## Upload and check

Set `ACCESS_TOKEN` in your terminal to a valid Supabase user access token. Use a real PDF saved locally as `sample.pdf`.

```sh
curl --fail-with-body -i \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -F 'file=@sample.pdf;type=application/pdf' \
  http://localhost:4000/items/pdf

curl --fail-with-body \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  http://localhost:4000/items
```

A successful upload returns `201` with the item. Its `raw_file_ref` is a private Storage key of the form `<user-id>/<item-id>.pdf`. Check that the item reaches `ready` and that the object exists in the private bucket. A second authorized user should not see the item in their list, and a direct public Storage request should not retrieve the object. Check the existing text and article endpoints as part of the rollout.

## Recover interrupted uploads

- **201 with `X-Processing-Queue: unconfirmed`** means the file and database reference were saved. Redis may have received the job. Check the item before taking action. Once Redis is healthy, run `npm run requeue:pdf -w backend -- <item-id>` for a PDF that is still processing or failed. The command checks object metadata and uses the existing deterministic job ID.
- **503 with `item_id`** means capture could not be confirmed. Check the item and Storage before resending. A new POST can create a duplicate. An interrupted reservation has a null `raw_file_ref`. If its private object exists, verify the object and byte size and confirm the original request has finished before repairing the reference. Use the expected owner and item ID when updating the row. If a failed reservation still has an object that should be discarded, delete it through Storage, then clean up the matching row according to your retention policy.
- The worker uses the same Redis queue as text and article capture. Automatic reconciliation after process crashes is a later reliability milestone.

Supabase reference: [Private buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals) · [Storage access control](https://supabase.com/docs/guides/storage/security/access-control)
