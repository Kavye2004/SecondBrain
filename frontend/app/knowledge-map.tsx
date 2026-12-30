"use client";
import {Panel} from "./panel";

import { MapPanes } from "./panes";
import { SourceDisclosure } from "./source-content";
import { Icon } from "./art";
import { StarMap } from "./star-map";
import { neighborhood } from "./constellation";
import Link from "next/link";
import { detail } from "./routes";

import { useEffect, useMemo, useState, useRef, useSyncExternalStore } from "react";
import type {GraphChat} from "./graph";
import type {Relations} from "@second-brain/shared/src/relations.mjs";
import {buildLayers, strongest, type Layer} from "./relationships";
import {RelatedList, Groups} from "./relation-panel";
import type { chat as sendChat, library } from "./session";

type Items = Extract<Awaited<ReturnType<typeof library>>, { state: "ready" }>["items"];

export function KnowledgeMap({ chat, items, open, scope }: {
  scope:string;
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
    chat({ kind: "graph", offset: page.offset },scope).then(data => {
      if (!active) return;
      if ("graph" in data) {
        setRows(previous => Array.from(new Map([...(page.offset ? previous : []), ...data.graph]
          .map(row => [row.id, row])).values()));
        setMore(data.graph.length === 50);
      } else setError("error" in data ? data.error : "Map unavailable.");
    }).catch(() => { if (active) setError("Could not load the map."); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [chat, page, scope]);

  function load(offset: number) {
    setWarning(false);
    setBusy(true);
    setError("");
    setPage({ offset });
    if (!offset) {
      setRelations(null);
      setIssue("");
      refreshRelations(n=>n+1);
    }
  }
  function choose(key: string) {
    setSelection(key);
    setWarning(false);
  }

  const [layer,setLayer]=useState<Layer>("All");
  const [threshold,setThreshold]=useState(.75);
  const [hidden,setHidden]=useState<Set<string>>(()=>new Set());
  const [relations,setRelations]=useState<Relations|null>(null);
  const [issue,setIssue]=useState("");
  const [revision,refreshRelations]=useState(0);
  useEffect(()=>{
    let active=true;
    chat({kind:"related"},scope).then(data=>{
      if (!active) return;
      if ("related" in data) setRelations(data.related);
      else setIssue("error" in data?data.error:"Related sources unavailable.");
    }).catch(()=>{if(active) setIssue("Related sources unavailable.");});
    return ()=>{active=false;};
  },[chat,scope,revision]);
  const currentLayer=relations?layer:"Citations";
  const data=useMemo(()=>buildLayers(rows,items,relations?.links??[],currentLayer,threshold,hidden),
    [rows,items,relations,currentLayer,threshold,hidden]);
  const {graph,groups,links}=data;
  const types=useMemo(()=>new Map<string,string>([
    ...items.map(v=>["Source"+v.id,v.type] as const),
    ...rows.map(v=>["Chat"+v.id,"chat"] as const),
  ]),[rows,items]);
  const all=Array.from(graph.values());
  const [filter,setFilter]=useState("all");
  const [focus,setFocus]=useState(false);
  const [mode,setMode]=useState<"2D"|"3D"|null>(null);
  const compact=useSyncExternalStore(subscribe,small,()=>false);
  const flat=mode ? mode==="2D" : compact;
  const [expanded,setExpanded]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const windowLayer=dialog.current;
    if (!windowLayer || !expanded) return;
    windowLayer.showModal();
    return ()=>windowLayer.close();
  },[expanded]);
  const term=query.trim().toLowerCase();
  const matches=all.filter(v=>(filter==="all"||types.get(v.key)===filter)&&v.title.toLowerCase().includes(term));
  const highlight=term||filter!=="all" ? new Set(matches.map(v=>v.key)) : null;
  const primary=strongest(graph,currentLayer);
  const center=graph.get(selection)??primary;
  const source=center?.kind==="Source" && items.find(item=>item.id===center.id);
  const edges=[...(center?.edges??[])].sort((a,b)=>b[1]-a[1]);
  const defaultKey=String(primary?.key??"");
  const overview=useMemo(()=>neighborhood(graph,defaultKey,false,false),[graph,defaultKey]);
  const anchor=String((flat||focus||!overview.includes(center)?center?.key:defaultKey)??"");
  const nodes=useMemo(()=>anchor===defaultKey&&!flat&&!focus?overview:neighborhood(graph,anchor,focus,flat),
    [anchor,defaultKey,flat,focus,overview,graph]);
  const count=rows.reduce((n,row)=>n+row.links.filter(l=>types.has("Source"+l.item_id)).length,0);
  const controls=<div className="atlasActions">
    <div className="switcher">{(["3D","2D"] as const).map(value=>
      <button key={value} aria-pressed={flat===(value==="2D")} onClick={()=>setMode(value)}>{value}</button>)}</div>
    <button className="outline" disabled={flat} title="Show only the selected node and its direct links" aria-pressed={focus||flat} onClick={()=>setFocus(!focus)}>Focus</button>
    <button className="icon" aria-label="Refresh map" title="Refresh map" disabled={busy} onClick={()=>load(0)}><Icon name="refresh"/></button>
    <button className="icon" aria-label={expanded?"Exit full screen":"Full screen"} title={expanded?"Exit full screen":"Full screen"}
      onClick={()=>setExpanded(!expanded)}><Icon name={expanded?"close":"expand"}/></button>
  </div>;
  const content=<div className="atlas">
    <div className="brainHead">
      <div><h1>Brain map</h1>
        <div role="status">{busy?"Loading connections…":count+" citation links · "+rows.length+" chats loaded"}</div>
      </div>
      {controls}
    </div>
    <div className="layerBar">
      <div className="switcher" role="group" aria-label="Map layers">
        {(["All","Citations","Related"] as const).map(value=><button key={value}
          aria-pressed={value===currentLayer} disabled={!relations&&value!=="Citations"}
          onClick={()=>{setLayer(value);setWarning(false);setFilter("all");setQuery("");}}>{value}</button>)}
      </div>
      {issue?<span role="status">{issue} <button onClick={()=>load(0)}>Retry</button></span>:
        !relations?<span>Checking indexed sources…</span>:currentLayer!=="Citations"&&<>
        <select aria-label="Minimum similarity" value={threshold} onChange={e=>setThreshold(Number(e.target.value))}>
          <option value="0.65">Broad · 0.65</option><option value="0.75">Balanced · 0.75</option><option value="0.85">Strict · 0.85</option>
        </select>
        <span>{links.length} suggestions · {relations.limited?"Latest ":""}{relations.indexed} indexed</span>
        {!!hidden.size&&<button onClick={()=>setHidden(new Set())}>Restore hidden ({hidden.size})</button>}
      </>}
    </div>
    {error && <p role="alert">{error} <button disabled={busy} onClick={()=>load(page.offset)}>Retry</button></p>}
    {center ? <MapPanes>
      <div className="skyPanel">
        <div className="legend"><span>Chat</span><span>Source</span><em>{nodes.length} of {all.length} nodes</em></div>
        <StarMap key={anchor+flat+focus} nodes={nodes} flat={flat} selected={center.key}
          choose={choose} types={types} matches={highlight}/>
        <footer className="edgeLegend">
          {currentLayer!=="Related"&&<span>Recorded citation</span>}
          {currentLayer!=="Citations"&&<span className="suggested">Suggested similarity</span>}
        </footer>
      </div>
      <aside id="pane-map" className="inspector" aria-label="Selected node">
        <div className="lookup">
          <input type="search" aria-label="Find a chat or source" placeholder="Find a chat or source" value={query} onChange={e=>setQuery(e.target.value)}/>
          <select aria-label="Filter by type" value={filter} onChange={e=>setFilter(e.target.value)}>
            <option value="all">All types</option>
            {Object.entries(labels).map(([k,label])=><option key={k} value={k}>{label}</option>)}
          </select>
        </div>
        <details className="records" open={!!highlight}>
          <summary>Browse nodes ({matches.length})</summary>
          {!matches.length && <p>No matching titles. Try a different type or search.</p>}
          <ul className="brainList directory">{matches.map(v=><li key={v.key}>
            <button aria-pressed={v===center} onClick={()=>choose(v.key)}>
              <small>{labels[types.get(v.key)!]}</small>{v.title}
            </button>
          </li>)}</ul>
        </details>
        {groups.length>0&&<Groups data={data} choose={choose}/>}
        <div className="selectedRecord" aria-live="polite">
          <small><Icon name={types.get(center.key)!}/>{labels[types.get(center.key)!]}</small>
          <h2 dir="auto">{center.title}</h2>
          {source ? <>
            <Link className="primary" href={detail("filter",source.id)} prefetch={false} onClick={()=>setExpanded(false)}>Open in library <Icon name="arrow"/></Link>
            <SourceDisclosure key={center.key} item={source} label="Read saved source">
              {source.url&&<a href={source.url} target="_blank" rel="noopener noreferrer">Open article ↗</a>}
              </SourceDisclosure>
          </> : <button className="primary" onClick={()=>{
            if (open(center.id)) setExpanded(false); else setWarning(true);
          }}>Open chat <Icon name="arrow"/></button>}
          {warning&&<p role="alert">Return to Chat to finish your draft, edit or pending request first.</p>}
        </div>
        {source&&currentLayer!=="Citations"&&<RelatedList node={center} graph={graph} choose={choose}
          hide={key=>setHidden(prev=>new Set(prev).add(key))}/>}
        {currentLayer!=="Related"&&<>
        <h3>{source?"Cited by":"Sources cited"} <span>{edges.length}</span></h3>
        {!edges.length && <p>No citations in the loaded conversations.</p>}
        <ul className="brainList adjacent">{edges.map(([key,n])=><li key={key}>
          <button onClick={()=>choose(key)}><Icon name={types.get(key)!}/><span>{graph.get(key)!.title}
            <em>{n} {n===1?"answer":"answers"}</em></span><Icon name="chevron"/></button>
        </li>)}</ul>
        </>}
        {more&&!error&&currentLayer!=="Related"&&<button className="outline" disabled={busy} onClick={()=>load(page.offset+50)}>Load older chats</button>}
      </aside>
    </MapPanes>:!busy&&!error&&<p>Save a source or start a chat to build your map.</p>}
  </div>;
  return <section className="brain" aria-label="Brain map">
    {expanded ? <Panel ref={dialog} className="mapDialog" aria-label="Expanded brain map"
      onCancel={()=>setExpanded(false)} onClose={e=>{if(!e.currentTarget.open)setExpanded(false)}}>{content}</Panel> : content}
  </section>;
}

const labels:Record<string,string>={chat:"Chat",text:"Note",pdf:"PDF",article:"Article",image:"Image",audio:"Audio",video:"Video"};
const narrow="(max-width: 760px)";
function small(){return window.matchMedia(narrow).matches;}
function subscribe(callback:()=>void) {
  const media=window.matchMedia(narrow);
  media.addEventListener("change",callback);
  return ()=>media.removeEventListener("change",callback);
}
