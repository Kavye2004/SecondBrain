import { test } from "node:test";
import assert from "node:assert/strict";
import { extractArticleText } from "./extract-article-text.js";
import type { ItemsRepository, ItemExtractionUpdate } from "../../db/items.js";
import type { ArticleExtractor } from "../../extraction/article-extractor.js";
import type { Item } from "@second-brain/shared";

const fakeArticleItem: Item = {
  id: "00000000-0000-0000-0000-000000000001",
  user_id: "00000000-0000-0000-0000-0000000000aa",
  source_type: "article",
  source_url: "https://example.com/blog/second-brains",
  raw_file_ref: null,
  title: null,
  extracted_text: null,
  summary: null,
  tags: [],
  project_id: null,
  created_at: "2026-08-15T00:00:00.000Z",
  status: "processing",
};

const fakeTextItem: Item = {
  ...fakeArticleItem,
  id: "00000000-0000-0000-0000-000000000002",
  source_type: "text",
  source_url: null,
  extracted_text: "hello world",
};

function makeRepo(overrides: Partial<ItemsRepository> = {}): ItemsRepository {
  return {
    updateItemStatus: async () => {
      throw new Error("updateItemStatus should not be called by this stage");
    },
    getItem: async () => ({ data: fakeArticleItem, error: null }),
    updateItemContent: async () => {
      throw new Error("updateItemContent should not be called by this stage");
    },
    updateItemExtraction: async () => ({ data: fakeArticleItem, error: null }),
    ...overrides,
  };
}

function makeExtractor(
  overrides: Partial<ArticleExtractor> = {}
): ArticleExtractor {
  return {
    extract: async () => ({
      title: "Building a Second Brain",
      text: "A second brain is a system for capturing everything you save.",
    }),
    ...overrides,
  };
}

test("extractArticleText: happy path writes the extractor's title and text", async () => {
  const extractionWrites: Array<{
    itemId: string;
    extraction: ItemExtractionUpdate;
  }> = [];
  const extractorCalls: string[] = [];

  const repo = makeRepo({
    updateItemExtraction: async (itemId, extraction) => {
      extractionWrites.push({ itemId, extraction });
      return { data: { ...fakeArticleItem, ...extraction }, error: null };
    },
  });
  const extractor = makeExtractor({
    extract: async (url) => {
      extractorCalls.push(url);
      return { title: "Building a Second Brain", text: "Real article text." };
    },
  });

  await extractArticleText(
    { itemId: fakeArticleItem.id, userId: fakeArticleItem.user_id },
    repo,
    extractor
  );

  assert.deepEqual(extractorCalls, [fakeArticleItem.source_url]);
  assert.deepEqual(extractionWrites, [
    {
      itemId: fakeArticleItem.id,
      extraction: {
        title: "Building a Second Brain",
        extracted_text: "Real article text.",
      },
    },
  ]);
});

test("extractArticleText: no-ops for a text item (not an article capture)", async () => {
  let extractorCalled = false;
  let writeCalled = false;

  const repo = makeRepo({
    getItem: async () => ({ data: fakeTextItem, error: null }),
    updateItemExtraction: async () => {
      writeCalled = true;
      return { data: fakeTextItem, error: null };
    },
  });
  const extractor = makeExtractor({
    extract: async () => {
      extractorCalled = true;
      return { title: null, text: "x" };
    },
  });

  await extractArticleText(
    { itemId: fakeTextItem.id, userId: fakeTextItem.user_id },
    repo,
    extractor
  );

  assert.equal(extractorCalled, false);
  assert.equal(writeCalled, false);
});

test("extractArticleText: no-ops when the item already has extracted text (retry idempotency)", async () => {
  let extractorCalled = false;

  const repo = makeRepo({
    getItem: async () => ({
      data: { ...fakeArticleItem, extracted_text: "already extracted" },
      error: null,
    }),
  });
  const extractor = makeExtractor({
    extract: async () => {
      extractorCalled = true;
      return { title: null, text: "x" };
    },
  });

  await extractArticleText(
    { itemId: fakeArticleItem.id, userId: fakeArticleItem.user_id },
    repo,
    extractor
  );

  assert.equal(extractorCalled, false);
});

test("extractArticleText: throws when the item can't be found", async () => {
  const repo = makeRepo({
    getItem: async () => ({ data: null, error: null }),
  });

  await assert.rejects(
    () =>
      extractArticleText(
        { itemId: fakeArticleItem.id, userId: fakeArticleItem.user_id },
        repo,
        makeExtractor()
      ),
    /not found/
  );
});

test("extractArticleText: throws and surfaces the repository error when the fetch itself fails", async () => {
  const repo = makeRepo({
    getItem: async () => ({ data: null, error: "connection refused" }),
  });

  await assert.rejects(
    () =>
      extractArticleText(
        { itemId: fakeArticleItem.id, userId: fakeArticleItem.user_id },
        repo,
        makeExtractor()
      ),
    /connection refused/
  );
});

test("extractArticleText: throws when an article item has no source_url", async () => {
  const repo = makeRepo({
    getItem: async () => ({
      data: { ...fakeArticleItem, source_url: null },
      error: null,
    }),
  });

  await assert.rejects(
    () =>
      extractArticleText(
        { itemId: fakeArticleItem.id, userId: fakeArticleItem.user_id },
        repo,
        makeExtractor()
      ),
    /source_url/
  );
});

test("extractArticleText: propagates an extractor failure (invalid URL, fetch failure, no content, etc.)", async () => {
  const extractor = makeExtractor({
    extract: async () => {
      throw new Error("Failed to fetch https://example.com: 404 Not Found");
    },
  });

  await assert.rejects(
    () =>
      extractArticleText(
        { itemId: fakeArticleItem.id, userId: fakeArticleItem.user_id },
        makeRepo(),
        extractor
      ),
    /404/
  );
});

test("extractArticleText: throws when writing the result back fails", async () => {
  const repo = makeRepo({
    updateItemExtraction: async () => ({ data: null, error: "row not found" }),
  });

  await assert.rejects(
    () =>
      extractArticleText(
        { itemId: fakeArticleItem.id, userId: fakeArticleItem.user_id },
        repo,
        makeExtractor()
      ),
    /row not found/
  );
});
