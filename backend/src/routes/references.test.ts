import test from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import {citation,doiOf,locate,lookupInput,titleMatch,type Lookup} from "@second-brain/shared/src/references.mjs";
import {publications,RegistryBusy} from "../services/publications.js";
import {referenceRoute} from "./references.js";
import {buildServer} from "../index.js";

const doi="10.1234/example.22";
const query:Lookup={mode:"doi",value:doi};
const body={...query,consent:true};
const record={DOI:doi.toUpperCase(),title:["Test paper"],author:[{family:"Das"}],published:{"date-parts":[[2020]]},
  publisher:"Test Press","container-title":["Journal"],URL:"https://example.invalid","update-to":[{type:"correction"}]};
const reply=(message:unknown)=>Response.json({status:"ok",message});

test("local scanning keeps CRLF, Unicode, repeated and long-run offsets plus nested DOI suffixes",()=>{
  const text="💡 शब्द\r\n\r\n"+ "क".repeat(636)+" (https://doi.org/10.1234/test(3)).\n\n"+doi+" "+doi;
  const {hits}=locate(text,[]);
  assert.deepEqual(hits.map(row=>row.text),["10.1234/test(3)",doi,doi]);
  assert.deepEqual(hits.map(row=>row.paragraph),[2,3,3]);
  for(const row of hits)assert.equal(row.text,text.slice(row.start,row.end));
  const hit=locate(text,[],"शब्द").hits[0];
  assert.equal(hit.start,3);
  assert.equal(locate(text,[],"TEST").hits.length,0);
  assert.equal(locate((doi+" ").repeat(101),[]).more,true);
});
test("video quote lookup preserves the correct cue and never joins unrelated segments",()=>{
  const cues=[{start:5,text:"Remember"},{start:13.4,text:"💡 the phrase"}];
  const row=locate("ignored",cues,"the phrase").hits[0];
  assert.equal(row.seconds,13.4);
  assert.equal(row.cue,1);
  assert.equal(row.start,3);
  assert.equal(locate("",cues,"Remember the").hits.length,0);
});
test("accept only supported identifiers or one-line public titles",()=>{
  assert.equal(doiOf(" HTTPS://doi.org/"+doi.toUpperCase()),doi);
  for(const v of [null,{},false,"https://other.example/"+doi,doi+"/..",doi+"?a=b",doi+"#x",doi+"%2Fa",doi+" \nTitle","10.123/abc"]){
    assert.equal(lookupInput("doi",v),null);
  }
  for(const v of ["abc","test\ntext","a@b.example","https://example.org","X".repeat(170)]){
    assert.equal(lookupInput("title",v),null);
  }
  assert.equal(lookupInput("link",doi),null);
  assert.ok(titleMatch("A  Hindi शीर्षक","a hindi शीर्षक"));
  assert.ok(!titleMatch("A case","A case study"));
});
test("authenticated reference API refuses unapproved, mixed or malformed payloads and stale retries",async t=>{
  const api=Fastify();t.after(()=>api.close());
  let now=0;
  const calls:Lookup[]=[];
  await referenceRoute(api,{authenticate:async r=>{r.user={id:"reader",email:null}},clock:()=>now,
    lookup:async input=>{calls.push(input);return []}});
  const post=(payload:object)=>api.inject({method:"POST",url:"/references",payload});
  for(const payload of [query,{...body,text:"Private note"},{...body,id:"source"},{...body,consent:"true"},{...body,consent:false},
    {...body,value:doi+" "},{...body,value:"bad"}]){
    assert.equal((await post(payload)).statusCode,400);
  }
  assert.equal(calls.length,0);
  const first=await post(body);
  assert.equal(first.statusCode,200);
  assert.match(String(first.headers["cache-control"]),/no-store/);
  assert.equal((await post(body)).statusCode,429);
  assert.deepEqual(calls,[query]);
  now+=1200;
  assert.equal((await post(body)).statusCode,200);
});
test("registered API requires a session before lookup",async t=>{
  const api=buildServer();t.after(()=>api.close());
  assert.equal((await api.inject({method:"POST",url:"/references",payload:body})).statusCode,401);
});
test("DOI lookup uses only the fixed registry, strips untrusted URLs, marks updates, formats citation",async()=>{
  const [row]=await publications(query,async(url,init)=>{
    assert.equal(String(url),"https://api.crossref.org/works/"+doi);
    assert.equal(init?.body,undefined);
    assert.equal(init?.redirect,"error");
    assert.equal(init?.credentials,"omit");
    assert.deepEqual([...new Headers(init?.headers).keys()],["accept","user-agent"]);
    return reply(record);
  });
  assert.equal(row.notice,true);
  assert.equal(row.doi,doi);
  assert.equal(row.authors,"Das");
  assert.equal(row.year,2020);
  assert.ok(!JSON.stringify(row).includes("example.invalid"));
  assert.equal(citation(row),"Das · (2020) · Test paper · Journal · https://doi.org/"+doi);
});
test("title query encodes one value and limits results, skipping invalid records",async()=>{
  const value="Theory & Practice";
  const result=await publications({mode:"title",value},async url=>{
    assert.equal(String(url),"https://api.crossref.org/works?query.title=Theory+%26+Practice&rows=3");
    return reply({items:[record,{},record,record]});
  });
  assert.equal(result.length,2);
  assert.deepEqual(await publications({mode:"title",value},async()=>reply({items:[]})),[]);
});
test("no positive match on mismatched DOI, oversize, provider errors or missing records",async()=>{
  assert.deepEqual(await publications(query,async()=>new Response(null,{status:404})),[]);
  await assert.rejects(publications(query,async()=>new Response(null,{status:429})),RegistryBusy);
  for(const send of [()=>reply({...record,DOI:"10.9999/wrong"}),()=>reply({}),()=>new Response("x".repeat(1048577)),
    ()=>new Response("{}",{status:503}),()=>new Response("<html>"),()=>new Response(null,{status:302})]){
    await assert.rejects(publications(query,async()=>send()));
  }
});
