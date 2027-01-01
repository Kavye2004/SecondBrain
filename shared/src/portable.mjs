// ZIP32, STORE method. Only application-generated paths enter the central directory.
const utf8=new TextEncoder();
const table=Uint32Array.from({length:256},(_,value)=>{
 for(let i=0;i<8;i++)value=(value>>>1)^((value&1)?0xedb88320:0);
 return value;
});
function checksum(bytes){
 let crc=-1;
 for(const byte of bytes)crc=(crc>>>8)^table[(crc^byte)&255];
 return (crc^-1)>>>0;
}
function header(length){
 const bytes=new Uint8Array(length),view=new DataView(bytes.buffer);
 let pos=0;
 return {bytes,word(n){view.setUint16(pos,n,true);pos+=2},long(n){view.setUint32(pos,n,true);pos+=4}};
}
function archive(){
 const parts=[],directory=[],names=new Set(),now=new Date();
 const time=now.getHours()*2048+now.getMinutes()*32+(now.getSeconds()>>1);
 const date=(now.getFullYear()-1980)*512+(now.getMonth()+1)*32+now.getDate();
 let size=0,central=0;
 return {
  get size(){return size},get count(){return names.size},
  add(path,input){
   if(!/^[a-zA-Z0-9_./-]+$/.test(path)||path.includes("..")||path.startsWith("/")||names.has(path))throw Error("Unexpected archive path.");
   names.add(path);
   const name=utf8.encode(path),bytes=typeof input==="string"?utf8.encode(input):input;
   if(!(bytes instanceof Uint8Array)||size+bytes.length>0xefffffff||names.size>65534)throw Error("Archive entry too large.");
   const crc=checksum(bytes),local=header(30),entry=header(46);
   local.long(0x04034b50);entry.long(0x02014b50);entry.word(20);
   for(const h of [local,entry]){
    h.word(20);h.word(0x800);h.word(0);h.word(time);h.word(date);h.long(crc);
    h.long(bytes.length);h.long(bytes.length);h.word(name.length);h.word(0);
   }
   entry.word(0);entry.word(0);entry.word(0);entry.long(0);entry.long(size);
   parts.push(local.bytes,name,bytes);directory.push(entry.bytes,name);
   size+=30+name.length+bytes.length;central+=46+name.length;
  },
  finish(){
   const h=header(22);
   h.long(0x06054b50);h.word(0);h.word(0);h.word(names.size);h.word(names.size);
   h.long(central);h.long(size);h.word(0);
   return new Blob([...parts,...directory,h.bytes],{type:"application/zip"});
  }
 };
}
const json=data=>JSON.stringify(data,null,2)+"\n";
// Indented blocks keep extracted markup, images and links inert in Markdown readers.
const literal=s=>"\n\n"+String(s??"").replace(/\r\n?/g,"\n").split("\n").map(l=>"    "+l).join("\n")+"\n\n";
const label=s=>String(s||"Untitled").replace(/[\r\n]/g," ").replace(/[!#*_<>\[\]\\`&]/g,"\\$&");
function documentText(i){
 return "# "+label(i.custom_title||i.title||i.source_type)+"\n\n"+i.source_type+" · "+i.created_at+"\n\n"+
  (i.source_url?"## Source"+literal(i.source_url):"")+
  (i.tags?.length?"## Tags"+literal(i.tags.join(", ")):"")+
  (i.summary?"## Summary"+literal(i.summary):"")+"## Extracted text"+literal(i.extracted_text);
}
function chatText(c){
 return "# "+label(c.custom_title||c.turns[0]?.question||"Saved chat")+"\n\n"+
  c.turns.map((t,n)=>"## Turn "+(n+1)+"\n\n### You"+literal(t.question)+"### SecondBrain"+literal(t.result.answer)+
    (t.result.citations?.length?"### Sources"+literal(json(t.result.citations)):"")).join("");
}
const help=[
 "# SecondBrain workspace","Open index.md for links to your Markdown files. workspace.json records the project tree, collection memberships, profile and export choices.",
 "Each item and conversation has a JSON file and a readable Markdown copy. IDs keep links stable across duplicate titles. Optional uploads live under originals. Selected embeddings are numeric arrays under search in the item JSON. Passage offsets and sizes are in characters.",
 "Extract all parts into one directory. report.json in the final part lists skipped records and originals. Files are read in sequence. Changes during export can affect the result. Saved answers may contain older excerpts.",
 "This archive contains private, unencrypted data. Keep it in a trusted location. It is a portable copy, not an automatic restore or a database backup."
].join("\n\n");
export async function* volumes(index,options,request,progress,limit=32*1024*1024){
 const {originals,vectors,trash}=options;
 let zip=archive(),part=1,done=0;
 const skipped=[],links=["# SecondBrain",""],total=index.items.length+index.chats.length;
 const report={items:0,chats:0,originals:0,skipped};
 const prefix="SecondBrain-"+new Date().toISOString().slice(0,19).replace(/:/g,"-");
 const output=last=>({file:zip.finish(),part,last,skipped:skipped.length,name:prefix+"-part-"+String(part).padStart(2,"0")+".zip"});
 zip.add("README.md",help);zip.add("workspace.json",json({...index,options}));
 progress(0,total);
 for(const kind of ["items","chats"]){
  links.push("## "+(kind==="items"?"Library":"Saved chats"),"");
  for(const info of index[kind]){
   if(zip.size>=limit||zip.count>=60000){
    yield output(false);zip=archive();part++;
   }
   const id=info.id;
   if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id))throw Error("Invalid record ID.");
   const item=kind==="items",bin=!!info.bin;
   const row=await request(item?{op:"item",trash,bin,id,vectors}:{op:"chat",id,trash});
   if(row===null){skipped.push({id,kind,reason:"Unavailable during export"});progress(++done,total);continue}
   if(row.id!==id)throw Error("The workspace changed. Start a fresh export.");
   const path=(bin?"trash/":"")+kind+"/"+id;
   const name=row.custom_title||row.title||(item?row.extracted_text?.slice(0,80)||row.source_type:row.turns[0]?.question||"Saved chat");
   if(item&&originals&&(row.has_original||info.original)){
    const source=await request({op:"file",id,bin,trash});
    if(!source||!source.bytes?.length||! /^(pdf|jpg|png|wav|m4a|mp4|mov)$/.test(source.ext)||
       (row.file_size_bytes!=null&&source.bytes.length!==row.file_size_bytes)){
     skipped.push({id,kind:"original",reason:"Missing, incomplete or unavailable upload"});
    }else{
     row.original_path=(bin?"trash/":"")+"originals/"+id+"."+source.ext;
     zip.add(row.original_path,source.bytes);report.originals++;
    }
   }else if(item&&originals&&["pdf","image","audio","video"].includes(row.source_type)){
    skipped.push({id,kind:"original",reason:"No stored original"});
   }
   zip.add(path+".json",json(row));
   zip.add(path+".md",item?documentText(row):chatText(row));
   links.push("- "+(bin?"Trash · ":"")+"["+label(name)+"]("+path+".md)");
   report[kind]++;progress(++done,total);
  }
  links.push("");
 }
 zip.add("index.md",links.join("\n"));
 zip.add("report.json",json({...report,parts:part,completed_at:new Date().toISOString()}));
 yield output(true);
}
