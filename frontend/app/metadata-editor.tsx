"use client";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {parseTags,type Metadata,type Command,type Edit} from "@second-brain/shared/src/metadata.mjs";
import {Panel} from "./panel";
import {Icon} from "./art";

type Props={id:string;title:string;scope:string;close:()=>void;done:()=>void};
type Mode="keep"|"manual"|"reset";
const errors:Record<string,string>={
 SETUP:"Apply migration 0022 in Supabase to enable editing.",
 CHANGED:"This item changed elsewhere. Copy any draft you want to keep before reloading.",
 BAD_COMMAND:"Check the summary and tags and try again.",
 NOT_FOUND:"This item is unavailable. Refresh your Library.",
};
async function request(scope:string,cmd:Command,signal?:AbortSignal):Promise<Metadata>{
 const timeout=AbortSignal.timeout(45000);
 const r=await fetch("/item-metadata",{method:"POST",cache:"no-store",signal:signal?AbortSignal.any([signal,timeout]):timeout,
   headers:{"Content-Type":"application/json","X-Workspace":scope},body:JSON.stringify(cmd)});
 const data=await r.json().catch(()=>null);
 if(r.status===401)throw Error("Your session changed. Reload the workspace.");
 if(!r.ok||data?.id!==cmd.id)throw Error(errors[data?.error?.code]??"Metadata unavailable. Try again.");
 return data;
}
function report(e:unknown){
 return e instanceof Error&&Object.values(errors).includes(e.message)?e.message:
   e instanceof Error&&e.message.startsWith("Your session")?e.message:"Connection interrupted. Try again.";
}
function Field({label,locked,mode,clear,reset}:{label:string;locked:boolean;mode:Mode;clear:()=>void;reset:()=>void}){
 const manual=mode==="manual"||(mode==="keep"&&locked);
 return <div className="metaField"><strong>{label}</strong>
   <span data-manual={manual}>{manual?"Protected":"Automatic"}</span>
   {manual&&<button type="button" aria-label={"Restore automatic "+label.toLowerCase()} onClick={reset}>Restore auto</button>}
   <button type="button" aria-label={"Clear "+label.toLowerCase()} onClick={clear}>Clear</button>
 </div>;
}
function Form({base,save,busy,stale}:{base:Metadata;save:(cmd:Edit)=>void;busy:boolean;stale:boolean}){
 const [summary,write]=useState(base.summary??""),[text,type]=useState(base.tags.join(", "));
 const [sm,markSummary]=useState<Mode>("keep"),[tm,markTags]=useState<Mode>("keep");
 function changeSummary(s:string){markSummary("manual");write(s)}
 function changeTags(s:string){markTags("manual");type(s)}
 let tags=base.tags,issue="";
 if(tm==="manual"){
   try{tags=parseTags(text)}catch(e){tags=[];issue=(e as Error).message}
 }else if(tm==="reset")tags=base.suggestedTags??[];
 if(sm==="manual"&&summary.length>4000)issue="Shorten the summary to 4,000 characters.";
 const ready=!issue&&(sm!=="keep"||tm!=="keep");
 return <form onSubmit={e=>{
   e.preventDefault();
   if(!ready||busy)return;
   const cmd:Edit={op:"edit",id:base.id,version:base.version};
   if(sm!=="keep")cmd.summary=sm==="reset"?null:summary.trim();
   if(tm!=="keep")cmd.tags=tm==="reset"?null:tags;
   save(cmd);
 }}>
  <fieldset disabled={busy}>
   <Field label="Summary" locked={base.manualSummary} mode={sm} clear={()=>changeSummary("")}
    reset={()=>{markSummary(base.manualSummary?"reset":"keep");write((base.manualSummary?base.suggestedSummary:base.summary)??"")}}/>
   <textarea aria-label="Summary" rows={5} placeholder="What’s worth remembering?" dir="auto" value={summary}
    onChange={e=>changeSummary(e.target.value)}/>
   <small className="metaCount">{summary.length.toLocaleString("en-US")} / 4,000</small>
   <Field label="Tags" locked={base.manualTags} mode={tm} clear={()=>changeTags("")}
    reset={()=>{markTags(base.manualTags?"reset":"keep");type((base.manualTags?base.suggestedTags:base.tags)?.join(", ")??"")}}/>
   <input aria-label="Tags" dir="auto" value={text} onChange={e=>changeTags(e.target.value)}
    onPaste={e=>{const raw=e.clipboardData.getData("text");if(/[\r\n]/.test(raw)){
      e.preventDefault();const el=e.currentTarget;
      changeTags(text.slice(0,el.selectionStart??0)+raw.replace(/[\r\n]+/g,", ")+text.slice(el.selectionEnd??text.length));
    }}} placeholder="memory, revision, week 1"/>
   <small>Separate tags with commas. Up to 24 tags.</small>
   <div className="metaChips">{tags.map((tag,i)=><button type="button" key={i} aria-label={"Remove "+tag}
    onClick={()=>changeTags(tags.filter((_,j)=>i!==j).join(", "))}>#{tag}<Icon name="close"/></button>)}</div>
   {issue&&<p role="alert">{issue}</p>}
   <div className="metaTip"><Icon name="sparkle"/><span>AI updates keep your edits, even when you clear a field. Restore auto uses the latest suggestion, or leaves the field empty if there’s none.</span></div>
   <div className="savebar"><button type="submit" className="primary" disabled={!ready||stale}>{busy?"Saving…":"Save changes"}</button></div>
  </fieldset>
 </form>;
}
export function MetadataEditor({id,title,scope,close,done}:Props){
 const dialog=useRef<HTMLDialogElement>(null);
 const [base,set]=useState<Metadata>(),[error,warn]=useState(""),[busy,saving]=useState(false);
 const [attempt,retry]=useState(0);
 useLayoutEffect(()=>{const el=dialog.current!;el.showModal();return ()=>el.close()},[]);
 useEffect(()=>{
   const c=new AbortController();
   request(scope,{op:"read",id},c.signal).then(data=>{if(!c.signal.aborted)set(data)})
     .catch(e=>{if(!c.signal.aborted)warn(report(e))});
   return ()=>c.abort();
 },[scope,id,attempt]);
 const stale=error===errors.CHANGED;
 async function save(cmd:Edit){
   saving(true);warn("");
   try{await request(scope,cmd);done()}catch(e){saving(false);warn(report(e))}
 }
 return <Panel className="clDialog metaDialog" aria-label="Edit metadata" ref={dialog}
   onCancel={e=>{e.preventDefault();if(!busy)close()}}>
   <div className="dialogHead"><h2>Edit metadata</h2><button className="icon" aria-label="Close metadata editor" disabled={busy} onClick={close}><Icon name="close"/></button></div>
   <div className="metaTitle" dir="auto">{title}</div>
   {base?<Form key={base.version} base={base} busy={busy} stale={stale} save={save}/>:!error&&<p role="status">Loading summary and tags…</p>}
   {error&&<p role="alert">{error} {(!base||stale)&&<button onClick={()=>{set(undefined);warn("");retry(n=>n+1)}}>{stale?"Discard draft and reload":"Retry"}</button>}</p>}
 </Panel>;
}
