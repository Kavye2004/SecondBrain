"use server";

import { cookies, headers } from "next/headers";
import { accountSecret, config, githubOrigin, sessionCookies } from "./web-session";
import { workspaceKey } from "./session";
import { readProfile } from "./account-service";
import { destination } from "./routes";

const key = "sb-github-flow";

async function bridge(body: Record<string, string>) {
  const origin = githubOrigin();
  if (!origin || (await headers()).get("origin") !== origin) throw Error("Origin mismatch");
  const res = await fetch(config().api + "/internal/github", {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(26000),
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + accountSecret() },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw Error("Provider unavailable");
  return res.json();
}

export async function startGithub(next: string): Promise<string | null> {
  try {
    const { flow, url } = await bridge({ op: "start", next: destination(next) });
    if (!/^[a-f0-9]{64}$/.test(flow) || new URL(url).origin !== new URL(config().url!).origin) return null;
    (await cookies()).set(key, flow, { httpOnly: true, sameSite: "lax", secure: githubOrigin().startsWith("https:"), path: "/", maxAge: 600 });
    return url;
  } catch { return null; }
}

export async function finishGithub(code: string) {
  try {
    const jar = await cookies();
    const flow = jar.get(key)?.value;
    jar.delete(key);
    if (!flow || typeof code !== "string" || code.length > 512) return null;
    const pair = await bridge({ op: "finish", flow, code });
    const updates = sessionCookies(pair, githubOrigin().startsWith("https:"));
    const next = destination(pair.next);
    const profile = await readProfile(pair.access_token);
    for (const cookie of updates) jar.set(cookie);
    jar.delete("sb-google-flow");
    return { scope: workspaceKey(pair.access_token), onboarding: !profile,
      target: profile ? next : "/complete-profile?next=" + encodeURIComponent(next) };
  } catch { return null; }
}
