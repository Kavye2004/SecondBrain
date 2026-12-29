import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccountScene } from "./signature";
import { library, signOut } from "./session";
import { AccountForm, type Mode } from "./account-form";
import { destination } from "./routes";
import { accountSecret, cookieName, providerOrigin, googleSettings } from "./web-session";
import { readProfile } from "./account-service";

export type PageProps = { searchParams: Promise<{ next?: string; expired?: string; confirmed?: string; reset?: string }> };

export async function AccountPage({ mode, searchParams }: PageProps & { mode: Mode }) {
  const params = await searchParams;
  const next = destination(params.next);
  const enabled = Boolean(accountSecret());
  const data = await library();
  const host = (await headers()).get("host")?.split(":")[0] ?? "";
  const lan = /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(host);
  const loginPage = enabled && (mode === "login" || mode === "signup");
  const providers = loginPage && !lan;
  const settings = providers ? googleSettings() : null;
  const google = settings && { ...settings, hasFlow: (await cookies()).has("sb-google-flow") };
  if (google && (mode !== "login" || (await cookies()).has("sb-google-signed-out"))) google.prompt = false;
  const suggestedName = mode === "complete" && data.state === "ready" ? data.profile?.providerName : undefined;
  if (mode === "complete" && enabled && data.state === "ready") {
    const token = (await cookies()).get(cookieName)?.value;
    if (token && await readProfile(token)) redirect(next);
  } else {
    if (["ready", "denied", "offline", "unavailable"].includes(data.state)) redirect(next);
    if (mode === "complete" || (!enabled && mode !== "login")) redirect("/login?next=" + encodeURIComponent(next));
  }
  const purpose = mode === "reset" ? "reset" : mode === "verify" ? "signup" : "";
  if (purpose && !(await cookies()).has("sb-check-" + purpose)) {
    const start = purpose === "reset" ? "/forgot-password" : "/resend";
    redirect(start + "?next=" + encodeURIComponent(next));
  }
  return <AccountScene>
      <AccountForm key={mode} github={providers && !!providerOrigin("github")}
        microsoft={providers && !!providerOrigin("microsoft")} google={google} suggestedName={suggestedName} mode={mode} next={next} enabled={enabled}
        expired={data.state === "expired" || params.expired === "1"} confirmed={params.confirmed === "1"} reset={params.reset === "1"} />
      {mode === "complete" && <form action={signOut} className="leaveProfile"><button>Sign out</button></form>}
      {loginPage && lan && <p>Social sign-in is unavailable on this local IP. Use a registered HTTPS address or localhost on your Mac.</p>}
  </AccountScene>;
}
