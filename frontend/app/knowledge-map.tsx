"use client";

import Link from "next/link";
import { detail } from "./routes";

import { useEffect, useMemo, useState } from "react";
import { buildGraph, type GraphChat } from "./graph";
import type { chat as sendChat, library } from "./session";

type Items = Extract<Awaited<ReturnType<typeof library>>, { state: "ready" }>["items"];

export function KnowledgeMap({ chat, items, open }: {
  chat: typeof sendChat; items: Items; open: (id: string) => boolean;
}) {
  const [rows, setRows] = useState<GraphChat[]>([]);
  const [page, setPage] = useState({ offset: 0 });
  const [busy, setBusy] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const [selection, setSelection] = useState("");
  const [query, setQuery] = useState("");
  const [warning, setWarning] = useState(false);
  useEffect(() => {
    let active = true;
    chat({ kind: "graph", offset: page.offset }).then(data => {
      if (!active) return;
      if ("graph" in data) {
        setRows(previous => Array.from(new Map([...(page.offset ? previous : []), ...data.graph]
          .map(row => [row.id, row])).values()));
        setMore(data.graph.length === 50);
      } else setError("error" in data ? data.error : "Map unavailable.");
    }).catch(() => { if (active) setError("Could not load the map."); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [chat, page]);

  function load(offset: number) {
    setBusy(true);
    setError("");
    setPage({ offset });
  }
  function choose(key: string) {
    setSelection(key);
    setWarning(false);
  }

  const graph = useMemo(() => buildGraph(rows, items), [rows, items]);
  const all = Array.from(graph.values());
  const center = graph.get(selection) ?? all.find(node => node.edges.size) ?? all[0];
  const source = center?.kind === "Source" && items.find(item => item.id === center.id);
  const edges = Array.from(center?.edges ?? []).sort((a, b) => b[1] - a[1]);
  const visible = edges.slice(0, 4);
  const hubY = visible.length > 2 || !visible.length ? 50 : 75;
  const positions = visible.map((_, i) => ({
    x: visible.length === 1 || (i === 2 && visible.length === 3) ? 50 : i % 2 ? 76 : 24,
    y: visible.length < 3 ? 25 : i < 2 ? 16 : 84,
  }));
  const matches = all.filter(node => node.title.toLowerCase().includes(query.trim().toLowerCase()));

  return <section className="brain" aria-label="Brain map">
    <div className="brainHead">
      <h2>Citation connections</h2>
      <button className="outline" disabled={busy} onClick={() => load(0)}>Refresh map</button>
    </div>
    <p role="status">{busy ? "Loading connections…" : rows.length ?
      rows.length + (rows.length === 1 ? " chat" : " chats") + " loaded · Each line connects a chat to a source it cited." :
      !error && "Ask a question in Chat to start your map."}</p>
    {error && <p role="alert">{error} <button disabled={busy} onClick={() => load(page.offset)}>Retry</button></p>}
    {center && <div className="brainLayout">
      <div>
        <div className="network" data-links={visible.length}>
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
            {visible.map(([key, count], i) => <path key={key}
              d={`M50 ${hubY} Q50 ${positions[i].y} ${positions[i].x} ${positions[i].y}`}
              fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" strokeWidth={Math.min(5, 1 + count)} />)}
          </svg>
          <div className="hub" style={{ top: hubY + "%" }}><small>{center.kind}</small><strong>{center.title}</strong></div>
          {visible.map(([key], i) => {
            const node = graph.get(key)!;
            return <button key={i} style={{ left: positions[i].x + "%", top: positions[i].y + "%" }}
              title={node.title} onClick={() => choose(key)}>
              <small>{node.kind}</small><strong>{node.title}</strong>
            </button>;
          })}
        </div>
        <div className="brainHead" aria-live="polite">
          <h3>{center.title}</h3>
          {center.kind === "Chat" && <button className="primary" onClick={() => setWarning(!open(center.id))}>Open chat</button>}
        </div>
        {warning && <p role="alert">Return to Chat to finish your draft, edit or pending request first.</p>}
        {source && <details key={center.key}><summary>Read saved source</summary>
          <Link href={detail("filter", source.id)} prefetch={false}>Open in library →</Link>
          {source.url && <a href={source.url} target="_blank" rel="noopener noreferrer">Open article ↗</a>}
          <div>{source.text || "No text available."}</div>
        </details>}
        <p>{edges.length ? (edges.length > 4 ? "Showing the four strongest links above. " : "") +
          (source ? "Cited by loaded chats" : "Sources cited in this chat") :
          "No citations to available library items in this chat."}</p>
        <ul className="brainList">{edges.map(([key, count]) => <li key={key}>
          <button onClick={() => choose(key)}>{graph.get(key)!.title}
            <span>{count} {count === 1 ? "answer" : "answers"}</span></button>
        </li>)}</ul>
      </div>
      <div>
        <input type="search" placeholder="Find a chat or source" aria-label="Find a chat or source"
          value={query} onChange={event => setQuery(event.target.value)} />
        {!matches.length && <p>No matching titles in loaded chats or sources.</p>}
        <ul className="brainList directory">{matches.map(node => <li key={node.key}>
          <button aria-pressed={node.key === center.key} onClick={() => choose(node.key)}>
            <small>{node.kind}</small>{node.title}
          </button>
        </li>)}</ul>
        {more && !error && <button className="outline" disabled={busy}
          onClick={() => load(page.offset + 50)}>Load older chats</button>}
      </div>
    </div>}
  </section>;
}
