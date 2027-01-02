"use client";

import type {Round} from "./flash-deck";
import type {Run} from "@second-brain/shared/src/quiz.mjs";
import type {Passage} from "@second-brain/shared/src/study.mjs";
import { lazy,Suspense,useMemo,useRef,useEffect,useSyncExternalStore, useState, type ReactNode } from "react";
import Link from "next/link";
import { ReadSource } from "./source-content";
import { Icon } from "./art";
import { VideoReader } from "./video-reader";
import { Divider,useConnections } from "./panes";
import {Thread} from "./signature";
import {Paged} from "./paging";
import {FILE_ROWS} from "./windowed";
import { Sky } from "./sky";
import type { library } from "./session";

const StudyGuide=lazy(()=>import("./study-guide"));

type Items = Extract<Awaited<ReturnType<typeof library>>, {state:"ready"}>["items"];
type Item = Items[number];
const groups: Record<string,string> = { text:"Notes", article:"Articles", audio:"Audio", video:"Videos", image:"Images", pdf:"PDFs" };
const date = new Intl.DateTimeFormat("en-GB", {day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});

function subscribe(listener:()=>void){
  const screen=window.matchMedia("(max-width:760px)");
  screen.addEventListener("change",listener);
  return ()=>screen.removeEventListener("change",listener);
}
export function FileTree({matches,selected,select,rename,visible=true,order=""}:{visible?:boolean;order?:string;matches:Items;selected?:string;select:(id:string)=>void;rename:(item:Item)=>ReactNode}){
  const [closed,setClosed]=useState<string[]>([]);
  if(!visible)return null;
  if(!matches.length)return <p className="noFiles">No files here.</p>;
  const groupsByType=new Map<string,Items>();
  for(const item of matches){
    const rows=groupsByType.get(item.type);
    if(rows)rows.push(item);
    else groupsByType.set(item.type,[item]);
  }
  return (
      <div className="tree" onKeyDown={event=>{
        const target=event.target;
        if(!(target instanceof HTMLButtonElement)||event.altKey||event.metaKey||event.ctrlKey||event.shiftKey)return;
        if(!target.matches(".file,.folder")||!["ArrowUp","ArrowDown","Home","End","ArrowRight","ArrowLeft"].includes(event.key))return;
        const rows=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>(".folder,.file"));
        const i=rows.indexOf(target);
        if(i<0)return;
        const folder=target.matches(".folder");
        event.preventDefault();
        if(event.key==="ArrowLeft"){
          if(!folder)target.closest("section")?.querySelector<HTMLButtonElement>(".folder")?.focus();
          else if(target.getAttribute("aria-expanded")==="true")target.click();
          return;
        }
        if(event.key==="ArrowRight"){
          if(!folder)target.closest(".fileLine")?.querySelector<HTMLButtonElement>(".rowDots")?.focus();
          else if(target.getAttribute("aria-expanded")==="false")target.click();
          else rows[i+1]?.focus();
          return;
        }
        const next=event.key==="Home"?0:event.key==="End"?rows.length-1:event.key==="ArrowUp"?i-1:i+1;
        rows[next]?.focus();
      }}>
        {Array.from(groupsByType,([type,group])=>{
          const folded = closed.includes(type);
          return <section key={type} data-type={type}>
            <button className="folder" aria-expanded={!folded} onClick={() =>
              setClosed(folded ? closed.filter(key => key !== type) : [...closed,type])}>
              <Icon name="chevron"/><Icon name="folder"/>{groups[type] || type}<span>{group.length}</span>
            </button>
            {!folded && <Paged key={order} items={group} size={FILE_ROWS} label={groups[type]||type} selected={selected}>
             {(item,rowId) => <div id={rowId} className="fileLine" key={item.id}><button className="file" title={item.title} data-collect-id={item.id} data-collect-type={item.type}
              aria-current={selected === item.id} onClick={() => select(item.id)}>
              <Icon name={item.type}/><span>{item.title}</span>
              {item.status !== "ready" && <em data-status={item.status}>{item.status}</em>}
            </button>{rename(item)}</div>}
            </Paged>}
          </section>;
        })}
      </div>
  );
}
export function Explorer({ art, selected, select, reading, back, items, matches, rename, chooseTag, openComposer, openType }: {
  art:string;
  selected: string;
  select: (id: string) => void;
  reading: boolean;
  back: () => void;
  items: Items;
  matches: Items;
  rename: (item: Item) => ReactNode;
  chooseTag: (tag: string) => void;
  openComposer: () => void;
  openType: () => void;
}) {
  const compact=useSyncExternalStore(subscribe,()=>window.matchMedia("(max-width:760px)").matches,()=>false);
  const {links,toggleLinks}=useConnections();
  const [focus, setFocus] = useState(false);
  const current = reading ? items.find(item => item.id === selected) : matches.find(item => item.id === selected) ?? matches[0];


  function open(item: Item) {
    select(item.id);
  }

  function filter(tag: string) {
    chooseTag(tag);
    setFocus(false);
  }

  return <div className="desk" data-reading={reading && !!current} data-focus={focus && !!current && (!compact || reading)}
    onKeyDown={event => { if (event.key === "Escape"&&!document.querySelector("dialog[open]")) setFocus(false); }}>
    {compact&&!reading ? <div className="mobileLibrary">
      {art!=="plain"&&<div className="mobileVista">{art==="mountains"?<Sky/>:<Thread/>}</div>}
      <h1>Library</h1>
      <p>{matches.length} {matches.length===1?"file":"files"}{matches.length===items.length?" saved":" matching your filters"}</p>
      <button className="primary" onClick={back}><Icon name="folder"/>Browse files</button>
      {current&&<button className="resumeFile" onClick={()=>open(current)}>
        <Icon name={current.type}/><span><small>{selected===current.id?"Continue reading":"Open file"}</small>{current.title}</span><Icon name="chevron"/></button>}
      <button className="outline" onClick={openComposer}><Icon name="plus"/>Add to Library</button>
    </div> : current ? <section className="paper" tabIndex={-1} key={current.id} aria-label="Reading pane">
      <div className="spread" data-links={links}>
        <div className="pageBody" data-kind={current.type}>
          <div className="cover" data-art={art}>
            {art==="mountains"?<Sky/>:art==="thread"?<Thread/>:null}
            <div className="tabline">
              <button className="back" onClick={() => { back(); setFocus(false); }}><Icon name="folder"/> Files</button>
              <div className="path" data-collect-id={current.id} data-collect-type={current.type} data-collect-title={current.title} title="Drag to Collections"><Icon name={current.type}/>{groups[current.type] || current.type}</div>
              <div className="coverTools">
                <button className="icon typeButton" title="Reading settings" aria-label="Reading settings" onClick={openType}>Aa</button>
                {rename(current)}<button className="icon" aria-pressed={focus} title={focus ? "Exit focus mode" : "Focus mode"}
                aria-label="Focus mode" onClick={() => setFocus(!focus)}><Icon name={focus ? "shrink" : "expand"}/></button></div>
            </div>
          </div>
          <ReadSource key={current.id+current.status} item={current}>{full=>
            <DocumentBody item={full} filter={filter}/>}</ReadSource>
        </div>
        {links?<><Divider pane="links"/>
          <Connections actions={rename} current={current} items={matches} open={open} filter={filter} close={toggleLinks}/>
        </>:<button className="outline reopenLinks" onClick={toggleLinks}><Icon name="rightPane"/>Show connections</button>}
      </div>
    </section> : <div className="blank">
      <div className="cover"><Thread/></div>
      <h2>{items.length ? "No matching files" : "Your library starts here"}</h2>
      {items.length ? <button className="outline" onClick={back}>Open file filters</button> :
        <button className="create" onClick={openComposer}><Icon name="plus"/>Save your first item</button>}
    </div>}
  </div>;
}

