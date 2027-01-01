import {reasonCandidate,reviewReason} from "./teach-evidence.js";
import {answerPlan} from "@second-brain/shared/src/reply-style.mjs";
import {resolveBehaviour,presentAnswer} from "./behaviour.js";
import type {BehaviourSettings} from "@second-brain/shared";
import {embedText} from "@second-brain/shared/src/embeddings.mjs";
import {validSelection,allowedCitations,sameSelection,type Selection} from "@second-brain/shared/src/chat-scope.mjs";
import {generateAnswer,InvalidChatResponse} from "./rag-chat.js";
import {rank} from "./passage-search.js";
import {verifyAnswer,wrongProperty} from "./evidence.js";
import {quantityMismatch} from "./answer-fit.js";

export class SelectionUnavailable extends Error {}
export class SelectionNotIndexed extends Error {}

async function readyItems(owner:string, ids:string[]):Promise<string[]>{
  const {supabase}=await import("../db/supabase.js");
  const {data,error}=await supabase.from("item").select("id").eq("user_id",owner)
    .eq("status","ready").in("id",ids).abortSignal(AbortSignal.timeout(8000));
  if(error||!data)throw Error("Selection unavailable");
  return data.map(row=>row.id);
}

export function priorQuestion(value:unknown,selection:Selection):string|undefined{
  const turn=value as {question?:unknown;result?:{selection?:unknown;status?:string;citations?:{item_id:string}[]}}|undefined;
  const result=turn?.result;
  if(typeof turn?.question!=="string"||turn.question.length>1000||result?.status!=="answered"||
    !sameSelection(result.selection,selection)||!Array.isArray(result.citations)||
    !allowedCitations(selection,result.citations.map(c=>c?.item_id)))return;
  const previous=resolveBehaviour(turn.question);
  return previous.ok?previous.message.trim():undefined;
}

type Dependencies={
  ready?:typeof readyItems;embed?:typeof embedText;ranked?:typeof rank;
  generate?:typeof generateAnswer;review?:typeof verifyAnswer;trace?:(reason:string)=>void;
};

export async function askSelected(owner:string,question:string,settings:BehaviourSettings,
  selection:Selection,previous?:string,deps:Dependencies={}){
  if(!validSelection(selection))throw new SelectionUnavailable();
  const ids=selection.ids;
  const permitted=new Set(await (deps.ready??readyItems)(owner,ids));
  if(permitted.size!==ids.length||ids.some(id=>!permitted.has(id)))throw new SelectionUnavailable();

  // Migration 0013 intersects p_owner AND p_ids before computing distances.
  // Do not call the library-wide note, definition, comparison or chat fallback paths.
  const vector=await (deps.embed??embedText)(previous?previous+"\n"+question:question,"query");
  const hits=await (deps.ranked??rank)(owner,vector,ids.length,ids);
  const valid=hits.filter(h=>ids.includes(h.id)&&Number.isFinite(h.similarity)&&h.passage?.trim());
  const matched=ids.map(id=>valid.find(h=>h.id===id));
  if(matched.some(row=>!row))throw new SelectionNotIndexed();
  const rows=matched.flatMap(row=>row?[row]:[]);
  const sources=rows.map((row,i)=>({label:i+1,passage:row.passage}));
  const missing={
    status:"insufficient_context" as const,
    answer:selection.mode==="compare"?"I couldn’t verify a comparison across every selected source.":
      "I couldn’t verify an answer in the selected sources.",citations:[],selection,
  };
  const started=Date.now();
  const raw=await (deps.generate??generateAnswer)(question,sources,settings,previous,selection.mode);
  if(!raw||typeof raw!=="object")throw new InvalidChatResponse("Invalid scoped result.");
  const {answer,citations,status}=raw as Record<string,unknown>;
  function decline(reason:string){deps.trace?.(reason);return missing}
  async function retry(reason:string){
    deps.trace?.(reason);
    if(ids.length!==1||selection.mode!=="ask"||previous||!settings.mode||
       answerPlan(question,settings.mode).kind!=="teach"||Date.now()-started>65000)return missing;
    const row=rows[0],candidate=reasonCandidate(question,row.passage);
    if(!candidate||quantityMismatch(question,candidate)||
       wrongProperty(question,candidate,[row.passage]))return missing;
    deps.trace?.("teach-quote-review");
    const labels=await (deps.review??reviewReason)(question,candidate,sources,undefined,deps.trace,false)
      .catch(()=>[] as number[]);
    if(labels.length!==1||labels[0]!==1||!allowedCitations(selection,[row.id]))return decline("teach-quote-declined");
    deps.trace?.("teach-quote-verified");
    return {status:"answered" as const,answer:presentAnswer(candidate,settings),selection,
      citations:[{label:1,item_id:row.id,title:row.title,source_type:row.source_type,excerpt:row.passage}]};
  }
  if(status==="insufficient_context")return retry("draft-abstained");
  if(status!=="answered"||typeof answer!=="string"||!answer.trim()||answer.length>4000||
    !Array.isArray(citations)||!citations.length||citations.length>ids.length||
    !citations.every(n=>Number.isInteger(n)&&n>=1&&n<=ids.length)){
    throw new InvalidChatResponse("Invalid scoped answer or citation.");
  }
  const drafts=sources.filter(source=>citations.includes(source.label));
  if(selection.mode==="compare"&&drafts.length!==ids.length)return decline("draft-missing-sources");
  if(quantityMismatch(question,answer)||wrongProperty(question,answer,drafts.map(r=>r.passage)))return decline("answer-property-mismatch");
  const labels=await (deps.review??verifyAnswer)(question,answer,drafts,previous,deps.trace,selection.mode==="compare");
  if(labels.some(n=>!drafts.some(r=>r.label===n)))return decline("review-invalid-label");
  const checked=rows.flatMap((row,i)=>labels.includes(i+1)?[{
    label:i+1,item_id:row.id,title:row.title,source_type:row.source_type,excerpt:row.passage,
  }]:[]);
  if(!allowedCitations(selection,checked.map(r=>r.item_id)))return retry("review-incomplete-coverage");
  return {status:"answered" as const,answer:presentAnswer(answer,settings),citations:checked,selection};
}
