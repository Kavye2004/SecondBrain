"use client";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {Icon} from "./art";
import {Panel} from "./panel";
import {volumes,type Index,type Options,type Volume} from "@second-brain/shared/src/portable.mjs";
import type {Command} from "@second-brain/shared/src/export.mjs";

async function get(scope:string,cmd:Command,signal:AbortSignal){
 const res=await fetch("/export-data",{method:"POST",cache:"no-store",redirect:"error",
    signal:AbortSignal.any([signal,AbortSignal.timeout(65000)]),
    headers:{"Content-Type":"application/json","X-Workspace":scope},body:JSON.stringify(cmd)});
 if(res.status===401)throw Error("Your account changed. Reload SecondBrain before exporting.");
 if(res.ok&&cmd.op==="file")return {ext:res.headers.get("X-Original-Ext"),bytes:new Uint8Array(await res.arrayBuffer())};
 const data=await res.json().catch(()=>null);
 if(!res.ok||!data){
   if(data?.error==="SETUP")throw Error("Verify Supabase migration 0028 before exporting.");
   if(res.status===404&&data?.error==="MISSING"||cmd.op==="file"&&data?.error==="UNAVAILABLE")return null;
   throw Error("Export interrupted. Check your connection and try again.");
 }
 return data;
}
const message=(e:unknown)=>e instanceof Error&&e.name==="Error"?e.message:"Could not finish. Check your connection and retry.";
const size=(n:number)=>n<1048576?Math.ceil(n/1024)+" KB":(n/1048576).toFixed(1)+" MB";
const fields=[
 ["originals","Original uploads","PDFs, images, audio and videos"],
 ["vectors","Search embeddings","Item and passage vectors for reuse"],
 ["trash","Include Trash","Recoverable files and trashed projects"]
] as const;
function ExportDialog({scope,close}:{scope:string;close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 const [opts,edit]=useState<Options>({originals:true,vectors:true,trash:false});
 const [index,show]=useState<Index>();
 const [error,warn]=useState("");
 const [retry,refresh]=useState(0);
 const [busy,wait]=useState(false);
 const [progress,tick]=useState([0,0]);
 const [ready,save]=useState<(Volume&{url:string})>();
 const [clicked,download]=useState(false);
 const job=useRef<AbortController|null>(null);
 const stream=useRef<ReturnType<typeof volumes>|null>(null);
 const trash=opts.trash;
 useLayoutEffect(()=>{
   const el=ref.current!;
   el.showModal();
   return ()=>{job.current?.abort();el.close()};
 },[]);
 useEffect(()=>{
   const ctrl=new AbortController();
   get(scope,{op:"index",trash},ctrl.signal).then(data=>{
     if(data?.schema!=="secondbrain.workspace/1"||!["items","chats","projects","collections"].every(k=>Array.isArray(data[k])))throw Error("Unexpected workspace version.");
     if(!ctrl.signal.aborted)show(data);
   }).catch(e=>{if(!ctrl.signal.aborted)warn(message(e))});
   return ()=>ctrl.abort();
 },[scope,trash,retry]);
 useEffect(()=>()=>{if(ready)URL.revokeObjectURL(ready.url)},[ready]);
 function reset(){
   job.current?.abort();stream.current=null;show(undefined);save(undefined);wait(false);
   warn("");tick([0,0]);refresh(r=>r+1);
 }
 async function prepare(){
   if(busy||!index)return;
   wait(true);save(undefined);download(false);
   if(!stream.current){
     const ctrl=new AbortController();job.current=ctrl;
     stream.current=volumes(index,opts,cmd=>get(scope,cmd,ctrl.signal),(n,total)=>{
       if(!ctrl.signal.aborted)tick([n,total]);
     });
   }
   const ctrl=job.current!;
   try{
     const next=await stream.current.next();
     if(ctrl.signal.aborted||next.done)return;
     save({...next.value,url:URL.createObjectURL(next.value.file)});
     if(next.value.last)stream.current=null;
   }catch(e){if(!ctrl.signal.aborted){warn(message(e));stream.current=null}}
   finally{if(!ctrl.signal.aborted)wait(false)}
 }
 const uploads=index?.items.filter(i=>i.original)??[];
 const pending=index?.items.filter(i=>i.status==="processing").length??0;
 return createPortal(<Panel ref={ref} className="exportDialog" aria-label="Export workspace" onCancel={e=>{e.preventDefault();close()}}>
  <header><span className="binMark"><Icon name="download"/></span><h2>Export workspace</h2>
   <button className="icon" aria-label="Close export" onClick={close}><Icon name="close"/></button></header>
  {error?<><p role="alert">{error}</p><button className="exportMain" onClick={reset}>Try again</button></>:
  busy?<div className="exportStatus" role="status">
    <h3>Preparing your archive…</h3>
    <progress value={progress[0]} max={progress[1]||1}/>
    <p>{progress[0]} of {progress[1]} records · Keep this window open.</p>
    <button className="exportMinor" onClick={reset}>Cancel export</button>
  </div>:ready?<div className="exportStatus">
    <h3 role="status">{ready.last?(ready.skipped?"Ready with omissions":"Your export is ready"):"Save part "+ready.part+" to continue"}</h3>
    <p>{ready.name} · {size(ready.file.size)}</p>
    {ready.skipped>0&&<p role="alert">{ready.skipped} unavailable records or uploads. Check report.json in the last ZIP.</p>}
    <a className="exportMain" href={ready.url} download={ready.name} onClick={()=>download(true)}><Icon name="download"/>Download ZIP</a>
    {ready.last?<><p>Extract all parts into one folder. Open index.md to browse your copy.</p>
      <button className="exportMinor" onClick={reset}>New export</button></>:<>
      <p>Check that the download finished before continuing. Each part is a separate ZIP.</p>
      <button className="exportMinor" disabled={!clicked} onClick={()=>void prepare()}>Prepare next part</button></>}
  </div>:<>
   <p>JSON and Markdown with full text, saved chats, citations, collections, project hierarchy and profile.</p>
   <div className="exportCounts">{(["items","chats","projects","collections"] as const).map(k=>
     <div key={k}><strong>{index?index[k].length:"–"}</strong>{index?.[k].length===1?k.slice(0,-1):k}</div>)}</div>
   {fields.map(([key,name,help])=><label className="exportOption" key={key}>
    <span><strong>{name}</strong><small>{key==="originals"&&index?uploads.length+(uploads.length===1?" upload · ":" uploads · ")+size(uploads.reduce((s,f)=>s+(f.bytes||0),0))+" recorded":help}</small></span>
    <input type="checkbox" aria-label={name} checked={opts[key]} onChange={e=>{
      if(key==="trash")show(undefined);
      edit({...opts,[key]:e.target.checked});
    }}/></label>)}
   {pending>0&&<p role="alert">{pending} still processing. Wait for complete text and embeddings.</p>}
   <p className="exportNote">Unencrypted ZIP. Keep it private. Saved answers can include past excerpts. Large exports use multiple parts.</p>
   <button className="exportMain" disabled={!index} onClick={()=>void prepare()}>{index?"Prepare ZIP":"Checking workspace…"}</button>
  </>}
 </Panel>,document.body);
}
export function ExportPanel({scope}:{scope:string}){
 const [opened,set]=useState(false);
 return <section className="exportPanel">
   <span className="binMark"><Icon name="download"/></span>
   <div><h2>Export your data</h2><p>Take a portable copy of your workspace.</p></div>
   <button className="exportMinor" onClick={()=>set(true)}>Export data</button>
   {opened&&<ExportDialog scope={scope} close={()=>set(false)}/>}
 </section>;
}
