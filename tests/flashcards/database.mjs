// Run with PGlite + pgvector in a disposable database. Stub only Supabase Auth and pgcrypto installation.
import {PGlite} from "@electric-sql/pglite";
import {vector} from "@electric-sql/pglite-pgvector";
import {readFileSync,readdirSync} from "node:fs";
import assert from "node:assert/strict";
const db=new PGlite({extensions:{vector}}),owner=crypto.randomUUID(),other=crypto.randomUUID();
const sql=p=>readFileSync(p,"utf8");
const val=async(q,args=[])=>(await db.query(q,args)).rows[0]?.v;
const pre=async()=>(await db.query(sql("docs/16-1-preflight.sql"))).rows[0].next_step;
try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,
 deleted_at timestamptz,encrypted_password text,banned_until timestamptz,is_sso_user boolean);
 create table auth.sessions(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
 insert into auth.users(id) values('${owner}'),('${other}');`);
 const folder="database/migrations/";
 for(const file of readdirSync(folder).filter(n=>/^00\d\d_.*\.sql$/.test(n)&&n<"0030").sort()){
   if(file.startsWith("0029"))assert.equal(await pre(),"0029");
   await db.exec(sql(folder+file).replace("create extension if not exists pgcrypto;",""));
 }
 assert.equal(await pre(),"DONE");
 const status=()=>val("select next_step v from ("+sql("docs/18-2-preflight.sql").trim().slice(0,-1)+") t");
 assert.equal(await status(),"0030");
 const item=await val("insert into item(user_id,source_type,status,extracted_text) values($1,'text','ready','hello') returning id v",[owner]);
 await db.exec(sql(folder+"0030_flashcards.sql"));
 assert.equal(await status(),"DONE");
 const read={op:"get"},rpc=(cmd=read,user=owner)=>val("select flashcards_v1($1,$2,$3) v",[user,item,JSON.stringify(cmd)]);
 const trash=(op,ticket)=>val("select library_trash_v1($1,$2) v",[owner,JSON.stringify({op,id:item,ticket})]);
 for(const role of ["anon","authenticated"]){
  await db.exec("set role "+role);
  await assert.rejects(rpc(),/permission/);
  await assert.rejects(db.query("select * from flashcard_deck"),/permission/);
  await db.exec("reset role");
 }
 await db.exec("set role service_role");
 await assert.rejects(rpc(read,other),/unavailable/);
 const {stamp,revision,source}=await rpc();
 assert.equal(source.extracted_text,"hello");
 const card={id:crypto.randomUUID(),front:"what",back:"hello",anchor:{index:0,start:0,text:"hello"}};
 const save={op:"save",stamp,revision,cards:[card]};
 await assert.rejects(rpc(save,other),/unavailable/);
 await assert.rejects(rpc({...save,cards:[{...card,front:""}]}),/Bad card/);
 assert.deepEqual(await rpc(save),{revision:1,cards:[card]});
 await assert.rejects(rpc(save),/Changed/);
 await db.exec("reset role");
 await db.query("update item set extracted_text='new' where id=$1",[item]);
 await assert.rejects(rpc({...save,revision:1}),/Changed/);
 const moved=await trash("move");
 await assert.rejects(rpc(),/unavailable/);
 await trash("restore",moved.ticket);
 const restored=await rpc();
 assert.deepEqual(restored.cards,[card]);
 assert.deepEqual(await rpc({...save,stamp:restored.stamp,revision:1,cards:[]}),{revision:2,cards:[]});
 await rpc({...save,stamp:restored.stamp,revision:2});
 const {ticket}=await trash("move");
 await trash("claim",ticket);
 await trash("finish",ticket);
 assert.equal(await val("select count(*) v from flashcard_deck"),0);
 await db.exec("grant select on flashcard_deck to authenticated");
 assert.equal(await status(),"STOP");
 console.log("PASS 0001–0030, ownership, role grants, preflight, stale source/deck, save/delete, trash/restore/purge");
}finally{await db.close()}
