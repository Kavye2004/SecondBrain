"use client";
import {useState,useEffect,useRef,type ReactNode} from "react";
import Link from "next/link";
import {ThemeToggle} from "../theme-picker";
import {Icon} from "../art";
import {acceptedFiles,inspectFile,megabyte} from "../file-types";
import {asItem,blank,canSave,interpret,problem,type Draft} from "./draft";

export type Save=(item:ReturnType<typeof asItem>)=>Promise<{error:string}|{labelled:boolean;queued?:boolean}>;
export function ShareShell({children,tools}:{children:ReactNode;tools?:ReactNode}){
 return <main className="sbShare">
  <header><Link href="/library" prefetch={false}><span className="clipLogo">S</span>SecondBrain</Link><ThemeToggle/></header>
  <div className="sbShareCenter">{tools}
   <section className="sbShareCard">
    <div className="sbFlight"><span><Icon name="collections"/>Library</span>
     <svg viewBox="0 0 340 100" aria-hidden="true" fill="none">
      <circle cx="255" cy="35" r="98" fill="#fff" opacity=".06"/><circle cx="255" cy="35" r="72" fill="#fff" opacity=".08"/>
      <path d="M0 93C47 76 85 118 124 67S89 32 109 68 172 90 217 51" stroke="#cedfff" strokeWidth="1.8" strokeDasharray="5 5"/>
      <path d="M213 43 305 10 268 84 248 56Z" fill="#fff"/><path d="M248 56 305 10 242 70Z" fill="#b8d2ff"/>
      <path d="m248 56-6 14 15-6" fill="#88adf8"/>
      <path d="M185 17v13m-6-7h12m121 49v12m-6-6h12" stroke="#fff" strokeWidth="2" strokeLinecap="round"/>
     </svg>
    </div>
    <div className="sbShareInner">{children}</div>
   </section>
  </div>
 </main>;
}
function ImagePreview({file}:{file:File}){
 const image=useRef<HTMLImageElement>(null);
 useEffect(()=>{
   const url=URL.createObjectURL(file);
   if(image.current)image.current.src=url;
   return ()=>URL.revokeObjectURL(url);
 },[file]);
 // eslint-disable-next-line @next/next/no-img-element
 return <img alt="Image preview" ref={image}/>;
}
const names={text:"note",file:"file",article:"link"};
export function ShareForm({initial,email,save,issue,incoming=false,tools,demo=false}:{
 initial:Draft;email:string;save:Save;issue?:string;incoming?:boolean;tools?:ReactNode;demo?:boolean
}){
 const [draft,set]=useState(initial);
 const [message,tell]=useState(issue||"");
 const [busy,wait]=useState(false);
 const [done,finish]=useState("");
 const [uncertain,check]=useState(false);
 const [pasting,reading]=useState(false);
 const lock=useRef(false),box=useRef<HTMLTextAreaElement>(null);
 const {file,text,title,url}=draft;
 const item=asItem(draft),invalid=problem(draft);
 const blocked=!canSave(draft)||busy||pasting||uncertain;
 const empty=!file&&!text.trim()&&!url.trim();
 function change(diff:Partial<Draft>){set(d=>({...d,...diff}));tell("")}
 function choose(files:FileList|null){
  if(!files?.length)return;
  if(files.length!==1){tell(issuesMultiple);return}
  const next=interpret({...draft,file:files[0]});
  const warning=next.file&&inspectFile(next.file).error;
  if(warning){tell(warning);return}
  set(next);tell("");
 }
 async function paste(){
  if(!empty||lock.current||pasting)return;
  reading(true);
  try{
   const content=await navigator.clipboard.readText();
   if(content.length>100000||!content.trim()){tell("Paste a shorter passage or a single link.");return}
   set(interpret({...draft,text:content}));tell("");
  }catch{tell("Press and hold the text box, then choose Paste.");setTimeout(()=>box.current?.focus(),0)}
  finally{reading(false)}
 }
 async function submit(){
  if(lock.current||blocked)return;
  if(!demo&&navigator.onLine===false){tell("You’re offline. Keep this screen open and try again when connected.");return}
  lock.current=true;wait(true);tell("");
  try{
   const result=await save(item);
   if("error" in result){
    tell(result.error.startsWith("Account changed")?"Account changed. Check your sign-in and share again.":result.error);
    if(/unconfirmed|check (the|your) library|could not confirm/i.test(result.error))check(true);
    return;
   }
   finish(!result.labelled?"Saved. Use Rename in your Library to set the title.":result.queued===false?
    "Saved. Processing hasn’t been confirmed yet.":demo?"This item is available in the sample Library until reload.":
    "Your "+names[item.kind]+" is now in your Library.");
   set(blank);
  }catch{check(true);tell("Save unconfirmed. Check your Library before retrying.")}
  finally{wait(false);lock.current=false}
 }
 function reset(){set(blank);tell("");check(false);finish("")}
 return <ShareShell tools={tools}>
  {done?<div role="status"><h1>{done==="discard"?"Draft discarded":demo?"Sample saved":"Saved to Library"}</h1>
    <p>{done==="discard"?"No item was added.":done}</p>
    <div className="sbShareEnd"><button type="button" onClick={reset}>Share another</button><Link href="/library" prefetch={false} className="sbShareGo">Open Library <Icon name="arrow"/></Link></div>
   </div>:<form aria-busy={busy||pasting} onSubmit={e=>{e.preventDefault();void submit()}}>
    <h1>{incoming?"Review your share":"Share to Library"}</h1>
    <p className="sbRecipient">Saving to <b>{email}</b></p>
    <fieldset disabled={busy||pasting}>
     <label>Title <span>Optional</span><input autoComplete="off" placeholder="Give it a name" value={title} maxLength={120} onChange={e=>change({title:e.target.value})}/></label>
     {file?<div className="sbFile">
       {!invalid&&inspectFile(file).kind==="image"&&<ImagePreview file={file}/>}
       <div><Icon name={inspectFile(file).kind||"folder"}/><span><b>{file.name}</b><small>{file.size>=megabyte?(file.size/megabyte).toFixed(1)+" MB":Math.ceil(file.size/1024)+" KB"}</small></span>
        <button type="button" aria-label="Remove file" onClick={()=>change({file:null})}><Icon name="close"/></button></div>
       {(text||url)&&<p>Only the file and title will be saved. Remove the file to review the accompanying text or link.</p>}
     </div>:<>
       <label>{url?"Passage":"Text or link"}<textarea dir="auto" autoComplete="off" ref={box} rows={4} maxLength={100000}
        value={text} onChange={e=>change({text:e.target.value})}
        placeholder={url?"Add a passage to save a note with its source":"Paste a link or write a note…"}/></label>
       {(url||!!text.trim()&&!goodSingle(text))&&<label>Source URL <span>Optional</span>
        <input type="url" inputMode="url" placeholder="https://" value={url} maxLength={8192} onChange={e=>change({url:e.target.value})}/></label>}
       {empty&&<div className="sbShareChoices">
        <button type="button" onClick={()=>void paste()}><Icon name="copy"/>{pasting?"Reading…":"Paste"}</button>
        <label><Icon name="folder"/>Choose file<input type="file" aria-label="Choose file" accept={acceptedFiles}
         onChange={e=>{choose(e.target.files);e.target.value=""}}/></label>
       </div>}
      </>}
     <div id="sbShareHint" aria-live="polite" aria-atomic="true">
      {empty?<small className="sbShareHint">{title.trim()?"A title alone can’t be saved. ":""}Add text, a link or one file to enable Save.</small>:
      <p className="sbKind"><Icon name={item.kind==="file"?"folder":item.kind}/>{item.kind==="file"?"Save this file to your Library.":item.kind==="article"?
       "Save as an article. Remove private tokens from the link.":url.trim()?"The note will include the source link.":"Save as a text note."}</p>}
     </div>
     {(invalid||message)&&<p role="alert" id="sbProblem">{invalid||message}</p>}
     {uncertain&&<div><a href={demo?"#/library":"/library"} target="_blank" rel="noopener noreferrer">Check Library</a>
       <button type="button" onClick={()=>{check(false);tell("")}}>I checked · Enable retry</button></div>}
     <footer><button type="button" onClick={()=>{set(blank);finish("discard")}}>Discard</button>
       <button className="sbShareGo" type="submit" disabled={blocked} aria-describedby={invalid||message?"sbProblem":"sbShareHint"}><Icon name="check"/>{busy?"Saving…":empty?"Save to Library":"Save "+names[item.kind]}</button></footer>
    </fieldset>
    <details><summary>How to share from your phone</summary>
      <p>On supported Android browsers, install SecondBrain from a trusted HTTPS address, open it once and sign in. In another app, tap Share and choose SecondBrain.</p>
      <p>On iPhone or if SecondBrain is missing, copy a link or passage, then use Paste here. For photos and documents, use Choose file.</p>
      <p>JPEG, PNG and PDF up to 6 MB. WAV and M4A up to 1 MB. MP4 and MOV up to 16 MB. Keep this page open until you save.</p>
    </details>
   </form>}
 </ShareShell>;
}
const issuesMultiple="Choose one file at a time.";
function goodSingle(s:string){return /^https?:\/\/\S+$/i.test(s.trim())}
