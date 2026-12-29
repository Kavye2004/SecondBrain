"use client";

import type { Conversation, ChatRequest } from "./chat-api";
import { RowActions } from "./row-actions";

export function ChatActionsMenu({row,busy,protectDraft,run,current=false,reset=false}:{
  current?:boolean;reset?:boolean;row:Pick<Conversation,"id"|"title"|"pinned">;
  busy:boolean;protectDraft:boolean;run:(input:ChatRequest)=>Promise<void>;
}) {
  const {id,title,pinned}=row;
  return <RowActions id={id} title={title} resource="chat" busy={busy} protectedDraft={protectDraft}
    description={current?"Current conversation":"Saved chat"} reset={reset}
    pin={current && pinned===undefined ? undefined : {active:!!pinned,toggle:()=>run({kind:"pin",id,pinned:!pinned})}}
    rename={value=>run({kind:"rename",id,title:value})} remove={()=>run({kind:"delete",id})}/>;
}
