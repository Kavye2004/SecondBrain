import { NextRequest, NextResponse } from "next/server";
import { cookieName, refreshName, renew, sessionCookies } from "./app/web-session";

export const config = { matcher: ["/", "/upload", "/login", "/login-code", "/signup", "/verify", "/resend", "/forgot-password", "/reset-password", "/complete-profile", "/library/:path*", "/chat/:path*", "/search", "/brain-map", "/settings"] };

export async function proxy(request: NextRequest) {
  request.headers.set("x-sb-path", request.nextUrl.pathname);
  const refresh = request.cookies.get(refreshName)?.value;
  request.headers.delete("x-sb-renewal");
  const next = () => {
    const response = NextResponse.next({ request: { headers: request.headers } });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  };
  if (!refresh || request.cookies.get(cookieName)?.value) return next();
  const pair = await renew(refresh).catch(() => "offline" as const);
  if (typeof pair === "string") {
    request.headers.set("x-sb-renewal", pair);
    const response = next();
    if (pair === "expired") response.cookies.delete(refreshName);
    return response;
  }
  const secure = request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  const updates = sessionCookies(pair, secure);
  for (const cookie of updates) request.cookies.set(cookie.name, cookie.value);
  const response = next();
  for (const cookie of updates) response.cookies.set(cookie);
  return response;
}
