"use client";
import {useState,type ReactNode} from "react";
import {range} from "./windowed";
type Window=ReturnType<typeof range>;
export function PageButtons({part,label,turn}:{part:Window;label:string;turn:(page:number)=>void}){
 const {start,end,page,pages,total}=part;
 if(pages<=1)return null;
 return <div role="group" className="sbPages" aria-label={label+" pages"}>
  <button type="button" disabled={!page} aria-label={"Previous "+label} onClick={()=>turn(page-1)}>←</button>
  <span role="status" aria-atomic="true">{start+1}–{end} of {total}</span>
  <button type="button" disabled={page===pages-1} aria-label={"Next "+label} onClick={()=>turn(page+1)}>→</button>
 </div>;
}
export function Paged<T extends {id:string}>({items,size,label,selected,children}:{
 items:T[];size:number;label:string;selected?:string;children:(item:T,rowId:string)=>ReactNode;
}){
 const [choice,choose]=useState<{page:number;anchor?:string}>();
 const requested=choice&&choice.anchor===selected?choice.page:
  selected?Math.floor(items.findIndex(item=>item.id===selected)/size):0;
 const part=range(items.length,requested,size);

 function turn(page:number){
  choose({page,anchor:selected});
  const next=items[page*size]?.id;
  requestAnimationFrame(()=>{
   if(!next)return;
   const start=document.getElementById("sb-"+label+"-"+next);
   const row=start?.querySelector<HTMLElement>("button");
   row?.focus({preventScroll:true});
   row?.scrollIntoView({block:"nearest"});
  });
 }
 return <>
  {items.slice(part.start,part.end).map(item=>children(item,"sb-"+label+"-"+item.id))}
  <PageButtons part={part} label={label} turn={turn}/>
 </>;
}
