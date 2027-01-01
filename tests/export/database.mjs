// Run with PGlite + pgvector in a disposable database. Stub only Supabase Auth and pgcrypto installation.
import {PGlite} from "@electric-sql/pglite";
import {vector} from "@electric-sql/pglite-pgvector";
import {readFileSync,readdirSync} from "node:fs";
import assert from "node:assert/strict";
const db=new PGlite({extensions:{vector}}),owner=crypto.randomUUID(),other=crypto.randomUUID();
const sql=p=>readFileSync(p,"utf8");
const val=async(q,args=[])=>(await db.query(q,args)).rows[0]?.v;
const pre=async()=>(await db.query(sql("docs/15-11-preflight.sql"))).rows[0].next_step;
const rpc=(cmd,user=owner)=>val("select workspace_export_v1($1,$2) v",[user,JSON.stringify(cmd)]);
const page=()=>({op:"index",trash:false});
try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,
 deleted_at timestamptz,encrypted_password text,banned_until timestamptz,is_sso_user boolean);
 create table auth.sessions(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
 insert into auth.users(id) values('${owner}'),('${other}');`);
 const folder="database/migrations/";
 for(const file of readdirSync(folder).filter(n=>/^00\d\d_.*\.sql$/.test(n)&&n<"0029").sort()){
   if(file.startsWith("0028"))assert.equal(await pre(),"0028");
   await db.exec(sql(folder+file).replace("create extension if not exists pgcrypto;",""));
 }
 assert.equal(await pre(),"DONE");
 for(const role of ["anon","authenticated"]){
  await db.exec("set role "+role);
  await assert.rejects(rpc(page()),/permission/);
  await assert.rejects(db.query("select * from library_collection"),/permission/);
  await db.exec("reset role");
 }
 const project=await val("insert into project(user_id,name) values($1,'Root') returning id v",[owner]);
 const sub=await val("insert into project(user_id,name,parent_id) values($1,'Sub',$2) returning id v",[owner,project]);
 const file=await val("insert into item(user_id,project_id,source_type,file_size_bytes,extracted_text) values($1,$2,'pdf',4,'Hello ज्ञान') returning id v",[owner,sub]);
 await db.query("update item set status='ready',raw_file_ref=$1,summary_manual=true,summary='Manual',tags='{abc}' where id=$2",[owner+"/"+file+".pdf",file]);
 const vec=JSON.stringify(Array.from({length:768},(_,i)=>i===0?1:0));
 await db.query("insert into item_search_embedding values($1,md5('Hello ज्ञान'),$2)",[file,vec]);
 await db.query("insert into item_passage values($1,md5('Hello ज्ञान'),0,5,$2)",[file,vec]);
 const chat=await val("insert into chat_session(user_id,project_id,pinned) values($1,$2,true) returning id v",[owner,sub]);
 await db.query("insert into chat_turn(user_id,session_id,question,result) select $1,$2,i::text,jsonb_build_object('answer','OK','status','answered','citations','[]'::jsonb) from generate_series(1,75) i",[owner,chat]);
 const collection=await val("insert into library_collection(user_id,name,archived)values($1,'Revision',true) returning id v",[owner]);
 await db.query("insert into collection_file(user_id,collection_id,item_id) values($1,$2,$3)",[owner,collection,file]);
 await db.query("insert into collection_chat(user_id,collection_id,session_id) values($1,$2,$3)",[owner,collection,chat]);
 await db.query("insert into item(user_id,source_type,title) select $1,'text',i::text from generate_series(1,1001)i",[other]);
 const cmd={op:"item",id:file,bin:false,trash:false,vectors:true},session={op:"chat",id:chat,trash:false};
 await db.exec("set role service_role");
 const index=await rpc(page());
 assert.equal(index.items.length,1);assert.equal(index.projects.length,2);
 assert.equal(index.collections[0].files[0],file);assert.equal(index.collections[0].chats[0],chat);
 assert.equal((await rpc(page(),other)).items.length,1001);
 for(const c of [cmd,session,{...cmd,op:"file"}])await assert.rejects(rpc(c,other),/Unavailable/);
 const data=await rpc(cmd);
 assert.ok(data.summary_manual);assert.equal(data.search.embedding.length,768);
 assert.equal(data.search.passages[0].embedding[0],1);assert.equal(data.extracted_text,'Hello ज्ञान');
 assert.equal((await rpc({...cmd,vectors:false})).search,undefined);
 assert.equal((await rpc(session)).turns.length,75);
 assert.equal((await rpc({...cmd,op:"file"})).path,owner+"/"+file+".pdf");
 assert.ok(!JSON.stringify([index,data,await rpc(session)]).includes(owner));
 await db.exec("reset role");
 await db.query("update project set trashed=true where id=$1",[project]);
 assert.equal((await rpc(page())).items.length,0);assert.equal((await rpc(page())).chats.length,0);
 await assert.rejects(rpc(cmd),/Unavailable/);
 assert.equal((await rpc({...page(),trash:true})).items.length,1);
 const ticket=await val("select library_trash_v1($1,$2) v",[owner,JSON.stringify({op:"move",id:file})]);
 await assert.rejects(rpc({...cmd,bin:true}),/Invalid/);
 const saved=await rpc({...cmd,bin:true,trash:true});
 assert.deepEqual(saved.search,data.search);assert.equal(saved.previous_collections[0],collection);
 assert.ok(!JSON.stringify(saved).includes(ticket.ticket));
 await val("select library_trash_v1($1,$2) v",[owner,JSON.stringify({...ticket,op:"claim"})]);
 await assert.rejects(rpc({...cmd,bin:true,trash:true}),/Unavailable/);
 await db.exec("grant execute on function workspace_export_v1(uuid,jsonb) to anon");
 assert.equal(await pre(),"STOP");
 console.log("PASS 0001–0028, 1,001 items, 75 turns, vectors, ownership, project descendants, Trash and preflight");
}finally{await db.close()}
