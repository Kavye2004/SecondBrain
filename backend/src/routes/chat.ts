import {validLink} from "@second-brain/shared/src/linked-chat.mjs";
import {linkedChat,LinkError} from "../services/linked-chat.js";
import {projectAnswer,ProjectError} from "../services/projects.js";
import {validProject,type ProjectScope} from "@second-brain/shared/src/project-tree.mjs";
import {askSelected,priorQuestion,SelectionUnavailable,SelectionNotIndexed} from "../services/scoped-chat.js";
import {validSelection,type Selection} from "@second-brain/shared/src/chat-scope.mjs";
import { followUpTopic, refersToTopic } from "../services/chat-context.js";
import { sessions } from "../db/chat-sessions.js";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { searchEnabled } from "@second-brain/shared/src/embeddings.mjs";
import { createAuthPreHandler, type AuthPreHandler } from "../plugins/auth.js";
import { resolveBehaviour } from "../services/behaviour.js";
import { askSavedItems, InvalidChatResponse } from "../services/rag-chat.js";

const authenticate = createAuthPreHandler();
const chatEnabled = () => searchEnabled() && process.env.RAG_CHAT_ENABLED === "1";

export async function chatRoute(app: FastifyInstance, deps: {
  authenticate?: AuthPreHandler;
  enabled?: typeof chatEnabled;
  ask?: typeof askSavedItems;
  scoped?: typeof askSelected;
  linked?:typeof linkedChat;
  project?:typeof projectAnswer;
  store?: typeof sessions;
} = {}) {
  let active = 0;
  const store = deps.store ?? sessions;
  const auth = deps.authenticate ?? authenticate;
  const params = { type: "object", required: ["id"], properties: { id: { type: "string", format: "uuid" } } };
  const querystring = { type: "object", properties: { offset: { type: "integer", minimum: 0, maximum: 2147483597 } } };
  const missing = (reply: FastifyReply) => reply.code(404).send({
    error: { code: "SESSION_NOT_FOUND", message: "Chat session not found." },
  });
  const unavailable = (reply: FastifyReply) => reply.code(503).send({
    error: { code: "HISTORY_UNAVAILABLE", message: "Could not access saved chats." },
  });
  app.addHook("onRequest", async (_request, reply) => {
    reply.header("Cache-Control", "no-store");
  });
  app.post("/chat/context",{onRequest:auth,bodyLimit:8192},async(request,reply)=>{
    const cmd=request.body;
    if(!validLink(cmd))return reply.code(400).send({error:{code:"INVALID_CONTEXT"}});
    const generation=cmd.op==="send"||cmd.op==="suggest";
    if(generation&&!(deps.enabled??chatEnabled)())return reply.code(503).send({error:{code:"CHAT_DISABLED"}});
    if(generation&&active>=2)return reply.code(429).send({error:{code:"CHAT_BUSY"}});
    if(generation)active++;
    try{
      return await (deps.linked??linkedChat)(request.user!.id,cmd);
    }catch(e){
      const code=e instanceof LinkError||e instanceof ProjectError?e.message:
        e instanceof SelectionUnavailable?"SELECTION_UNAVAILABLE":e instanceof SelectionNotIndexed?"SELECTION_NOT_INDEXED":"LINK_UNAVAILABLE";
      return reply.code(["LINK_SETUP","LINK_UNAVAILABLE"].includes(code)?503:409).send({error:{code}});
    }finally{if(generation)active--}
  });
  app.post("/chat/sessions", { onRequest: auth }, async (request, reply) => {
    try {
      return reply.code(201).send(await store.create(request.user!.id));
    } catch {
      return unavailable(reply);
    }
  });
  type Page = { offset?: number };
  type Session = { id: string };
  app.get<{ Querystring: Page }>("/chat/sessions", {
    onRequest: auth, schema: { querystring },
  }, async (request, reply) => {
    try {
      return { sessions: await store.list(request.user!.id, request.query.offset ?? 0) };
    } catch {
      return unavailable(reply);
    }
  });
  app.post<{ Body: Page & { query: string } }>("/chat/sessions/search", {
    onRequest: auth, bodyLimit: 2048,
    schema: { body: { ...querystring, additionalProperties: false, required: ["query"],
      properties: { ...querystring.properties, query: { type: "string", maxLength: 120 } } } },
  }, async (request, reply) => {
    const query = request.body.query.trim();
    if (!query || /[\u0000-\u001f]/u.test(query)) return reply.code(400).send({ error: { code: "INVALID_SEARCH" } });
    try {
      return { sessions: await store.list(request.user!.id, request.body.offset ?? 0, query) };
    } catch { return unavailable(reply); }
  });
  app.delete<{ Params: Session }>("/chat/sessions/:id", {
    onRequest: auth, bodyLimit: 1024, schema: { params },
  }, async (request, reply) => {
    if (request.body !== undefined) return reply.code(400).send();
    try {
      if (!await store.remove(request.user!.id, request.params.id)) return missing(reply);
      return reply.code(204).send();
    } catch { return unavailable(reply); }
  });
  app.patch<{ Params: Session; Body: { pinned: boolean } }>("/chat/sessions/:id/pin", {
    onRequest: auth, bodyLimit: 1024, schema: { params, body: {
      type: "object", required: ["pinned"], additionalProperties: false, properties: { pinned: { type: "boolean" } },
    } },
  }, async (request, reply) => {
    try {
      if (!await store.pin(request.user!.id, request.params.id, request.body.pinned)) return missing(reply);
      return { pinned: request.body.pinned };
    } catch { return unavailable(reply); }
  });
  app.patch<{ Params: Session; Body: { title: string | null } }>("/chat/sessions/:id", {
    onRequest: auth, bodyLimit: 1024,
    schema: { params, body: { type: "object", required: ["title"], additionalProperties: false,
      properties: { title: { type: "string", nullable: true, maxLength: 80 } } } },
  }, async (request, reply) => {
    const title = request.body.title === null ? null : request.body.title.trim();
    if (title !== null && (!title || /[\u0000-\u001f\u007f]/u.test(title))) {
      return reply.code(400).send({ error: { code: "INVALID_TITLE" } });
    }
    try {
      if (!await store.rename(request.user!.id, request.params.id, title)) return missing(reply);
      return { title };
    } catch { return unavailable(reply); }
  });
  app.get<{ Params: Session; Querystring: Page }>("/chat/sessions/:id/messages", {
    onRequest: auth, schema: { params, querystring },
  }, async (request, reply) => {
    const owner = request.user!.id;
    const id = request.params.id;
    try {
      const session = await store.lookup(owner, id);
      if (!session) return missing(reply);
      return { ...(session.context_ids?{contextIds:session.context_ids,contextProject:session.project_id??null}:{}), custom_title: session.custom_title, pinned: session.pinned, turns: await store.history(owner, id, request.query.offset ?? 0) };
    } catch {
      return unavailable(reply);
    }
  });

  type Question = { style?:import("@second-brain/shared").BehaviourSettings; question: string; project?:ProjectScope; selection?: Selection };
  const options = {
    onRequest: auth,
    bodyLimit: 8192,
    schema: {
      body: {
        type: "object",
        additionalProperties: false,
        required: ["question"],
        properties: { question: { type: "string", minLength: 1, maxLength: 1000 },
          style:{type:"object",additionalProperties:false,properties:{
            mode:{type:"string",enum:["auto","direct","teach"]},detail:{type:"string",enum:["brief","deep"]},format:{type:"string",enum:["bullets","paragraphs"]}}},
          project: {type:"object",required:["id","nested"],additionalProperties:false,properties:{id:{type:"string",format:"uuid"},nested:{type:"boolean"}}},
          selection: {type:"object",required:["mode","ids"],additionalProperties:false,
            properties:{mode:{type:"string",enum:["ask","compare"]},
              ids:{type:"array",minItems:1,maxItems:5,uniqueItems:true,items:{type:"string",format:"uuid"}}}} },
      },
    },
  };
  app.post<{ Body: Question }>("/chat", options, (request, reply) => answer(request, reply));
  app.post<{ Params: Session; Body: Question }>("/chat/sessions/:id/messages", {
    ...options, schema: { ...options.schema, params },
  }, (request, reply) => answer(request, reply, request.params.id));

  async function answer(request: FastifyRequest<{ Body: Question }>, reply: FastifyReply, id?: string) {
    const selection=request.body.selection;
    const project=request.body.project;
    if(project!==undefined&&(selection!==undefined||!validProject(project)))
      return reply.code(400).send({error:{code:"INVALID_PROJECT"}});
    if(selection!==undefined&&!validSelection(selection))
      return reply.code(400).send({error:{code:"INVALID_SELECTION",message:"Check your source selection."}});
    if (!request.body.question.trim()) {
      return reply.code(400).send({ error: { code: "INVALID_QUESTION", message: "Enter a question." } });
    }
    if (!(deps.enabled ?? chatEnabled)()) {
      return reply.code(503).send({ error: { code: "CHAT_DISABLED", message: "Enable semantic search and RAG chat first." } });
    }
    const behaviour = resolveBehaviour(request.body.question,request.body.style);
    if (!behaviour.ok) return reply.code(400).send({ error: behaviour.error });
    if (active >= 2) {
      return reply.header("Retry-After", "2").code(429).send({
        error: { code: "CHAT_BUSY", message: "Local chat is busy. Try again shortly." },
      });
    }

    active++;
    try {
      const owner = request.user!.id;
      if(id){
        const session=await store.lookup(owner,id);
        if(!session)return missing(reply);
        if(session.context_ids?.length)return reply.code(409).send({error:{code:"LINK_CHANGED"}});
      }
      const question = behaviour.message.trim();
      if(project)return await (deps.project??projectAnswer)(owner,id??null,project,question,request.body.question,behaviour.settings);
      const ask = deps.ask ?? askSavedItems;
      let result: Awaited<ReturnType<typeof askSavedItems>>;
      if(selection){
        const previous=id&&refersToTopic(question)
          ?priorQuestion((await store.recent(owner,id))[0],selection):undefined;
        result=await (deps.scoped??askSelected)(owner,question,behaviour.settings,selection,previous);
      } else if (id && refersToTopic(question)) {
        const topic = followUpTopic(await store.recent(owner, id));
        result = topic
          ? await ask(owner, question, behaviour.settings, undefined, undefined, topic)
          : { status: "insufficient_context", answer: "Which saved item do you mean?", citations: [] };
      } else {
        result = await ask(owner, question, behaviour.settings);
      }
      if (id) await store.save(owner, id, request.body.question, result);
      return result;
    } catch (error) {
      if(error instanceof ProjectError)return reply.code(409).send({error:{code:error.message}});
      if(error instanceof SelectionUnavailable)return reply.code(409).send({
        error:{code:"SELECTION_UNAVAILABLE",message:"One or more selected sources are unavailable."}});
      if(error instanceof SelectionNotIndexed)return reply.code(409).send({
        error:{code:"SELECTION_NOT_INDEXED",message:"Some selected sources have no current search index."}});
      if (error instanceof InvalidChatResponse) {
        return reply.code(502).send({ error: { code: "CHAT_INVALID_ANSWER", message: error.message } });
      }
      return reply.code(503).send({
        error: { code: "CHAT_UNAVAILABLE", message: "Check the search migration and local Ollama models." },
      });
    } finally {
      active--;
    }
  }
}
