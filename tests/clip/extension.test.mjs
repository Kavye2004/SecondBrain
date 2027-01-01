import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {allowed,canClaim,review,valid} from "../../extension/policy.mjs";
const ext=new URL("../../extension/",import.meta.url);
const base={kind:"text",url:"https://example.com/one",title:"Example",body:"A passage about पेड़"};
test("manifest uses temporary tab access without persistent browsing permissions",()=>{
 const manifest=JSON.parse(readFileSync(new URL("manifest.json",ext)));
 assert.equal(manifest.manifest_version,3);
 assert.deepEqual(manifest.permissions,["activeTab","scripting","storage","alarms"]);
 assert.deepEqual(manifest.externally_connectable.matches,["http://localhost/clip"]);
 assert.equal(manifest.host_permissions,undefined);
 for(const file of [manifest.action.default_popup,manifest.background.service_worker,...Object.values(manifest.icons)])
   assert.ok(existsSync(new URL(file,ext)),file);
});
test("no internal URLs, credentials, invalid types or oversized drafts",()=>{
 assert.ok(valid(base));assert.ok(valid({...base,kind:"article",body:""}));
 for(const url of ["https://me:password@example.com","chrome://settings","javascript:void(0)","file:///test","https://chromewebstore.google.com/"])assert.equal(allowed(url),false);
 for(const change of [{title:"A".repeat(121)},{body:""},{body:"A".repeat(50001)},{kind:"image",body:"https://example.org/test"},{kind:"video"}])assert.equal(valid({...base,...change}),false);
});
test("delivery is bound to nonce, review origin, top frame, tab, path and deadline",()=>{
 const entry={nonce:"unique",destination:review+"#id.unique",tab:17,expires:999};
 const msg={type:"claim",nonce:entry.nonce};
 const from={url:entry.destination,origin:new URL(review).origin,tab:{id:17},frameId:0};
 assert.ok(canClaim(entry,msg,from,998));
 for(const change of [{url:review+"/other"},{origin:"http://localhost:3001"},{tab:{id:1}},{frameId:1}])
  assert.ok(!canClaim(entry,msg,{...from,...change},998));
 assert.ok(!canClaim(entry,msg,from,999));assert.ok(!canClaim(entry,{...msg,nonce:"wrong"},from,998));
});
test("worker delivers one reviewed draft, drops concurrent replay, forgets closed and expired tabs",async()=>{
 const db={},handlers={};
 const event=k=>({addListener:f=>handlers[k]=f});
 let dest;
 globalThis.chrome={storage:{session:{get:async()=>db,set:async v=>Object.assign(db,v),remove:async k=>delete db[k]}},
  tabs:{create:async()=>({id:31}),update:async(id,{url})=>{dest=url},onRemoved:event("close")},
  alarms:{onAlarm:event("expire"),create:async()=>{},clear:async()=>{}},
  runtime:{id:"fake",getURL:f=>"chrome-extension://fake/"+f,onMessage:event("send"),onMessageExternal:event("claim")}};
 await import("../../extension/worker.js");
 const open=()=>new Promise(r=>handlers.send({type:"review",clip:base},{id:"fake",url:"chrome-extension://fake/popup.html"},r));
 assert.ok(await open());assert.ok(!dest.includes("example.com"));
 const claim=()=>new Promise(r=>handlers.claim({type:"claim",nonce:dest.split(".").at(-1)},{url:dest,origin:new URL(dest).origin,tab:{id:31},frameId:0},r));
 assert.deepEqual(await Promise.all([claim(),claim()]),[base,null]);assert.deepEqual(db,{});
 await open();handlers.close(31);assert.deepEqual(db,{});
 await open();handlers.expire({name:"clip-31"});assert.deepEqual(db,{});
 delete globalThis.chrome;
});
test("popup respects selection, explicit screenshot choice, navigation and private tabs",async()=>{
 let tab={url:base.url,id:1,title:"Example",windowId:3},shot=0,selected=0,changed=false;
 const sent=[],buttons=["article","text","image"].map(kind=>({dataset:{kind}}));
 const status={},meta={};
 globalThis.document={querySelector:q=>q==="p"?status:meta,querySelectorAll:()=>buttons};
 globalThis.window={close(){}};
 globalThis.chrome={tabs:{query:async()=>[tab],captureVisibleTab:async()=>{
   shot++;if(changed)tab={...tab,id:2};
   return "data:image/jpeg;base64,/9j/fake";
 }},scripting:{executeScript:async()=>[{result:++selected===1?"":base.body}]},
 runtime:{sendMessage:async m=>{sent.push(m.clip);return true}}};
 await import("../../extension/popup.js");
 assert.equal(shot,0);assert.equal(selected,0);
 await buttons[0].onclick();await buttons[1].onclick();assert.equal(sent.length,1);
 await buttons[1].onclick();assert.deepEqual(sent[1],base);assert.equal(shot,0);
 await buttons[2].onclick();assert.equal(sent[2].kind,"image");
 changed=true;await buttons[2].onclick();assert.equal(sent.length,3);
 tab={...tab,incognito:true};await import("../../extension/popup.js?private");
 assert.ok(buttons.every(b=>b.disabled));
 delete globalThis.chrome;delete globalThis.window;delete globalThis.document;
});
