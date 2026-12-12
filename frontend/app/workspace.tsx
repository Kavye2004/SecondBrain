"use client";

import { useActionState, useState } from "react";
import type { library } from "./session";

type Items = Extract<Awaited<ReturnType<typeof library>>, { state: "ready" }>["items"];

export function Login({ action, expired }: {
  action: (previous: string, form: FormData) => Promise<string>;
  expired: boolean;
}) {
  const [email, setEmail] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, submit, pending] = useActionState(action, "");
  return <form action={submit} className="login">
    <h1>Welcome back</h1>
    <p>{expired ? "Your session expired. Sign in again." : "Sign in to your personal library."}</p>
    <label htmlFor="email">Email address</label>
    <input id="email" name="email" type="email" required autoComplete="email"
      placeholder="you@example.com" value={email} onChange={event => setEmail(event.target.value)} />
    <label htmlFor="password">Password</label>
    <div className="password">
      <input id="password" name="password" type={visible ? "text" : "password"}
        required autoComplete="current-password" placeholder="Enter your password" />
      <button type="button" onClick={() => setVisible(!visible)}>{visible ? "Hide" : "Show"}</button>
    </div>
    {error && <div className="error" role="alert">{error}</div>}
    <button className="primary" disabled={pending}>{pending ? "Signing in…" : "Sign in"}<span aria-hidden="true">→</span></button>
  </form>;
}

export function Shelf({ items }: { items: Items }) {
  const [type, setType] = useState("all");
  const [query, setQuery] = useState("");
  const matches = items.filter(item => (type === "all" || item.type === type) &&
    (item.title + " " + item.text).toLowerCase().includes(query.trim().toLowerCase()));
  return <section className="shelf">
    <h1>Library</h1>
    {items.length === 0 ? <p>No saved items yet.</p> : <>
      <div className="tools">
        <input aria-label="Filter your library" type="search" placeholder="Filter by title or text"
          value={query} onChange={event => setQuery(event.target.value)} />
        <select aria-label="Item type" value={type} onChange={event => setType(event.target.value)}>
          <option value="all">All types</option>
          {Array.from(new Set(items.map(item => item.type))).sort().map(value =>
            <option key={value} value={value}>{value === "pdf" ? "PDF" : value[0].toUpperCase() + value.slice(1)}</option>)}
        </select>
      </div>
      <p aria-live="polite">{matches.length} {matches.length === 1 ? "item" : "items"}</p>
      {matches.map(item => <details key={item.id}>
        <summary><small>{item.type}</small><strong>{item.title}</strong>
          <time>{item.date}</time><span aria-hidden="true">+</span></summary>
        <article>{item.text || (item.status === "ready" ? "No text available." : item.status)}</article>
      </details>)}
    </>}
  </section>;
}
