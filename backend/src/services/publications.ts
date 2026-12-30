import {doiOf,type Lookup,type Publication} from "@second-brain/shared/src/references.mjs";

type Dict=Record<string,unknown>;
const dict=(v:unknown):Dict=>v&&typeof v==="object"&&!Array.isArray(v)?v as Dict:{};
const first=(v:unknown)=>Array.isArray(v)?v[0]:undefined;
const clean=(v:unknown,max=200)=>typeof v==="string"?v.replace(/<[^<>]{0,200}>/g,"")
  .replace(/[\p{Cc}\p{Cf}]/gu," ").replace(/\s+/g," ").trim().slice(0,max):"";
function publication(value:unknown):Publication|null{
  const m=dict(value);
  const doi=doiOf(m.DOI),title=clean(first(m.title),500);
  if(!doi||!title)return null;
  const names=Array.isArray(m.author)?m.author:[];
  const authors=names.slice(0,4).map(v=>clean(dict(v).family,65)||clean(dict(v).name,65)).filter(Boolean).join(", ");
  const year=first(first(dict(m.published)["date-parts"]));
  return {doi,title,authors:authors+(authors&&names.length>4?" et al.":""),
    year:typeof year==="number"&&Number.isInteger(year)&&year>0&&year<10000?year:null,
    publisher:clean(m.publisher),journal:clean(first(m["container-title"])),
    notice:["update-to","updated-by"].some(k=>!!first(m[k]))};
}

export class RegistryBusy extends Error {}
async function read(response:Response){
  const max=1024*1024;
  if(!response.body||Number(response.headers.get("content-length"))>max)throw Error("Response size");
  const reader=response.body.getReader();
  const chunks:Uint8Array[]=[];
  let length=0;
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      length+=value.byteLength;
      if(length>max)throw Error("Response size");
      chunks.push(value);
    }
  }finally{await reader.cancel().catch(()=>{});}
  return dict(JSON.parse(Buffer.concat(chunks).toString("utf8")));
}
export async function publications(input:Lookup,send:typeof fetch=fetch){
  const direct=input.mode==="doi";
  const endpoint="https://api.crossref.org/works";
  const url=direct?endpoint+"/"+encodeURIComponent(input.value).replace(/%2F/gi,"/"):
    endpoint+"?"+new URLSearchParams({"query.title":input.value,rows:"3"}).toString();
  const response=await send(url,{method:"GET",redirect:"error",credentials:"omit",referrerPolicy:"no-referrer",
    cache:"no-store",signal:AbortSignal.timeout(10000),headers:{"Accept":"application/json","User-Agent":"SecondBrain/14.4 (local reference lookup)"}});
  if(!response.ok){
    await response.body?.cancel().catch(()=>{});
    if(response.status===404&&direct)return [];
    if(response.status===429)throw new RegistryBusy();
    throw Error("Registry unavailable");
  }
  const json=await read(response);
  if(json.status!=="ok"||!json.message)throw Error("Invalid response");
  if(direct){
    const record=publication(json.message);
    if(!record||record.doi!==input.value)throw Error("Unexpected record");
    return [record];
  }
  const list=dict(json.message).items;
  if(!Array.isArray(list))throw Error("Invalid results");
  const rows=list.slice(0,3).map(publication).filter((row):row is Publication=>!!row);
  if(list.length&&!rows.length)throw Error("Missing metadata");
  return rows;
}
