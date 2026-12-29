import { Welcome } from "../arrival";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { destination } from "../routes";
import { renameItem, capture, chat, library, searchLibrary, signOut } from "../session";
import { AccountMenu, Shelf } from "../workspace";

export default async function WorkspaceLayout({children}: {children: React.ReactNode}) {
  const data = await library();
  if (data.state === "guest" || data.state === "expired") {
    const target = destination((await headers()).get("x-sb-path"));
    redirect("/login?next=" + encodeURIComponent(target) + (data.state === "expired" ? "&expired=1" : ""));
  }
  const brand = (
    // Use a full navigation so returning home reloads library data and resetting navigation.
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    <a className="brand w-fit" href="/library" aria-label="SecondBrain home" title="Reload SecondBrain">
      <span aria-hidden="true" />SecondBrain
    </a>
  );
  return <main className="workspace">
    {data.state === "ready" && <Welcome key={"welcome:" + data.sessionKey} scope={data.sessionKey} name={data.profile?.name} />}
    <header>
      {brand}
      <AccountMenu profile={data.state === "ready" ? data.profile : null} signOutAction={signOut} />
    </header>
    {data.state === "ready" ? <Shelf profile={data.profile} outlet={children} key={"shelf:" + data.sessionKey} scope={data.sessionKey} chat={chat} search={searchLibrary} items={data.items} capture={capture} rename={renameItem} /> :
      <section className="empty"><h1>{data.state === "denied" ? "Account access restricted" : "Library unavailable"}</h1>
        <p>{data.state === "denied" ? "Sign out and use an authorized account." : data.state==="offline" ? "Could not renew your session. Check your connection and retry." : "Cannot load saved items. Check the backend and catalog migration 0019, then retry."}</p>
        <form action="/library" method="get"><button className="outline">Try again</button></form>
      </section>}
  </main>;
}
