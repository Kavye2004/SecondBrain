"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "./art";
import { Sky } from "./sky";
import type { library } from "./session";

type Items = Extract<Awaited<ReturnType<typeof library>>, {state:"ready"}>["items"];
type Item = Items[number];
const groups: Record<string,string> = { text:"Notes", article:"Articles", audio:"Audio", image:"Images", pdf:"PDFs" };
const date = new Intl.DateTimeFormat("en-GB", {day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});

export function Explorer({ selected, select, reading, setReading, items, matches, controls, layouts, rename, chooseTag, openComposer }: {
  selected: string;
  select: (id: string) => void;
  reading: boolean;
  setReading: (value: boolean) => void;
  items: Items;
  matches: Items;
  controls: ReactNode;
  layouts: ReactNode;
  rename: (item: Item) => ReactNode;
  chooseTag: (tag: string) => void;
  openComposer: () => void;
}) {
  const [focus, setFocus] = useState(false);
  const current = matches.find(item => item.id === selected) ?? matches[0];
  const [closed, setClosed] = useState<string[]>([]);

  function open(item: Item) {
    setClosed(previous => previous.filter(type => type !== item.type));
    select(item.id);
    setReading(true);
  }

  function filter(tag: string) {
    chooseTag(tag);
    setReading(false);
    setFocus(false);
  }

  return <div className="desk" data-reading={reading && !!current} data-focus={focus && !!current}
    onKeyDown={event => { if (event.key === "Escape") setFocus(false); }}>
    <section className="files" aria-label="File explorer">
      <div className="filesHead"><h1>Files <span>{matches.length}</span></h1>{layouts}</div>
      {controls}
      <div className="tree">
        {Array.from(new Set(matches.map(item => item.type))).map(type => {
          const group = matches.filter(item => item.type === type);
          const folded = closed.includes(type);
          return <section key={type} data-type={type}>
            <button className="folder" aria-expanded={!folded} onClick={() =>
              setClosed(folded ? closed.filter(key => key !== type) : [...closed,type])}>
              <Icon name="chevron"/><Icon name="folder"/>{groups[type] || type}<span>{group.length}</span>
            </button>
            {!folded && group.map(item => <button key={item.id} className="file" title={item.title}
              aria-current={current?.id === item.id} onClick={() => open(item)}>
              <Icon name={item.type}/><span>{item.title}</span>
              {item.status !== "ready" && <em data-status={item.status}>{item.status}</em>}
            </button>)}
          </section>;
        })}
      </div>
    </section>
    {current ? <section className="paper" key={current.id} aria-label="Reading pane">
      <div className="spread">
        <div className="pageBody">
          <div className="cover">
            <Sky/>
            <div className="tabline">
              <button className="back" onClick={() => { setReading(false); setFocus(false); }}>‹ Files</button>
              <div className="path"><Icon name={current.type}/>{groups[current.type] || current.type}</div>
              <button className="icon" aria-pressed={focus} title={focus ? "Exit focus mode" : "Focus mode"}
                aria-label="Focus mode" onClick={() => setFocus(!focus)}><Icon name={focus ? "shrink" : "expand"}/></button>
            </div>
          </div>
          <DocumentBody item={current} filter={filter} rename={rename(current)}/>
        </div>
        <Connections current={current} items={matches} open={open} filter={filter}/>
      </div>
    </section> : <div className="blank">
      <div className="cover"><Sky/></div>
      <h2>{items.length ? "No matching files" : "Your library starts here"}</h2>
      {items.length ? <p>Try another word or clear the filters.</p> :
        <button className="create" onClick={openComposer}><Icon name="plus"/>Save your first item</button>}
    </div>}
  </div>;
}

