"use client";
import {Panel} from "./panel";
import {useEffect,useState,useRef,useContext} from "react";
import type {Guide,Passage,Explanation} from "@second-brain/shared/src/study.mjs";
import {Scope} from "./source-content";
import {Icon} from "./art";

type Snapshot=Guide & {revision:string;ai:boolean;sample?:boolean};
type Lesson={lesson:Explanation;index:number;revision:string};
type Selection={page:number;query:string;revision?:string};
type Outcome<T>={data?:T;error?:string;busy:boolean};
function anchor(p:Passage){
  if(p.seconds!==undefined)return Math.floor(p.seconds/60)+":"+String(Math.floor(p.seconds%60)).padStart(2,"0");
  return "¶ "+p.paragraph;
}
function useStudy<T>(body:string):Outcome<T>&{retry:()=>void}{
  const workspace=useContext(Scope);
  const [attempt,retry]=useState(0);
  const [result,set]=useState<Outcome<T>&{key:string}>();
  const key=workspace+"|"+attempt+"|"+body;
  useEffect(()=>{
    if(!body)return;
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),72000);
    let live=true;
    async function load(){
      try{
        const response=await fetch("/study",{method:"POST",cache:"no-store",signal:controller.signal,
          headers:{"Content-Type":"application/json","X-Workspace":workspace},body});
        if(!response.ok){
          const messages:Record<number,string>={
            401:"Your session changed. Reload the library.",403:"Local AI is disabled.",
            404:"This item is no longer available.",409:"The source changed. Refresh your library.",
            422:"No text was extracted from this source.",429:"Local AI is busy. Try again shortly.",
          };
          if(live)set({key,busy:false,error:messages[response.status]??"Could not load this result. Try again."});
          return;
        }
        const data=await response.json();
        if(live)set({key,data,busy:false});
      }catch{if(live)set({key,busy:false,error:"Connection interrupted. Try again."});}
      finally{clearTimeout(timer);}
    }
    void load();
    return ()=>{live=false;clearTimeout(timer);controller.abort();};
  },[body,workspace,key]);
  return {...(result?.key===key?result:{busy:!!body}),retry:()=>retry(i=>i+1)};
}

function TeachingNote({id,row,guide}:{id:string;row:Passage;guide:Snapshot}){
  const {busy,error,data,retry}=useStudy<Lesson>(JSON.stringify({action:"explain",id,index:row.index,revision:guide.revision}));
  if(busy)return <p role="status">Reading this passage with local AI…</p>;
  if(error||!data||data.index!==row.index||data.revision!==guide.revision||!row.text.includes(data.lesson.quote)){
    return <p role="alert">{error||"Could not verify the quotation."} <button onClick={retry}>Retry</button></p>;
  }
  const lesson=data.lesson;
  return <section className="lesson" aria-label="Explanation">
    <small>{guide.sample?"Sample explanation":"Local AI · Check against the source"}</small>
    <h4 dir="auto">{lesson.concept}</h4>
    <p dir="auto">{lesson.explanation}</p>
    {lesson.example&&<><strong>Illustrative example</strong><p dir="auto">{lesson.example}</p></>}
    <strong>Quoted from your source</strong>
    <blockquote dir="auto">{lesson.quote}</blockquote>
  </section>;
}

export default function StudyGuide({id,title,openSource,close}:{
  id:string;title:string;openSource:(row:Passage)=>boolean;close:()=>void;
}){
  const dialog=useRef<HTMLDialogElement>(null);
  const body=useRef<HTMLDivElement>(null);
  const [search,setSearch]=useState("");
  const [selection,select]=useState<Selection>({page:0,query:""});
  const [explain,setExplain]=useState<number>();
  const [changed,setChanged]=useState(false);
  const {data:guide,busy,error,retry}=useStudy<Snapshot>(JSON.stringify({id,action:"guide",...selection}));
  useEffect(()=>{
    const node=dialog.current!;
    node.showModal();
    return ()=>{node.close()};
  },[]);
  function move(page:number,query=selection.query){
    setExplain(undefined);
    select({page,query,revision:guide?.revision??selection.revision});
    body.current?.scrollTo(0,0);
  }
  function jump(row:Passage){
    if(openSource(row))dialog.current?.close();
    else setChanged(true);
  }
  return <Panel className="studyGuide" ref={dialog} aria-label="Study guide"
    onClose={e=>{if(!e.currentTarget.open)close()}}>
    <header>
      <div><small>Study guide · One source</small><h2 dir="auto">{title}</h2></div>
      <button className="icon" aria-label="Close study guide" onClick={()=>dialog.current?.close()}><Icon name="close"/></button>
    </header>
    <form onSubmit={e=>{e.preventDefault();move(0,search.trim())}}>
      <input type="search" value={search} maxLength={140} aria-label="Find a passage" placeholder="Find in this source"
        onChange={e=>setSearch(e.target.value)}/>
      <button className="outline" disabled={busy}>Find</button>
      {selection.query&&<button type="button" onClick={()=>{setSearch("");move(0,"")}}>Clear</button>}
    </form>
    {changed&&<p role="alert">This passage no longer matches the open item. Refresh the library.</p>}
    <div className="studyBody" ref={body}>
      {busy&&<p role="status">Finding passages…</p>}
      {error&&<p role="alert">{error} <button onClick={retry}>Retry</button></p>}
      {guide&&<>
        {guide.overview.length>0&&<section className="studyIntro">
          <h3>At a glance</h3><small>Selected lines from your source</small>
          {guide.overview.map(row=><button key={row.index} onClick={()=>jump(row)}>
            <b>{anchor(row)}</b><span dir="auto">{row.lead}{row.lead.length<row.text.length&&!/[.!?।。！？]$/u.test(row.lead)?"…":""}</span>
          </button>)}
        </section>}
        <h3>{selection.query?"Matches":"Source passages"} · {guide.matched}</h3>
        {guide.ai?<p className="studyHint">{guide.sample?"Offline preview with sample explanations.":"Explain sends only the passage you choose to local Qwen."}</p>:
          <p className="studyHint">Reading locally. AI explanations are disabled.</p>}
        {!guide.matched&&<p>No matching passages. Try a shorter phrase.</p>}
        {guide.passages.map(row=><section className="studyRow" key={row.index}>
          <small>{row.kind==="Definition"?"Possible definition":row.kind} · {row.index+1}</small>
          <p dir="auto">{row.text}</p>
          <div>
            <button className="sourceJump" onClick={()=>jump(row)}>{row.cue!==undefined?"Go to":"Open"} {anchor(row)} <Icon name="arrow"/></button>
            {guide.ai&&<button aria-expanded={explain===row.index} onClick={()=>setExplain(explain===row.index?undefined:row.index)}>
              <Icon name="sparkle"/>{explain===row.index?"Hide":"Explain"}</button>}
          </div>
          {explain===row.index&&<TeachingNote id={id} row={row} guide={guide}/>}
        </section>)}
      </>}
    </div>
    {guide&&guide.pages>1&&<footer>
      <button disabled={!guide.page} onClick={()=>move(guide.page-1)}>← Previous</button>
      <span>{guide.page+1} / {guide.pages}</span>
      <button disabled={guide.page>=guide.pages-1} onClick={()=>move(guide.page+1)}>Next →</button>
    </footer>}
  </Panel>;
}
