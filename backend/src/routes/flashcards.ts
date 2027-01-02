import type {FastifyInstance} from "fastify";
import {createAuthPreHandler,type AuthPreHandler} from "../plugins/auth.js";
import {studyPassages,type Source} from "@second-brain/shared/src/study.mjs";
import {changeDeck,validCommand,visibleDeck,type Deck} from "@second-brain/shared/src/flashcards.mjs";

type Snapshot=Deck&{source:Source;stamp:string};
type Store=(user:string,item:string,cmd:{op:"get"}|({op:"save";stamp:string}&Deck))=>Promise<Snapshot|Deck>;
const rpc:Store=async(user,item,cmd)=>{
  const {supabase}=await import("../db/supabase.js");
  const {data,error}=await supabase.rpc("flashcards_v1",{p_owner:user,p_item:item,p_cmd:cmd})
    .abortSignal(AbortSignal.timeout(9000));
  if(error||!data)throw Error(error?.code??"UNAVAILABLE");
  return data;
};
export async function flashcardsRoute(app:FastifyInstance,deps:{authenticate?:AuthPreHandler;run?:Store}={}){
  const run=deps.run??rpc;
  app.post<{Params:{id:string}}>("/items/:id/flashcards",{
    onRequest:deps.authenticate??createAuthPreHandler(),bodyLimit:16384,
    schema:{params:{type:"object",required:["id"],properties:{id:{type:"string",format:"uuid"}}}}
  },async(req,reply)=>{
    reply.header("Cache-Control","private, no-store");
    const owner=req.user!.id,item=req.params.id,cmd=req.body;
    if(!validCommand(cmd))return reply.code(400).send({error:"INVALID"});
    try{
      const deck=await run(owner,item,{op:"get"});
      if(!("source" in deck))throw Error("UNAVAILABLE");
      const rows=studyPassages(deck.source);
      if(cmd.op==="get")return visibleDeck(deck,rows);
      const next=changeDeck(deck,cmd,rows);
      const saved=await run(owner,item,{op:"save",revision:deck.revision,stamp:deck.stamp,cards:next.cards});
      return visibleDeck(saved,rows);
    }catch(e){
      const code=e instanceof Error?e.message:"";
      if(code==="SB404")return reply.code(404).send({error:"MISSING"});
      if(code==="SB409"||code==="CONFLICT")return reply.code(409).send({error:"CONFLICT"});
      if(["SOURCE","FULL","DUPLICATE"].includes(code))return reply.code(422).send({error:code});
      return reply.code(503).send({error:["PGRST202","42883","42P01"].includes(code)?"SETUP":"UNAVAILABLE"});
    }
  });
}
