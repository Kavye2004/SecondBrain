import { randomBytes } from "node:crypto";

export type Purpose = "reset" | "signup";
type Pending = { purpose: Purpose; email: string; owner: string; expires: number; tries: number };

// One local Fastify process. A restart discards pending challenges, never grants access.
export function challenges() {
  const pending = new Map<string, Pending>();
  return {
    start(purpose: Purpose, email: string, owner: string, now = Date.now(), id = randomBytes(32).toString("hex")) {
      for (const [key, old] of pending) {
        if (old.expires <= now || (old.email === email && old.purpose === purpose)) pending.delete(key);
      }
      if (pending.size >= 1000) throw Error("Busy");

      pending.set(id, { purpose, email, owner, expires: now + 300000, tries: 0 });
      return id;
    },
    attempt(id: string, purpose: Purpose, now = Date.now()) {
      const row = pending.get(id);
      if (!row || row.purpose !== purpose || row.expires <= now || row.tries >= 5) return null;
      row.tries++;
      return { email: row.email, owner: row.owner };
    },
    finish(id: string, purpose: Purpose, email: string, owner: string, now = Date.now()) {
      const row = pending.get(id);
      if (!row || !row.tries || row.purpose !== purpose || row.expires <= now ||
          row.email !== email || (row.owner && row.owner !== owner)) return false;
      return pending.delete(id);
    },
  };
}

// Parse only after getUser(token) has validated this exact token.
export function verifiedSession(token: string, owner: string, requirePassword = false) {
  try {
    const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
    if (requirePassword && (!Array.isArray(claims.amr) ||
        !claims.amr.some((entry: { method?: string }) => entry?.method === "password"))) return null;
    if (claims.sub === owner && typeof claims.session_id === "string" &&
        /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(claims.session_id)) return claims.session_id;
  } catch { /* fail closed */ }
  return null;
}
