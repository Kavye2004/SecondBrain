"use client";
import {useState,useEffect,useRef,useLayoutEffect} from "react";
import {createPortal} from "react-dom";
import type {BehaviourSettings as Style} from "@second-brain/shared";
import {resolveBehaviour,styleCommand,type StyleRow,type StyleCommand} from "@second-brain/shared/src/reply-style.mjs";
import {Panel} from "./panel";
import {Icon} from "./art";
import {useAnswerMode} from "./answer-mode";
import {questions} from "./questions";

const presets:{name:string;icon:string;style:Style;hint:string}[]=[
 {name:"Standard",icon:"sparkle",style:{},hint:"Let the question guide the answer"},
 {name:"Quick revision",icon:"timer",style:{detail:"brief",format:"bullets"},hint:"Short points for a fast recap"},
 {name:"Explain",icon:"bulb",style:{detail:"deep",format:"paragraphs"},hint:"Walk through the evidence in prose"},
 {name:"Study notes",icon:"filter",style:{detail:"deep",format:"bullets"},hint:"Detailed points for your notes"}
];
const equal=(a:Style,b:Style)=>a.detail===b.detail&&a.format===b.format;
function describe(s:Style){
 return [s.detail==="brief"?"Brief":s.detail==="deep"?"Detailed":"",
   s.format==="bullets"?"Bullets":s.format==="paragraphs"?"Paragraphs":""].filter(Boolean).join(" · ")||"Standard";
}
async function preference(scope:string,cmd:StyleCommand):Promise<StyleRow>{
 const res=await fetch("/style-data",{method:"POST",cache:"no-store",redirect:"error",
   signal:AbortSignal.timeout(cmd.op==="get"?4500:12500),headers:{"Content-Type":"application/json","X-Workspace":scope},
   body:JSON.stringify(cmd)});
 const data=await res.json().catch(()=>null);
 if(!res.ok||!data||!styleCommand({...data,op:"save"}))throw Error(res.status===409?
   "Another tab changed your default. Reload the saved style before trying again.":res.status===401?
   "Account changed. Reload your workspace.":data?.error==="SETUP"?
   "Check migration 0029 to save defaults.":"Could not verify your saved style.");
 return data;
}
type Props={scope:string;initial:Style;row?:StyleRow;problem:string;draft:string;close:()=>void;
 saved:(r:StyleRow)=>void;apply:(s?:Style)=>void};
