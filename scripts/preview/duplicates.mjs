// Deterministic comparison examples for the standalone preview and Playwright only.
export function samplePairs(){
 const kept=new Set();
 return (cmd,items,groups,bin)=>{
   const pairs=[];
   const get=n=>items.find(i=>i.id.endsWith(String(n).padStart(12,'0')));
   for(const [i,j,same] of [[2,20,true],[3,21,false]]){
     const a=get(i),b=get(j);
     if(!a||!b)continue;
     const cards=[a,b].map(r=>{
       const text=r.text??r.extracted_text;
       return {id:r.id,title:r.custom_title||r.title,type:r.type??r.source_type,date:r.date??r.created_at,
         project:r===a?(same?"Active recall":"Study methods"):null,tags:r.tags,size:null,length:text.length,
         excerpt:text.slice(0,640),summary:r.summary,manual:!!r.summary_manual,links:groups.filter(g=>g.files.includes(r.id)).length};
     });
     pairs.push({cards,same,score:same?1:.964,stamp:String(i).padStart(32,"0"),kept:kept.has(a.id)});
   }
   if(cmd.op==="list"){
     const pending=pairs.filter(p=>!p.kept),exact=pending.filter(p=>p.same).length;
     const matches=pairs.filter(p=>cmd.filter==="kept"?p.kept:!p.kept&&(cmd.filter==="all"||p.same===(cmd.filter==="exact")));
     return {stats:{exact,similar:pending.length-exact,pending:pending.length,kept:pairs.length-pending.length,limited:false,indexed:items.length-1},
       pair:matches[cmd.offset]??null};
   }
   const match=pairs.find(p=>p.cards[0].id===cmd.a&&p.cards[1].id===cmd.b&&p.stamp===cmd.stamp);
   if(!match||match.kept!==(cmd.op==="reopen"))return {error:"STALE"};
   if(cmd.op==="move")return bin({op:"move",id:cmd.id},items,groups);
   if(cmd.op==="keep")kept.add(cmd.a);else kept.delete(cmd.a);
   return {ok:true};
 };
}
