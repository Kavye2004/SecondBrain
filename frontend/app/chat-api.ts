import {resolveBehaviour,validStyle} from "@second-brain/shared/src/reply-style.mjs";
import {validIds,validLink,type Linked,type LinkCommand,type Preview} from "@second-brain/shared/src/linked-chat.mjs";
import {validProject,type ProjectScope,type ProjectAnswer} from "@second-brain/shared/src/project-tree.mjs";
import {validSelection,sameSelection,allowedCitations,type Selection} from "@second-brain/shared/src/chat-scope.mjs";
import { parseRelations, type Relations } from "@second-brain/shared/src/relations.mjs";
import type { GraphChat } from "./graph";
import { chatTitle } from "./chat-title";
type Citation = { label: number; item_id: string; title: string | null; source_type: string; excerpt: string };
type Answer = { linked?:Linked[]; project?:ProjectAnswer; selection?:Selection; status: "answered" | "insufficient_context"; answer: string; citations: Citation[] };
export type Turn = { id?:string; question: string; result: Answer };
export type Conversation = { id: string; created_at: string; pinned?: boolean; title: string };
export type ChatRequest =
  | {kind:"context";cmd:Exclude<LinkCommand,{op:"send"}>}
  | { kind: "related" }
  | { kind: "graph"; offset: number }
  | { kind: "list"; offset: number; query?: string }
  | { kind: "delete"; id: string }
  | { kind: "pin"; id: string; pinned: boolean }
  | { kind: "rename"; id: string; title: string | null }
  | { kind: "open"; id: string; offset: number }
  | { kind: "ask"; style?:import("@second-brain/shared").BehaviourSettings; links?:string[]; once?:number; contextProject?:string|null; contextTitle?:string; id: string | null; question: string; project?:ProjectScope; selection?:Selection };
export type ChatResponse =
  | {context:Preview}|{applied:string}|{suggestion:string;model:boolean}
  | { related: Relations }
  | { graph: GraphChat[] }
  | { sessions: Conversation[] }
  | { turns: Turn[]; contextIds?:string[];contextProject?:string|null; isPinned?: boolean; customTitle?: string | null }
  | { deleted: string }
  | { pinned: boolean }
  | { renamed: string | null }
  | { id: string; turn: Turn }
  | { error: string; id?: string };

const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
function check(ok: unknown): asserts ok {
  if (!ok) throw new Error("Invalid response");
}
function answer({ status, answer, citations, selection, project, linked }: Answer): Answer {
  if(linked!==undefined){
    check(Array.isArray(linked)&&validIds(linked.map(t=>t.id))&&linked.every(t=>typeof t.title==="string"&&
      Number.isSafeInteger(t.count)&&Array.isArray(t.turns)&&t.turns.length>0&&t.turns.length<=2&&
      t.turns.every(r=>uuid.test(r.id)&&Number.isSafeInteger(r.n)&&r.n>0&&r.n<=t.count)));
  }
  if(project!==undefined){
    check(!selection&&project&&validProject({id:project.id,nested:project.nested})&&typeof project.name==="string"&&Number.isInteger(project.count));
  }
  if(selection!==undefined){
    check(validSelection(selection));
    check(status!=="answered"||allowedCitations(selection,citations.map(c=>c.item_id)));
  }
  check(typeof answer === "string" && answer.trim() && Array.isArray(citations));
  check((status === "answered" && citations.length > 0 && citations.length <= 5) ||
    (status === "insufficient_context" && citations.length === 0));
  return { status, answer,...(linked?{linked}:{}),...(project?{project}:{}),...(selection?{selection}:{}), citations: citations.map(({ label, item_id, title, source_type, excerpt }: Citation) => {
    check(Number.isInteger(label) && label > 0 && typeof item_id === "string" &&
      (title === null || typeof title === "string") && typeof source_type === "string" && typeof excerpt === "string");
    return { label, item_id, title, source_type, excerpt };
  }) };
}

