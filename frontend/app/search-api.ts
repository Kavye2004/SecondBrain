type Hit = { id: string; title: string | null; source_type: string; excerpt: string };
export type SearchResult = { items: Hit[] } | { error: string };

function projectHit(row: Record<string, unknown>): Hit {
  const { id, title, source_type, excerpt } = row;
  if (typeof id !== "string" || !id || (title !== null && typeof title !== "string") ||
      typeof source_type !== "string" || typeof excerpt !== "string") {
    throw new Error("Invalid search response");
  }
  return { id, title, source_type, excerpt };
}

export async function searchIndex(
  value: unknown,
  session: { api: string; token: string } | null,
  request = fetch,
): Promise<SearchResult> {
  const expired = { error: "Your session expired. Reload and sign in again." };
  if (!session) return expired;
  const q = typeof value === "string" ? value.trim() : "";
  const invalid = { error: "Enter a search between 1 and 300 characters." };
  if (!q || Array.from(q).length > 300) return invalid;
  try {
    const url = new URL("/search", session.api);
    url.searchParams.set("q", q);
    const response = await request(url, {
      headers: { Authorization: "Bearer " + session.token },
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(30000),
    });
    if (response.status === 401) return expired;
    if (response.status === 403) return { error: "This account cannot search the library." };
    if (response.status === 400) return invalid;
    if (response.status === 429) return { error: "Too many searches. Wait a moment and try again." };
    if (response.status === 503 && (await response.json())?.error?.code === "SEARCH_DISABLED") {
      return { error: "Semantic search is disabled. Use Filter or enable search on the backend." };
    }
    if (response.ok) {
      const { items } = await response.json();
      if (Array.isArray(items)) return { items: items.map(projectHit) };
    }
  } catch {
    // Suppress upstream details, which can include private queries.
  }
  return { error: "Search unavailable. Check the backend and Ollama, then try again." };
}
