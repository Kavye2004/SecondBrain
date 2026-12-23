import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";

export const cookieName = "sb-web-access";
export const refreshName = "sb-web-refresh";

export function config() {
  const env = parseEnv(readFileSync(resolve(process.cwd(), "../.env"), "utf8"));
  return {
    url: process.env.SUPABASE_URL || env.SUPABASE_URL,
    key: process.env.SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY || "",
    api: "http://127.0.0.1:" + Number(env.PORT || 4000),
  };
}

type Tokens = { access_token: string; refresh_token: string; expires_in: number };
export function sessionCookies(pair: Tokens, secure: boolean) {
  if (typeof pair?.access_token !== "string" || !pair.access_token ||
      typeof pair.refresh_token !== "string" || !pair.refresh_token ||
      !Number.isSafeInteger(pair.expires_in) || pair.expires_in <= 0) throw Error("Invalid session");
  const common = { httpOnly: true, sameSite: "lax" as const, path: "/", secure };
  // Expire the browser copy slightly early so requests avoid the JWT expiry boundary.
  const margin = Math.min(60, Math.floor(pair.expires_in / 5));
  return [
    { name: cookieName, value: pair.access_token, ...common, maxAge: pair.expires_in - margin },
    { name: refreshName, value: pair.refresh_token, ...common },
  ];
}

type Renewal = Tokens | "expired" | "offline";
const pending = new Map<string, Promise<Renewal>>();

export function renew(refresh: string, settings = config(), request = fetch): Promise<Renewal> {
  const current = pending.get(refresh);
  if (current) return current;
  async function exchange(): Promise<Renewal> {
    try {
      if (!settings.url || !settings.key) return "offline";
      const response = await request(new URL("/auth/v1/token?grant_type=refresh_token", settings.url), {
        method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
        headers: { apikey: settings.key, "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refresh }),
      });
      if (!response.ok) {
        const code = (await response.json().catch(() => null))?.error_code;
        return ["refresh_token_not_found", "refresh_token_already_used", "session_not_found",
          "session_expired", "user_banned"].includes(code) ? "expired" : "offline";
      }
      const pair = await response.json();
      sessionCookies(pair, true);
      return pair;
    } catch {
      return "offline";
    }
  }
  const task = exchange().finally(() => pending.delete(refresh));
  pending.set(refresh, task);
  return task;
}

export function accountSecret() {
  try {
    const env = parseEnv(readFileSync(resolve(process.cwd(), "../.env"), "utf8"));
    const secret = process.env.SB_ACCOUNT_SECRET ?? env.SB_ACCOUNT_SECRET ?? "";
    return !(process.env.AUTH_ALLOWED_EMAIL || env.AUTH_ALLOWED_EMAIL) && /^[a-f0-9]{64}$/.test(secret) ? secret : "";
  } catch { return ""; }
}

export function googleSettings() {
  if (!accountSecret()) return null;
  const env = parseEnv(readFileSync(resolve(process.cwd(), "../.env"), "utf8"));
  const client = process.env.SB_GOOGLE_CLIENT_ID ?? env.SB_GOOGLE_CLIENT_ID ?? "";
  if (!/^[0-9]+-[a-z0-9_-]+\.apps\.googleusercontent\.com$/i.test(client)) return null;
  return { client, prompt: (process.env.SB_GOOGLE_ONE_TAP ?? env.SB_GOOGLE_ONE_TAP) === "1" };
}

export function providerOrigin(provider: "github" | "microsoft") {
  if (!accountSecret()) return "";
  const env = parseEnv(readFileSync(resolve(process.cwd(), "../.env"), "utf8"));
  const key = provider === "github" ? "SB_GITHUB_ORIGIN" : "SB_MICROSOFT_ORIGIN";
  const origin = process.env[key] ?? env[key] ?? "";
  return /^(?:http:\/\/(?:localhost|127\.0\.0\.1)|https:\/\/[A-Za-z0-9.-]+)(?::[0-9]+)?$/.test(origin) ? origin : "";
}
