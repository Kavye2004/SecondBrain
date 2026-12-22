import { createHash } from "node:crypto";

export function profileFields(input: Record<string, unknown> | null) {
  const clean = (v: unknown) => typeof v === "string" ? v.trim() : "";
  const first_name = clean(input?.first_name);
  const last_name = clean(input?.last_name);
  const username = clean(input?.username);
  if (!first_name || first_name.length > 60 || last_name.length > 60 ||
      /\p{Cc}/u.test(first_name + last_name) || !/^[A-Za-z0-9_]{3,30}$/.test(username)) return null;
  return { first_name, last_name: last_name || null, username };
}

// Single-instance guard for the local installation. No raw identifiers retained.
export function limiter() {
  const attempts = new Map<string, number>();
  let end = 0, total = 0;
  return (key: string, now = Date.now()) => {
    if (now >= end) {
      attempts.clear();
      end = now + 60_000;
      total = 0;
    }
    if (++total > 100) return false;
    const id = createHash("sha256").update(key.toLowerCase()).digest("hex");
    const count = (attempts.get(id) ?? 0) + 1;
    attempts.set(id, count);
    return count <= 8;
  };
}
