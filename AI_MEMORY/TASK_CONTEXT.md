# Current task — PDF upload, Part 1

Implemented in the uploaded source snapshot. The new API validates a single multipart PDF, reserves an owner-scoped item, uploads to a private bucket, records its reference, and enqueues it. A confirmed capture survives a queue outage. The operations guide documents interpreting the response, inspecting interrupted reservations and requeueing confirmed rows.

The existing text and article capture routes and optional Anthropic stage remain available. PDF extraction is the next processing milestone after the development smoke test.

See [PDF upload setup and recovery](../docs/pdf-upload.md) and [project state](PROJECT_STATE.md).
