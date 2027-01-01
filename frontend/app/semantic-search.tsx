"use client";

import { ReadSource } from "./source-content";
import Link from "next/link";
import { detail } from "./routes";

import { useTabField } from "./tab-state";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import type { SearchResult } from "./search-api";
import type { library, searchLibrary } from "./session";

type Items = Extract<Awaited<ReturnType<typeof library>>, { state: "ready" }>["items"];

export function SemanticSearch({ search, items, scope, visible }: {
  scope: string; visible: boolean;
  search: typeof searchLibrary;
  items: Items;
}) {
  const [query, setQuery] = useTabField(scope, "search", "", 300);
  const [submitted, setSubmitted] = useTabField(scope, "submitted");
  const [expanded, setExpanded] = useTabField(scope, "expanded");
  const restored = useRef(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<SearchResult | null>(null);
  const revision = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const byId = useMemo(()=>new Map(items.map(item => [item.id, item])),[items]);
  const hits = result && "items" in result ? result.items.filter(hit=>byId.has(hit.id)) : null;
  const suggestions = !query && visible
    ? Array.from(new Set(items.flatMap(item => item.tags))).filter(tag => tag.length <= 60).slice(0, 8) : [];

  function edit(value: string) {
    revision.current++;
    setQuery(value);
    setSubmitted("");
    setExpanded("");
    setPending(false);
    setResult(null);
  }

  async function submit() {
    if (!query.trim() || pending) return;
    setSubmitted("yes");
    const current = ++revision.current;
    setPending(true);
    setResult(null);
    try {
      const response = await search(query.trim());
      if (current === revision.current) setResult(response);
    } catch {
      if (current === revision.current) setResult({ error: "Connection lost. Try searching again." });
    } finally {
      if (current === revision.current) setPending(false);
    }
  }

  const restoreSearch = useEffectEvent(() => {
    if (submitted === "yes" && query.trim()) void submit();
  });
  useEffect(() => {
    if (!visible || restored.current) return;
    restored.current = true;
    restoreSearch();
  }, [visible]);

  return <section className="semantic" aria-label="Semantic search">
    <form className="tools" role="search" onSubmit={event => {
      event.preventDefault();
      void submit();
    }}>
      <input ref={input} type="search" aria-label="Search by meaning" aria-describedby="searchHint"
        placeholder="Search by meaning" autoComplete="off" required maxLength={300}
        value={query} onChange={event => edit(event.target.value)} />
      <button className="primary" disabled={pending || !query.trim()}>Search</button>
    </form>
    <div className="searchFeedback">
      <div id="searchHint" role="status">
        {pending ? "Searching your library…" : hits ? hits.length ?
          hits.length + (hits.length === 1 ? " result" : " results") + " · Closest matches first" :
          "No indexed items found. Newly saved items may still be processing." :
          result && "error" in result ? <span className="error">{result.error}</span> :
          "Find up to 10 related items, even if the words differ. Press Enter to search."}
      </div>
      {query && <button type="button" onClick={() => { edit(""); input.current?.focus(); }}>Clear</button>}
    </div>
    {suggestions.length > 0 && <section className="suggestions">
      <h2>Topics in your library</h2>
      <div className="topics">{suggestions.map(tag => <button key={tag} onClick={() => {
        edit(tag);
        input.current?.focus();
      }}>#{tag}</button>)}</div>
    </section>}
    <ol aria-busy={pending}>
      {hits?.map((hit, index) => {
        const item = byId.get(hit.id);
        const title = item?.title || hit.title || "Untitled";
        const heading = <>
          <b className="rank">{index + 1}</b>
          <small data-type={hit.source_type}>{hit.source_type === "text" ? "Note" : hit.source_type}</small>
          <strong dir="auto">{title}</strong>
        </>;
        const preview = hit.excerpt && title !== hit.excerpt ? <span className="excerpt" dir="auto">{hit.excerpt}</span> : null;
        return <li key={hit.id}>
          {item ? <details open={expanded.split(",").includes(hit.id)} onToggle={event => {
            const open = event.currentTarget.open;
            setExpanded(previous => {
              const ids = new Set(previous.split(",").filter(Boolean));
              if (open) ids.add(hit.id);
              else ids.delete(hit.id);
              return Array.from(ids).join(",");
            });
          }}>
            <summary data-collect-id={item.id} data-collect-type={item.type} data-collect-title={title}><span className="hitHeading">{heading}<span aria-hidden="true">+</span></span>{preview}</summary>
            <article>
              <Link href={detail("filter", item.id)} prefetch={false}>Open in library →</Link>
              {item.url && <a href={item.url} target="_blank" rel="noopener noreferrer">{item.url} ↗</a>}
              {expanded.split(",").includes(hit.id) && <ReadSource item={item}>{full=><>
              {full.summary && <section className="digest"><h3>{full.summaryManual?"Your summary":"AI summary"}</h3>{full.summary}</section>}
              {full.text || hit.excerpt}</>}</ReadSource>}
            </article>
          </details> : <div className="previewOnly"><div>{heading}</div>{preview}</div>}
        </li>;
      })}
    </ol>
  </section>;
}
