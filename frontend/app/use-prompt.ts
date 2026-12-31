"use client";
import {useEffect,useEffectEvent,type RefObject,useState} from "react";
import {validIds} from "@second-brain/shared/src/linked-chat.mjs";
import type {chat as sendChat} from "./session";
import {useTabField} from "./tab-state";
import {edited,insertTitle,readMentions,type Mention} from "./prompt-reference";

type Props={box:RefObject<HTMLTextAreaElement|null>;chat:typeof sendChat;scope:string;keyName:string;id:string|null;links:string[];
  active:boolean;ready:boolean;dismiss:()=>void;clearError:()=>void};

export function usePrompt({box,chat,scope,keyName,id,links,active,ready,dismiss,clearError}:Props){
  const [draft,write]=useTabField(scope,keyName);
  const [json,save]=useTabField(scope,"refs:"+keyName,"",2400);
  const refs=readMentions(json,draft);
  const [hint,notify]=useState("");
  const [check,update]=useState<{key:string;project?:string|null;name?:string|null;error?:string}>();
  const ids=[...links,...refs.map(r=>r.id)];
  const key=refs.length?JSON.stringify({target:id,sources:ids}):"";
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    if(!key||!active||!ready)return;
    let live=true;
    const request=JSON.parse(key);
    chat({kind:"context",cmd:{op:"preview",...request}},scope).then(result=>{
      if(!live)return;
      if("context" in result)update({key,project:result.context.project,name:result.context.projectName});
      else update({key,error:"error" in result?result.error:"Could not verify references."});
    }).catch(()=>{if(live)update({key,error:"Could not verify references."})});
    return ()=>{live=false};
  },[key,active,ready,attempt,chat,scope]);
  function commit(text:string,entries:Mention[]){
    write(text);save(entries.length?JSON.stringify(entries):"");notify("");
  }
  function setDraft(text:string,end?:number){
    commit(text,edited(draft,text,refs,end));
  }
  function focus(caret:number){
    const el=box.current;
    requestAnimationFrame(()=>{
      if(!el?.isConnected)return;
      el.focus({preventScroll:true});el.setSelectionRange(caret,caret);
      el.scrollIntoView({block:"nearest",behavior:"instant"});
    });
  }
  function remove(x:Mention){
    const end=x.to+Number(draft[x.to]===" ");
    setDraft(draft.slice(0,x.from)+draft.slice(end),x.from);
    clearError();focus(x.from);
  }
  const receive=useEffectEvent((event:Event)=>{
    if(!active)return;
    const {source,title}=(event as CustomEvent).detail??{};
    if(!validIds([source])||typeof title!=="string"||!title.trim())return;
    dismiss();
    if(!ready||!box.current)return notify("Wait until the conversation finishes loading.");
    if(source===id)return notify("Choose a different chat to reference.");
    if(ids.includes(source))return notify("This chat is already included.");
    if(ids.length>=3)return notify("Remove a reference first. You can include up to three chats.");
    const {text,entries,caret}=insertTitle(draft,refs,source,title,box.current.selectionEnd);
    if(text.length>1000)return notify("Make room for the title. Your draft is unchanged.");
    update(undefined);clearError();commit(text,entries);focus(caret);
  });
  useEffect(()=>{
    const listener=(e:Event)=>receive(e);
    window.addEventListener("sb-insert-chat",listener);
    return ()=>window.removeEventListener("sb-insert-chat",listener);
  },[]);
  const status=key&&check?.key===key?check:undefined;
  return {draft,setDraft,refs,ids,remove,hint,status,checking:!!key&&!status,
    recheck:()=>{update(undefined);retry(n=>n+1)}};
}
