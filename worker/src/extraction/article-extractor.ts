// The article extraction stage's HTML-to-text client. Mirrors
// llm/client.ts's shape exactly (CODING_STANDARDS.md Testability /
// Dependency Injection): a narrow interface, a real implementation, and a
// pure/parsing function exported separately so it can be unit-tested with
// real HTML fixtures without a live network call.
//
// Approach and dependency choice (Mozilla's own Readability library,
// paired with jsdom to give it a DOM to operate on) is recorded in
// adr/0011-readability-extraction-for-article-capture.md — see that file
// for the alternatives considered and why. FR-7 (PRD Section 8.2) asks
// specifically for "a readability-style parser," which is what pointed
// this decision at a real library rather than the "call the API directly,
// no SDK" minimalism `adr/0010` used for the LLM client — that precedent
// doesn't transfer here, because there's no equivalent "one simple call"
// to hand-rolled here: turning arbitrary web page HTML into clean article
// text *is* the hard part FR-7 is asking for, not incidental plumbing
// around it.

import { JSDOM } from "jsdom";
import { Readability } from "@mozilla/readability";

export interface ExtractedArticle {
  title: string | null;
  text: string;
}

export interface ArticleExtractor {
  extract(url: string): Promise<ExtractedArticle>;
}

// Cost/safety control, the same spirit as llm/client.ts's MAX_INPUT_CHARS
// — bounds how much HTML a single job will attempt to parse into a DOM,
// regardless of how large the page turns out to be. jsdom holds the whole
// document in memory; an unbounded page size is a real (if unlikely, for
// a single-user personal tool where every URL is one the user themself
// chose to save) way to make one bad capture expensive. 5MB of HTML is
// already a very large page — a deliberately simple, un-tuned limit, the
// same category as MAX_INPUT_CHARS: a reasonable guess, not a measurement.
const MAX_HTML_CHARS = 5_000_000;

// Found while writing article-extractor.test.ts, not assumed up front:
// Readability doesn't reliably return `null` for a page with no real
// article on it — tested directly against a near-empty fixture page (a
// bare `<nav>` with one link, nothing else), it returned an "article"
// whose entire textContent was the nav link's own text ("Home"). A raw
// `!article.textContent` check would have let that through as if it were
// genuine content. This minimum is a blunt, deliberately simple fix — a
// real extracted article is essentially always longer than this in
// practice — not a principled measurement of what "real content" means.
const MIN_EXTRACTED_TEXT_LENGTH = 200;

const ARTICLE_FETCH_USER_AGENT =
  "SecondBrainBot/1.0 (+personal knowledge management tool; fetches only URLs its user explicitly submits)";

// Exported for article-extractor.test.ts — this is the part of the file
// with real logic (handing raw HTML to Readability and shaping its
// result), and it touches neither the network nor the filesystem, so it's
// tested directly with real HTML fixtures rather than only indirectly
// through a mocked fetch. `url` is passed through to JSDOM so Readability
// can resolve relative links/images against the article's real origin —
// it doesn't fetch anything itself, it's just context for the parser.
export function parseReadableArticle(
  html: string,
  url: string
): { title: string | null; text: string | null } {
  const dom = new JSDOM(html, { url });
  const reader = new Readability(dom.window.document);
  const article = reader.parse();

  if (
    !article ||
    !article.textContent ||
    article.textContent.trim().length < MIN_EXTRACTED_TEXT_LENGTH
  ) {
    return { title: null, text: null };
  }

  return {
    title: article.title?.trim() || null,
    text: article.textContent.trim(),
  };
}

export const articleExtractor: ArticleExtractor = {
  async extract(url) {
    // Same "reject before doing anything expensive" shape as
    // llm/client.ts's missing-API-key check — invalid input fails fast
    // and clearly, before a network call is even attempted.
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      throw new Error(`Invalid source URL: ${url}`);
    }

    // Minimal protocol allowlist, not a full SSRF defense (no check
    // against loopback/private/link-local IP ranges, no DNS-rebinding
    // protection). Documented as a known limitation, not a security
    // guarantee — see adr/0011's Tradeoffs. Reasonable for a single-user
    // tool that only ever fetches a URL the authenticated user themself
    // submitted, but a real gap if this codebase ever grows beyond that.
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      throw new Error(
        `Unsupported URL scheme "${parsedUrl.protocol}" — only http/https URLs can be captured.`
      );
    }

    const response = await fetch(parsedUrl.toString(), {
      headers: { "user-agent": ARTICLE_FETCH_USER_AGENT },
    });

    if (!response.ok) {
      throw new Error(
        `Failed to fetch ${parsedUrl.toString()}: ${response.status} ${response.statusText}`
      );
    }

    const html = await response.text();

    if (html.length > MAX_HTML_CHARS) {
      throw new Error(
        `Page at ${parsedUrl.toString()} is too large to process (${html.length} characters, limit ${MAX_HTML_CHARS}).`
      );
    }

    const { title, text } = parseReadableArticle(html, parsedUrl.toString());

    if (!text) {
      throw new Error(
        `Could not extract readable article content from ${parsedUrl.toString()}.`
      );
    }

    return { title, text };
  },
};
