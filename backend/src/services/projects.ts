import type {BehaviourSettings} from "@second-brain/shared";
import type {Command,ProjectScope,ProjectBoard} from "@second-brain/shared/src/project-tree.mjs";
import {embedText} from "@second-brain/shared/src/embeddings.mjs";
import {askSelected} from "./scoped-chat.js";
import type {rank} from "./passage-search.js";

export class ProjectError extends Error {}
type Ranked={name:string;count:number;hits:Awaited<ReturnType<typeof rank>>;version:string};
async function rpc(name:string,args:Record<string,unknown>){
  const {supabase}=await import("../db/supabase.js");
  const {data,error}=await supabase.rpc(name,args).abortSignal(AbortSignal.timeout(15000));
  if(error){
    if(error.code==="23505")throw new ProjectError("NAME_TAKEN");
    if(["P0001","23503","23514"].includes(error.code))throw new ProjectError("PROJECT_CHANGED");
    if(["PGRST202","42883","42P01"].includes(error.code))throw new ProjectError("PROJECT_SETUP");
    throw Error("Projects unavailable");
  }
  if(!data)throw new ProjectError("PROJECT_CHANGED");
  return data;
}
export async function board(owner:string,cmd:Command):Promise<ProjectBoard>{
  return rpc("project_board_v1",{p_owner:owner,p_cmd:cmd});
}
export async function projectRank(owner:string,scope:ProjectScope,query:string):Promise<Ranked>{
  const vector=await embedText(query,"query");
  return rpc("project_rank_v1",{p_owner:owner,p_id:scope.id,p_nested:scope.nested,p_query:JSON.stringify(vector)});
}
async function finish(owner:string,id:string|null,scope:ProjectScope,version:string,question:string,result:unknown):Promise<string>{
  return rpc("project_finish_v1",{p_owner:owner,p_session:id,p_id:scope.id,p_nested:scope.nested,
    p_version:version,p_question:question,p_result:result});
}

export async function projectAnswer(owner:string,id:string|null,scope:ProjectScope,
 question:string,original:string,settings:BehaviourSettings,deps:{
   lookup?:typeof projectRank;ask?:typeof askSelected;save?:typeof finish
 }={}){
  const ranked=await (deps.lookup??projectRank)(owner,scope,question);
  if(!ranked.count)throw new ProjectError("PROJECT_EMPTY");
  const hits=ranked.hits.filter(h=>Number.isFinite(h.similarity)&&h.passage?.trim());
  if(!hits.length)throw new ProjectError("PROJECT_INDEX");
  const ids=hits.map(h=>h.id);
  // Reuse the independent evidence review with exactly the authorized ranked rows.
  const {status,answer,citations}=await (deps.ask??askSelected)(owner,question,settings,{mode:"ask",ids},undefined,{
    ready:async()=>ids,embed:async()=>[],ranked:async()=>hits,
  });
  if(citations.some(c=>!ids.includes(c.item_id)))throw new ProjectError("PROJECT_CHANGED");
  const result={status,answer,citations,project:{...scope,name:ranked.name,count:ranked.count}};
  const sessionId=await (deps.save??finish)(owner,id,scope,ranked.version,original,result);
  return {...result,sessionId};
}
