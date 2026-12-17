import { renameItem, capture, chat, library, searchLibrary, signIn, signOut } from "./session";
import { AccountMenu, Login, Shelf } from "./workspace";

export default async function Home() {
  const data = await library();
  const guest = data.state === "guest" || data.state === "expired";
  const brand = (
    // Use a full navigation so returning home reloads library data while restoring the active view.
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    <a className="brand w-fit" href="/" aria-label="SecondBrain home" title="Reload SecondBrain">
      <span aria-hidden="true" />SecondBrain
    </a>
  );
  if (guest) {
    return <main className="entry">
      <section className="panel">
        {brand}
        <Login action={signIn} expired={data.state === "expired"} />
      </section>
      <aside className="landscape" aria-hidden="true">
        <i className="sun" />
        <i className="ridge far" /><i className="ridge middle" /><i className="ridge near" />
        <i className="ridge shore" />
      </aside>
    </main>;
  }
  return <main className="workspace">
    <header>
      {brand}
      <AccountMenu profile={data.state === "ready" ? data.profile : null} signOutAction={signOut} />
    </header>
    {data.state === "ready" ? <Shelf key={data.sessionKey} scope={data.sessionKey} chat={chat} search={searchLibrary} items={data.items} capture={capture} rename={renameItem} /> :
      <section className="empty"><h1>{data.state === "denied" ? "Account access restricted" : "Library unavailable"}</h1>
        <p>{data.state === "denied" ? "Sign out and use an authorized account." : "Check that the SecondBrain backend is running."}</p>
        <form action="/" method="get"><button className="outline">Try again</button></form>
      </section>}
  </main>;
}
