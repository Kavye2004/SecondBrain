import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import manifest from "../../frontend/app/manifest";
import {asItem,interpret,blank,problem,goodLink} from "../../frontend/app/share/draft";
const url="https://example.org/paper?v=3";
test("installed app requests a multipart navigation and has correctly sized icons",()=>{
 const m=manifest();
 assert.equal(m.share_target?.method,"POST");
 assert.equal(m.share_target?.action,"/share/incoming");
 assert.equal(m.share_target?.enctype,"multipart/form-data");
 for(const n of [192,512]){
  const icon=m.icons!.find(i=>i.sizes===n+"x"+n)!;
  const png=readFileSync("frontend/public"+icon.src);
  assert.equal(png.readUInt32BE(16),n);assert.equal(png.readUInt32BE(20),n);
 }
});
test("Android-style link in text, repeated URL and URL field all produce one article",()=>{
 for(const input of [{text:url},{url},{url,text:url}]){
  assert.deepEqual(asItem(interpret({...blank,...input})),{kind:"article",value:url,title:""});
 }
});
test("preserve Unicode and source lines without treating inline links as separate fields",()=>{
 const text="दोहराएँ • revision";
 assert.deepEqual(asItem(interpret({...blank,text:text+"\r\n"+url,url,title:"Field\nnotes"})),
  {kind:"text",value:text+"\n\nSource · "+url,title:"Field notes"});
 assert.equal(interpret({...blank,text:"see "+url}).url,"");
 assert.equal(interpret({...blank,title:text}).text,text);
});
test("reject credential URLs, dangerous link schemes, control characters and oversize notes",()=>{
 for(const link of ["https://reader:pass@example.org","file:///etc","data:text/plain,x","javascript:alert(1)","ftp://host"]){
  assert.equal(goodLink(link),false);assert.ok(problem({...blank,url:link}));assert.ok(problem({...blank,text:link}));
 }
 assert.ok(problem({...blank,title:"one\ntwo"}));
 assert.ok(problem({...blank,text:"x".repeat(100001)}));
});
test("media choices reuse the existing size and type limits and preserve file priority",()=>{
 for(const [ext,type] of [["jpeg","image/jpeg"],["png","image/png"],["wav","audio/wav"],["m4a","audio/mp4"],["mp4","video/mp4"],["mov","video/quicktime"],["pdf","application/pdf"]]){
  const file=new File(["a"],"item."+ext,{type});
  assert.equal(problem({...blank,file}),"");
  assert.equal(asItem({...blank,url,file}).kind,"file");
  assert.equal(problem(interpret({...blank,file:new File(["a"],"shared",{type})})),"");
 }
 for(const file of [new File([],"x.pdf"),new File(["x"],"a.jpg",{type:"image/png"}),new File([new Uint8Array(1048577)],"x.wav")])
  assert.ok(problem({...blank,file}));
});
const origin="https://secondbrain.example";
function receiver(){
 const callbacks:Record<string,Function>={},timeouts:Function[]=[];
 const self={location:{origin},addEventListener:(event:string,callback:Function)=>{callbacks[event]=callback}};
 runInNewContext(readFileSync("frontend/public/share/receiver.js","utf8"),{self,crypto,Blob,Response,
  setTimeout:(fn:Function)=>timeouts.push(fn),clearTimeout:()=>{}});
 return {
  async post(form:FormData){
   const request=new Request(origin+"/share/incoming",{method:"POST",body:form});
   Object.defineProperty(request,"mode",{value:"navigate"});
   let response:Promise<Response>|undefined;
   callbacks.fetch({request,respondWith:(r:Promise<Response>)=>{response=r},waitUntil:()=>{}});
   const result=await response!;
   assert.equal(result.status,303);
   return new URL(result.headers.get("Location")!).hash.slice(1);
  },
  claim(marker:string,discard=false,from=origin,frameType="top-level",path="/share"){
   let result:{text:string}|null|undefined;
   callbacks.message({origin:from,source:{type:"window",frameType,url:from+path},ports:[{postMessage:(v:typeof result)=>{result=v}}],
    data:{type:"receive",key:marker.slice(8),discard}});
   return result;
  },
  expire(){timeouts.forEach(fn=>fn())}
 };
}
test("only the first same-origin top-level review can claim the draft",async()=>{
 const r=receiver(),f=new FormData();f.set("text","sample private note");
 const key=await r.post(f);
 assert.match(key,/^receive-[a-f0-9-]{36}$/);
 assert.equal(r.claim(key,false,"https://other.example"),undefined);
 assert.equal(r.claim(key,false,origin,"nested"),undefined);
 assert.equal(r.claim(key,false,origin,"top-level","/library"),undefined);
 assert.equal(r.claim(key)?.text,"sample private note");
 assert.equal(r.claim(key),null);
});
test("discard, expiry and queue limit leave no retrievable leftovers",async()=>{
 const r=receiver(),f=new FormData();f.set("text","sample");
 const key=await r.post(f);assert.equal(r.claim(key,true),null);assert.equal(r.claim(key),null);
 const next=await r.post(f);
 await r.post(f);await r.post(f);
 assert.equal(await r.post(f),"busy");r.expire();
 assert.equal(r.claim(next),null);assert.match(await r.post(f),/^receive-/);
});
test("reject empty, repeated and oversized input before review",async()=>{
 const r=receiver(),f=new FormData();
 assert.equal(await r.post(f),"empty");
 f.append("text","a");f.append("text","b");
 assert.equal(await r.post(f),"unsupported");
 f.set("text","X".repeat(100001));
 assert.equal(await r.post(f),"large");
 f.set("text","");f.append("file",new File(["x"],"1.jpg"));f.append("file",new File(["y"],"2.jpg"));
 assert.equal(await r.post(f),"multiple");
});