function countWords(text:string) {
  let count=0;
  const word=/\S+/gu;
  while(word.test(text))count++;
  return count;
}

function DocumentBody({item,filter}:{item: Item; filter:(tag:string)=>void}) {
  const [copied,setCopied] = useState("");
  const [studying,study]=useState<"chapters"|"quiz"|"cards"|null>(null);
  const [round,review]=useState<Round>();
  const [quiz,saveQuiz]=useState<Run>();
  const quizLabel=!quiz?"Take quiz":quiz.index===quiz.questions.length?"Quiz results":"Resume quiz";

  const [target,setTarget]=useState<Passage>();
  const highlight=useRef<HTMLElement>(null);
  const seek=useRef<((index:number)=>void)|null>(null);
  useEffect(()=>{
    if(studying||!target)return;
    if(target.cue!==undefined)seek.current?.(target.cue);
    else {
      highlight.current?.focus({preventScroll:true});
      highlight.current?.scrollIntoView({block:"center"});
    }
  },[target,studying]);
  function openSource(row:Passage){
    const source=row.cue===undefined?item.text:item.cues[row.cue]?.text;
    if(!source||source.slice(row.start,row.end)!==row.text)return false;
    if(row.cue!==undefined&&item.cues[row.cue]?.start!==row.seconds)return false;
    setTarget(row);
    return true;
  }
  const words = countWords(item.text);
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
    <h2 dir="auto" title={item.title} data-collect-id={item.id} data-collect-type={item.type}>{heading}</h2>
    <div className="stamp">
      <time dateTime={item.date}><Icon name="calendar"/>{Number.isFinite(timestamp) ? date.format(timestamp) : item.date}</time>
      {!!words && <span><Icon name="timer"/>{Math.ceil(words/220)} min read</span>}
      <div className="actions">
        {item.text && <button className="icon" title="Copy original text" aria-label="Copy original text" onClick={copy}>
          <Icon name={copied === "Copied" ? "check" : "copy"}/>
        </button>}
      </div>
    </div>
    <div role="status" className="notice">{copied}</div>
    {item.status==="ready"&&(item.text.trim()||item.cues.length>0)&&
      <div className="studyActions">
       <button className="studyTrigger" onClick={()=>{setTarget(undefined);study("chapters")}}><Icon name="text"/>Study this source <Icon name="arrow"/></button>
       <button className="studyTrigger quizTrigger" onClick={()=>study("quiz")}><Icon name="school"/>{quizLabel}</button>
       <button className="studyTrigger flashTrigger" onClick={()=>study("cards")}><Icon name="collections"/>Flashcards</button>
      </div>}
    {studying&&<Suspense fallback={<p role="status">Opening study guide…</p>}>
      <StudyGuide round={round} review={review} initial={studying} quiz={quiz} saveQuiz={saveQuiz} text={item.text} cues={item.type==="video"?item.cues:[]} id={item.id} title={item.title} openSource={openSource} close={()=>study(null)}/>
    </Suspense>}
    {item.tags.length > 0 && <div className="topics">{item.tags.map(tag =>
      <button key={tag} onClick={() => filter(tag)}>#{tag}</button>)}</div>}
    {item.url && <a href={item.url} target="_blank" rel="noopener noreferrer">{item.url} ↗</a>}
    {item.type === "video" && item.status === "ready" && item.cues.length ?
      <VideoReader seekRef={seek} id={item.id} cues={item.cues} title={item.title}/> :
      item.type === "video" && item.status === "failed" ?
      <p>Video processing failed. Check the audio track, two-minute limit and worker logs.</p> :
      <div className="sourceText" dir="auto">{target&&target.cue===undefined?<>{item.text.slice(0,target.start)}<mark className="studyMark" tabIndex={-1} ref={highlight}>{target.text}</mark>{item.text.slice(target.end)}</>:item.text || (item.status === "processing" ?
      "Processing this item…" : "No extracted text available.")}</div>}
    <button className="metaOpen" onClick={()=>window.dispatchEvent(new CustomEvent("sb-edit-metadata",{detail:{id:item.id,title:item.title}}))}>
      <Icon name="edit"/>Edit summary &amp; tags</button>
    {item.summary && <details className="insight" open>
      <summary><Icon name="sparkle"/>{item.summaryManual?"Your summary":"AI summary"}<Icon name="down"/></summary>
      <div dir="auto">{item.summary}</div>
    </details>}
  </article>;
}

// Solid spokes represent other files. Hollow endpoints are actual tags on this source.
// The citation map remains a separate view.
function Connections({ current, items, open, filter, actions, close }: {
  close:()=>void;
  actions: (item:Item)=>ReactNode;
  current: Item; items: Items; open:(item: Item) => void; filter:(tag:string)=>void;
}) {
  const [hover,setHover] = useState("");
  const peers=useMemo(()=>{
    const keys = new Set(current.tags.map(tag => tag.toLowerCase()));
    if(!keys.size)return [];
    const best:{item:Item;shared:string[]}[]=[];
    for(const item of items){
      if(item.id===current.id)continue;
      const shared=item.tags.filter(tag=>keys.has(tag.toLowerCase()));
      if(!shared.length||(best.length===8&&shared.length<=best[7].shared.length))continue;
      const i=best.findIndex(row=>shared.length>row.shared.length);
      best.splice(i<0?best.length:i,0,{item,shared});
      if(best.length>8)best.pop();
    }
    return best;
  },[current,items]);
  const points = [
    ...peers.map(({item}) => ({id:item.id,label:item.title,tag:false,type:item.type,go:()=>open(item)})),
    ...current.tags.slice(0,10-peers.length).map(tag=>({id:"#"+tag,label:"#"+tag,tag:true,type:"tag",go:()=>filter(tag)}))
  ];
  const nodes = points.map((row,i) => {
    const angle = 2 * Math.PI * i / points.length - .85;
    const radius = i % 2 ? 78 : 59;
    return {...row, x:110+radius*Math.cos(angle), y:96+radius*Math.sin(angle)};
  });
  const active = nodes.find(node=>node.id===hover);
  return <aside className="connections" id="pane-links">
    <h3><Icon name="map"/>Connections<Link prefetch={false} className="icon" href="/brain-map" aria-label="Open Brain map" title="Open Brain map"><Icon name="arrow"/></Link>
      <button type="button" className="icon" aria-label="Close connections" title="Close connections" onClick={close}><Icon name="close"/></button>
    </h3>
    {nodes.length > 0 && <div className="web">
      <svg viewBox="0 0 220 192" aria-hidden="true">
        {[41,79].map(r=><circle key={r} cx="110" cy="96" r={r}/>)}
        {nodes.map(({id,x,y,tag}) => <line key={id} data-active={hover===id} strokeDasharray={tag?"3 4":undefined}
          x1="110" y1="96" x2={x} y2={y}/>)}
      </svg>
      <div className="core"><Icon name={current.type}/></div>
      {nodes.map(node => <button key={node.id} title={node.label} aria-label={(node.tag?"Filter by ":"Read ")+node.label}
        data-type={node.type} data-tag={node.tag} data-active={node.id===hover} onPointerEnter={()=>setHover(node.id)}
        onPointerLeave={()=>setHover("")} onFocus={()=>setHover(node.id)} onBlur={()=>setHover("")}
        onClick={node.go} style={{left:node.x/2.2+"%",top:node.y/1.92+"%"}}>{node.tag?"#":<Icon name={node.type}/>}</button>)}
    </div>}
    <div className="legend">{active ? active.label : !nodes.length ? "No tags on this file" :
      <>{peers.length > 0 && <span>File</span>}<span>Tag</span></>}</div>
    <h4>Related files <span>{peers.length}</span></h4>
    {!peers.length && <p>No other files in this view share a tag.</p>}
    {peers.map(({item,shared}) => <div className="fileLine" key={item.id}><button className="peer" data-collect-id={item.id} data-collect-title={item.title} data-collect-type={item.type} onClick={() => open(item)}
      onPointerEnter={()=>setHover(item.id)} onPointerLeave={()=>setHover("")} data-active={hover===item.id} data-type={item.type}>
      <Icon name={item.type}/><span>{item.title}<small>{shared.map(tag=>"#"+tag).join("  ")}</small></span>
    </button>{actions(item)}</div>)}
  </aside>;
}
