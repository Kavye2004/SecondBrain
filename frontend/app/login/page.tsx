import Link from "next/link";
import { redirect } from "next/navigation";
import { ThemePicker } from "../theme-picker";
import { Sky } from "../sky";
import { library, signIn } from "../session";
import { Login } from "../workspace";
import { destination } from "../routes";

export const metadata = {title:"Sign in · SecondBrain"};

export default async function SignInPage({searchParams}: {
  searchParams: Promise<{ next?: string; expired?: string }>;
}) {
  const params = await searchParams;
  const next = destination(params.next);
  const data = await library();
  if (data.state === "ready" || data.state === "denied" || data.state === "offline") redirect(next);
  return <main className="entry">
    <section className="panel">
      <Link href="/" prefetch={false} className="brand w-fit"><span aria-hidden="true" />SecondBrain</Link>
      <Login action={signIn} next={next} expired={data.state === "expired" || params.expired === "1"} />
      <ThemePicker />
    </section>
    <aside className="landscape" aria-hidden="true"><Sky /></aside>
  </main>;
}
