import { authRepository, type AuthRepository } from "../db/auth.js";

export interface AuthenticatedUser {
  id: string;
  email: string | null;
}

export type AuthenticateResult =
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; reason: "missing_token" | "invalid_token" | "forbidden_user"; error?: string };

const BEARER_PREFIX = "Bearer ";

// Pulled out as its own function (rather than inlined) because it's pure,
// synchronous, and easy to get subtly wrong (case sensitivity, missing
// trim, an empty string after the prefix) — worth a dedicated unit test
// instead of only being exercised indirectly through authenticateRequest.
export function extractBearerToken(header: string | undefined): string | null {
  if (!header || !header.startsWith(BEARER_PREFIX)) return null;
  const token = header.slice(BEARER_PREFIX.length).trim();
  return token.length > 0 ? token : null;
}

// Second Brain is explicitly single-user (Decision #6; PRD Section 4 —
// "design for a single user (you)"). The primary control for that is
// outside this codebase entirely: disabling public sign-ups on the
// Supabase project itself (Manual Tests in this step's response cover
// how). AUTH_ALLOWED_EMAIL is a second, defense-in-depth layer at the
// application level, so the single-user assumption is enforced in code,
// not just by a dashboard setting someone could later toggle without
// realizing what it was protecting. It's optional and off by default
// (unset = skip the check) so a first-time local setup isn't blocked on
// one more required env var before the developer has even created their
// Supabase Auth user yet — see AI_MEMORY/DECISIONS.md Decision #12 for the
// full reasoning and alternatives considered.
function isAllowedUser(email: string | null): boolean {
  const allowedEmail = process.env.AUTH_ALLOWED_EMAIL;
  if (!allowedEmail) return true;
  return email !== null && email.toLowerCase() === allowedEmail.toLowerCase();
}

export async function authenticateRequest(
  authorizationHeader: string | undefined,
  repo: AuthRepository = authRepository
): Promise<AuthenticateResult> {
  const token = extractBearerToken(authorizationHeader);
  if (!token) {
    return { ok: false, reason: "missing_token" };
  }

  const { data, error } = await repo.verifyToken(token);
  if (error || !data) {
    return { ok: false, reason: "invalid_token", error: error ?? "No user returned." };
  }

  if (!isAllowedUser(data.email)) {
    return { ok: false, reason: "forbidden_user" };
  }

  return { ok: true, user: data };
}
