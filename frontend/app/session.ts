import { destination } from "./routes";
import { labelCapture, updateTitle, validTitle } from "./item-title";
import "server-only";
import { createHash } from "node:crypto";
import { chatRequest, type ChatRequest, type ChatResponse } from "./chat-api";
import { searchIndex, type SearchResult } from "./search-api";
import { config, cookieName, refreshName, sessionCookies } from "./web-session";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Item } from "@second-brain/shared";

export async function signIn(_previous: string, form: FormData): Promise<string> {
  "use server";
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return "Enter your email and password.";
  try {
    const { url, key } = config();
    if (!url || !key) return "Check the Supabase URL and anonymous key in the project settings.";
    const response = await fetch(new URL("/auth/v1/token?grant_type=password", url), {
      method: "POST", redirect: "error", cache: "no-store",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      signal: AbortSignal.timeout(15000),
    });
    if (response.status === 429) return "Too many attempts. Wait a moment and try again.";
    if (response.status === 400) return "Check your email and password and try again.";
    if (!response.ok) return "Sign-in is unavailable. Please try again.";
    const session = await response.json();
    if (!session.access_token || !(session.expires_in > 0)) return "Invalid sign-in response.";
    const origin = (await headers()).get("origin");
    const jar = await cookies();
    for (const cookie of sessionCookies(session, origin?.startsWith("https://") ?? true)) jar.set(cookie);
  } catch {
    return "Could not connect to sign-in. Check your connection and project settings.";
  }
  redirect(destination(form.get("next")));
}

export async function signOut() {
  "use server";
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  jar.delete(cookieName);
  jar.delete(refreshName);
  if (token) {
    try {
      const { url, key } = config();
      await fetch(new URL("/auth/v1/logout?scope=local", url), {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(5000),
        headers: { apikey: key, Authorization: "Bearer " + token },
      });
    } catch {
      // Local sign-out must succeed even during a network outage.
    }
  }
  redirect("/login");
}

async function account(token: string) {
  try {
    const { url, key } = config();
    if (!url || !key) return null;
    const response = await fetch(new URL("/auth/v1/user", url), {
      headers: { apikey: key, Authorization: "Bearer " + token },
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const user = await response.json();
    if (typeof user.email !== "string" || !user.email) return null;
    const email: string = user.email;
    const metadata = user.user_metadata;
    const displayName = [metadata?.full_name, metadata?.name, metadata?.display_name]
      .find(value => typeof value === "string" && value.trim());
    const name: string = displayName?.trim().slice(0, 80) || email.split("@")[0];
    const words = name.split(/[\s._+-]+/u).filter(Boolean);
    const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
    const initials = letters.map(word => Array.from(word)[0]).join("").toUpperCase() || "?";
    const created = Date.parse(user.created_at);
    const since = Number.isFinite(created)
      ? new Date(created).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })
      : null;
    return { email, name, initials, since };
  } catch {
    // A profile lookup failure should not prevent access to the authenticated library.
    return null;
  }
}

// Called only after /items authenticates the token. This key never grants access.
function workspaceKey(token: string) {
  let scope = token;
  try {
    const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
    if (claims.sub && claims.session_id) scope = JSON.stringify([claims.iss, claims.sub, claims.session_id]);
  } catch { /* Opaque access tokens fall back to a per-token key. */ }
  return createHash("sha256").update(scope).digest("hex");
}

