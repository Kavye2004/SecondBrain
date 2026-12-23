import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ThemePicker } from "./theme-picker";
import { Sky } from "./sky";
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
  const providers = enabled && (mode === "login" || mode === "signup");
  const settings = providers ? googleSettings() : null;
  const google = settings && { ...settings, hasFlow: (await cookies()).has("sb-google-flow") };
  if (google && (mode !== "login" || (await cookies()).has("sb-google-signed-out"))) google.prompt = false;
  const suggestedName = mode === "complete" && data.state === "ready" ? data.profile?.providerName : undefined;
  if (mode === "complete" && enabled && data.state === "ready") {
    const token = (await cookies()).get(cookieName)?.value;
    if (token && await readProfile(token)) redirect(next);
  } else {
    if (["ready", "denied", "offline"].includes(data.state)) redirect(next);
    if (mode === "complete" || (!enabled && mode !== "login")) redirect("/login?next=" + encodeURIComponent(next));
  }
  const purpose = mode === "reset" ? "reset" : mode === "verify" ? "signup" : "";
  if (purpose && !(await cookies()).has("sb-check-" + purpose)) {
    const start = purpose === "reset" ? "/forgot-password" : "/resend";
    redirect(start + "?next=" + encodeURIComponent(next));
  }
  return <main className="entry accounts">
    <section className="panel">
      <Link href="/" prefetch={false} className="brand w-fit"><span aria-hidden="true" />SecondBrain</Link>
      <AccountForm key={mode} github={providers && !!providerOrigin("github")}
        microsoft={providers && !!providerOrigin("microsoft")} google={google} suggestedName={suggestedName} mode={mode} next={next} enabled={enabled}
        expired={data.state === "expired" || params.expired === "1"} confirmed={params.confirmed === "1"} reset={params.reset === "1"} />
      {mode === "complete" && <form action={signOut} className="leaveProfile"><button>Sign out</button></form>}
      <ThemePicker />
    </section>
    <aside className="landscape" aria-hidden="true"><Sky /></aside>
  </main>;
}
