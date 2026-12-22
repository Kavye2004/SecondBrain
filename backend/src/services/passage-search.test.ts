import { test } from "node:test";
import assert from "node:assert/strict";
import { identificationDraft,searchPassages } from "./passage-search.js";
import { askSavedItems } from "./rag-chat.js";

const row={id:"prior",title:null,source_type:"text",passage:"The transit case bears a red emblem.",similarity:null};
const topic={question:"Where is the transit case?",itemId:"prior"};

test("short references refresh the owner-scoped item and avoid a model embedding",async()=>{
  const hits=await searchPassages("owner","What identifies it?",5,topic,async(owner,vec,n,ids)=>{
    assert.deepEqual([owner,vec,n,ids],["owner",null,1,["prior"]]);
    return [row];
  },async()=>assert.fail("embedding not needed"));
  assert.deepEqual(hits,[row]);
});

test("a long follow-up embeds both questions and rejects other item IDs",async()=>{
  const hits=await searchPassages("user","When was it opened?",5,topic,async(_,vec,limit,ids)=>{
    assert.deepEqual(ids,["prior"]);
    if (!vec) return [];
    assert.equal(limit,5);
    return [{...row,id:"foreign",similarity:1},{...row,similarity:.81}];
  },async text=>{assert.equal(text,topic.question+"\nWhen was it opened?");return [1,0];});
  assert.deepEqual(hits.map(h=>h.id),["prior"]);
});

test("only a unique affirmative mark can supply a recognition draft",()=>{
  const q="How do I identify it?";
  assert.equal(identificationDraft(q,row.passage),row.passage);
  for(const passage of ["It has no emblem.","It has a ribbon. It has a tag.","It has a compartment.","It formerly had a red emblem."])
    assert.equal(identificationDraft(q,passage),undefined);
  assert.equal(identificationDraft("Where did I purchase it?",row.passage),undefined);
});

test("a rejected mark never bypasses the evidence reviewer",async t=>{
  let calls=0;
  t.mock.method(globalThis,"fetch",async(_:string,input:RequestInit)=>{
    calls++;
    const request=JSON.parse(String(input?.body));
    assert.ok(request.format.required.includes("evidence"));
    return Response.json({done:true,done_reason:"stop",message:{content:JSON.stringify({supported:false,evidence:[]})}});
  });
  const result=await askSavedItems("owner","What identifies it?",{},async()=>[row],undefined,topic);
  assert.equal(calls,1);
  assert.equal(result.status,"insufficient_context");
});

test("a later section is the cited passage, unrelated weak candidates stay out",async()=>{
  const passage="During the equinox the roof opens at 06:47.";
  const result=await askSavedItems("owner","When does the roof open?",{},async()=>[
    {...row,passage,similarity:.88,source_type:"pdf"},{...row,id:"weak",similarity:.15}
  ],async(_,sources)=>{
    assert.deepEqual(sources,[{label:1,passage}]);
    return {status:"answered",answer:"06:47",citations:[1]};
  });
  assert.equal(result.citations[0].excerpt,passage);
});
