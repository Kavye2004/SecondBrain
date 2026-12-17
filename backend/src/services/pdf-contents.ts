// Handle requests for the index itself. A question about a specific section still goes to RAG.
export function asksForIndex(question: string) {
  return /\b(?:contents|index|table of contents)\b/i.test(question) &&
    !/\b(?:why|compare|difference|definition|meaning|explain how|which page)\b/i.test(question);
}

export function extractIndex(text: string) {
  const lines = text.slice(0, 16000).split(/\r?\n/);
  const start = lines.findIndex(line => /^\s*(?:table of contents|contents|index)\s*:?\s*$/i.test(line));
  if (start < 0) return;
  const entries: string[] = [];
  const evidence: string[] = [];
  for (const line of lines.slice(start + 1, text.length > 16000 ? -1 : undefined)) {
    if (line.length > 300) break;
    if (!line.trim()) continue;
    const match = line.trim().match(/^(.{1,220}?)\s*(?:\.{2,}|…+|\s{2,})\s*(\d{1,4}|[ivxlcdm]{1,8})$/i);
    if (!match) {
      if (entries.length) break;
      continue;
    }
    if (entries.length >= 30) break;
    evidence.push(line);
    entries.push(match[1].trim() + " — p. " + match[2]);
  }
  if (entries.length < 2) return;
  const rows: string[] = [];
  for (const entry of entries) {
    if (rows.join("\n").length + entry.length > 3600) break;
    rows.push(entry);
  }
  return { answer: rows.join("\n"), excerpt: evidence.slice(0, rows.length).join("\n") };
}
