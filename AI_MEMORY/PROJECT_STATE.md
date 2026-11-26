# SecondBrain project state

**Updated November 26, 2026**

## Current milestone

Phase 1, PDF upload Part 1. The uploaded snapshot implements authenticated text capture, article capture and Readability extraction, optional Anthropic enrichment, and authenticated item listing. The Next.js frontend is scaffolded.

PDF uploads now reserve an item, store the file privately, publish owner-scoped metadata and reuse the existing BullMQ worker. The PDF reaches `ready` with no extracted text. See [the upload guide](../docs/pdf-upload.md).

## Verification

The uploaded snapshot contained no Git history or live configuration. The first migration's hosted status is disputed in earlier project records. Local tests exercise PDF validation, capacity, upload cleanup, ambiguous DB and queue acknowledgments, and the real worker stage logic with an injected repository and HTTP fixture. The no-key article flow reaches `ready` with real extracted text and empty enrichment in that test.

## Next milestone

Verify the current checkout and hosted environment. Apply migration 0002 to the intended development project after confirming migration 0001, create the private bucket and smoke-test PDF and article capture with the real Supabase and Redis configuration. Then implement PDF text extraction in the worker.

Image and media handling, OCR, semantic search, RAG, the frontend workflow and automatic job reconciliation remain roadmap work.
