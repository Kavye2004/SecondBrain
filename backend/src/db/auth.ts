import { verifiedSession } from "../services/web-check.js";
// Data access for authentication. Second Brain uses Supabase Auth
// (Decision #4) as the identity provider — this file is the only place
// that knows how a bearer token actually gets turned into a user. Every
// other layer (services/auth.ts, plugins/auth.ts, and the routes that use
// it) only ever sees the narrow `AuthRepository` interface below.
//
// Mirrors db/items.ts's shape exactly (see CODING_STANDARDS.md →
// Testability / Dependency Injection): a plain result type, a narrow
// interface with only the one operation callers need, and a real
// implementation that imports `./supabase.js` dynamically inside the
// method body rather than statically at the top of the file — for the
// same reason documented there and in db/items.ts: `supabase.ts` throws at
// import time if Supabase credentials aren't set, and a static import here
// would propagate that throw to everything that imports this module,
// including the test suite, even when a test never calls the real
// implementation.

export interface AuthenticatedUserRow {
  id: string;
  email: string | null;
}

export interface DbResult<T> {
  data: T | null;
  error: string | null;
}

// Narrow on purpose — the only thing any caller needs is "is this token
// valid, and if so, whose is it." Nothing here builds its own JWT
// verification (no jsonwebtoken dependency, no manual signature check
// against Supabase's JWT secret) — `supabase.auth.getUser(token)` asks
// Supabase's own Auth server to validate the token and hand back the user
// it belongs to. That's the officially supported way to verify a
// Supabase-issued access token server-side, and it's the smaller, more
// boring choice per PROJECT_PRINCIPLES.md's Dependency Policy: no new
// dependency, no JWT secret to also keep in `.env` and rotate.
export interface AuthRepository {
  verifyToken(token: string): Promise<DbResult<AuthenticatedUserRow>>;
}

export const authRepository: AuthRepository = {
  async verifyToken(token) {
    const { supabase } = await import("./supabase.js");
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data.user) {
      return { data: null, error: error?.message ?? "Invalid or expired token." };
    }

    if (process.env.SB_ACCOUNT_SECRET && !process.env.AUTH_ALLOWED_EMAIL) {
      const session = verifiedSession(token, data.user.id);
      if (!session) return { data: null, error: "Sign in again." };
      const approved = await supabase.from("web_login").select("session_id")
        .eq("user_id", data.user.id).eq("session_id", session).maybeSingle();
      if (approved.error || !approved.data) return { data: null, error: "Sign in again." };
    }

    return {
      data: { id: data.user.id, email: data.user.email ?? null },
      error: null,
    };
  },
};
