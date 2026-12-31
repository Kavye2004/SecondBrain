"use client";

import {useLayoutEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {Icon} from "./art";
import {Panel} from "./panel";

type Result = Promise<void|string|null>;
type Props = {
  id:string; title:string; description:string; resource:"chat"|"item";
  busy?:boolean; protectedDraft?:boolean; reset?:boolean;
  pin?:{active:boolean;toggle:()=>Result};
  rename:(value:string|null)=>Result; remove:()=>Result;
};
type Mode="actions"|"rename"|"delete";

export function RowActions(props:Props) {
  const [anchor,set]=useState<HTMLButtonElement|null>(null);
  return <>
    <button type="button" className="rowDots" disabled={props.busy}
      aria-label={"Actions for "+props.title} title={props.description+" · "+props.id.slice(-8)}
      aria-haspopup="dialog" aria-expanded={!!anchor} onClick={event=>set(event.currentTarget)}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        {[5,12,19].map(x=><circle key={x} cx={x} cy="12" r="2"/>)}
      </svg>
    </button>
    {anchor && createPortal(<Sheet {...props} anchor={anchor}
      dismiss={()=>set(null)}/>,document.body)}
  </>;
}

function Sheet({anchor,dismiss,id,title,resource,description,pin,protectedDraft,reset,rename,remove}:Props & {
  anchor:HTMLButtonElement;dismiss:()=>void;
}) {
  const modal=useRef<HTMLDialogElement>(null);
  const lock=useRef(false);
  const [mode,choose]=useState<Mode>("actions");
  const [pending,setPending]=useState(false);
  const [error,report]=useState("");
  const chat=resource==="chat";
  const composer=chat&&!!document.querySelector('[data-prompt-target="yes"]');
  const limit=chat?80:120;
  const [value,set]=useState(title.slice(0,limit));
  useLayoutEffect(()=>{
    const node=modal.current!;
    const native=typeof node.showModal==="function";
    if(native) node.showModal(); else node.setAttribute("open","");
    return ()=>{
      if(native) node.close();
      requestAnimationFrame(()=>{
        // A new typing target can already be focused before the next frame.
        const active=document.activeElement;
        if(active&&active!==document.body&&active!==anchor&&!node.contains(active))return;
        if(anchor.isConnected && !anchor.disabled) anchor.focus({preventScroll:true});
        else document.querySelector<HTMLElement>(".file,.openChat,.create")?.focus({preventScroll:true});
      });
    };
  },[anchor]);
  useLayoutEffect(()=>{
    const node=modal.current!;
    if(mode!=="actions") {
      node.style.removeProperty("left");node.style.removeProperty("top");
      if(mode==="rename") node.querySelector("input")?.select();
      else node.querySelector<HTMLButtonElement>("form button")?.focus();
      return;
    }
    function place(){
      const box=anchor.getBoundingClientRect();
      const h=node.offsetHeight;
      node.style.left=Math.max(12,Math.min(innerWidth-node.offsetWidth-12,box.right-node.offsetWidth))+"px";
      node.style.top=Math.max(12,Math.min(innerHeight-h-12,box.bottom+h+16<innerHeight?box.bottom+4:box.top-h-4))+"px";
    }
    place();
    node.querySelector("button")?.focus({preventScroll:true});
    const scroll=(e:Event)=>{if(!node.contains(e.target as Node))place();};
    window.addEventListener("scroll",scroll,true);
    window.addEventListener("resize",place);
    window.visualViewport?.addEventListener("resize",place);
    return ()=>{
      window.removeEventListener("scroll",scroll,true);
      window.removeEventListener("resize",place);
      window.visualViewport?.removeEventListener("resize",place);
    };
  },[mode,anchor]);
  async function run(fn:()=>Result) {
    if(lock.current)return;
    lock.current=true;setPending(true);report("");
    try {
      const issue=await fn();
      if(issue) report(issue); else dismiss();
    } catch {report("Change unconfirmed. Check your saved items before retrying.");}
    finally {lock.current=false;setPending(false);}
  }
  return <Panel ref={modal} className="actionSheet" data-mode={mode} aria-modal="true"
    aria-label={mode+" "+resource} onCancel={e=>{e.preventDefault();if(!pending)dismiss();}}
    onKeyDown={e=>{
      e.stopPropagation();
      if(e.key==="Escape"){e.preventDefault();if(!pending)dismiss();}
      if(e.key==="Tab"){
        const all=e.currentTarget.querySelectorAll<HTMLElement>("button:enabled,input");
        if(document.activeElement===all[e.shiftKey?0:all.length-1]){
          e.preventDefault();all[e.shiftKey?all.length-1:0]?.focus();
        }
      }
    }}
    >
    <div className="actionHeading">
      <span>{mode==="actions"?description:""}</span>
      <button type="button" aria-label="Close actions" className="icon" disabled={pending} onClick={dismiss}><Icon name="close"/></button>
    </div>
    {mode==="actions"?<>
      {!chat&&<button disabled={pending} onClick={()=>{
        dismiss();window.dispatchEvent(new CustomEvent("sb-edit-metadata",{detail:{id,title}}));
      }}><Icon name="edit"/>Edit metadata</button>}
      {chat&&<button disabled={pending} onClick={()=>{
        dismiss();window.dispatchEvent(new CustomEvent(composer?"sb-insert-chat":"sb-link-chat",{detail:{source:id,title}}));
      }}><Icon name="chat"/>{composer?"Insert in message":"Use as context"}</button>}
      {pin && <button disabled={pending} onClick={()=>run(pin.toggle)}><Icon name="pin"/>{pin.active?"Unpin chat":"Pin chat"}</button>}
      <button disabled={pending} onClick={()=>choose("rename")}><Icon name="edit"/>Rename</button>
      <button disabled={pending} onClick={()=>{
        dismiss();window.dispatchEvent(new CustomEvent("sb-project-move",{detail:{kind:chat?"chats":"files",id,title}}));
      }}><Icon name="folder"/>Move to project</button>
      <button disabled={pending} onClick={()=>{
        dismiss();window.dispatchEvent(new CustomEvent("sb-collect",{detail:{kind:chat?"chats":"files",id,title}}));
      }}><Icon name="collections"/>Collections</button>
      <button className="danger" disabled={pending||protectedDraft} onClick={()=>choose("delete")}><Icon name="trash"/>{chat?"Delete":"Move to Trash"}</button>
      {protectedDraft && <small>Send or clear the draft before deleting.</small>}
    </>:<form onSubmit={e=>{
      e.preventDefault();
      if(mode==="delete"){if(!protectedDraft)void run(remove);}
      else if(value.trim())void run(()=>rename(value.trim()));
    }}>
      <h2>{mode==="delete"?(chat?"Delete chat?":"Move to Trash?"):"Rename "+resource}</h2>
      <strong dir="auto">{title}</strong>
      <small>{description} · {id.slice(-8)}</small>
      {mode==="delete"?<p>{chat?"This permanently deletes the chat and its messages. Library files stay.":
        "This item leaves the Library, search and active collections. You can restore it from Trash. Uploads still use storage and saved chats may retain excerpts."}</p>:
        <><input value={value} aria-label={"New "+resource+" title"} required readOnly={pending}
          maxLength={limit} onChange={e=>set(e.target.value)}/>
          {reset && <button className="resetName" type="button" disabled={pending}
            onClick={()=>run(()=>rename(null))}>{chat?"Use automatic title":"Use original title"}</button>}</>}
      <div className="savebar">
        <button type="button" className="outline" disabled={pending} onClick={dismiss}>Cancel</button>
        <button className={mode==="delete"?"primary destructive":"primary"}
          disabled={pending||(mode==="delete"?protectedDraft:!value.trim())}>
          {pending?"Saving…":mode==="delete"?(chat?"Delete chat":"Move to Trash"):"Save"}
        </button>
      </div>
    </form>}
    {error && <p role="alert">{error}</p>}
  </Panel>;
}