function DocumentBody({item,filter,rename}:{item: Item; filter:(tag:string)=>void; rename:ReactNode}) {
  const [copied,setCopied] = useState("");
  const words = item.text.match(/\S+/gu)?.length ?? 0;
  const timestamp = Date.parse(item.date);
  const untitled = !item.customTitle && item.type === "text" && item.text.startsWith(item.title) && item.title.length > 72;
  const heading = untitled ? item.title.slice(0,72).replace(/\s+\S*$/, "") + "…" : item.title;
  async function copy() {
    try {
      await navigator.clipboard.writeText(item.text);
      setCopied("Copied");
    } catch {
      setCopied("Select the text to copy manually.");
    }
  }
  return <article>
    <h2 dir="auto" title={item.title}>{heading}</h2>
    <div className="stamp">
      <time dateTime={item.date}><Icon name="calendar"/>{Number.isFinite(timestamp) ? date.format(timestamp) : item.date}</time>
      {!!words && <span><Icon name="timer"/>{Math.ceil(words/220)} min read</span>}
      <div className="actions">
        {rename}
        {item.text && <button className="icon" title="Copy original text" aria-label="Copy original text" onClick={copy}>
          <Icon name={copied === "Copied" ? "check" : "copy"}/>
        </button>}
      </div>
    </div>
    <div role="status" className="notice">{copied}</div>
    {item.tags.length > 0 && <div className="topics">{item.tags.map(tag =>
      <button key={tag} onClick={() => filter(tag)}>#{tag}</button>)}</div>}
    {item.url && <a href={item.url} target="_blank" rel="noopener noreferrer">{item.url} ↗</a>}
    <div className="sourceText" dir="auto">{item.text || (item.status === "processing" ?
      "Processing this item…" : "No extracted text available.")}</div>
    {item.summary && <details className="insight" open>
      <summary><Icon name="sparkle"/>AI summary<Icon name="down"/></summary>
      <div dir="auto">{item.summary}</div>
    </details>}
  </article>;
}

// Solid spokes represent other files. Hollow endpoints are actual tags on this source.
// The citation map remains a separate view.
function Connections({ current, items, open, filter }: {
  current: Item; items: Items; open:(item: Item) => void; filter:(tag:string)=>void;
}) {
  const [hover,setHover] = useState("");
  const keys = new Set(current.tags.map(tag => tag.toLowerCase()));
  const peers = items.filter(item => item.id !== current.id)
    .map(item => ({item, shared: item.tags.filter(tag => keys.has(tag.toLowerCase()))}))
    .filter(row => row.shared.length).sort((a,b) => b.shared.length - a.shared.length).slice(0,8);
  const points = [
    ...peers.map(({item}) => ({id:item.id,label:item.title,tag:false,go:()=>open(item)})),
    ...current.tags.slice(0,10-peers.length).map(tag=>({id:"#"+tag,label:"#"+tag,tag:true,go:()=>filter(tag)}))
  ];
  const nodes = points.map((row,i) => {
    const angle = 2 * Math.PI * i / points.length - .85;
    const radius = i % 2 ? 76 : 61;
    return {...row, x:110+radius*Math.cos(angle), y:96+radius*Math.sin(angle)};
  });
  const active = nodes.find(node=>node.id===hover);
  return <aside className="connections">
    <h3><Icon name="map"/>Connections</h3>
    {nodes.length > 0 && <div className="web">
      <svg viewBox="0 0 220 192" aria-hidden="true">
        {[41,79].map(r=><circle key={r} cx="110" cy="96" r={r}/>)}
        {nodes.map(({id,x,y,tag}) => <line key={id} data-active={hover===id} strokeDasharray={tag?"3 4":undefined}
          x1="110" y1="96" x2={x} y2={y}/>)}
      </svg>
      <div className="core"><Icon name={current.type}/></div>
      {nodes.map(node => <button key={node.id} title={node.label} aria-label={(node.tag?"Filter by ":"Read ")+node.label}
        data-tag={node.tag} data-active={node.id===hover} onPointerEnter={()=>setHover(node.id)}
        onPointerLeave={()=>setHover("")} onFocus={()=>setHover(node.id)} onBlur={()=>setHover("")}
        onClick={node.go} style={{left:node.x/2.2+"%",top:node.y/1.92+"%"}}/>)}
    </div>}
    <div className="legend">{active ? active.label : !nodes.length ? "No tags on this file" :
      <>{peers.length > 0 && <span>File</span>}<span>Tag</span></>}</div>
    <h4>Related files <span>{peers.length}</span></h4>
    {!peers.length && <p>No other files in this view share a tag.</p>}
    {peers.map(({item,shared}) => <button key={item.id} className="peer" onClick={() => open(item)}
      onPointerEnter={()=>setHover(item.id)} onPointerLeave={()=>setHover("")} data-active={hover===item.id} data-type={item.type}>
      <Icon name={item.type}/><span>{item.title}<small>{shared.map(tag=>"#"+tag).join("  ")}</small></span>
    </button>)}
  </aside>;
}
