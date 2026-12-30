// In-memory sample adapter only. Never imported by production code.
export function sampleCollections(initial=[]){
 let groups=structuredClone(initial);
 return function(cmd,items,sessions){
  const {op,name}=cmd;
  const chats=sessions.map(s=>({id:s.id,title:s.custom_title??s.title,date:s.created_at}));
  for(const g of groups){
   g.files=g.files.filter(id=>items.some(i=>i.id===id));
   g.chats=g.chats.filter(id=>chats.some(i=>i.id===id));
  }
  let g=groups.find(x=>x.id===cmd.id);
  if(name&&groups.some(x=>x!==g&&x.name.toLowerCase()===name.toLowerCase()))return {error:{code:"NAME_TAKEN"}};
  if(op==="create"){
    g={id:crypto.randomUUID(),name,archived:false,files:cmd.files,chats:cmd.chats};groups.push(g);
  }else if(op!=="list"){
    if(!g)return {error:{code:"SELECTION_CHANGED"}};
    if(op==="rename")g.name=name;
    if(op==="archive"||op==="restore")g.archived=op==="archive";
    if(op==="add"||op==="remove")for(const k of ["files","chats"])
      g[k]=op==="add"?[...new Set([...g[k],...cmd[k]])]:g[k].filter(id=>!cmd[k].includes(id));
  }
  return {changed:g?.id??null,groups:groups.sort((a,b)=>a.name.localeCompare(b.name)),chats};
 };
}
