import { createHash, randomBytes } from "node:crypto";

export function challenges() {
  const active = new Map<string, number>();
  return {
    issue(now = Date.now()) {
      for (const [nonce, expires] of active) if (expires <= now) active.delete(nonce);
      if (active.size >= 1000) throw Error("Too many sign-in requests");
      const nonce = randomBytes(32).toString("hex");
      active.set(nonce, now + 300000);
      return nonce;
    },
    consume(nonce: string, now = Date.now()) {
      const expires = active.get(nonce);
      active.delete(nonce);
      return !!expires && expires > now;
    },
  };
}

// Reject mismatches before exchange. Only Supabase validates Google's signature.
// Never use the decoded claims alone to authorize access or select an owner.
export function candidate(token: string, client: string, nonce: string, now = Date.now()) {
  if (typeof token !== "string" || token.length > 12000 || token.split(".").length !== 3) return null;
  try {
    const c = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    if (!["https://accounts.google.com","accounts.google.com"].includes(c.iss) ||
        c.aud !== client || (c.azp && c.azp !== client) || !Number.isSafeInteger(c.exp) ||
        c.exp * 1000 <= now || !c.sub || typeof c.sub !== "string" || c.email_verified !== true ||
        typeof c.email !== "string" || !c.email.includes("@") ||
        c.nonce !== createHash("sha256").update(nonce).digest("hex")) return null;
    const email = c.email.toLowerCase();
    if (!email.endsWith("@gmail.com") && !(typeof c.hd === "string" && c.hd.trim())) return null;
    return { email, sub: c.sub as string };
  } catch { return null; }
}

type GoogleUser = {
  id: string; email?: string; email_confirmed_at?: string;
  identities?: { provider: string; identity_data?: Record<string, unknown> }[];
};

export function linked(user: GoogleUser, expected: { email: string; sub: string }) {
  return !!user.email_confirmed_at && user.email?.toLowerCase() === expected.email &&
    !!user.identities?.some(i => i.provider === "google" && i.identity_data?.sub === expected.sub);
}

export async function exchange(credential: string, nonce: string, client: string) {
  const expected = candidate(credential, client, nonce);
  const url = process.env.SUPABASE_URL;
  const apikey = process.env.SUPABASE_ANON_KEY;
  if (!expected || !url || !apikey) return null;
  const result = await fetch(new URL("/auth/v1/token?grant_type=id_token", url), {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(15000),
    headers: { apikey, "Content-Type": "application/json" },
    body: JSON.stringify({ provider: "google", id_token: credential, nonce }),
  });
  if (!result.ok) return null;
  const pair = await result.json();
  const { supabase } = await import("../db/supabase.js");
  const { verifiedSession } = await import("./web-check.js");
  if (!pair.access_token || !pair.refresh_token || !pair.user?.id) return null;
  let approved = false;
  try {
    const { data, error } = await supabase.auth.getUser(pair.access_token);
    if (error || !data.user || data.user.id !== pair.user.id || !linked(data.user, expected)) return null;
    const session_id = verifiedSession(pair.access_token, data.user.id);
    if (!session_id) return null;
    const saved = await supabase.from("web_login").insert({ session_id, user_id: data.user.id });
    if (saved.error) throw saved.error;
    approved = true;
    return { access_token: pair.access_token, refresh_token: pair.refresh_token, expires_in: pair.expires_in };
  } finally {
    if (!approved) await supabase.auth.admin.signOut(pair.access_token, "local").catch(() => null);
  }
}
