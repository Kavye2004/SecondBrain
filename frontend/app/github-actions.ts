"use server";

import { cookies, headers } from "next/headers";
import { accountSecret, config, providerOrigin, sessionCookies } from "./web-session";
import { workspaceKey } from "./session";
import { readProfile } from "./account-service";
import { destination } from "./routes";

type Provider = "github" | "microsoft";

async function bridge(provider: Provider, body: Record<string, string>) {
  const origin = providerOrigin(provider);
  if (!origin || (await headers()).get("origin") !== origin) throw Error("Origin mismatch");
  const res = await fetch(config().api + "/internal/" + provider, {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(26000),
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + accountSecret() },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw Error("Provider unavailable");
  return res.json();
}

async function start(provider: Provider, next: string): Promise<string | null> {
  try {
    const { flow, url } = await bridge(provider, { op: "start", next: destination(next) });
    if (!/^[a-f0-9]{64}$/.test(flow) || new URL(url).origin !== new URL(config().url!).origin) return null;
    (await cookies()).set("sb-" + provider + "-flow", flow, { httpOnly: true, sameSite: "lax", secure: providerOrigin(provider).startsWith("https:"), path: "/", maxAge: 600 });
    return url;
  } catch { return null; }
}

async function finish(provider: Provider, code: string) {
  try {
    const jar = await cookies();
    const key = "sb-" + provider + "-flow";
    const flow = jar.get(key)?.value;
    jar.delete(key);
    if (!flow || typeof code !== "string" || code.length > 512) return null;
    const pair = await bridge(provider, { op: "finish", flow, code });
    const updates = sessionCookies(pair, providerOrigin(provider).startsWith("https:"));
    const next = destination(pair.next);
    const profile = await readProfile(pair.access_token);
    for (const cookie of updates) jar.set(cookie);
    jar.delete("sb-google-flow");
    return { scope: workspaceKey(pair.access_token), onboarding: !profile,
      target: profile ? next : "/complete-profile?next=" + encodeURIComponent(next) };
  } catch { return null; }
}

export async function startGithub(next: string) { return start("github", next); }
export async function finishGithub(code: string) { return finish("github", code); }
export async function startMicrosoft(next: string) { return start("microsoft", next); }
export async function finishMicrosoft(code: string) { return finish("microsoft", code); }