export async function chatRequest(input: ChatRequest, auth: { api: string; token: string } | null,
  request = fetch): Promise<ChatResponse> {
  const expired = "Session expired. Reload and sign in again.";
  if (!auth) return { error: expired };
  const invalid = { error: "Check the conversation or question and try again." };
  const contextCall=(cmd:LinkCommand)=>request(auth.api+"/chat/context",{
    method:"POST",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(cmd.op==="send"?155000:40000),
    headers:{Authorization:"Bearer "+auth.token,"Content-Type":"application/json"},body:JSON.stringify(cmd)
  });
  if(input?.kind==="context"){
    const cmd=input.cmd;
    if(!validLink(cmd)||!["preview","apply","suggest"].includes(cmd.op))return invalid;
    try{
      const response=await contextCall(cmd);
      if(!response.ok)return {error:await problem(response)};
      const p=await response.json();
      if(cmd.op==="apply"){check(p.id===cmd.target);return {applied:p.id}}
      if(cmd.op==="suggest"){check(typeof p.suggestion==="string");return {suggestion:p.suggestion,model:p.model===true}}
      check((p.target?.id??null)===cmd.target&&Array.isArray(p.sources)&&validIds(p.sources.map((t:{id:string})=>t.id))&&
        typeof p.stamp==="string"&&[p.target,...p.sources].filter(Boolean).every(t=>typeof t.title==="string"&&Array.isArray(t.samples)));
      return {context:p};
    }catch{return {error:"Could not confirm chat context. Reopen to check."}}
  }
  if (!input || !["related", "graph", "ask", "open", "list", "rename", "pin", "delete"].includes(input.kind)) return invalid;
  if (input.kind !== "related" && input.kind !== "graph" && input.kind !== "list" && !(input.kind === "ask" && input.id === null) &&
      (typeof input.id !== "string" || !uuid.test(input.id))) return invalid;
  if ((input.kind === "graph" || input.kind === "list" || input.kind === "open") && (!Number.isInteger(input.offset) || input.offset < 0 || input.offset > 2147483597)) return invalid;
  const call = (path: string, body?: object, method = body ? "POST" : "GET") => request(auth.api + "/chat/sessions" + path, {
    method, cache: "no-store", redirect: "error",
    signal: AbortSignal.timeout(body && "question" in body ? 125000 : 15000),
    headers: { Authorization: "Bearer " + auth.token, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  async function problem(response: Response) {
    if (response.status === 401) return expired;
    if (response.status === 403) return "This account cannot access chat.";
    if (response.status === 404) return "Conversation unavailable. Check saved chats.";
    if (response.status === 400) return "Check your question or behaviour command.";
    if (response.status === 429) return "Local chat is busy. Try again shortly.";
    const code = (await response.json().catch(() => null))?.error?.code;
    const messages:Record<string,string>={
      LINK_SETUP:"Run the 15.8.1 preflight and check 0024 and 0025.", LINK_CHANGED:"Chats changed. Reload and review chat context again.",
      LINK_PROJECT:"Use chats from the same active project. Project chats use project files only.",
      LINK_CYCLE:"Choose up to three different chats without linking back to the destination.",
      LINK_EMPTY:"Choose a chat with at least one saved answer.",LINK_MISSING:"A chat is unavailable. Review the links again.",
      LINK_QUESTION:"Check your question or behaviour command."
    };
    if(Object.hasOwn(messages,code))return messages[code];
    if(code==="PROJECT_CHANGED")return "Project unavailable or changed. Reload Projects before retrying.";
    if(code==="PROJECT_EMPTY")return "No ready files in this scope. Add files or include subprojects.";
    if(code==="PROJECT_INDEX")return "No current search index in this project. Wait for indexing.";
    if(code==="PROJECT_SETUP")return "Check migration 0020.";
    if(code==="SELECTION_UNAVAILABLE")return "A selected source is no longer available. Refresh or change your sources.";
    if(code==="SELECTION_NOT_INDEXED")return "A selected source needs indexing. Wait for processing or change your sources.";
    if (code === "CHAT_DISABLED") return "Enable semantic search and RAG chat on the backend.";
    if (code === "HISTORY_UNAVAILABLE") return "Chat history unavailable. Check the session database.";
    return "Chat unavailable. Check Ollama and saved chats before retrying.";
  }
  let id: string | undefined;
  try {
    if (input.kind === "related") {
      const response = await call("/graph/related");
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        if (response.status === 401) return { error: expired };
        return {error: problem?.error?.code === "SEARCH_DISABLED"
          ? "Semantic search is off." : "Related sources unavailable. Check migration 0012 or retry."};
      }
      return {related:parseRelations(await response.json())};
    }
    if (input.kind === "graph") {
      const response = await call("/graph?offset=" + input.offset);
      if (!response.ok) return { error: response.status === 503 ? "Map unavailable. Check migration 0010." : await problem(response) };
      const { graph } = await response.json();
      check(Array.isArray(graph) && graph.length <= 50);
      return { graph: graph.map(({ id, first_question, custom_title, links }) => {
        check(typeof id === "string" && uuid.test(id) && Array.isArray(links));
        return { id, title: chatTitle(first_question, custom_title), links: links.map(({ item_id, turns }) => {
          check(typeof item_id === "string" && uuid.test(item_id) && Number.isSafeInteger(turns) && turns > 0);
          return { item_id, turns };
        }) };
      }) };
    }
    if (input.kind === "delete") {
      const response = await call("/" + input.id, undefined, "DELETE");
      if (response.status !== 204) return { error: await problem(response) };
      return { deleted: input.id };
    }
    if (input.kind === "pin") {
      if (typeof input.pinned !== "boolean") return invalid;
      const response = await call("/" + input.id + "/pin", { pinned: input.pinned }, "PATCH");
      if (!response.ok) return { error: await problem(response) };
      check((await response.json()).pinned === input.pinned);
      return { pinned: input.pinned };
    }
    if (input.kind === "rename") {
      if (input.title !== null && (typeof input.title !== "string" || !input.title.trim() ||
          Array.from(input.title).length > 80 || /\p{Cc}/u.test(input.title))) return invalid;
      const title = input.title?.trim() ?? null;
      const response = await call("/" + input.id, { title }, "PATCH");
      if (!response.ok) return { error: await problem(response) };
      check((await response.json()).title === title);
      return { renamed: title };
    }
    if (input.kind === "ask") {
      const question = typeof input.question === "string" ? input.question.trim() : "";
      if (!question || Array.from(question).length > 1000) return invalid;
      if(input.style!==undefined&&!validStyle(input.style))return invalid;
      const parsed=resolveBehaviour(question,input.style);
      if(!parsed.ok)return {error:parsed.error.message};
      const style=input.style&&Object.keys(input.style).length?{style:input.style}:{};
      if(input.selection!==undefined&&!validSelection(input.selection))return invalid;
      if(input.links!==undefined){
        const cmd:LinkCommand={op:"send",...style,once:input.once,project:input.contextProject??null,target:input.id,sources:input.links,question,selection:input.selection,
          ...(!input.id&&input.contextTitle?{title:input.contextTitle}:{})};
        if(input.project||!validLink(cmd))return invalid;
        const response=await contextCall(cmd);
        if(!response.ok)return {error:await problem(response)};
        const raw=await response.json(),result=answer(raw);
        check(uuid.test(raw.sessionId)&&(!input.id||input.id===raw.sessionId)&&
          result.linked?.map(t=>t.id).join()===input.links.join());
        if(input.selection)check(sameSelection(input.selection,result.selection));
        return {id:raw.sessionId,turn:{question,result}};
      }
      if(input.project!==undefined){
        if(!validProject(input.project)||input.selection!==undefined)return invalid;
        const response=await request(auth.api+"/chat"+(input.id?"/sessions/"+input.id+"/messages":""),{
          method:"POST",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(150000),
          headers:{Authorization:"Bearer "+auth.token,"Content-Type":"application/json"},
          body:JSON.stringify({question,...style,project:input.project})
        });
        if(!response.ok)return {error:await problem(response)};
        const raw=await response.json();
        const result=answer(raw);
        check(typeof raw.sessionId==="string"&&uuid.test(raw.sessionId)&&(!input.id||input.id===raw.sessionId)&&
          result.project?.id===input.project.id&&result.project.nested===input.project.nested);
        return {id:raw.sessionId,turn:{question,result}};
      }
      if (input.id === null) {
        const created = await call("", {});
        if (!created.ok) return { error: await problem(created) };
        const key = (await created.json()).id;
        check(typeof key === "string" && uuid.test(key));
        id = key;
      } else id = input.id;
      const response = await call("/" + id + "/messages", { question,...style,...(input.selection?{selection:input.selection}:{}) });
      if (!response.ok) return { error: await problem(response), id };
      const result=answer(await response.json());
      if(input.selection)check(sameSelection(input.selection,result.selection));
      return { id, turn: { question, result } };
    }
    const path = input.kind === "open" ? "/" + input.id + "/messages" : "";
    const query = input.kind === "list" ? input.query ?? "" : "";
    if (typeof query !== "string" || Array.from(query).length > 120 || /\p{Cc}/u.test(query)) return invalid;
    const response = query.trim() ? await call("/search", { query: query.trim(), offset: input.offset }) :
      await call(path + "?offset=" + input.offset);
    if (!response.ok) return { error: await problem(response) };
    const data = await response.json();
    if (input.kind === "list") {
      return { sessions: data.sessions.map(({ id, created_at, last_activity, pinned, first_question, custom_title }: {
        id: string; created_at: string; last_activity?: string; pinned?: boolean; first_question?: string; custom_title?: string;
      }) => {
        check(typeof id === "string" && uuid.test(id) && typeof created_at === "string" && Number.isFinite(Date.parse(created_at)));
        const date = last_activity ?? created_at;
        check(typeof date === "string" && Number.isFinite(Date.parse(date)));
        return { id, ...(pinned === true ? { pinned } : {}), created_at: date, title: chatTitle(first_question, custom_title) };
      }) };
    }
    check(data.custom_title == null || typeof data.custom_title === "string");
    check(data.contextIds===undefined||validIds(data.contextIds));
    return { ...(data.contextIds?{contextIds:data.contextIds,contextProject:data.contextProject??null}:{}), ...(typeof data.pinned === "boolean" ? {isPinned:data.pinned} : {}), ...(data.custom_title !== undefined ? { customTitle: data.custom_title } : {}), turns: data.turns.map(({ id, question, result }: Turn) => {
      check(typeof question === "string");
      return { ...(id&&uuid.test(id)?{id}:{}), question, result: answer(result) };
    }) };
  } catch {
    if (input.kind === "related") return {error:"Related sources unavailable. Refresh the map to retry."};
    return { error: "Could not confirm the response. Check saved chats before retrying.", id };
  }
}