function Editor({scope,initial,row,problem,draft,close,saved,apply}:Props){
 const panel=useRef<HTMLDialogElement>(null);
 const [choice,choose]=useState<Style>(initial);
 const [stored,set]=useState(row);
 const [issue,warn]=useState(problem);
 const [busy,wait]=useState(false);
 useLayoutEffect(()=>{
   const el=panel.current!;el.showModal();return ()=>el.close();
 },[]);
 async function change(cmd:StyleCommand){
   if(busy)return;
   wait(true);
   try{
     const data=await preference(scope,cmd);
     saved(data);set(data);warn("");
     if(cmd.op==="save")close();else choose(data.style);
   }catch(e){warn(e instanceof Error&&e.name==="Error"?e.message:"Could not confirm. Reload the saved style.")}
   finally{wait(false)}
 }
 const resolved=resolveBehaviour(draft.trim()||"Sample",choice);
 const display=resolved.ok?resolved.settings:choice;
 const points=["Recall the idea before looking at your notes."];
 if(display.detail!=="brief")points.push("Then check what you missed.");
 if(display.detail==="deep")points.push("Review those gaps in your next practice session.");
 return createPortal(<Panel className="styleEditor" ref={panel} aria-label="Reply style"
   onCancel={e=>{e.preventDefault();if(!busy)close()}}>
  <header><span className="binMark"><Icon name="sliders"/></span>
   <div><h2>Reply style</h2><small>{stored?"Saved default · "+describe(stored.style):"This message"}</small></div>
   <button type="button" aria-label="Close reply style" className="icon" disabled={busy} onClick={close}><Icon name="close"/></button>
  </header>
  <div className="presetGrid">{presets.map(p=><button type="button" key={p.name} aria-label={p.name}
   disabled={busy} aria-pressed={equal(choice,p.style)} onClick={()=>choose(p.style)}>
   <Icon name={p.icon}/><strong>{p.name}</strong><small>{p.hint}</small></button>)}</div>
  <div className="styleTune">
   <label>Detail<select disabled={busy} value={choice.detail??""} onChange={e=>{
     const v=e.target.value;choose({...choice,...(v?{detail:v as Style["detail"]}:{detail:undefined})});
   }}><option value="">Auto</option><option value="brief">Brief</option><option value="deep">Detailed</option></select></label>
   <label>Format<select disabled={busy} value={choice.format??""} onChange={e=>{
     const v=e.target.value;choose({...choice,...(v?{format:v as Style["format"]}:{format:undefined})});
   }}><option value="">Auto</option><option value="paragraphs">Paragraphs</option><option value="bullets">Bullets</option></select></label>
  </div>
  <section className="styleSample" aria-live="polite">
   <strong>Example · {describe(display)}</strong>
   <p>{display.format==="bullets"?points.map(p=>"• "+p).join("\n"):points.join(" ")}</p>
   {!resolved.ok?<small>{resolved.error.message}</small>:!equal(choice,display)&&<small>Your command overrides this choice for the current message.</small>}
  </section>
  <details><summary>Slash commands</summary>
   <p>Start your question with <code>/brief</code> or <code>/deep</code>. Use <code>/format bullets</code> or <code>/format paragraphs</code> to choose the layout.</p>
   <p>Example <code>/brief /format bullets What is active recall?</code></p>
   <p>Shortcuts include /short, /detailed and /fmt. Commands override only the matching setting. Answers still need evidence.</p>
  </details>
  {issue&&<p role="alert">{issue} <button type="button" disabled={busy} onClick={()=>void change({op:"get"})}>Reload saved style</button></p>}
  <footer>
   <button type="button" disabled={busy} onClick={()=>{apply(choice);close()}}>Use once</button>
   <button type="button" disabled={busy||!stored||!!issue} onClick={()=>stored&&void change({op:"save",style:choice,revision:stored.revision})}>{busy?"Checking…":"Save default"}</button>
  </footer>
 </Panel>,document.body);
}
export function useReplyStyle(scope:string,visible:boolean,draft:string,single:boolean,disabled:boolean){
 const [row,store]=useState<StyleRow>();
 const [once,apply]=useState<Style>();
 const [issue,warn]=useState("");
 const [opened,open]=useState(false);
 const version=useRef(0);
 useEffect(()=>{
   if(!visible)return;
   let live=true;
   function read(){
     const stamp=++version.current;
     preference(scope,{op:"get"}).then(data=>{
       if(live&&version.current===stamp){store(data);warn("")}
     }).catch(e=>{
       if(live&&version.current===stamp){store(undefined);warn(e instanceof Error&&e.name==="Error"?e.message:"Default unavailable.")}
     });
   }
   read();
   window.addEventListener("focus",read);
   return ()=>{live=false;window.removeEventListener("focus",read)};
 },[scope,visible]);
 const active=once??row?.style??{};
 const loading=!row&&!issue;
 const parts=single?[draft.trim()]:questions(draft);
 const answering=useAnswerMode(parts,visible,disabled);
 const checks=parts.map(q=>resolveBehaviour(q,active));
 const error=draft.trim()?checks.find(x=>!x.ok):null;
 const result=checks[0];
 const current=result?.ok?result.settings:active;
 const hint=error&&!error.ok?error.error.message:"";
 const command=!!draft.trim()&&result?.ok&&result.message!==parts[0];
 const style=Object.fromEntries(Object.entries(active).filter(([,v])=>!!v)) as Style;
 return {style:{...style,mode:answering.mode},blocked:!!hint||(loading&&!once),clear:()=>{apply(undefined);answering.clear()},
  trigger:<><button type="button" className="contextButton replyTrigger" aria-label="Reply style"
   data-linked={!!once||!!active.detail||!!active.format} disabled={disabled||loading}
   onClick={()=>open(true)}><Icon name="sliders"/>{loading?"Loading style…":"Reply style"}</button>{answering.trigger}</>,
  info:<>
   {hint?<p className="styleHint" role="alert">{hint}</p>:
    (command||once||issue||active.detail||active.format)?<div className="styleHint" role="status">
     {command?"Command":once?"This send":issue?"Default unavailable":"Default"} · {describe(current)}
     {once&&<button type="button" disabled={disabled} onClick={()=>apply(undefined)}>Use default</button>}
    </div>:null}
   {!hint&&answering.hint}
   {opened&&visible&&<Editor scope={scope} row={row} problem={issue} draft={draft} initial={active} apply={apply}
    saved={data=>{version.current++;store(data);warn("");apply(undefined)}} close={()=>open(false)}/>}
  </>};
}
