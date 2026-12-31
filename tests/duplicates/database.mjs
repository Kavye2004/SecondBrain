// Run with PGlite + pgvector in a disposable database. Stub only Supabase Auth and pgcrypto installation.
import {PGlite} from "@electric-sql/pglite";
import {vector} from "@electric-sql/pglite-pgvector";
import {readFileSync,readdirSync} from "node:fs";
import assert from "node:assert/strict";
const db=new PGlite({extensions:{vector}}),owner=crypto.randomUUID(),other=crypto.randomUUID();
const sql=p=>readFileSync(p,"utf8");
const val=async(q,args=[])=>(await db.query(q,args)).rows[0]?.v;
const pre=async()=>(await db.query(sql("docs/15-10-preflight.sql"))).rows[0].next_step;
const rpc=(cmd,user=owner)=>val("select duplicate_review_v1($1,$2) v",[user,JSON.stringify(cmd)]);
const page=(filter="all",offset=0)=>({op:"list",filter,offset});
const choose=({pair},op,id)=>({op,id,a:pair.cards[0].id,b:pair.cards[1].id,stamp:pair.stamp});
try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,
 deleted_at timestamptz,encrypted_password text,banned_until timestamptz,is_sso_user boolean);
 create table auth.sessions(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
 insert into auth.users(id) values('${owner}'),('${other}');`);
 const folder="database/migrations/";
 for(const file of readdirSync(folder).filter(n=>/^00\d\d_.*\.sql$/.test(n)&&n<"0028").sort()){
   if(file.startsWith("0027"))assert.equal(await pre(),"0027");
   await db.exec(sql(folder+file).replace("create extension if not exists pgcrypto;",""));
 }
 assert.equal(await pre(),"DONE");
 for(const role of ["anon","authenticated"]){
  await db.exec("set role "+role);
  await assert.rejects(rpc(page()),/permission/);
  await assert.rejects(db.query("select * from duplicate_keep"),/permission/);
  await db.exec("reset role");
 }
 const add=(text,o=owner,status="ready")=>val("insert into item(user_id,source_type,title,extracted_text,status) values($1,'text','Same title',$2,$3) returning id v",[o,text,status]);
 const a=await add("Identical text"),b=await add("Identical text");
 await add("Identical text",other);await add("Identical text",owner,"failed");
 await add("   ");await add("   ");await add("different");
 const project=await val("insert into project(user_id,name,trashed)values($1,'old',true) returning id v",[owner]);
 await db.query("update item set project_id=$1 where id=$2",[project,await add("Identical text")]);
 await db.exec("set role service_role");
 const first=await rpc(page());
 assert.equal(first.stats.exact,1);assert.ok(first.pair.same);
 assert.equal((await rpc(page(),other)).pair,null);
 await assert.rejects(rpc(choose(first,"move",b),other),/changed/);
 await assert.rejects(rpc(choose(first,"move",crypto.randomUUID())),/Invalid selection/);
 await rpc(choose(first,"keep"));
 assert.equal((await rpc(page())).stats.pending,0);
 await assert.rejects(rpc(choose(first,"move",b)),/changed/);
 const kept=await rpc(page("kept"));assert.equal(kept.stats.kept,1);
 await rpc(choose(kept,"reopen"));
 await db.query("update item set custom_title='Revised' where id=$1",[b]);
 await assert.rejects(rpc(choose(first,"move",b)),/changed/);
 const ticket=await rpc(choose(await rpc(page()),"move",b));
 assert.equal(ticket.id,b);assert.equal((await rpc(page())).pair,null);
 assert.equal(await val("select count(*) v from item where id=$1",[a]),1);
 await val("select library_trash_v1($1,$2) v",[owner,JSON.stringify({...ticket,op:"restore"})]);
 assert.equal((await rpc(page())).stats.pending,1);
 await db.exec("reset role");
 const c=await add("Similar concepts"),d=await add("Similar ideas");
 const vec=JSON.stringify(Array.from({length:768},(_,i)=>i?0:1));
 for(const k of [c,d])await db.query("insert into item_search_embedding select id,md5(extracted_text),$1::vector from item where id=$2",[vec,k]);
 const sem=await rpc(page("similar"));
 assert.equal(sem.stats.similar,1);assert.equal(sem.pair.same,false);
 assert.equal((await rpc(page("exact"))).stats.pending,2);
 await db.query("update item set extracted_text='New' where id=$1",[c]);
 assert.equal((await rpc(page("similar"))).pair,null);
 await add("Identical text");
 assert.equal((await rpc(page("exact",1))).stats.exact,2);
 assert.ok((await rpc(page("exact",1))).pair);
 assert.equal((await rpc(page("exact",2))).pair,null);
 const pair=await rpc(page());await rpc(choose(pair,"keep"));
 await val("select library_trash_v1($1,$2) v",[owner,JSON.stringify({op:"move",id:pair.pair.cards[0].id})]);
 assert.equal(await val("select count(*) v from duplicate_keep"),0);
 await db.exec("alter table duplicate_keep disable row level security");
 assert.equal(await pre(),"STOP");
 console.log("PASS 0001–0027, isolation, exact, similar, stale, keep, reopen, groups, Trash, restore and preflight");
}finally{await db.close()}
