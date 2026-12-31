// Isolated demo only. No storage or account operations.
export function sampleTrash(){
 const bin=[];
 return (cmd,items,groups)=>{
   const {op,id,ticket}=cmd;
   if(op==="list"){
     const matches=bin.map(x=>x.card).filter(x=>(x.title+" "+x.source_type).toLowerCase().includes(cmd.q.trim().toLowerCase()));
     return {total:matches.length,rows:matches.slice(cmd.offset,cmd.offset+40)};
   }
   if(op==="move"){
     const slot=items.findIndex(x=>x.id===id);
     if(slot<0)return {error:{code:"MISSING"}};
     const [item]=items.splice(slot,1);
     const links=groups.filter(g=>g.files.includes(id)).map(g=>g.id);
     for(const g of groups)g.files=g.files.filter(k=>k!==id);
     const card={id,ticket:crypto.randomUUID(),title:item.custom_title||item.title,
       moved_at:new Date().toISOString(),source_type:item.type??item.source_type,
       project:null,links:links.length,bytes:item.file_size_bytes??null,purging:false};
     bin.unshift({card,item,links,slot});
     return {id,ticket:card.ticket};
   }
   const at=bin.findIndex(x=>x.card.id===id&&x.card.ticket===ticket);
   if(at<0)return {error:{code:"STALE"}};
   const [entry]=bin.splice(at,1);
   if(op==="restore"){
     items.splice(entry.slot,0,entry.item);
     for(const g of groups)if(entry.links.includes(g.id))g.files.push(id);
     return {id,lost:0,unfiled:false};
   }
   return {id};
 };
}
