"use server";

import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { accountSecret, config, googleSettings, sessionCookies } from "./web-session";
import { destination } from "./routes";
import { workspaceKey } from "./session";
import { readProfile } from "./account-service";
import { limiter } from "./account-policy";

const allow = limiter();
const key = "sb-google-flow";

async function bridge(body: Record<string, string>) {
  const res = await fetch(config().api + "/internal/google", {
    cache: "no-store", redirect: "error", method: "POST", signal: AbortSignal.timeout(24000),
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + accountSecret() },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw Error("Google unavailable");
  return res.json();
}

async function secureOrigin() {
  const origin = (await headers()).get("origin") ?? "";
  if (origin.startsWith("https://")) return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return false;
  throw Error("Use localhost or HTTPS");
}

export async function prepareGoogle() {
  try {
    if (!googleSettings()) return null;
    const secure = await secureOrigin();
    const { nonce } = await bridge({ op: "start" });
    if (!/^[a-f0-9]{64}$/.test(nonce)) return null;
    (await cookies()).set(key, nonce, { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 300 });
    return createHash("sha256").update(nonce).digest("hex");
  } catch { return null; }
}

export async function finishGoogle(credential: string, path: string) {
  try {
    if (!googleSettings() || typeof credential !== "string" || !credential || credential.length > 12000) return null;
    const secure = await secureOrigin();
    const jar = await cookies();
    const nonce = jar.get(key)?.value;
    jar.delete(key);
    if (!nonce || !allow(nonce)) return null;
    const pair = await bridge({ op: "finish", credential, nonce });
    const updates = sessionCookies(pair, secure);
    const next = destination(path);
    const profile = await readProfile(pair.access_token);
    for (const cookie of updates) jar.set(cookie);
    jar.delete("sb-google-signed-out");
    return { scope: workspaceKey(pair.access_token), onboarding: !profile,
      target: profile ? next : "/complete-profile?next=" + encodeURIComponent(next) };
  } catch { return null; }
}
