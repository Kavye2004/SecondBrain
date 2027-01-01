// No cache or persistent queue. A share is delivered once, to the review page only.
const drafts=new Map();
const origin=self.location.origin;
const target=origin+"/share/incoming";
const maxBytes=17*1024*1024;
const redirect=marker=>Response.redirect(origin+"/share#"+marker,303);
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));

async function incoming(request,release){
 const type=request.headers.get("content-type")||"";
 if(!/^multipart\/form-data;/i.test(type))return redirect("unsupported");
 if(drafts.size>=3)return redirect("busy");
 if(Number(request.headers.get("content-length"))>maxBytes)return redirect("large");
 // Some share providers omit the length. Bound the stream before parsing it.
 const reader=request.body?.getReader();
 if(!reader)return redirect("empty");
 const chunks=[];
 let count=0;
 while(true){
   const {done,value}=await reader.read();
   if(done)break;
   count+=value.byteLength;
   if(count>maxBytes){void reader.cancel();return redirect("large")}
   chunks.push(value);
 }
 const form=await new Response(new Blob(chunks),{headers:{"content-type":type}}).formData();
 if([...form.keys()].some(k=>!["file","title","text","url"].includes(k)))return redirect("unsupported");
 const files=form.getAll("file").filter(f=>typeof f!=="string"&&(f.name||f.size));
 if(files.length>1)return redirect("multiple");
 const draft={file:files[0]||null};
 for(const name of ["text","title","url"]){
   const values=form.getAll(name);
   if(values.length>1||typeof (values[0]??"")!=="string")return redirect("unsupported");
   draft[name]=values[0]||"";
 }
 if(draft.text.length>100000||draft.title.length>1024||draft.url.length>8192)return redirect("large");
 if(!draft.file&&!draft.text.trim()&&!draft.url.trim()&&!draft.title.trim())return redirect("empty");
 if(drafts.size>=3)return redirect("busy");
 const key=crypto.randomUUID();
 const forget=()=>{clearTimeout(timer);drafts.delete(key);release()};
 const timer=setTimeout(forget,60000);
 drafts.set(key,{draft,forget,expires:Date.now()+60000});
 return redirect("receive-"+key);
}
self.addEventListener("fetch",event=>{
 const r=event.request;
 if(r.method!=="POST"||r.url!==target||r.mode!=="navigate")return;
 let release;
 const held=new Promise(resolve=>{release=resolve});
 const result=incoming(r,release).catch(()=>redirect("unsupported"));
 event.respondWith(result);
 event.waitUntil(result.then(response=>response.headers.get("location")?.includes("#receive-")?held:undefined));
});
self.addEventListener("message",event=>{
 const source=event.source,port=event.ports[0];
 if(!port||!source||source.type!=="window"||source.frameType!=="top-level"||
    event.origin!==origin||event.data?.type!=="receive"||
    source.url.split("#")[0]!==origin+"/share")return;
 const entry=drafts.get(event.data.key);
 if(!entry){port.postMessage(null);return}
 entry.forget();
 port.postMessage(entry.expires>Date.now()&&!event.data.discard?entry.draft:null);
});
