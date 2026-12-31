"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import type {Collection,Drop} from "@second-brain/shared/src/collections.mjs";
import {Dialog,Mark,NameForm,request,typeName} from "./collection-controls";
import {Icon} from "./art";

type Source={entry:string;kind:"files"|"chats";title:string;type:string};
type View={source:Source;host:HTMLElement;left:number;top:number;initial:string;groups?:Collection[];error?:string;over?:string;preview?:boolean};
type Notice={message:string;undo?:Drop;error?:boolean};
const command=({entry,kind}:Source)=>({entry,kind});
function sourceAt(target:EventTarget|null){
 const el=target instanceof Element?target.closest<HTMLElement>("[data-collect-id]"):null;
 if(!el||el.matches(":disabled"))return;
 const {collectId:entry,collectType:type,collectTitle}=el.dataset;
 if(!entry||!type)return;
 const source:Source={entry,type,kind:type==="chat"?"chats":"files",title:collectTitle??el.title};
 return {el,source};
}
function inside(r:DOMRect,x:number,y:number){
 return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
}
const errorText=(e:unknown)=>e instanceof Error&&e.name==="Error"?e.message:"Connection interrupted. Check Collections before retrying.";

export function CollectionDrag({scope,path}:{scope:string;path:string}){
 const [view,show]=useState<View>();
 const [pending,create]=useState<Source>();
 const [issue,warn]=useState("");
 const [notice,tell]=useState<Notice>();
 const [busy,wait]=useState(false);
 const locked=useRef(false);
 useEffect(()=>{
   if(!notice||notice.error)return;
   const timer=setTimeout(()=>tell(undefined),12000);
   return ()=>clearTimeout(timer);
 },[notice]);

 const save=useCallback(async (cmd:Drop)=>{
   if(locked.current)return;
   locked.current=true;wait(true);warn("");tell(undefined);
   try{
     const board=await request(scope,cmd);
     const g=board.groups.find(group=>group.id===board.changed);
     if(!g)throw Error("Refresh Collections to verify the change.");
     if(cmd.op==="drop-new")create(undefined);
     if(cmd.op==="undo-drop")tell({message:"Removed from “"+g.name+"”."});
     else if(board.duplicate)tell({message:"Already in collection · "+g.name});
     else tell({message:"Added to “"+g.name+"”",undo:board.receipt?
       {op:"undo-drop",kind:cmd.kind,entry:cmd.entry,id:g.id,receipt:board.receipt}:undefined});
     window.dispatchEvent(new Event("sb-collection-refresh"));
   }catch(e){
     if(cmd.op==="drop-new")warn(errorText(e));
     else tell({message:errorText(e),error:true});
   }finally{locked.current=false;wait(false)}
 },[scope]);

 useEffect(()=>{
   const rail=document.querySelector<HTMLElement>("#navigation")!;
   const link=rail.querySelector<HTMLElement>('nav a[aria-label="Collections"]')!;
   let press:{el:HTMLElement;source:Source;id:number;x:number;y:number}|undefined;
   let current:View|undefined,oldScroll=0,x=0,y=0;
   let peek=0,hover=0,preview=0,frame=0,last=0;
   let suppress=false;
   function render(){if(current)show({...current})}
   let marked:HTMLElement|undefined;
   function recipient(){
     if(current?.source.kind!=="chats")return;
     const hit=document.elementFromPoint(x,y);
     const box=document.querySelector<HTMLElement>('[data-prompt-target="yes"]');
     if(!box||!inside(box.getBoundingClientRect(),x,y))return;
     if(box.contains(hit))return box;
     // Modal hit testing stays inside the search dialog even when the results are transparent.
     if(current.host.matches("dialog.findChats")&&!hit?.closest(".dropBoard"))return box;
   }
   function mark(){
     const el=recipient();
     if(marked!==el){
       if(marked)delete marked.dataset.combine;
       marked=el;if(el)el.dataset.combine="true";
     }
   }
   function finish(){
     if(marked)delete marked.dataset.combine;
     marked=undefined;
     clearTimeout(peek);clearTimeout(hover);clearTimeout(preview);cancelAnimationFrame(frame);
     peek=hover=preview=frame=0;
     const start=press;
     press=undefined;
     if(current){
       current=undefined;show(undefined);
       delete rail.dataset.peek;delete rail.dataset.collecting;
       delete document.documentElement.dataset.collecting;
       rail.scrollTop=oldScroll;
       if(start?.el.hasPointerCapture(start.id))start.el.releasePointerCapture(start.id);
     }
   }
   function down(e:PointerEvent){
     finish();suppress=false;
     if(e.pointerType==="touch"||e.button!==0||!e.isPrimary||e.ctrlKey||e.metaKey||locked.current||innerWidth<=960)return;
     const from=sourceAt(e.target);
     if(from){
       if(from.el.matches("h2,.path"))e.preventDefault();
       press={...from,id:e.pointerId,x:e.clientX,y:e.clientY};
     }
   }
   function start(){
     if(!press||!press.el.isConnected)return;
     const {source,el,id}=press;
     el.setPointerCapture(id);
     suppress=true;
     const host=el.closest("dialog")??document.body;
     const drag:View={host,source,left:0,top:0,initial:position(x,y)};
     current=drag;oldScroll=rail.scrollTop;
     rail.dataset.collecting="true";document.documentElement.dataset.collecting="true";
     if(source.kind!=="chats")rail.scrollTop=0;
     if(link.getBoundingClientRect().bottom>innerHeight-10)rail.scrollTop+=link.getBoundingClientRect().top-90;
     render();
     request(scope,{op:"list"}).then(board=>{
       if(current===drag){drag.groups=board.groups.filter(g=>!g.archived);render()}
     }).catch(e=>{if(current===drag){drag.error=errorText(e);render()}});
   }
   function target(){
     const el=document.elementFromPoint(x,y)?.closest<HTMLElement>("[data-drop-id]");
     return el?.closest(".dropBoard")?el.dataset.dropId:undefined;
   }
   function highlight(){
     const v=current;if(!v)return;
     const over=target();
     if(v.over===over)return;
     clearTimeout(preview);v.over=over;v.preview=false;
     if(over==="new")preview=window.setTimeout(()=>{
       if(current===v&&v.over==="new"){v.preview=true;render()}
     },320);
     render();
   }
   function scroll(){
     frame=0;
     const list=document.querySelector<HTMLElement>(".dropList")??
       (current?.source.kind==="chats"?rail:null);
     if(!current||!list)return;
     const rect=list.getBoundingClientRect();
     if(!inside(rect,x,y))return;
     const speed=y<rect.top+27?-1:y>rect.bottom-27?1:0;
     if(!speed)return;
     const now=performance.now(),before=list.scrollTop;
     list.scrollTop+=speed*Math.min(13,Math.max(2,(now-last)*.4));last=now;
     mark();highlight();
     if(before!==list.scrollTop)frame=requestAnimationFrame(scroll);
   }
   function locate(){
     const v=current;if(!v)return;
     mark();
     const box=rail.getBoundingClientRect(),button=link.getBoundingClientRect();
     const collapsed=rail.closest('[data-collapsed="yes"]')&&!rail.dataset.peek;
     if(inside(box,x,y)&&collapsed){
       if(!peek)peek=window.setTimeout(()=>{peek=0;rail.dataset.peek="true";locate()},280);
     }else{clearTimeout(peek);peek=0}
     if(!v.left&&inside(button,x,y)){
       if(!hover)hover=window.setTimeout(()=>{
         hover=0;if(current!==v)return;
         rail.dataset.peek="true";
         v.left=Math.min(innerWidth-340,rail.getBoundingClientRect().right-3);
         v.top=Math.max(8,Math.min(innerHeight-440,link.getBoundingClientRect().top-34));
         render();
       },340);
     }else{clearTimeout(hover);hover=0}
     if(v.left||v.source.kind==="chats"){
       highlight();
       if(!frame)frame=requestAnimationFrame(scroll);
     }
   }
   function move(e:PointerEvent){
     if(!press||e.pointerId!==press.id)return;
     if(!(e.buttons&1)){finish();return}
     x=e.clientX;y=e.clientY;
     if(!current&&Math.hypot(x-press.x,y-press.y)>=7)start();
     if(!current)return;
     e.preventDefault();
     const ghost=document.querySelector<HTMLElement>(".dropGhost");
     if(ghost)ghost.style.transform=position(x,y);
     locate();
   }
   function up(e:PointerEvent){
     if(!press||e.pointerId!==press.id)return;
     if(!current){finish();return}
     e.preventDefault();e.stopPropagation();
     x=e.clientX;y=e.clientY;
     const v=current,id=target();
     const chat=recipient();
     if(chat){
       finish();
       if(v.host instanceof HTMLDialogElement)v.host.close();
       window.dispatchEvent(new CustomEvent("sb-insert-chat",{detail:{source:v.source.entry,title:v.source.title}}));
       return;
     }
     const group=v.groups?.find(g=>g.id===id);
     finish();
     if(!group&&id!=="new")return;
     if(v.host instanceof HTMLDialogElement)v.host.close();
     if(id==="new"){warn("");create(v.source)}
     else if(group){
       if(group[v.source.kind].includes(v.source.entry))tell({message:"Already in collection · "+group.name});
       else void save({op:"drop",id:group.id,...command(v.source)});
     }
   }
   function key(e:KeyboardEvent){
     if(e.key==="Escape"&&current){e.preventDefault();e.stopPropagation();finish();return}
     if(e.key==="Enter"&&e.altKey&&!e.repeat&&!press){
       const item=sourceAt(e.target);
       if(item){e.preventDefault();e.stopPropagation();const {entry:id,title,kind}=item.source;
         window.dispatchEvent(new CustomEvent("sb-collect",{detail:{id,title,kind}}))}
     }
   }
   function click(e:MouseEvent){
     if(suppress&&e.detail){suppress=false;e.preventDefault();e.stopPropagation()}
   }
   function lost(e:PointerEvent){if(press?.id===e.pointerId)finish()}
   const ac=new AbortController(),options={capture:true,signal:ac.signal};
   document.addEventListener("pointerdown",down,options);
   document.addEventListener("pointermove",move,options);
   document.addEventListener("pointerup",up,options);
   document.addEventListener("lostpointercapture",lost,options);
   document.addEventListener("pointercancel",lost,options);
   document.addEventListener("click",click,options);
   document.addEventListener("keydown",key,options);
   window.addEventListener("blur",finish,{signal:ac.signal});
   window.addEventListener("resize",finish,{signal:ac.signal});
   document.addEventListener("visibilitychange",finish,{signal:ac.signal});
   return ()=>{ac.abort();finish()};
 },[path,scope,save]);

 return <>
   {view&&createPortal(<DragPreview view={view}/>,view.host)}
   {pending&&<Dialog title="New collection" busy={busy} close={()=>create(undefined)}>
     <div className="dropAttached"><Icon name={pending.type}/><div><small>First item · {typeName(pending.type)}</small><strong dir="auto">{pending.title}</strong></div></div>
     <NameForm busy={busy} submit={name=>void save({op:"drop-new",name,...command(pending)})}/>
     {issue&&<p role="alert">{issue}</p>}
   </Dialog>}
   {(notice||busy&&!pending)&&createPortal(<div className="dropToast" role={notice?.error?"alert":"status"}>
     <Icon name={notice?"collections":"refresh"}/><span>{notice?.message??"Saving…"}</span>
     {notice?.undo&&<button onClick={()=>void save(notice.undo!)}>Undo</button>}
     {notice&&<button aria-label="Dismiss collection message" onClick={()=>tell(undefined)}><Icon name="close"/></button>}
   </div>,document.body)}
 </>;
}

