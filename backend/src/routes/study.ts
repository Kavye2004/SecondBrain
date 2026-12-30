import {chapterPage,type DeepLesson} from "@second-brain/shared/src/chapters.mjs";
import {teachChapter} from "../services/chapter-lesson.js";
import {createHash} from "node:crypto";
import type {FastifyInstance} from "fastify";
import {studyGuide,studyPassages,type Source,type Explanation} from "@second-brain/shared/src/study.mjs";
import {createAuthPreHandler,type AuthPreHandler} from "../plugins/auth.js";
import {explainPassage} from "../services/study.js";

type RecordSource=Source & {status:string};
async function readSource(owner:string,id:string):Promise<RecordSource|null>{
  const {supabase}=await import("../db/supabase.js");
  const {data,error}=await supabase.from("item").select("source_type,status,extracted_text,video_cues")
    .eq("user_id",owner).eq("id",id)
    .or("file_size_bytes.is.null,raw_file_ref.not.is.null,status.neq.processing")
    .abortSignal(AbortSignal.timeout(10000)).maybeSingle();
  if(error)throw Error("Source unavailable");
  return data;
}
type Action={action:"chapter";index:number;revision?:string}|{action:"teach";index:number;revision:string}|{action:"guide";query?:string;page?:number;revision?:string}|
  {action:"explain";index:number;revision:string};
const revision={type:"string",pattern:"^[a-f0-9]{64}$"};
const ordinal={type:"integer",minimum:0,maximum:1000000};

export async function studyRoute(app:FastifyInstance, deps:{
  authenticate?:AuthPreHandler;read?:typeof readSource;
  teach?:(texts:string[])=>Promise<DeepLesson>;
  explain?:(s:string)=>Promise<Explanation>;enabled?:()=>boolean;
}={}){
  const read=deps.read??readSource;
  const enabled=deps.enabled??(()=>process.env.RAG_CHAT_ENABLED==="1");
  let busy=false;
  app.addHook("onRequest",async(_req,reply)=>{reply.header("Cache-Control","private, no-store");});
  app.post<{Params:{id:string};Body:Action}>("/items/:id/study",{
    onRequest:deps.authenticate??createAuthPreHandler(),bodyLimit:2048,
    schema:{params:{type:"object",required:["id"],properties:{id:{type:"string",format:"uuid"}}},
      body:{type:"object",oneOf:[
        {required:["action","index"],additionalProperties:false,properties:{action:{const:"chapter"},index:ordinal,revision}},
        {required:["action","index","revision"],additionalProperties:false,properties:{action:{const:"teach"},index:ordinal,revision}},
        {required:["action"],additionalProperties:false,properties:{action:{const:"guide"},page:ordinal,revision,query:{type:"string",maxLength:140}}},
        {required:["action","index","revision"],additionalProperties:false,properties:{action:{const:"explain"},index:ordinal,revision}},
      ]}},
  },async(req,reply)=>{
    const fail=(status:number,code:string,message:string)=>reply.code(status).send({error:{code,message}});
    const body=req.body;
    const owner=req.user!.id;
    const id=req.params.id;
    try{
      const source=await read(owner,id);
      if(!source)return fail(404,"SOURCE_MISSING","Source unavailable.");
      if(source.status!=="ready")return fail(409,"NOT_READY","This source is not ready.");
      const hash=createHash("sha256").update(JSON.stringify([id,source.source_type,source.extracted_text,source.video_cues])).digest("hex");
      if(body.revision && hash!==body.revision)return fail(409,"STALE_SOURCE","Source changed. Reopen the reader.");
      if(body.action==="chapter"||body.action==="teach"){
        const page=chapterPage(source,body.index);
        if(!page)return body.index===0?fail(422,"NO_TEXT","No readable passages available."):fail(400,"NO_CHAPTER","Choose an existing chapter.");
        if(body.action==="chapter")return {...page,revision:hash,ai:enabled()};
        if(!enabled())return fail(403,"AI_DISABLED","Local explanations are disabled.");
        if(busy)return fail(429,"MODEL_BUSY","Another explanation is running.");
        busy=true;
        try{
          const lesson=await (deps.teach??teachChapter)(page.notes.map(note=>note.text));
          return {lesson,index:page.index,revision:hash};
        }catch{return fail(503,"LESSON_FAILED","A supported lesson was unavailable.");}
        finally{busy=false;}
      }
      const passages=studyPassages(source);
      if(!passages.length)return fail(422,"NO_TEXT","No readable passages available.");
      if(body.action==="guide")
        return {...studyGuide(passages,body.page,body.query),revision:hash,ai:enabled()};
      const selected=passages[body.index];
      if(!selected)return fail(400,"NO_PASSAGE","Choose an existing passage.");
      if(!enabled())return fail(403,"AI_DISABLED","Local explanations are disabled.");
      if(busy)return fail(429,"MODEL_BUSY","Try again when the current explanation finishes.");
      busy=true;
      try{
        const lesson=await (deps.explain??explainPassage)(selected.text);
        return {lesson,index:selected.index,revision:hash};
      }catch{return fail(503,"EXPLANATION_FAILED","A supported local explanation was unavailable.");}
      finally{busy=false;}
    }catch{return fail(503,"STUDY_UNAVAILABLE","Could not read this source.");}
  });
}