export async function library() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) {
    const reason = (await headers()).get("x-sb-renewal");
    if (reason === "offline") return { state: "offline" } as const;
    if (reason === "expired") return { state: "expired" } as const;
    return { state: "guest" } as const;
  }
  try {
    const profile = account(token);
    const response = await fetch(config().api + "/items", {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000),
      headers: { Authorization: "Bearer " + token },
    });
    if (response.status === 401) return { state: "expired" } as const;
    if (response.status === 403) return { state: "denied" } as const;
    if (response.ok) {
      const items: (Item & { custom_title?: string | null })[] = await response.json();
      return { state: "ready", sessionKey: workspaceKey(token), profile: await profile, items: items.map(item => ({
        id: item.id, type: item.source_type, status: item.status,
        customTitle: item.custom_title ?? null,
        title: item.custom_title || item.title || item.source_url || item.extracted_text?.slice(0, 100) || "Untitled",
        text: item.extracted_text || "",
        summary: item.summary,
        tags: item.tags ?? [],
        url: item.source_url && /^https?:\/\//i.test(item.source_url) ? item.source_url : null,
        date: item.created_at.slice(0, 10),
      })) } as const;
    }
  } catch {
    // Show retry and sign-out controls if the backend is offline.
  }
  return { state: "offline" } as const;
}

export async function renameItem(id: string, title: string | null) {
  "use server";
  const auth = await apiSession();
  if (!auth || !await updateTitle(auth, id, title)) return false;
  revalidatePath("/", "layout");
  return true;
}

export type CaptureResult = { error: string } | { saved: "text" | "article"; labelled: boolean };

export async function capture(form: FormData): Promise<CaptureResult> {
  "use server";
  const token = (await cookies()).get(cookieName)?.value;
  const expired = { error: "Your session expired. Copy your draft before signing in again." };
  if (!token && (await headers()).get("x-sb-renewal") === "offline") return { error: "Unable to renew your session. Try again." };
  if (!token) return expired;
  const title = form.get("title") ?? "";
  if (!validTitle(title)) return { error: "Use a single-line title of up to 120 characters." };
  let labelled = false;
  const kind = form.get("kind");
  const value = form.get("value");
  if (typeof value !== "string" || !value.trim()) return { error: "Enter a note or link." };
  if (kind !== "article" && kind !== "text") return { error: "Choose Note or Link." };
  if (kind === "article") {
    try {
      const url = new URL(value.trim());
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
        return { error: "Use an HTTP or HTTPS link without embedded credentials." };
      }
    } catch {
      return { error: "Enter a complete URL starting with https:// or http://." };
    }
  }
  const payload = kind === "article"
    ? { source_type: kind, source_url: value.trim() }
    : { source_type: kind, text: value };
  const body = JSON.stringify(payload);
  if (Buffer.byteLength(body) > 900000) return { error: "This note is too large. Try a shorter one." };
  try {
    const response = await fetch(config().api + "/items", {
      method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20000),
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body,
    });
    if (response.status === 401) return expired;
    if (response.status === 403) return { error: "This account cannot save items." };
    if (response.status === 413) return { error: "This item exceeds the server size limit." };
    if (response.status !== 201) return { error: "Save failed. Check the library before retrying." };
    labelled = await labelCapture({ api: config().api, token }, response, title);
  } catch {
    return { error: "Could not confirm the save. Refresh the library before retrying." };
  }
  revalidatePath("/", "layout");
  return { saved: kind, labelled };
}

export async function apiSession() {
  const token = (await cookies()).get(cookieName)?.value;
  return token ? { api: config().api, token } : null;
}

export async function searchLibrary(query: string): Promise<SearchResult> {
  "use server";
  if ((await headers()).get("x-sb-renewal") === "offline") return { error: "Unable to renew your session. Check your connection and retry." };
  try {
    return await searchIndex(query, await apiSession());
  } catch {
    return { error: "Could not connect to search. Check the project settings." };
  }
}

export async function chat(input: ChatRequest, scope?: string): Promise<ChatResponse> {
  "use server";
  if ((await headers()).get("x-sb-renewal") === "offline") return { error: "Unable to renew your session. Check your connection and retry." };
  try {
    const session = await apiSession();
    if (scope && session && scope !== workspaceKey(session.token)) return { error: "Account changed. Reload before continuing." };
    return await chatRequest(input, session);
  } catch {
    return { error: "Check your connection and project settings." };
  }
}