function position(x:number,y:number){
 return "translate3d("+Math.round(Math.min(x+16,innerWidth-254))+"px,"+Math.round(y>innerHeight-90?y-72:y+16)+"px,0)";
}
function DragPreview({view:v}:{view:View}){
 const s=v.source;
 return <>

   <div className="dropGhost" style={{transform:v.initial}} aria-hidden="true"><Icon name={s.type}/><div><small>{typeName(s.type)} · {v.left?"Release on a collection":s.kind==="chats"?"Drop in message or Collections":"Drag to Collections"}</small><strong dir="auto">{s.title}</strong></div></div>
   {!!v.left&&<div className="dropBoard" style={{left:v.left,top:v.top}} role="group" aria-label="Drop into Collections">
     <header><Icon name="collections"/>Add to collection <kbd>Esc</kbd></header>
     <div className="dropList">
       {v.error?<p role="alert">{v.error}</p>:!v.groups?<p>Loading collections…</p>:!v.groups.length?<p>Create your first collection below.</p>:
         v.groups.map(g=>{
           const has=g[s.kind].includes(s.entry);
           return <div key={g.id} data-drop-id={g.id} data-over={v.over===g.id}>
             <Mark group={g}/><div><strong dir="auto">{g.name}</strong>
             <small>{has?"Already in collection":v.over===g.id?"Release to add":g.files.length+" files · "+g.chats.length+" chats"}</small></div>
             <Icon name={has?"check":"plus"}/>
           </div>;
         })}
     </div>
     {!v.error&&v.groups&&<div data-drop-id="new" data-over={v.over==="new"}>
       <Icon name="newFolder"/><div><strong>New collection</strong>
       {v.preview&&<small dir="auto">Release to name it · {s.title}</small>}</div>
     </div>}
   </div>}
 </>;
}
