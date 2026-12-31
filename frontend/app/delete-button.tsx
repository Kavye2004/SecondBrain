"use client";

import {useContext} from "react";
import {RowActions} from "./row-actions";
import {Scope} from "./source-content";
import type {Ticket} from "@second-brain/shared/src/trash.mjs";
import {trash,trashProblem} from "./delete-item";
import type {library,renameItem} from "./session";
type Item=Extract<Awaited<ReturnType<typeof library>>,{state:"ready"}>["items"][number];

export function ItemActions({item,rename,removed}:{item:Item;rename:typeof renameItem;removed:(ticket:Ticket,title:string)=>void}) {
  const scope=useContext(Scope);
  return <RowActions resource="item" id={item.id} title={item.title} reset={!!item.customTitle}
    description={[item.type,item.status,item.date].join(" · ")}
    rename={async value=>await rename(item.id,value,scope)?null:"Could not rename this item. Check your connection and retry."}
    remove={async()=>{
      try{
        const receipt=await trash(scope,{op:"move",id:item.id});
        removed(receipt,item.title);
        return null;
      }catch(e){return trashProblem(e)}
    }}/>;
}
