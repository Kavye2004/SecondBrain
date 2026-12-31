import {trashCommand,type TrashCommand} from "@second-brain/shared/src/trash.mjs";
import type { FastifyInstance } from "fastify";
import { createAuthPreHandler, type AuthPreHandler } from "../plugins/auth.js";

const files = new Map([
  ["pdf", ["secondbrain-pdfs", "pdf"]],
  ["image", ["secondbrain-images", "png", "jpg"]],
  ["audio", ["secondbrain-audio", "wav", "m4a"]],
  ["video", ["secondbrain-videos", "mp4", "mov"]],
]);

type Row = { file_size_bytes: number | null; source_type: string; raw_file_ref: string | null; status: string };
export async function removeSaved(owner: string, id: string, store: {
  read: (owner: string, id: string) => Promise<Row | null>;
  unlink: (bucket: string, path: string) => Promise<void>;
  erase: (owner: string, id: string, row: Row) => Promise<boolean>;
}) {
  const row = await store.read(owner, id);
  if (!row) return "missing";
  const format = files.get(row.source_type);
  if (!format && !["text", "article"].includes(row.source_type)) return "blocked";
  const path = row.raw_file_ref;
  if (path !== null) {
    if (!format || !format.slice(1).some(ext => path === owner + "/" + id + "." + ext)) return "blocked";
    // Keep the reference for retry if storage fails. Removing an absent object is idempotent.
    await store.unlink(format[0]!, path);
  } else if (format && row.file_size_bytes !== null && row.status === "processing") return "uploading";
  return await store.erase(owner, id, row) ? "deleted" : "missing";
}

export class TrashError extends Error {}
async function call(owner:string,cmd:object){
  const {supabase}=await import("../db/supabase.js");
  const {data,error}=await supabase.rpc("library_trash_v1",{p_owner:owner,p_cmd:cmd})
    .abortSignal(AbortSignal.timeout(20000));
  if(error){
    const names:Record<string,string>={SB404:"MISSING",SB409:"PROCESSING",SB410:"STALE",SB412:"DEPENDENCIES",
      PGRST202:"SETUP","42883":"SETUP","42P01":"SETUP","23505":"CONFLICT"};
    throw new TrashError(names[error.code]??"UNAVAILABLE");
  }
  if(!data)throw new TrashError("UNAVAILABLE");
  return data;
}
async function unlink(bucket:string,path:string){
  const {supabase}=await import("../db/supabase.js");
  const {error}=await supabase.storage.from(bucket).remove([path]);
  if(error)throw new TrashError("STORAGE");
}
export async function executeTrash(owner:string,cmd:TrashCommand,deps:{rpc?:typeof call;unlink?:typeof unlink}={}){
  const rpc=deps.rpc??call;
  if(cmd.op!=="purge")return rpc(owner,cmd);
  const {id,ticket}=cmd;
  const step=(op:string)=>rpc(owner,{op,id,ticket});
  let claimed=false;
  async function claim(){
    if(!claimed){
      const result=await step("claim");
      if(result.id!==id)throw new TrashError("STALE");
      claimed=true;
    }
  }
  const result=await removeSaved(owner,id,{
    read:()=>step("inspect"),
    unlink:async(bucket,path)=>{
      await claim();
      await (deps.unlink??unlink)(bucket,path);
    },
    erase:async()=>{
      await claim();
      return (await step("finish")).id===id;
    }
  });
  if(result!=="deleted")throw new TrashError(result==="blocked"?"BLOCKED":"STALE");
  return {id};
}

// Older clients must never bypass Trash, including when migration 0026 is missing.
async function remove(owner:string,id:string):Promise<"deleted"|"missing"|"uploading"|"blocked">{
  try{await executeTrash(owner,{op:"move",id});return "deleted"}
  catch(e){
    if(e instanceof TrashError&&e.message==="MISSING")return "missing";
    if(e instanceof TrashError&&e.message==="PROCESSING")return "uploading";
    throw e;
  }
}

export async function deleteItemRoute(app: FastifyInstance, deps: {
  authenticate?: AuthPreHandler; remove?: typeof remove; execute?:typeof executeTrash;
} = {}) {
  app.post("/items/trash",{onRequest:deps.authenticate??createAuthPreHandler(),bodyLimit:2048},async(req,reply)=>{
    reply.header("Cache-Control","private, no-store");
    if(!trashCommand(req.body))return reply.code(400).send({error:{code:"BAD_COMMAND"}});
    try{return await (deps.execute??executeTrash)(req.user!.id,req.body)}
    catch(e){
      const code=e instanceof TrashError?e.message:"UNAVAILABLE";
      return reply.code(["SETUP","STORAGE","UNAVAILABLE"].includes(code)?503:409).send({error:{code}});
    }
  });
  app.delete<{ Params: { id: string } }>("/items/:id", {
    onRequest: deps.authenticate ?? createAuthPreHandler(), bodyLimit: 1024,
    schema: { params: { type: "object", required: ["id"], properties: { id: { type: "string", format: "uuid" } } } },
  }, async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    if (request.body !== undefined) return reply.code(400).send();
    try {
      const result = await (deps.remove ?? remove)(request.user!.id, request.params.id.toLowerCase());
      if (result === "deleted") return reply.code(204).send();
      if (result === "missing") return reply.code(404).send();
      if (result === "uploading") return reply.code(409).send();
      return reply.code(422).send();
    } catch {
      return reply.code(503).send();
    }
  });
}
