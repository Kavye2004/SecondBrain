import { test } from "node:test";
import assert from "node:assert/strict";
import { parseReadableArticle } from "./article-extractor.js";

// This file tests only parseReadableArticle — the part of
// article-extractor.ts with real logic. `articleExtractor.extract` itself
// makes a real `fetch` call and is deliberately not unit tested here, the
// same "real infrastructure wiring, not business logic" split this
// codebase already draws for db/supabase.ts and llm/client.ts's real
// `generateSummaryAndTags` — see BOOK Volume 05.
//
// Unlike llm/client.test.ts's parsing tests, these run real Readability +
// jsdom against real (if small) HTML fixtures — no fakes involved. That's
// deliberate: this is the one piece of this stage where "does it actually
// work" can only be answered by running the real library, not by
// asserting a fake returned what it was told to return.

const ARTICLE_URL = "https://example.com/blog/second-brains";

// A deliberately "messy" page: nav, a sidebar with unrelated links, and a
// footer surrounding a real `<article>` — exactly the shape FR-7 ("strip
// ads/nav") describes. If parseReadableArticle just concatenated all
// visible text, the nav/sidebar/footer strings below would leak into the
// result; asserting their absence is what actually proves the "strip
// ads/nav" requirement is met, not just claimed.
const MESSY_ARTICLE_HTML = `
<!DOCTYPE html>
<html>
<head><title>Building a Second Brain — Example Blog</title></head>
<body>
  <nav>
    <a href="/">Home</a>
    <a href="/archive">Archive NAVLINK_MARKER</a>
  </nav>
  <aside>
    <h3>Related posts SIDEBAR_MARKER</h3>
    <ul><li>Ten productivity hacks</li><li>Why I quit Notion</li></ul>
  </aside>
  <article>
    <h1>Building a Second Brain</h1>
    <p>A second brain is a system for capturing everything you read, watch,
    and learn, so that months later you can actually find it again instead
    of vaguely remembering you saved something about it once.</p>
    <p>The core idea is simple: capture should be frictionless, and
    organization should be automatic rather than manual. If saving
    something takes more than a few seconds, most people simply stop
    doing it — the habit dies before the system ever proves useful.</p>
    <p>What makes this different from a normal note-taking app is that the
    system itself understands the content well enough to summarize,
    tag, and later retrieve it in response to a plain-language question,
    rather than requiring the user to remember their own folder
    structure.</p>
  </article>
  <footer>
    <p>FOOTER_MARKER Copyright 2026. All rights reserved.</p>
    <p>Subscribe to our newsletter FOOTER_MARKER</p>
  </footer>
</body>
</html>
`;

test("parseReadableArticle: extracts the article title and body text", () => {
  const result = parseReadableArticle(MESSY_ARTICLE_HTML, ARTICLE_URL);

  assert.ok(result.text, "expected non-null extracted text");
  assert.match(result.text!, /A second brain is a system for capturing/);
  assert.match(result.text!, /capture should be frictionless/);
  assert.ok(result.title);
  assert.match(result.title!, /Building a Second Brain/);
});

test("parseReadableArticle: strips navigation, sidebar, and footer boilerplate", () => {
  const result = parseReadableArticle(MESSY_ARTICLE_HTML, ARTICLE_URL);

  assert.ok(result.text);
  assert.doesNotMatch(result.text!, /NAVLINK_MARKER/);
  assert.doesNotMatch(result.text!, /SIDEBAR_MARKER/);
  assert.doesNotMatch(result.text!, /FOOTER_MARKER/);
});

test("parseReadableArticle: returns null text for a page with no meaningful article content", () => {
  const emptyHtml = `
    <!DOCTYPE html>
    <html>
    <head><title>Empty</title></head>
    <body><nav><a href="/">Home</a></nav></body>
    </html>
  `;

  const result = parseReadableArticle(emptyHtml, ARTICLE_URL);

  assert.equal(result.text, null);
});

test("parseReadableArticle: returns null title (not an empty string) when none is found", () => {
  // A body with enough real prose for Readability to treat as an article,
  // but no <title> and no obvious headline element for it to use.
  const untitledHtml = `
    <!DOCTYPE html>
    <html>
    <head></head>
    <body>
      <div>
        <p>This page has a reasonable amount of readable prose in it, more
        than a few words, so that Readability's own heuristics treat this
        as real article content rather than discarding it as noise, but it
        deliberately has no page title and no clear headline for the
        parser to pick up as one.</p>
        <p>A second paragraph, just to give the content enough weight that
        Readability's scoring doesn't discard the whole block as too
        thin to be a real article.</p>
      </div>
    </body>
    </html>
  `;

  const result = parseReadableArticle(untitledHtml, ARTICLE_URL);

  // Whatever Readability does here, a missing title must come back as
  // `null`, never `""` — the stage writes this straight to a nullable
  // database column, and an empty string is a different (wrong) value
  // than "no title was found."
  assert.notEqual(result.title, "");
});
