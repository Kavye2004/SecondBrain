import type { ProcessItemJobData } from "@second-brain/shared";
import { itemsRepository, type ItemsRepository } from "../db/items.js";
import { PdfContentError } from "../extraction/pdf-extractor.js";
import { OcrError } from "../extraction/local-ocr.js";
import { AudioContentError } from "../extraction/local-transcription.js";
import { extractAudioText } from "./stages/extract-audio-text.js";
import { indexItemForSearch } from "./index-item-for-search.js";
import type { Stage } from "./types.js";
import { extractArticleText } from "./stages/extract-article-text.js";
import { extractImageText } from "./stages/extract-image-text.js";
import { extractPdfText } from "./stages/extract-pdf-text.js";
import { generateSummaryAndTags } from "./stages/generate-summary-and-tags.js";

export type { Stage };
export type ProcessItemResult = { ok: true } | { ok: false; error: string; retryable?: false };

// Source-specific extraction stages run before optional enrichment.
export const PIPELINE_STAGES: Stage[] = [
  extractArticleText,
  extractPdfText,
  extractImageText,
  extractAudioText,
  generateSummaryAndTags,
  indexItemForSearch,
];

export async function processItemJob(
  data: ProcessItemJobData,
  repo: ItemsRepository = itemsRepository,
  stages: Stage[] = PIPELINE_STAGES
): Promise<ProcessItemResult> {
  try {
    for (const stage of stages) {
      await stage(data);
    }

    const { error } = await repo.updateItemStatus(data.itemId, "ready", data.userId);
    if (error) {
      throw new Error(error);
    }
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);

    // Best-effort, genuinely: wrapped in its own try/catch so that even if
    // *this* write throws, the original error below is still what gets
    // returned — a failure while recording a failure must never mask the
    // failure that caused it. If both writes fail, the item is left at
    // "processing" indefinitely. That gap is real and currently
    // unmitigated — no reconciliation sweep exists yet to find items stuck
    // this way (see DATABASE_SCHEMA.md's Known Limitations and the ADR's
    // Consequences). Not silently swallowed either way — the original
    // error is still what gets returned and, via the BullMQ worker,
    // logged and recorded as the job's own failure reason.
    try {
      await repo.updateItemStatus(data.itemId, "failed", data.userId);
    } catch {
      // Nothing more to do here — see comment above.
    }

    return err instanceof PdfContentError || err instanceof OcrError || err instanceof AudioContentError
      ? { ok: false, error: message, retryable: false }
      : { ok: false, error: message };
  }
}
