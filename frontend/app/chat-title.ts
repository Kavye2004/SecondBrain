// Titles are presentation only. Never alter the stored prompt or use a title as evidence.
export function chatTitle(question?: string | null, override?: string | null) {
  if (override?.trim()) return override.trim();
  const clean = (question ?? "").replace(/\s+/gu, " ").trim()
    .replace(/^(?:\/(?:brief|deep|short|detailed|(?:format|fmt) (?:bullets|paragraphs)) +)+/iu, "")
    .replace(/^(?:please +)?(?:what (?:is|are)|explain|describe|define|tell me about|how (?:can|do) I) +/iu, "")
    .replace(/[?？]+$/u, "").trim();
  if (!clean) return "New conversation";
  const chars = Array.from(clean);
  if (chars.length <= 64) return clean;
  const head = chars.slice(0, 63).join("");
  return (head.lastIndexOf(" ") >= 40 ? head.slice(0, head.lastIndexOf(" ")) : head) + "…";
}
