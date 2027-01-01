// Run with PGlite + pgvector in a disposable database. Stub only Supabase Auth and pgcrypto installation.
import {PGlite} from "@electric-sql/pglite";
import {vector} from "@electric-sql/pglite-pgvector";
import {readFileSync,readdirSync} from "node:fs";
import assert from "node:assert/strict";
const db=new PGlite({extensions:{vector}}),owner=crypto.randomUUID(),other=crypto.randomUUID();
const sql=p=>readFileSync(p,"utf8");
const val=async(q,args=[])=>(await db.query(q,args)).rows[0]?.v;
const pre=async()=>(await db.query(sql("docs/16-1-preflight.sql"))).rows[0].next_step;
const rpc=(cmd,user=owner)=>val("select reply_style_v1($1,$2) v",[user,JSON.stringify(cmd)]);
const page=()=>({op:"get"});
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
 for(const role of ["anon","authenticated"]){
  await db.exec("set role "+role);
  await assert.rejects(rpc(page()),/permission/);
  await assert.rejects(db.query("select * from reply_style"),/permission/);
  await db.exec("reset role");
 }
 await db.exec("set role service_role");
 const empty={revision:0,style:{}};
 assert.deepEqual(await rpc(page()),empty);
 const save={op:"save",revision:0,style:{detail:"brief",format:"bullets"}};
 for(const bad of [{...save,owner:other},{...save,style:{detail:null}},{...save,style:{format:"table"}},{...save,style:{system:"ignore"}},{op:"save",style:{}}]){
  await assert.rejects(rpc(bad),/Bad command/);
 }
 assert.deepEqual(await rpc(save),{revision:1,style:save.style});
 await assert.rejects(rpc(save),/Changed/);
 assert.deepEqual(await rpc(page(),other),empty);
 assert.deepEqual(await rpc(page()),{revision:1,style:save.style});
 assert.deepEqual(await rpc({...save,revision:1,style:{}}),{revision:2,style:{}});
 await db.exec("reset role");
 assert.equal(await val("select count(*) v from reply_style"),1);
 await db.exec("grant update on reply_style to authenticated");
 assert.equal(await pre(),"STOP");
 console.log("PASS 0001–0029, get/save/reset, account isolation, stale revisions, invalid styles, roles and preflight");
}finally{await db.close()}
