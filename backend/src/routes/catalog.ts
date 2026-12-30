import type { FastifyInstance } from "fastify";
import type { AuthPreHandler } from "../plugins/auth.js";

const store = {
  async page(owner: string, offset: number, query?: string) {
    const { supabase } = await import("../db/supabase.js");
    const rpc = query === undefined
      ? supabase.rpc("library_catalog_v1", { p_owner:owner })
      : supabase.rpc("library_matches_v1", { p_owner:owner, p_query:query });
    const {data,error} = await rpc.range(offset,offset+199).abortSignal(AbortSignal.timeout(8000));
    if (error || !data) throw Error("Catalog unavailable");
    return data as {id:string}[];
  },
  async read(owner:string,id:string):Promise<{id:string;extracted_text:string|null;summary:string|null;video_cues:unknown;summary_manual?:boolean}|null> {
    const {supabase} = await import("../db/supabase.js");
    const table=supabase.from("item");
    // Keep source reading available during the 0022 rollout.
    const query=(legacy:boolean)=>(
      legacy ? table.select("id,extracted_text,summary,video_cues")
             : table.select("id,extracted_text,summary,video_cues,summary_manual")
    ).eq("user_id",owner).eq("id",id)
      .or("file_size_bytes.is.null,raw_file_ref.not.is.null,status.neq.processing")
      .abortSignal(AbortSignal.timeout(10000)).maybeSingle();
    const result=await query(false);
    const {data,error}=result.error?.code==="42703"?await query(true):result;
    if (error) throw Error("Reader unavailable");
    return data;
  },
};

export function catalogRoutes(app: FastifyInstance, authenticate: AuthPreHandler, db = store) {
  async function list(owner:string, query?:string) {
    const records = new Map<string,{id:string}>();
    const start = Date.now();
    for (let offset=0; ; offset+=200) {
      if (Date.now()-start > 9500) throw Error("Catalog timed out");
      const rows = await db.page(owner,offset,query);
      for (const row of rows) records.set(row.id,row);
      if (rows.length<200) break;
    }
    return query === undefined ? [...records.values()] : [...records.keys()];
  }
  app.get("/items/catalog",{preHandler:authenticate},async (req,reply)=>{
    reply.header("Cache-Control","private, no-store");
    const start = performance.now();
    try {
      const records = await list(req.user!.id);
      reply.header("Server-Timing","catalog;dur="+Math.round(performance.now()-start));
      return records;
    } catch { return reply.code(503).send(); }
  });
  app.post<{Body:{query:string}}>("/items/matches",{preHandler:authenticate,bodyLimit:8192,
    schema:{body:{type:"object",required:["query"],additionalProperties:false,
      properties:{query:{type:"string",minLength:1,maxLength:1000}}}}}, async(req,reply)=>{
    reply.header("Cache-Control","private, no-store");
    try {return await list(req.user!.id,req.body.query);}
    catch {return reply.code(503).send();}
  });
  app.get<{Params:{id:string}}>("/items/:id/content",{preHandler:authenticate,
    schema:{params:{type:"object",required:["id"],properties:{id:{type:"string",format:"uuid"}}}}},async(req,reply)=>{
    reply.header("Cache-Control","private, no-store");
    try {
      const record = await db.read(req.user!.id,req.params.id);
      return record ?? reply.code(404).send();
    } catch {return reply.code(503).send();}
  });
}
