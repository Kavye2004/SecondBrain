import type { ProcessItemJobData } from "@second-brain/shared";
import type { Stage } from "../types.js";
import { itemsRepository, type ItemsRepository } from "../../db/items.js";
import {
  articleExtractor,
  type ArticleExtractor,
} from "../../extraction/article-extractor.js";

// The second real entry in PIPELINE_STAGES (process-item.ts), and — unlike
// generateSummaryAndTags — the first one that isn't source-type-agnostic:
// this stage only does anything for `source_type: "article"` items (URL
// captures, FR-1/FR-7). It runs *before* generateSummaryAndTags in the
// array specifically so that stage's existing "does this item have
// extracted_text yet?" check keeps working unmodified for article items
// too — extraction fills in `extracted_text`, then the tagging stage picks
// it up exactly the way it already does for text items. Neither stage
// needed to change to make that composition work; see
// adr/0011-readability-extraction-for-article-capture.md.
//
// `repo` and `extractor` are optional, defaulted to the real
// implementations — the same DI shape every stage in this codebase uses
// (CODING_STANDARDS.md Testability / Dependency Injection), so this
// function is unit-testable with fakes for both, no live network or
// database required. See extract-article-text.test.ts.
export async function extractArticleText(
  data: ProcessItemJobData,
  repo: ItemsRepository = itemsRepository,
  extractor: ArticleExtractor = articleExtractor
): Promise<void> {
  // Re-fetches the item fresh from the DB rather than trusting anything
  // beyond itemId/userId from the job payload — same reasoning
  // generateSummaryAndTags documents, from ProcessItemJobData's own
  // comment (shared/src/types/job.ts): never act on a stale snapshot.
  const { data: item, error } = await repo.getItem(data.itemId, data.userId);

  if (error) {
    throw new Error(error);
  }
  if (!item) {
    throw new Error(`Item ${data.itemId} not found.`);
  }

  // No-op for every source type this stage doesn't handle. Text items
  // already have their content (extracted_text was set at capture time —
  // see backend/src/services/items.ts); future source types (pdf, image,
  // audio, video) get their own extraction stage later, not this one.
  if (item.source_type !== "article") {
    return;
  }

  // Idempotency guard for BullMQ retries — identical reasoning to
  // generateSummaryAndTags's `if (item.summary) return;`: if a later
  // stage fails after this one has already succeeded, a retry re-runs the
  // whole pipeline from the top, and without this check that would mean
  // re-fetching and re-parsing a page this job has already extracted.
  if (item.extracted_text) {
    return;
  }

  // Defensive, not expected to ever fire given the backend's own
  // validation (routes/items.ts requires source_url whenever
  // source_type is "article") — but this stage re-derives everything
  // from the database rather than trusting the job payload, so it
  // checks anyway rather than assuming the row is well-formed.
  if (!item.source_url) {
    throw new Error(
      `Item ${data.itemId} is an "article" item with no source_url.`
    );
  }

  const { title, text } = await extractor.extract(item.source_url);

  const { error: writeError } = await repo.updateItemExtraction(
    data.itemId,
    { title, extracted_text: text },
    data.userId
  );

  if (writeError) {
    throw new Error(writeError);
  }
}
