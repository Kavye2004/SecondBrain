const MODEL = "embeddinggemma:300m";
const DIMENSIONS = 768;

export function searchEnabled() {
  return process.env.SEMANTIC_SEARCH_ENABLED === "1";
}

export async function embedText(text, purpose) {
  const prefix = purpose === "query" ? "task: search result | query: " : "title: none | text: ";
  const input = prefix + text.trim().slice(0, 3500).replace(/[\uD800-\uDBFF]$/, "");
  try {
    const response = await fetch("http://127.0.0.1:11434/api/embed", {
      method: "POST",
      redirect: "error",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL, input, dimensions: DIMENSIONS, truncate: true }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error("Embedding request failed.");
    const { embeddings } = await response.json();
    const vector = embeddings?.[0];
    if (!Array.isArray(vector) || vector.length !== DIMENSIONS ||
        !vector.every(value => Number.isFinite(value) && Math.abs(value) <= 1.01) ||
        !vector.some(value => Math.abs(value) > 1e-7)) {
      throw new Error("Invalid embedding.");
    }
    return vector;
  } catch {
    throw new Error("Local embeddings are unavailable. Check Ollama and embeddinggemma:300m.");
  }
}
