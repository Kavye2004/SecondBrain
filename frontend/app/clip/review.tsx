"use client";
import {useRef,useState,type ReactNode} from "react";
import {Icon} from "../art";
import {Signature} from "../signature";
import {ThemeToggle} from "../theme-picker";

export type Clip={kind:"article"|"text"|"image";body:string;title:string;url:string};
export type Save=(clip:Clip)=>Promise<{error:string}|{labelled:boolean;queued?:boolean}>;
const names={article:"Page link",text:"Highlighted text",image:"Screenshot"};
const labels={article:"article",text:"note",image:"image"};
export function ClipFrame({children,tools}:{children:ReactNode;tools?:ReactNode}){
 return <main className="clipPage">
  <header><span className="clipLogo">S</span><strong>SecondBrain</strong><span>Clipper</span><ThemeToggle/></header>
  <div className="clipCenter">{tools}
   <section className="clipPaper">
    <div className="clipArt"><Signature/><span><Icon name="collections"/>Library</span></div>
    <div className="clipFields">{children}</div>
   </section>
  </div>
 </main>;
}
export function Review({clip,email,save,tools,demo=false}:{clip:Clip;email:string;save:Save;tools?:ReactNode;demo?:boolean}){
 const [title,rename]=useState(clip.title);
 const [url,link]=useState(clip.url);
 const [body,edit]=useState(clip.body);
 const [busy,wait]=useState(false);
 const [error,warn]=useState("");
 const [done,finish]=useState("");
 const lock=useRef(false);
 const type=clip.kind;
 let valid=false;
 try{
  const u=new URL(url.trim());
  valid=["http:","https:"].includes(u.protocol)&&!u.username&&!u.password&&url.trim().length<=8192;
 }catch{}
 async function submit(){
  if(lock.current||!valid||type==="text"&&!body.trim())return;
  lock.current=true;wait(true);warn("");
  try{
   const result=await save({kind:type,title,body,url:url.trim()});
   if("error" in result){warn(result.error);lock.current=false;return}
   finish(demo?"Preview complete. Your real Library is unchanged.":!result.labelled?
    "Saved without the custom title. You can rename it in your Library.":result.queued===false?
    "The image was saved. Processing is unconfirmed.":"Your "+labels[type]+" is in your Library.");
  }catch{warn("Save unconfirmed. Check your Library before retrying.");lock.current=false}
  finally{wait(false)}
 }
 return <ClipFrame tools={tools}>
  {done?<div role="status"><h1>{done==="discard"?"Clip discarded":demo?"Sample saved":"Saved to Library"}</h1>
   <p>{done==="discard"?"Nothing was saved. You can close this tab.":done}</p>
   <a className="clipPrimary" href={demo?"#/library":"/library"}>Open Library <Icon name="arrow"/></a></div>:
  <form onSubmit={e=>{e.preventDefault();void submit()}}>
   <div className="clipCategory"><Icon name={type}/>{names[type]}</div>
   <h1>Review your clip</h1>
   <p className="clipOwner">Saving to <strong>{email}</strong></p>
   <fieldset disabled={busy}>
    <label>Title<input maxLength={120} placeholder="Optional title" value={title} onChange={e=>rename(e.target.value)}/></label>
    {type==="text"&&<label>Passage<textarea dir="auto" maxLength={50000} value={body} onChange={e=>edit(e.target.value)} required/></label>}
    {type==="image"?<>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img alt="Captured visible area" src={body}/>
      <p>Check the screenshot for private details. Only the image and title will be saved.</p>
    </>:<>
      <label>Source URL<input type="url" required maxLength={8192} value={url} onChange={e=>link(e.target.value)}/></label>
      {!valid?<p role="alert">Use an HTTP or HTTPS address without embedded credentials.</p>:
      <p>{type==="text"?"The source URL will appear below the passage in your note.":"The article processor will try to read this URL after you save."} Remove any private tokens from the address.</p>}
    </>}
    {error&&<p role="alert">{error} <a href={demo?"#/library":"/library"}>Open Library</a></p>}
    <footer>
     <button type="button" onClick={()=>finish("discard")}>Discard</button>
     <button className="clipPrimary" disabled={busy||!valid||type==="text"&&!body.trim()}><Icon name="check"/>{busy?"Saving…":"Save "+labels[type]}</button>
    </footer>
   </fieldset>
  </form>}
 </ClipFrame>;
}
